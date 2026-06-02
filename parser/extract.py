"""PDF text extraction via pdfplumber.

We reconstruct visual lines by clustering words on their `top` (y) coordinate, then
sorting each line's words by `x0`. This gives us text rows that preserve column order
without needing pdfplumber's heavier table-detection (which is brittle on bank layouts).
The per-bank modules consume these lines.
"""

from __future__ import annotations

from typing import List

import pdfplumber

_Y_TOLERANCE = 3.0  # words within this many points vertically are the same line


def extract_lines(pdf_bytes: bytes) -> List[str]:
    """Return the document as a flat list of visual text lines, page by page."""
    lines: List[str] = []
    import io

    with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
        for page in pdf.pages:
            words = page.extract_words(use_text_flow=False, keep_blank_chars=False)
            if not words:
                continue
            words.sort(key=lambda w: (round(w["top"]), w["x0"]))
            current_top = None
            buf: List[dict] = []
            for w in words:
                if current_top is None or abs(w["top"] - current_top) <= _Y_TOLERANCE:
                    buf.append(w)
                    current_top = w["top"] if current_top is None else current_top
                else:
                    lines.append(_join(buf))
                    buf = [w]
                    current_top = w["top"]
            if buf:
                lines.append(_join(buf))
    return lines


def extract_text(pdf_bytes: bytes) -> str:
    """Whole-document plain text for issuer/period fingerprinting."""
    import io

    chunks: List[str] = []
    with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
        for page in pdf.pages:
            chunks.append(page.extract_text() or "")
    return "\n".join(chunks)


def _join(words: List[dict]) -> str:
    words.sort(key=lambda w: w["x0"])
    return " ".join(w["text"] for w in words)
