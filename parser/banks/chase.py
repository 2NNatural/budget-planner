"""Chase credit-card parser.

Failure-mode 4.1: Chase statements print SEPARATE sections for "Payments and Other
Credits" and "Purchases". We parse each section independently and never merge them.
Payments/credits are emitted POSITIVE; purchases NEGATIVE. We never infer a sign from
the table we happen to be in by accident — section boundaries are explicit.

Input is a list of text lines (one per visual row), already extracted upstream. This
keeps the section/sign logic unit-testable with plain-text fixtures.
"""

from __future__ import annotations

import re
from typing import List

from normalize import (
    ParsedTxn,
    TX_CREDIT,
    TX_PAYMENT,
    TX_PURCHASE,
    cents_to_str,
    parse_cents,
    parse_date,
)

# Section headers that switch parsing state.
_PAYMENTS_HDR = re.compile(r"payments?\s+and\s+other\s+credits", re.I)
_PURCHASES_HDR = re.compile(r"^\s*purchases?\b", re.I)
# Sections we must stop ingesting at.
_STOP_HDR = re.compile(
    r"(interest\s+charged|fees\s+charged|totals?\s+year-to-date|"
    r"important\s+(information|messages)|account\s+summary)",
    re.I,
)

# A transaction row: leading MM/DD, a description, then a trailing money amount.
_ROW_RE = re.compile(
    r"^(?P<date>\d{1,2}/\d{1,2})\s+(?P<desc>.+?)\s+(?P<amt>-?\$?[\d,]+\.\d{2}-?)\s*$"
)

_SECTION_NONE = 0
_SECTION_PAYMENTS = 1
_SECTION_PURCHASES = 2


def parse(lines: List[str], stmt_year: int | None) -> List[ParsedTxn]:
    out: List[ParsedTxn] = []
    section = _SECTION_NONE

    for line in lines:
        if _PAYMENTS_HDR.search(line):
            section = _SECTION_PAYMENTS
            continue
        if _PURCHASES_HDR.search(line):
            section = _SECTION_PURCHASES
            continue
        if _STOP_HDR.search(line):
            section = _SECTION_NONE
            continue
        if section == _SECTION_NONE:
            continue

        m = _ROW_RE.match(line.strip())
        if not m:
            continue

        iso = parse_date(m.group("date"), stmt_year)
        cents = parse_cents(m.group("amt"))
        if iso is None or cents is None:
            continue

        merchant = re.sub(r"\s{2,}", " ", m.group("desc").strip())

        if section == _SECTION_PAYMENTS:
            # Payments/credits are positive regardless of how Chase prints the sign.
            signed = abs(cents)
            # A "PAYMENT" to the card vs a merchant credit/refund.
            ml = merchant.lower()
            is_payment = any(k in ml for k in ("payment", "autopay", "thank you", "pymt"))
            txtype = TX_PAYMENT if is_payment else TX_CREDIT
        else:  # purchases
            signed = -abs(cents)
            txtype = TX_PURCHASE

        out.append(
            ParsedTxn(
                txDate=iso,
                rawMerchant=merchant,
                amount=cents_to_str(signed),
                txType=txtype,
            )
        )
    return out
