# filepath: tests/test_audio_converter.py
import os
import wave

import pytest

from core.audio_converter import AudioConverter, temp_speaker_wav


def test_prepare_speaker_wav_produces_24000hz_mono(silent_wav_bytes: bytes) -> None:
    path = AudioConverter.prepare_speaker_wav(silent_wav_bytes, ".wav")
    try:
        with wave.open(path, "rb") as w:
            assert w.getframerate() == 24000
            assert w.getnchannels() == 1
    finally:
        if os.path.exists(path):
            os.unlink(path)


def test_prepare_speaker_wav_suffix_without_dot(silent_wav_bytes: bytes) -> None:
    path = AudioConverter.prepare_speaker_wav(silent_wav_bytes, "wav")
    try:
        assert path.endswith(".wav")
        assert os.path.exists(path)
    finally:
        if os.path.exists(path):
            os.unlink(path)


def test_prepare_speaker_wav_suffix_with_dot(silent_wav_bytes: bytes) -> None:
    path = AudioConverter.prepare_speaker_wav(silent_wav_bytes, ".wav")
    try:
        assert path.endswith(".wav")
    finally:
        if os.path.exists(path):
            os.unlink(path)


def test_temp_speaker_wav_cleans_up_on_success(silent_wav_bytes: bytes) -> None:
    captured_path: list[str] = []
    with temp_speaker_wav(silent_wav_bytes, ".wav") as path:
        captured_path.append(path)
        assert os.path.exists(path)
    assert not os.path.exists(captured_path[0])


def test_temp_speaker_wav_cleans_up_on_exception(silent_wav_bytes: bytes) -> None:
    captured_path: list[str] = []
    with pytest.raises(RuntimeError):
        with temp_speaker_wav(silent_wav_bytes, ".wav") as path:
            captured_path.append(path)
            raise RuntimeError("simulated failure")
    assert not os.path.exists(captured_path[0])
