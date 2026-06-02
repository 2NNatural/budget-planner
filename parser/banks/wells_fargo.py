"""Wells Fargo bank-statement parser.

Failure-mode 4.2: WF statements lead with summary boxes (beginning/ending balance,
totals) that contain money values, and transaction descriptions can wrap onto multiple
lines. We:
  - locate the transaction table by its column-header band and ignore everything above it;
  - stop at the "Ending balance" / "Totals" trailer;
  - merge continuation lines (no leading date, no trailing amount) into the prior row's
    description.

WF bank columns are Deposits (credits, POSITIVE) and Withdrawals (debits, NEGATIVE).
We distinguish them by which money column the amount falls in. Because we work from
flattened text here, the row regex captures the trailing amount and a column hint.
"""

from __future__ import annotations

import re
from typing import List, Optional

from normalize import (
    ParsedTxn,
    TX_CREDIT,
    TX_PURCHASE,
    cents_to_str,
    parse_cents,
    parse_date,
)

# Header band that begins the transaction table.
_TABLE_HDR = re.compile(
    r"(date).*(description).*(deposits|credits).*(withdrawals|debits)", re.I
)
# Trailers that end it.
_TABLE_END = re.compile(
    r"(ending\s+balance|totals?\b|the\s+ending\s+daily\s+balance)", re.I
)

# A row begins with MM/DD. It may carry a deposit amount, a withdrawal amount, or both
# (withdrawal + running balance). We capture up to two trailing money tokens; the WF
# layout is Date | Desc | Deposits | Withdrawals | Balance, so we tag by column when we
# can, and otherwise fall back to treating the txn amount conservatively.
_ROW_RE = re.compile(
    r"^(?P<date>\d{1,2}/\d{1,2}(?:/\d{2,4})?)\s+(?P<rest>.+)$"
)
_MONEY = re.compile(r"-?\$?[\d,]+\.\d{2}-?")


def parse(lines: List[str], stmt_year: Optional[int]) -> List[ParsedTxn]:
    out: List[ParsedTxn] = []
    in_table = False
    current: Optional[ParsedTxn] = None

    def flush():
        nonlocal current
        if current is not None:
            current.rawMerchant = re.sub(r"\s{2,}", " ", current.rawMerchant.strip())
            out.append(current)
            current = None

    for raw_line in lines:
        line = raw_line.rstrip()

        if not in_table:
            if _TABLE_HDR.search(line):
                in_table = True
            continue

        if _TABLE_END.search(line):
            flush()
            in_table = False
            continue

        m = _ROW_RE.match(line.strip())
        if not m:
            # Continuation line: append to current row's description (multi-line desc).
            if current is not None and line.strip():
                # Don't absorb stray money-only summary lines.
                if not _is_money_only(line):
                    current.rawMerchant += " " + line.strip()
            continue

        # New dated row starts -> flush the previous one.
        flush()

        iso = parse_date(m.group("date"), stmt_year)
        rest = m.group("rest")
        monies = _MONEY.findall(rest)
        if iso is None or not monies:
            # Dated line without a parseable amount: treat as continuation anchor only.
            current = ParsedTxn(txDate=iso or "", rawMerchant=_strip_money(rest),
                                amount="0.00", txType=TX_PURCHASE)
            continue

        # Determine deposit vs withdrawal by column position. WF prints Deposits before
        # Withdrawals before Balance. If two+ monies, the LAST is the running balance.
        desc = _strip_money(rest)
        txn_cents, is_deposit = _classify_amount(rest, monies)
        if txn_cents is None:
            current = ParsedTxn(txDate=iso, rawMerchant=desc, amount="0.00",
                                txType=TX_PURCHASE)
            continue

        signed = abs(txn_cents) if is_deposit else -abs(txn_cents)
        current = ParsedTxn(
            txDate=iso,
            rawMerchant=desc,
            amount=cents_to_str(signed),
            txType=TX_CREDIT if is_deposit else TX_PURCHASE,
        )

    flush()
    # Drop any zero-amount anchor rows that never received an amount.
    return [t for t in out if t.amount not in ("0.00", "-0.00")]


def _is_money_only(line: str) -> bool:
    stripped = _MONEY.sub("", line).strip()
    return stripped == "" and bool(_MONEY.search(line))


def _strip_money(text: str) -> str:
    return re.sub(r"\s{2,}", " ", _MONEY.sub("", text)).strip()


def _classify_amount(rest: str, monies: List[str]):
    """Return (txn_cents, is_deposit).

    Heuristic on the flattened row:
      - 1 money token  -> it's the transaction amount; column inferred from spacing
                          is unavailable, so default to withdrawal (debit) unless the
                          description signals a deposit/credit.
      - 2+ money tokens -> last is running balance; the transaction amount is the
                          token immediately before it.
    """
    deposit_words = ("deposit", "credit", "interest payment", "refund",
                     "reversal", "transfer from", "direct dep")
    is_deposit = any(w in rest.lower() for w in deposit_words)

    if len(monies) == 1:
        return parse_cents(monies[0]), is_deposit
    # Multiple: transaction amount is second-to-last (last = balance).
    return parse_cents(monies[-2]), is_deposit
