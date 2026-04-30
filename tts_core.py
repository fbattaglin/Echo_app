# filepath: tts_core.py

import warnings

import torch

from core.backends import get_backend
from core.text_extractor import TextExtractor


class EchoCore:
    MODEL_NAME = "Qwen/Qwen3-TTS-12Hz-0.6B"

    def __init__(self) -> None:
        if torch.backends.mps.is_available():
            self.device = "mps"
        elif torch.cuda.is_available():
            self.device = "cuda"
        else:
            self.device = "cpu"
            
        self.tts: object | None = None
        self._speakers: list[str] | None = None
        self._model_name: str | None = None

    def load_model(self, model_name: str | None = None) -> None:
        name = model_name or self.MODEL_NAME
        if self.tts is not None and name == self._model_name:
            return
            
        from qwen_tts import Qwen3TTSModel
        
        self.tts = Qwen3TTSModel.from_pretrained(name)
        
        if hasattr(self.tts, "model"):
            self.tts.model.to(self.device)
            self.tts.device = torch.device(self.device)

        self._model_name = name
        self._speakers = None  # invalidate cache on model swap

    def get_speakers(self) -> list[str]:
        if self._speakers is not None:
            return self._speakers

        tts = self.tts
        if hasattr(tts, "model") and hasattr(tts.model, "get_supported_speakers"):
            supported = tts.model.get_supported_speakers()
            if supported is not None:
                self._speakers = list(supported)
                return self._speakers

        self._speakers = []
        return self._speakers

    def generate_audio(
        self,
        text: str,
        speaker: str | None,
        speaker_wav: str | None,
        language: str | None,
        output_path: str,
        voice_prompt: str | None = None,
    ) -> None:
        self.load_model()

        text = TextExtractor.normalize(text)
        if len(text) > 10_000:
            warnings.warn("Text truncated to 10,000 characters", stacklevel=2)
            text = text[:10_000]

        speakers = self.get_speakers()
        if speakers:
            if not speaker and not speaker_wav:
                speaker = speakers[0]

        assert self._model_name is not None
        get_backend(self._model_name).synthesize(
            self.tts, text, speaker, speaker_wav, language, output_path, voice_prompt
        )
