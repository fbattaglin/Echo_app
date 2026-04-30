# filepath: core/audio_converter.py
import os
import tempfile
from contextlib import contextmanager
from typing import Generator

from pydub import AudioSegment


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

        try:
            audio = AudioSegment.from_file(in_path)
        finally:
            os.unlink(in_path)

        from pydub.effects import normalize
        audio = normalize(audio)
        audio = audio.set_frame_rate(24000).set_channels(1)

        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp_wav:
            out_path = tmp_wav.name

        audio.export(out_path, format="wav")
        return out_path

    @staticmethod
    def to_mp3(wav_path: str, mp3_path: str) -> None:
        """Convert WAV to 44100 Hz 128 kbps MP3 for browser WebAudio compatibility."""
        audio = AudioSegment.from_wav(wav_path)
        audio = audio.set_frame_rate(44100)
        audio.export(mp3_path, format="mp3", bitrate="128k")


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
