# filepath: api/tts_worker.py
import logging
import os
from contextlib import nullcontext

from api.job_store import JobStore
from api.schemas import JobStatus
from core.audio_converter import AudioConverter, temp_speaker_wav
from tts_core import EchoCore

logger = logging.getLogger(__name__)


def run_synthesize_job(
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
) -> None:
    """Synthesis worker — runs inside ThreadPoolExecutor(max_workers=1)."""
    try:
        store.update_progress(job_id, status=JobStatus.RUNNING, progress=0.10, message="Loading model...")
        core.load_model()

        ctx = (
            temp_speaker_wav(speaker_wav_bytes, speaker_wav_suffix or ".wav")
            if speaker_wav_bytes
            else nullcontext(None)
        )

        with ctx as wav_path:
            if wav_path:
                store.update_progress(job_id, progress=0.30, message="Preparing speaker WAV...")

            store.update_progress(job_id, progress=0.50, message="Synthesizing audio...")

            wav_out = output_path.replace(".mp3", ".wav")
            core.generate_audio(text, speaker, wav_path, language, wav_out, voice_prompt=voice_prompt)

            store.update_progress(job_id, progress=0.90, message="Converting to MP3...")
            AudioConverter.to_mp3(wav_out, output_path)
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
    finally:
        import torch
        if torch.backends.mps.is_available():
            torch.mps.empty_cache()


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


def run_batch_job(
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
) -> None:
    """Batch worker — runs inside ThreadPoolExecutor(max_workers=1)."""
    import io

    import pandas as pd

    from core.batch_processor import BatchProcessor

    try:
        store.update_progress(
            job_id, status=JobStatus.RUNNING, progress=0.05, message="Loading model..."
        )
        core.load_model()

        store.update_progress(job_id, progress=0.08, message="Reading Excel file...")
        df = pd.read_excel(io.BytesIO(file_bytes))
        row_indices = _parse_row_indices(row_indices_spec, len(df))

        ctx = (
            temp_speaker_wav(speaker_wav_bytes, speaker_wav_suffix or ".wav")
            if speaker_wav_bytes
            else nullcontext(None)
        )

        with ctx as wav_path:
            processor = BatchProcessor(core)

            rows_source = df if row_indices is None else df.iloc[row_indices]
            total = len(rows_source)

            def on_progress(done: int, total: int) -> None:
                pct = 0.10 + 0.85 * (done / max(total, 1))
                store.update_progress(
                    job_id,
                    progress=round(pct, 3),
                    message=f"Processing row {done}/{total}...",
                )

            zip_bytes = processor.process_to_zip(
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
    finally:
        import torch
        if torch.backends.mps.is_available():
            torch.mps.empty_cache()
