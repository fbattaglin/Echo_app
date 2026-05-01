# filepath: core/batch_processor.py
import io
import logging
import os
import tempfile
import zipfile
from typing import Callable

import pandas as pd

from core.audio_converter import AudioConverter

logger = logging.getLogger(__name__)


class BatchProcessor:
    def __init__(self, core: object, tts_executor=None, io_executor=None) -> None:
        self._core = core
        self._tts = tts_executor
        self._io = io_executor

    async def process_to_zip(
        self,
        df: pd.DataFrame,
        column: str,
        lang: str,
        speaker: str | None,
        speaker_wav: str | None,
        voice_prompt: str | None,
        on_progress: Callable[[int, int], None],
        row_indices: list[int] | None = None,
    ) -> bytes:
        """Synthesize each row to MP3 and return a ZIP archive as bytes."""
        rows = df if row_indices is None else df.iloc[row_indices]
        total = len(rows)
        buf = io.BytesIO()

        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
            for done, (idx, row) in enumerate(rows.iterrows(), 1):
                text = str(row[column]).strip()
                if not text or text.lower() == "nan":
                    on_progress(done, total)
                    continue
                try:
                    import asyncio
                    loop = asyncio.get_running_loop()
                    with tempfile.TemporaryDirectory() as tmp:
                        wav_path = os.path.join(tmp, "out.wav")
                        mp3_path = os.path.join(tmp, "out.mp3")
                        
                        await loop.run_in_executor(
                            self._tts,
                            self._core.generate_audio,  # type: ignore[attr-defined]
                            text, speaker, speaker_wav, lang, wav_path, voice_prompt
                        )
                        
                        await loop.run_in_executor(
                            self._io,
                            AudioConverter.to_mp3, wav_path, mp3_path
                        )
                        zf.write(mp3_path, f"row_{idx:04d}.mp3")
                except Exception as exc:
                    logger.exception("Batch row %s failed: %s", idx, exc)
                on_progress(done, total)

        return buf.getvalue()

    async def process_to_dir(
        self,
        df: pd.DataFrame,
        column: str,
        lang: str,
        speaker: str | None,
        speaker_wav: str | None,
        voice_prompt: str | None,
        output_dir: str,
        on_progress: Callable[[int, int], None],
        row_indices: list[int] | None = None,
    ) -> None:
        """Synthesize each row to MP3 and write files to output_dir."""
        rows = df if row_indices is None else df.iloc[row_indices]
        total = len(rows)
        os.makedirs(output_dir, exist_ok=True)

        for done, (idx, row) in enumerate(rows.iterrows(), 1):
            text = str(row[column]).strip()
            if not text or text.lower() == "nan":
                on_progress(done, total)
                continue
            try:
                import asyncio
                loop = asyncio.get_running_loop()
                with tempfile.TemporaryDirectory() as tmp:
                    wav_path = os.path.join(tmp, "out.wav")
                    mp3_path = os.path.join(output_dir, f"row_{idx:04d}.mp3")
                    
                    await loop.run_in_executor(
                        self._tts,
                        self._core.generate_audio,  # type: ignore[attr-defined]
                        text, speaker, speaker_wav, lang, wav_path, voice_prompt
                    )
                    
                    await loop.run_in_executor(
                        self._io,
                        AudioConverter.to_mp3, wav_path, mp3_path
                    )
            except Exception as exc:
                logger.exception("Batch row %s failed: %s", idx, exc)
            on_progress(done, total)
