"""Chase parser: payments vs purchases must stay separate, signs must not invert."""

from banks import chase

# Mimics a flattened Chase statement: a Payments section, then a Purchases section,
# then an Interest Charged trailer that must NOT be ingested.
LINES = [
    "ACCOUNT ACTIVITY",
    "Payments and Other Credits",
    "01/05 AUTOMATIC PAYMENT - THANK YOU -1,200.00",
    "01/18 AMAZON REFUND #123 -45.30",
    "Purchases",
    "01/03 WHOLE FOODS MARKET 102.55",
    "01/09 SHELL OIL 8123 54.20",
    "01/22 NETFLIX.COM 15.49",
    "Interest Charged",
    "01/31 PURCHASE INTEREST CHARGE 12.99",
]


def parsed():
    return chase.parse(LINES, stmt_year=2024)


def test_payments_are_positive_credits():
    rows = parsed()
    pay = next(r for r in rows if "AUTOMATIC PAYMENT" in r.rawMerchant)
    assert pay.amount == "1200.00"
    assert pay.txType == "payment"

    refund = next(r for r in rows if "REFUND" in r.rawMerchant)
    assert refund.amount == "45.30"
    assert refund.txType == "credit"


def test_purchases_are_negative():
    rows = parsed()
    wf = next(r for r in rows if "WHOLE FOODS" in r.rawMerchant)
    assert wf.amount == "-102.55"
    assert wf.txType == "purchase"


def test_interest_section_excluded():
    rows = parsed()
    assert all("INTEREST CHARGE" not in r.rawMerchant for r in rows)


def test_no_sign_inversion_and_counts():
    rows = parsed()
    # 2 payments/credits + 3 purchases = 5, interest excluded.
    assert len(rows) == 5
    purchases = [r for r in rows if r.txType == "purchase"]
    assert all(r.amount.startswith("-") for r in purchases)
