# filepath: tts_core.py

import logging
import time
import warnings

import torch
from huggingface_hub import scan_cache_dir

from core.backends import get_backend
from core.text_extractor import TextExtractor

logger = logging.getLogger(__name__)


class EchoCore:
    MODEL_CUSTOM_VOICE = "Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice"
    MODEL_BASE = "Qwen/Qwen3-TTS-12Hz-0.6B-Base"
    MODEL_VOICE_DESIGN = "Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign"

    def __init__(self) -> None:
        if torch.cuda.is_available():
            self.device = "cuda"
        else:
            # MPS (Apple Silicon) is technically available but Qwen3-TTS runs
            # ~40x slower on MPS than CPU due to missing optimized kernels for
            # rotary embeddings and the sub-talker code predictor's sequential
            # generation loop. CPU with float32 yields ~0.03s/token vs ~1.2s/token on MPS.
            self.device = "cpu"

        logger.info("EchoCore initialized — device=%s", self.device)

        self._loaded_models: dict[str, object] = {}
        self._speakers: list[str] | None = None
        self._active_model_name: str | None = None

    @property
    def tts(self) -> object | None:
        if not self._active_model_name:
            return None
        return self._loaded_models.get(self._active_model_name)

    def _is_model_cached(self, repo_id: str) -> bool:
        """Check if HuggingFace has the model weights on disk already."""
        try:
            cache_info = scan_cache_dir()
            for repo in cache_info.repos:
                if repo.repo_id == repo_id:
                    return True
        except Exception:
            pass
        return False

    def load_model(self, model_name: str | None = None) -> None:
        name = model_name or self.MODEL_CUSTOM_VOICE
        if name in self._loaded_models:
            self._active_model_name = name
            logger.debug("Model %s already in memory, switching.", name)
            return

        from qwen_tts import Qwen3TTSModel

        cached = self._is_model_cached(name)
        if cached:
            logger.info("Loading model %s from disk cache...", name)
        else:
            logger.info(
                "Model %s not found in cache — downloading from Hugging Face "
                "(this may take several minutes on first run)...",
                name,
            )

        dtype = torch.float16 if self.device == "cuda" else torch.float32
        t0 = time.perf_counter()

        try:
            tts = Qwen3TTSModel.from_pretrained(name, dtype=dtype)
        except Exception as e:
            logger.warning(
                "from_pretrained with dtype=%s failed (%s), retrying with defaults...",
                dtype, e,
            )
            tts = Qwen3TTSModel.from_pretrained(name)

        elapsed_download = time.perf_counter() - t0
        logger.info("Model weights ready in %.1fs", elapsed_download)

        if hasattr(tts, "model") and self.device != "cpu":
            logger.info("Transferring model to %s...", self.device)
            t1 = time.perf_counter()
            tts.model.to(self.device)
            tts.device = torch.device(self.device)
            logger.info(
                "Model on %s in %.1fs", self.device, time.perf_counter() - t1
            )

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
