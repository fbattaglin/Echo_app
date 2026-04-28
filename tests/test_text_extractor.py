# filepath: tests/test_text_extractor.py
import pytest
from core.text_extractor import TextExtractor


@pytest.mark.parametrize(
    "month_num, month_name",
    [
        (1, "enero"),
        (2, "febrero"),
        (3, "marzo"),
        (4, "abril"),
        (5, "mayo"),
        (6, "junio"),
        (7, "julio"),
        (8, "agosto"),
        (9, "septiembre"),
        (10, "octubre"),
        (11, "noviembre"),
        (12, "diciembre"),
    ],
)
def test_normalize_all_spanish_months(month_num: int, month_name: str) -> None:
    text = f"15/{month_num:02d}/2024"
    result = TextExtractor.normalize(text)
    assert f"15 de {month_name} de 2024" == result


def test_normalize_slash_and_dash_separators() -> None:
    assert "3 de marzo de 2024" == TextExtractor.normalize("3/03/2024")
    assert "3 de marzo de 2024" == TextExtractor.normalize("3-03-2024")


def test_normalize_invalid_month_preserved() -> None:
    assert "15/13/2024" == TextExtractor.normalize("15/13/2024")
    assert "00/01/2024" == TextExtractor.normalize("00/01/2024")


def test_normalize_multiple_dates() -> None:
    text = "El 01/01/2024 y el 31/12/2023."
    result = TextExtractor.normalize(text)
    assert "1 de enero de 2024" in result
    assert "31 de diciembre de 2023" in result


def test_normalize_no_dates_unchanged() -> None:
    text = "No dates here, just text."
    assert text == TextExtractor.normalize(text)


def test_normalize_whitespace_edges() -> None:
    assert "" == TextExtractor.normalize("")
    assert "   " == TextExtractor.normalize("   ")


def test_normalize_preserves_surrounding_text() -> None:
    result = TextExtractor.normalize("Fecha: 15/03/2024, gracias.")
    assert result.startswith("Fecha: 15 de marzo de 2024")
