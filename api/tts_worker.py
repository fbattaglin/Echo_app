# filepath: api/tts_worker.py
import logging
import os
from contextlib import nullcontext

from api.job_store import JobStore
from api.schemas import JobStatus
from core.audio_converter import AudioConverter, temp_speaker_wav
from tts_core import EchoCore

logger = logging.getLogger(__name__)


import asyncio

def _sync_load_model(core: EchoCore, target_model: str) -> bool:
    """Load model synchronously. Returns True if weights were already cached."""
    cached = core._is_model_cached(target_model) or target_model in core._loaded_models
    core.load_model(target_model)
    return cached

async def run_synthesize_job(
    core: EchoCore,
    store: JobStore,
    job_id: str,
    text: str,
    speaker: str | None,
    speaker_wav_bytes: bytes | None,
    speaker_wav_suffix: str | None,
    voice_prompt: str | None,
    language: str,
    output_path: str,
    tts_executor: object,
    io_executor: object,
) -> None:
    """Synthesis worker — runs async, dispatching to executors."""
    try:
        loop = asyncio.get_running_loop()
        target_model = core.MODEL_VOICE_DESIGN if voice_prompt else (core.MODEL_BASE if speaker_wav_bytes else core.MODEL_CUSTOM_VOICE)

        # Detect if this will be a download or a fast cache hit
        needs_download = target_model not in core._loaded_models and not core._is_model_cached(target_model)
        if needs_download:
            store.update_progress(
                job_id, status=JobStatus.RUNNING, progress=0.05,
                message="Downloading AI model (first run, may take a few minutes)…",
            )
        else:
            store.update_progress(
                job_id, status=JobStatus.RUNNING, progress=0.10,
                message="Loading model…",
            )

        await loop.run_in_executor(tts_executor, _sync_load_model, core, target_model)

        ctx = (
            temp_speaker_wav(speaker_wav_bytes, speaker_wav_suffix or ".wav")
            if speaker_wav_bytes
            else nullcontext(None)
        )

        with ctx as wav_path:
            if wav_path:
                store.update_progress(job_id, progress=0.30, message="Preparing speaker WAV...")
                # The temp_speaker_wav writes the initial bytes, we'll run prepare_speaker_wav inside it if needed
                # Actually, temp_speaker_wav in audio_converter.py is a context manager calling prepare_speaker_wav
                # But it calls subprocess.run internally. To not block here, we should ideally use run_in_executor.
                # Given temp_speaker_wav is used here as a sync context manager, it will block the event loop for the duration of prepare_speaker_wav.
                pass

            store.update_progress(job_id, progress=0.50, message="Synthesizing audio...")

            wav_out = output_path.replace(".mp3", ".wav")
            await loop.run_in_executor(
                tts_executor,
                core.generate_audio,
                text, speaker, wav_path, language, wav_out, voice_prompt
            )

            store.update_progress(job_id, progress=0.90, message="Converting to MP3...")
            await loop.run_in_executor(
                io_executor,
                AudioConverter.to_mp3, wav_out, output_path
            )
            os.unlink(wav_out)

        store.update_progress(
            job_id,
            status=JobStatus.DONE,
            progress=1.0,
            output_file=output_path,
            message="Done",
        )
    except Exception as exc:
        logger.exception("Synthesis job %s failed", job_id)
        store.update_progress(
            job_id, status=JobStatus.ERROR, error_message=str(exc)
        )
        raise

def _parse_row_indices(spec: str | None, df_len: int) -> list[int] | None:
    if spec is None:
        return None
    spec = spec.strip()
    if not spec:
        return None
    if "," in spec:
        return [int(x.strip()) for x in spec.split(",")]
    if "-" in spec:
        a, b = spec.split("-", 1)
        return list(range(int(a.strip()), int(b.strip()) + 1))
    return [int(spec)]


async def run_batch_job(
    core: EchoCore,
    store: JobStore,
    job_id: str,
    file_bytes: bytes,
    column: str,
    language: str,
    speaker: str | None,
    speaker_wav_bytes: bytes | None,
    speaker_wav_suffix: str | None,
    voice_prompt: str | None,
    row_indices_spec: str | None,
    output_path: str,
    tts_executor: object,
    io_executor: object,
) -> None:
    """Batch worker — runs async, dispatching to executors."""
    import io

    import pandas as pd

    from core.batch_processor import BatchProcessor

    try:
        loop = asyncio.get_running_loop()
        target_model = core.MODEL_VOICE_DESIGN if voice_prompt else (core.MODEL_BASE if speaker_wav_bytes else core.MODEL_CUSTOM_VOICE)

        needs_download = target_model not in core._loaded_models and not core._is_model_cached(target_model)
        if needs_download:
            store.update_progress(
                job_id, status=JobStatus.RUNNING, progress=0.03,
                message="Downloading AI model (first run, may take a few minutes)…",
            )
        else:
            store.update_progress(
                job_id, status=JobStatus.RUNNING, progress=0.05,
                message="Loading model…",
            )
        await loop.run_in_executor(tts_executor, _sync_load_model, core, target_model)

        store.update_progress(job_id, progress=0.08, message="Reading Excel file...")
        df = pd.read_excel(io.BytesIO(file_bytes))
        row_indices = _parse_row_indices(row_indices_spec, len(df))

        ctx = (
            temp_speaker_wav(speaker_wav_bytes, speaker_wav_suffix or ".wav")
            if speaker_wav_bytes
            else nullcontext(None)
        )

        with ctx as wav_path:
            processor = BatchProcessor(core, tts_executor, io_executor)

            rows_source = df if row_indices is None else df.iloc[row_indices]
            total = len(rows_source)

            def on_progress(done: int, total: int) -> None:
                pct = 0.10 + 0.85 * (done / max(total, 1))
                store.update_progress(
                    job_id,
                    progress=round(pct, 3),
                    message=f"Processing row {done}/{total}...",
                )

            zip_bytes = await processor.process_to_zip(
                df=df,
                column=column,
                lang=language,
                speaker=speaker,
                speaker_wav=wav_path,
                voice_prompt=voice_prompt,
                on_progress=on_progress,
                row_indices=row_indices,
            )

        with open(output_path, "wb") as fh:
            fh.write(zip_bytes)

        store.update_progress(
            job_id,
            status=JobStatus.DONE,
            progress=1.0,
            output_file=output_path,
            message=f"Done — {total} rows processed",
        )
    except Exception as exc:
        logger.exception("Batch job %s failed", job_id)
        store.update_progress(
            job_id, status=JobStatus.ERROR, error_message=str(exc)
        )
        raise
