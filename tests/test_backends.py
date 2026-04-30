# filepath: tests/test_backends.py
from unittest.mock import MagicMock, call, patch

import pytest

from core.backends import (
    GenericBackend,
    TTSBackend,
    Qwen3TTSBackend,
    get_backend,
)

def test_get_backend_returns_qwen_for_qwen_model() -> None:
    backend = get_backend("Qwen/Qwen3-TTS-12Hz-0.6B")
    assert isinstance(backend, Qwen3TTSBackend)

def test_get_backend_returns_generic_for_other_model() -> None:
    backend = get_backend("tts_models/en/ljspeech/tacotron2-DDC")
    assert isinstance(backend, GenericBackend)

def test_qwen_backend_protocol_conformance() -> None:
    assert isinstance(Qwen3TTSBackend(), TTSBackend)

def test_generic_backend_protocol_conformance() -> None:
    assert isinstance(GenericBackend(), TTSBackend)

@patch("soundfile.write")
def test_qwen_with_voice_prompt(mock_sf_write) -> None:
    tts = MagicMock()
    tts.generate_voice_design.return_value = ([b"wav_data"], 24000)
    
    Qwen3TTSBackend().synthesize(
        tts,
        text="Hello",
        speaker=None,
        speaker_wav=None,
        language="en",
        output_path="/tmp/out.wav",
        voice_prompt="A happy voice",
    )
    tts.generate_voice_design.assert_called_once_with(
        text="Hello",
        instruct="A happy voice",
        language="en"
    )

@patch("soundfile.write")
def test_qwen_with_speaker_wav(mock_sf_write) -> None:
    tts = MagicMock()
    tts.generate_voice_clone.return_value = ([b"wav_data"], 24000)
    
    Qwen3TTSBackend().synthesize(
        tts,
        text="Hello",
        speaker="some_speaker",
        speaker_wav="/tmp/voice.wav",
        language="en",
        output_path="/tmp/out.wav",
        voice_prompt=None,
    )
    tts.generate_voice_clone.assert_called_once_with(
        text="Hello",
        language="en",
        ref_audio="/tmp/voice.wav",
        x_vector_only_mode=True
    )

@patch("soundfile.write")
def test_qwen_custom_voice(mock_sf_write) -> None:
    tts = MagicMock()
    tts.generate_custom_voice.return_value = ([b"wav_data"], 24000)
    
    Qwen3TTSBackend().synthesize(
        tts,
        text="Hello",
        speaker="Ana Florence",
        speaker_wav=None,
        language="es",
        output_path="/tmp/out.wav",
        voice_prompt=None,
    )
    tts.generate_custom_voice.assert_called_once_with(
        text="Hello",
        speaker="Ana Florence",
        language="es"
    )

def test_generic_backend_ignores_speaker_wav_and_language() -> None:
    tts = MagicMock()
    GenericBackend().synthesize(
        tts,
        text="Hello",
        speaker="ignored",
        speaker_wav="/tmp/voice.wav",
        language="fr",
        output_path="/tmp/out.wav",
        voice_prompt="ignored",
    )
    kwargs = tts.tts_to_file.call_args.kwargs
    assert "speaker_wav" not in kwargs
    assert "language" not in kwargs
    assert "voice_prompt" not in kwargs
