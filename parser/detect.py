"""Issuer + document-type detection from extracted PDF text.

We fingerprint the issuer from stable header/footer strings rather than file names,
because users may rename files. Detection is deliberately conservative: if no
fingerprint matches we return ('unknown', None) and the caller flags the statement
instead of guessing (never silent corruption).
"""

from __future__ import annotations

import re
from typing import Optional, Tuple

WELLS_FARGO = "wells_fargo"
CHASE = "chase"
DISCOVER = "discover"
UNKNOWN = "unknown"

# Ordered fingerprints; first match wins. Lowercased substring checks.
_FINGERPRINTS = [
    (CHASE, ("chase.com", "jpmorgan chase", "chase sapphire", "chase freedom",
             "ultimate rewards")),
    (DISCOVER, ("discover.com", "discover card", "cashback bonus",
                "discover financial services")),
    (WELLS_FARGO, ("wellsfargo.com", "wells fargo", "wf.com")),
]


def detect_issuer(full_text: str) -> str:
    """Return the issuer constant, or UNKNOWN if no fingerprint matches."""
    t = full_text.lower()
    for issuer, needles in _FINGERPRINTS:
        if any(n in t for n in needles):
            return issuer
    return UNKNOWN


def detect_kind(full_text: str, issuer: str) -> str:
    """Best-effort 'credit_card' vs 'bank'. Discover/Chase cards are credit;
    Wells Fargo is treated as bank unless card markers appear."""
    t = full_text.lower()
    if issuer == DISCOVER:
        return "credit_card"
    if issuer == CHASE:
        # Chase issues both; "minimum payment due" / "credit line" => card
        if any(k in t for k in ("minimum payment due", "credit line", "available credit")):
            return "credit_card"
        return "bank" if "deposits and other credits" in t else "credit_card"
    if issuer == WELLS_FARGO:
        if any(k in t for k in ("minimum payment", "credit line", "available credit")):
            return "credit_card"
        return "bank"
    return "bank"


_PERIOD_PATTERNS = [
    # "Opening/Closing Date 04/15/24 - 05/14/24"  or  "Statement Period 04/15/2024 to 05/14/2024"
    re.compile(r"(\d{1,2}/\d{1,2}/\d{2,4})\s*(?:-|to|through|–)\s*(\d{1,2}/\d{1,2}/\d{2,4})", re.I),
]


def detect_period(full_text: str) -> Tuple[Optional[str], Optional[str]]:
    """Return (period_start_raw, period_end_raw) as raw date strings if found."""
    for pat in _PERIOD_PATTERNS:
        m = pat.search(full_text)
        if m:
            return m.group(1), m.group(2)
    return None, None


def detect_last4(full_text: str) -> Optional[str]:
    """Extract a trailing 4-digit account/card identifier if printed."""
    m = re.search(r"(?:account|card|ending in|ending)\D{0,12}(\d{4})\b", full_text, re.I)
    if m:
        return m.group(1)
    m = re.search(r"[*xX•]{2,}\s*(\d{4})\b", full_text)
    return m.group(1) if m else None


def statement_year(period_end_raw: Optional[str]) -> Optional[int]:
    """Derive the year used to complete year-less MM/DD transaction rows."""
    if not period_end_raw:
        return None
    m = re.search(r"/(\d{2,4})$", period_end_raw)
    if not m:
        return None
    y = int(m.group(1))
    return 2000 + y if y < 100 else y
