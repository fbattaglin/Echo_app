# filepath: core/backends.py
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
    ) -> None: ...


class XTTSv2Backend:
    """Strategy for tts_models/multilingual/multi-dataset/xtts_v2.

    speaker_wav and speaker are mutually exclusive in the XTTS API.
    When speaker_wav is provided, speaker is omitted entirely.
    """

    def synthesize(
        self,
        tts: object,
        text: str,
        speaker: str | None,
        speaker_wav: str | None,
        language: str | None,
        output_path: str,
    ) -> None:
        if speaker_wav:
            tts.tts_to_file(  # type: ignore[attr-defined]
                text=text,
                speaker_wav=speaker_wav,
                language=language,
                file_path=output_path,
            )
        else:
            tts.tts_to_file(  # type: ignore[attr-defined]
                text=text,
                speaker=speaker,
                language=language,
                file_path=output_path,
            )


class GenericBackend:
    """Strategy for single-speaker non-XTTS models.

    Drops speaker_wav and language — not supported by these models.
    """

    def synthesize(
        self,
        tts: object,
        text: str,
        speaker: str | None,
        speaker_wav: str | None,
        language: str | None,
        output_path: str,
    ) -> None:
        tts.tts_to_file(text=text, file_path=output_path)  # type: ignore[attr-defined]


def get_backend(model_name: str) -> TTSBackend:
    return XTTSv2Backend() if "xtts_v2" in model_name else GenericBackend()
