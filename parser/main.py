"""FastAPI parser sidecar — stateless. Accepts a PDF, returns structured JSON.

Binds to 127.0.0.1 only. No DB access, no outbound network. Run with:
    uvicorn main:app --host 127.0.0.1 --port 8000
"""

from __future__ import annotations

from typing import List, Optional

from fastapi import FastAPI, File, HTTPException, UploadFile
from pydantic import BaseModel

import detect
import extract
from banks import chase, discover, wells_fargo

MAX_BYTES = 15 * 1024 * 1024  # 15 MB upload ceiling

app = FastAPI(title="Budget Planner Parser", version="1.0")


class TxnOut(BaseModel):
    txDate: str
    rawMerchant: str
    amount: str
    txType: str


class ParseResult(BaseModel):
    issuer: str
    kind: str
    last4: Optional[str] = None
    periodStart: Optional[str] = None
    periodEnd: Optional[str] = None
    transactions: List[TxnOut]
    warnings: List[str] = []


_PARSERS = {
    detect.CHASE: chase.parse,
    detect.DISCOVER: discover.parse,
    detect.WELLS_FARGO: wells_fargo.parse,
}


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/parse", response_model=ParseResult)
async def parse_pdf(file: UploadFile = File(...)):
    data = await file.read()
    if not data:
        raise HTTPException(400, "Empty file.")
    if len(data) > MAX_BYTES:
        raise HTTPException(413, f"File exceeds {MAX_BYTES // (1024*1024)} MB limit.")
    if not data.startswith(b"%PDF"):
        raise HTTPException(415, "Not a PDF (missing %PDF header).")

    try:
        full_text = extract.extract_text(data)
        lines = extract.extract_lines(data)
    except Exception as e:  # pdfplumber failure — flag, don't guess
        raise HTTPException(422, f"Could not read PDF: {e}")

    issuer = detect.detect_issuer(full_text)
    warnings: List[str] = []
    if issuer == detect.UNKNOWN:
        raise HTTPException(
            422,
            "Unrecognized issuer. Supported: Wells Fargo, Chase, Discover. "
            "Statement left unparsed to avoid corrupt data.",
        )

    kind = detect.detect_kind(full_text, issuer)
    ps_raw, pe_raw = detect.detect_period(full_text)
    year = detect.statement_year(pe_raw)
    last4 = detect.detect_last4(full_text)

    txns = _PARSERS[issuer](lines, year)
    if not txns:
        warnings.append("No transactions extracted — layout may differ from known templates.")

    from normalize import parse_date

    return ParseResult(
        issuer=issuer,
        kind=kind,
        last4=last4,
        periodStart=parse_date(ps_raw, year) if ps_raw else None,
        periodEnd=parse_date(pe_raw, year) if pe_raw else None,
        transactions=[TxnOut(**t.to_dict()) for t in txns],
        warnings=warnings,
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8000)
