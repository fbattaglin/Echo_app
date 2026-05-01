# filepath: tts_core.py

import warnings

import torch

from core.backends import get_backend
from core.text_extractor import TextExtractor


class EchoCore:
    MODEL_CUSTOM_VOICE = "Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice"
    MODEL_BASE = "Qwen/Qwen3-TTS-12Hz-0.6B-Base"
    MODEL_VOICE_DESIGN = "Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign"

    def __init__(self) -> None:
        if torch.backends.mps.is_available():
            self.device = "mps"
        elif torch.cuda.is_available():
            self.device = "cuda"
        else:
            self.device = "cpu"
            
        self._loaded_models: dict[str, object] = {}
        self._speakers: list[str] | None = None
        self._active_model_name: str | None = None

    @property
    def tts(self) -> object | None:
        if not self._active_model_name:
            return None
        return self._loaded_models.get(self._active_model_name)

    def load_model(self, model_name: str | None = None) -> None:
        name = model_name or self.MODEL_CUSTOM_VOICE
        if name in self._loaded_models:
            self._active_model_name = name
            return
            
        from qwen_tts import Qwen3TTSModel
        
        dtype = torch.float16 if self.device in ("cuda", "mps") else torch.float32
        
        try:
            tts = Qwen3TTSModel.from_pretrained(name, torch_dtype=dtype)
        except Exception:
            # Fallback for older hardware or CPU
            tts = Qwen3TTSModel.from_pretrained(name)
        
        if hasattr(tts, "model"):
            tts.model.to(self.device)
            tts.device = torch.device(self.device)

        self._loaded_models[name] = tts
        self._active_model_name = name
        
        # Invalidate cache if CustomVoice is loaded
        if name == self.MODEL_CUSTOM_VOICE:
            self._speakers = None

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
        if voice_prompt:
            target_model = self.MODEL_VOICE_DESIGN
        elif speaker_wav:
            target_model = self.MODEL_BASE
        else:
            target_model = self.MODEL_CUSTOM_VOICE

        self.load_model(target_model)

        text = TextExtractor.normalize(text)
        if len(text) > 10_000:
            warnings.warn("Text truncated to 10,000 characters", stacklevel=2)
            text = text[:10_000]

        speakers = self.get_speakers()
        if speakers:
            if not speaker and not speaker_wav:
                speaker = speakers[0]

        assert self._active_model_name is not None
        get_backend(self._active_model_name).synthesize(
            self.tts, text, speaker, speaker_wav, language, output_path, voice_prompt
        )
