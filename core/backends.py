# filepath: core/backends.py
import soundfile as sf
from typing import Protocol, runtime_checkable


@runtime_checkable
class TTSBackend(Protocol):
    def synthesize(
        self,
        tts: object,
        text: str,
        speaker: str | None,
        speaker_wav: str | None,
        language: str | None,
        output_path: str,
        voice_prompt: str | None = None,
    ) -> None: ...


class Qwen3TTSBackend:
    """Strategy for Qwen3-TTS models."""

    def synthesize(
        self,
        tts: object,
        text: str,
        speaker: str | None,
        speaker_wav: str | None,
        language: str | None,
        output_path: str,
        voice_prompt: str | None = None,
    ) -> None:
        if language:
            lang_map = {
                "en": "english", "zh": "chinese", "ja": "japanese", 
                "ko": "korean", "de": "german", "fr": "french", 
                "ru": "russian", "it": "italian", "es": "spanish", 
                "pt": "portuguese", "auto": "auto"
            }
            mapped = lang_map.get(language.lower(), language.lower())
            language = None if mapped == "auto" else mapped

        if voice_prompt:
            wavs, fs = tts.generate_voice_design( # type: ignore[attr-defined]
                text=text,
                instruct=voice_prompt,
                language=language
            )
        elif speaker_wav:
            wavs, fs = tts.generate_voice_clone(  # type: ignore[attr-defined]
                text=text,
                language=language,
                ref_audio=speaker_wav,
                x_vector_only_mode=True
            )
        else:
            wavs, fs = tts.generate_custom_voice( # type: ignore[attr-defined]
                text=text,
                speaker=speaker if speaker else "default",
                language=language
            )

        sf.write(output_path, wavs[0], fs)


class GenericBackend:
    """Strategy for single-speaker models without multi-lingual support.

    Drops speaker_wav, language, and voice_prompt — not supported by these models.
    """

    def synthesize(
        self,
        tts: object,
        text: str,
        speaker: str | None,
        speaker_wav: str | None,
        language: str | None,
        output_path: str,
        voice_prompt: str | None = None,
    ) -> None:
        tts.tts_to_file(text=text, file_path=output_path)  # type: ignore[attr-defined]


def get_backend(model_name: str) -> TTSBackend:
    return Qwen3TTSBackend() if "qwen" in model_name.lower() else GenericBackend()
