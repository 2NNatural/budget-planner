"""Discover parser: must ignore Cashback Bonus / APR / interest trap sections."""

from banks import discover

LINES = [
    "Account Summary",
    "Previous Balance 500.00",          # trap: summary money, must be ignored
    "Payments and Credits",
    "02/02 DIRECTPAY FULL BALANCE -500.00",
    "Transactions",
    "02/04 TRADER JOES #455 63.18",
    "02/11 SPOTIFY USA 10.99",
    "02/15 UDEMY ONLINE COURSE 19.99",
    "Cashback Bonus",                   # trap section begins
    "02/28 5% CALENDAR BONUS 12.50",    # must be ignored
    "Interest Charge Calculation",
    "Purchases APR 24.99% 0.00",        # must be ignored
]


def parsed():
    return discover.parse(LINES, stmt_year=2024)


def test_cashback_and_apr_excluded():
    rows = parsed()
    assert all("CASHBACK" not in r.rawMerchant.upper() for r in rows)
    assert all("CALENDAR BONUS" not in r.rawMerchant.upper() for r in rows)
    assert all("APR" not in r.rawMerchant.upper() for r in rows)


def test_summary_balance_not_ingested():
    rows = parsed()
    assert all("PREVIOUS BALANCE" not in r.rawMerchant.upper() for r in rows)


def test_payment_positive_purchases_negative():
    rows = parsed()
    pay = next(r for r in rows if "DIRECTPAY" in r.rawMerchant)
    assert pay.amount == "500.00" and pay.txType == "payment"

    tj = next(r for r in rows if "TRADER JOES" in r.rawMerchant)
    assert tj.amount == "-63.18" and tj.txType == "purchase"


def test_counts():
    rows = parsed()
    # 1 payment + 3 transactions = 4, traps excluded.
    assert len(rows) == 4
