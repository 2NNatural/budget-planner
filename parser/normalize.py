"""Shared parsing helpers: date parsing, money parsing, sign normalization, dedupe keys.

Sign convention (applied uniformly across all banks before returning to Next.js):
    expenses / purchases / withdrawals  -> NEGATIVE
    income / credits / payments / deposits -> POSITIVE

All money is handled as integer cents internally to avoid float drift, then emitted
as a fixed-2-decimal string so the JS side can construct Prisma Decimal losslessly.
"""

from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass, asdict
from datetime import date, datetime
from typing import Optional


# --- Transaction types (mirror the Prisma TxType enum) -----------------------
TX_PURCHASE = "purchase"
TX_PAYMENT = "payment"
TX_CREDIT = "credit"
TX_TRANSFER = "transfer"


@dataclass
class ParsedTxn:
    """One extracted statement line, normalized and sign-corrected."""

    txDate: str          # ISO date "YYYY-MM-DD"
    rawMerchant: str     # exact merchant/description string from the PDF
    amount: str          # signed, fixed-2-decimal string, e.g. "-42.10"
    txType: str          # one of the TX_* constants

    def to_dict(self) -> dict:
        return asdict(self)


# --- Money -------------------------------------------------------------------
_MONEY_RE = re.compile(r"^-?\$?\(?-?[\d,]+\.\d{2}\)?-?$")


def parse_cents(raw: str) -> Optional[int]:
    """Parse a money token into signed integer cents.

    Handles: $1,234.56  |  (1,234.56) -> negative (accounting parens)  |  1,234.56-
    Returns None if the token is not a money value.
    """
    if raw is None:
        return None
    s = raw.strip()
    if not _MONEY_RE.match(s):
        return None

    negative = False
    if s.startswith("(") and s.endswith(")"):
        negative = True
        s = s[1:-1]
    if s.endswith("-"):
        negative = True
        s = s[:-1]
    if s.startswith("-"):
        negative = True
        s = s[1:]
    s = s.replace("$", "").replace(",", "").strip()

    try:
        cents = int(round(float(s) * 100))
    except ValueError:
        return None
    return -cents if negative else cents


def cents_to_str(cents: int) -> str:
    """Render signed integer cents as a fixed-2-decimal string."""
    sign = "-" if cents < 0 else ""
    cents = abs(cents)
    return f"{sign}{cents // 100}.{cents % 100:02d}"


# --- Dates -------------------------------------------------------------------
def parse_date(raw: str, statement_year: Optional[int] = None) -> Optional[str]:
    """Parse common statement date formats into an ISO 'YYYY-MM-DD' string.

    Many statements print MM/DD without a year inside the transaction table;
    pass statement_year (derived from the statement period) to disambiguate.
    """
    if raw is None:
        return None
    s = raw.strip()

    # Full formats with year
    for fmt in ("%m/%d/%Y", "%m/%d/%y", "%Y-%m-%d", "%b %d, %Y", "%m-%d-%Y"):
        try:
            return datetime.strptime(s, fmt).date().isoformat()
        except ValueError:
            pass

    # Year-less MM/DD (common in Chase/Discover transaction rows)
    m = re.match(r"^(\d{1,2})[/-](\d{1,2})$", s)
    if m and statement_year is not None:
        try:
            return date(statement_year, int(m.group(1)), int(m.group(2))).isoformat()
        except ValueError:
            return None
    return None


# --- Dedupe ------------------------------------------------------------------
def dedupe_key(iso_date: str, amount_str: str, raw_merchant: str, account_id: str) -> str:
    """sha256(date|amount|rawMerchant|accountId) — failure-mode 5 guard.

    account_id is supplied by the Next.js side at persist time; the parser emits
    rows without it, so this helper is shared but called downstream. Kept here so
    both sides hash identically if needed.
    """
    payload = f"{iso_date}|{amount_str}|{raw_merchant.strip().upper()}|{account_id}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()
