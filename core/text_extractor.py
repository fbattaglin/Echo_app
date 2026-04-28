# filepath: core/text_extractor.py
import re
import zipfile

_MESES: dict[str, int] = {
    "enero": 1,
    "febrero": 2,
    "marzo": 3,
    "abril": 4,
    "mayo": 5,
    "junio": 6,
    "julio": 7,
    "agosto": 8,
    "septiembre": 9,
    "octubre": 10,
    "noviembre": 11,
    "diciembre": 12,
}
_MESES_INV: dict[int, str] = {v: k for k, v in _MESES.items()}

_DATE_PATTERN = re.compile(r"\b(\d{1,2})[/\-](\d{1,2})[/\-](\d{4})\b")


def _replace_date(match: re.Match) -> str:  # type: ignore[type-arg]
    dd = int(match.group(1))
    mm = int(match.group(2))
    yyyy = match.group(3)
    if dd < 1 or dd > 31:
        return match.group(0)
    month_name = _MESES_INV.get(mm)
    if month_name is None:
        return match.group(0)
    return f"{dd} de {month_name} de {yyyy}"


class TextExtractor:
    @staticmethod
    def normalize(text: str) -> str:
        return _DATE_PATTERN.sub(_replace_date, text)

    @staticmethod
    def from_pdf(path: str) -> str:
        import fitz  # PyMuPDF

        doc = fitz.open(path)
        pages = [page.get_text() for page in doc]
        doc.close()
        return "\n".join(pages)

    @staticmethod
    def from_epub(path: str) -> str:
        from bs4 import BeautifulSoup

        texts: list[str] = []
        with zipfile.ZipFile(path, "r") as zf:
            for name in zf.namelist():
                if name.endswith((".xhtml", ".html", ".htm")):
                    content = zf.read(name)
                    soup = BeautifulSoup(content, "html.parser")
                    texts.append(soup.get_text(separator=" "))
        return "\n".join(texts)
