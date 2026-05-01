import os
import subprocess
import tempfile
from contextlib import contextmanager
from typing import Generator

class AudioConverter:
    @staticmethod
    def prepare_speaker_wav(file_bytes: bytes, original_suffix: str) -> str:
        """Convert uploaded audio to 24000 Hz mono WAV for Qwen3-TTS reference input.

        Applies volume normalization to reduce sensitivity to background noise.
        Returns the path to a temporary WAV file. Caller is responsible for deletion.
        Use temp_speaker_wav() instead of calling this directly.
        """
        suffix = (
            original_suffix
            if original_suffix.startswith(".")
            else f".{original_suffix}"
        )
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp_in:
            tmp_in.write(file_bytes)
            in_path = tmp_in.name

        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp_wav:
            out_path = tmp_wav.name

        try:
            # -af "loudnorm" normalizes volume. -ar 24000 is sample rate. -ac 1 is mono.
            subprocess.run(
                [
                    "ffmpeg", "-y", "-i", in_path, 
                    "-af", "loudnorm", 
                    "-ar", "24000", "-ac", "1", 
                    out_path
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
        finally:
            os.unlink(in_path)

        return out_path

    @staticmethod
    def to_mp3(wav_path: str, mp3_path: str) -> None:
        """Convert WAV to 44100 Hz 128 kbps MP3 for browser WebAudio compatibility."""
        subprocess.run(
            [
                "ffmpeg", "-y", "-i", wav_path, 
                "-ar", "44100", "-b:a", "128k", 
                mp3_path
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )


@contextmanager
def temp_speaker_wav(
    file_bytes: bytes, suffix: str
) -> Generator[str, None, None]:
    """Context manager that prepares a speaker WAV and guarantees cleanup."""
    path = AudioConverter.prepare_speaker_wav(file_bytes, suffix)
    try:
        yield path
    finally:
        if os.path.exists(path):
            os.unlink(path)
