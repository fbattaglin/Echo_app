# filepath: tts_core.py
import bootstrap  # noqa: F401 — MUST be first import
import warnings

import torch

from core.backends import get_backend
from core.text_extractor import TextExtractor


class EchoCore:
    MODEL_NAME = "tts_models/multilingual/multi-dataset/xtts_v2"

    def __init__(self) -> None:
        self.device: str = "cuda" if torch.cuda.is_available() else "cpu"
        self.tts: object | None = None
        self._speakers: list[str] | None = None
        self._model_name: str | None = None

    def load_model(self, model_name: str | None = None) -> None:
        name = model_name or self.MODEL_NAME
        if self.tts is not None and name == self._model_name:
            return
        from TTS.api import TTS  # lazy — avoids import-time model download

        self.tts = TTS(name).to(self.device)
        self._model_name = name
        self._speakers = None  # invalidate cache on model swap

    def get_speakers(self) -> list[str]:
        if self._speakers is not None:
            return self._speakers

        tts = self.tts
        # XTTS exposes speakers through several possible attribute paths
        for attr_chain in (
            "speakers",
            "synthesizer.tts_model.speaker_manager.speakers",
            "synthesizer.tts_model.speaker_manager.speaker_names",
            "speaker_manager.speakers",
        ):
            try:
                val: object = tts
                for part in attr_chain.split("."):
                    val = getattr(val, part)
                if val:
                    self._speakers = list(val) if not isinstance(val, list) else val
                    return self._speakers
            except AttributeError:
                continue

        self._speakers = []
        return self._speakers

    def generate_audio(
        self,
        text: str,
        speaker: str | None,
        speaker_wav: str | None,
        language: str | None,
        output_path: str,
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
        else:
            # Single-speaker model — must not pass speaker arg
            speaker = None

        assert self._model_name is not None
        get_backend(self._model_name).synthesize(
            self.tts, text, speaker, speaker_wav, language, output_path
        )
