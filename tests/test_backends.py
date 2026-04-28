# filepath: tests/test_backends.py
from unittest.mock import MagicMock, call

import pytest

from core.backends import (
    GenericBackend,
    TTSBackend,
    XTTSv2Backend,
    get_backend,
)


def test_get_backend_returns_xtts_for_xtts_v2_model() -> None:
    backend = get_backend("tts_models/multilingual/multi-dataset/xtts_v2")
    assert isinstance(backend, XTTSv2Backend)


def test_get_backend_returns_generic_for_other_model() -> None:
    backend = get_backend("tts_models/en/ljspeech/tacotron2-DDC")
    assert isinstance(backend, GenericBackend)


def test_xtts_backend_protocol_conformance() -> None:
    assert isinstance(XTTSv2Backend(), TTSBackend)


def test_generic_backend_protocol_conformance() -> None:
    assert isinstance(GenericBackend(), TTSBackend)


def test_xtts_with_speaker_wav_omits_speaker() -> None:
    """When speaker_wav is provided, 'speaker' must not be passed to the TTS API."""
    tts = MagicMock()
    XTTSv2Backend().synthesize(
        tts,
        text="Hello",
        speaker="some_speaker",
        speaker_wav="/tmp/voice.wav",
        language="en",
        output_path="/tmp/out.wav",
    )
    tts.tts_to_file.assert_called_once()
    kwargs = tts.tts_to_file.call_args.kwargs
    assert "speaker_wav" in kwargs
    assert "speaker" not in kwargs


def test_xtts_without_speaker_wav_uses_speaker() -> None:
    """When speaker_wav is None, 'speaker' is passed and 'speaker_wav' is not."""
    tts = MagicMock()
    XTTSv2Backend().synthesize(
        tts,
        text="Hello",
        speaker="Ana Florence",
        speaker_wav=None,
        language="es",
        output_path="/tmp/out.wav",
    )
    kwargs = tts.tts_to_file.call_args.kwargs
    assert "speaker" in kwargs
    assert "speaker_wav" not in kwargs


def test_generic_backend_ignores_speaker_wav_and_language() -> None:
    tts = MagicMock()
    GenericBackend().synthesize(
        tts,
        text="Hello",
        speaker="ignored",
        speaker_wav="/tmp/voice.wav",
        language="fr",
        output_path="/tmp/out.wav",
    )
    kwargs = tts.tts_to_file.call_args.kwargs
    assert "speaker_wav" not in kwargs
    assert "language" not in kwargs
