"""Discover credit-card parser.

Failure-mode 4.3: Discover statements include "Cashback Bonus" summaries, an
"Interest Charge Calculation" table, and promotional/APR sections whose rows look
like money lines but are NOT transactions. We only ingest rows inside the
"Transactions" section and hard-blacklist the trap sections by header.

Payments/credits emitted POSITIVE; purchases NEGATIVE.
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

_TXN_HDR = re.compile(r"^\s*transactions\b", re.I)
_PAYMENTS_HDR = re.compile(r"payments?\s+and\s+credits", re.I)

# Trap sections: any of these flips us OUT of ingest mode.
_BLACKLIST_HDR = re.compile(
    r"(cashback\s+bonus|interest\s+charge\s+calculation|promotional|"
    r"annual\s+percentage\s+rate|\bapr\b|interest\s+charged|fees|"
    r"rewards\s+summary|account\s+summary)",
    re.I,
)

_ROW_RE = re.compile(
    r"^(?P<date>\d{1,2}/\d{1,2}(?:/\d{2,4})?)\s+(?P<desc>.+?)\s+(?P<amt>-?\$?[\d,]+\.\d{2}-?)\s*$"
)

_ST_NONE, _ST_PURCH, _ST_PAY = 0, 1, 2


def parse(lines: List[str], stmt_year: int | None) -> List[ParsedTxn]:
    out: List[ParsedTxn] = []
    state = _ST_NONE

    for line in lines:
        # Blacklist takes priority — if a trap header appears, stop ingesting.
        if _BLACKLIST_HDR.search(line):
            state = _ST_NONE
            continue
        if _PAYMENTS_HDR.search(line):
            state = _ST_PAY
            continue
        if _TXN_HDR.search(line):
            state = _ST_PURCH
            continue
        if state == _ST_NONE:
            continue

        m = _ROW_RE.match(line.strip())
        if not m:
            continue

        iso = parse_date(m.group("date"), stmt_year)
        cents = parse_cents(m.group("amt"))
        if iso is None or cents is None:
            continue

        merchant = re.sub(r"\s{2,}", " ", m.group("desc").strip())

        if state == _ST_PAY:
            signed = abs(cents)
            ml = merchant.lower()
            is_payment = any(k in ml for k in ("payment", "directpay", "autopay",
                                               "thank you", "pymt"))
            txtype = TX_PAYMENT if is_payment else TX_CREDIT
        else:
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
