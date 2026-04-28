# filepath: tests/conftest.py
import io
import wave

import pandas as pd
import pytest


@pytest.fixture
def silent_wav_bytes() -> bytes:
    """Real 22050 Hz mono WAV — 1 second of silence."""
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(22050)
        w.writeframes(b"\x00" * 22050 * 2)
    return buf.getvalue()


@pytest.fixture
def mp3_stub_bytes() -> bytes:
    """Minimal valid MP3 frame header."""
    return b"\xff\xfb\x90\x00" + b"\x00" * 413


@pytest.fixture
def sample_df() -> pd.DataFrame:
    """5 rows, 2 empty cells — exercises empty-row skipping."""
    return pd.DataFrame(
        {
            "text": ["Hello", "", "World", None, "Foo"],
            "other": range(5),
        }
    )


@pytest.fixture
def single_row_df() -> pd.DataFrame:
    return pd.DataFrame({"text": ["One row"], "other": [0]})
