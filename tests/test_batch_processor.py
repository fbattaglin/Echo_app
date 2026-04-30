# filepath: tests/test_batch_processor.py
import io
import zipfile
from unittest.mock import MagicMock, patch

import pandas as pd
import pytest

from core.batch_processor import BatchProcessor


def _make_core_mock(silent_wav_bytes: bytes) -> MagicMock:
    """Mock EchoCore.generate_audio to write a real WAV instead of calling TTS."""
    core = MagicMock()

    def fake_generate(text, speaker, speaker_wav, lang, output_path, voice_prompt=None):
        import wave

        with wave.open(output_path, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(22050)
            w.writeframes(b"\x00" * 4410)  # 0.2s silence

    core.generate_audio.side_effect = fake_generate
    return core


def test_zip_contains_non_empty_rows(silent_wav_bytes: bytes, sample_df: pd.DataFrame) -> None:
    core = _make_core_mock(silent_wav_bytes)
    processor = BatchProcessor(core)
    progress: list[tuple[int, int]] = []

    zip_bytes = processor.process_to_zip(
        df=sample_df,
        column="text",
        lang="en",
        speaker=None,
        speaker_wav=None,
        voice_prompt=None,
        on_progress=lambda done, total: progress.append((done, total)),
    )

    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
        names = zf.namelist()

    # "Hello", "World", "Foo" = 3 non-empty rows; "" and None are skipped
    assert len(names) == 3


def test_empty_rows_skipped_silently(silent_wav_bytes: bytes, sample_df: pd.DataFrame) -> None:
    core = _make_core_mock(silent_wav_bytes)
    processor = BatchProcessor(core)

    zip_bytes = processor.process_to_zip(
        df=sample_df,
        column="text",
        lang="en",
        speaker=None,
        speaker_wav=None,
        voice_prompt=None,
        on_progress=lambda *_: None,
    )

    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
        # Empty/None rows produce no MP3 entry
        assert len(zf.namelist()) == 3


def test_on_progress_called_monotonically(silent_wav_bytes: bytes, sample_df: pd.DataFrame) -> None:
    core = _make_core_mock(silent_wav_bytes)
    processor = BatchProcessor(core)
    progress: list[int] = []

    processor.process_to_zip(
        df=sample_df,
        column="text",
        lang="en",
        speaker=None,
        speaker_wav=None,
        voice_prompt=None,
        on_progress=lambda done, total: progress.append(done),
    )

    assert progress == sorted(progress)
    assert progress[-1] == len(sample_df)


def test_per_row_error_does_not_abort_batch(silent_wav_bytes: bytes) -> None:
    """A failure on one row must not stop the remaining rows."""
    df = pd.DataFrame({"text": ["Row A", "Row B", "Row C"]})

    call_count = 0
    core = MagicMock()

    def failing_generate(text, speaker, speaker_wav, lang, output_path, voice_prompt=None):
        nonlocal call_count
        call_count += 1
        if text == "Row B":
            raise RuntimeError("Simulated TTS failure")
        import wave

        with wave.open(output_path, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(22050)
            w.writeframes(b"\x00" * 4410)

    core.generate_audio.side_effect = failing_generate

    processor = BatchProcessor(core)
    zip_bytes = processor.process_to_zip(
        df=df,
        column="text",
        lang="en",
        speaker=None,
        speaker_wav=None,
        voice_prompt=None,
        on_progress=lambda *_: None,
    )

    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
        # Row B failed but Row A and Row C must still be present
        assert len(zf.namelist()) == 2
    assert call_count == 3  # all rows were attempted


def test_row_indices_filters_correctly(silent_wav_bytes: bytes) -> None:
    df = pd.DataFrame({"text": ["A", "B", "C", "D", "E"]})
    core = _make_core_mock(silent_wav_bytes)
    processor = BatchProcessor(core)

    zip_bytes = processor.process_to_zip(
        df=df,
        column="text",
        lang="en",
        speaker=None,
        speaker_wav=None,
        voice_prompt=None,
        on_progress=lambda *_: None,
        row_indices=[0, 2, 4],
    )

    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
        assert len(zf.namelist()) == 3


def test_process_to_dir_writes_mp3_files(
    silent_wav_bytes: bytes, tmp_path: "pytest.TempPathFactory", sample_df: pd.DataFrame
) -> None:
    import os

    core = _make_core_mock(silent_wav_bytes)
    processor = BatchProcessor(core)
    out_dir = str(tmp_path / "output")

    processor.process_to_dir(
        df=sample_df,
        column="text",
        lang="en",
        speaker=None,
        speaker_wav=None,
        voice_prompt=None,
        output_dir=out_dir,
        on_progress=lambda *_: None,
    )

    mp3_files = [f for f in os.listdir(out_dir) if f.endswith(".mp3")]
    assert len(mp3_files) == 3  # "Hello", "World", "Foo" — empty rows skipped


def test_process_to_dir_creates_output_directory(
    silent_wav_bytes: bytes, tmp_path: "pytest.TempPathFactory"
) -> None:
    import os

    df = pd.DataFrame({"text": ["hello"]})
    core = _make_core_mock(silent_wav_bytes)
    processor = BatchProcessor(core)
    out_dir = str(tmp_path / "new" / "nested" / "dir")

    processor.process_to_dir(
        df=df,
        column="text",
        lang="en",
        speaker=None,
        speaker_wav=None,
        voice_prompt=None,
        output_dir=out_dir,
        on_progress=lambda *_: None,
    )

    assert os.path.isdir(out_dir)
