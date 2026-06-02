"""Wells Fargo parser: skip summary boxes, merge multi-line descriptions,
distinguish deposits (positive) from withdrawals (negative)."""

from banks import wells_fargo

LINES = [
    "Beginning balance on 4/1 2,000.00",      # summary box, above table -> ignored
    "Total deposits 3,500.00",                # summary -> ignored
    "Date Description Deposits/Credits Withdrawals/Debits Ending daily balance",
    "4/02 PAYROLL DIRECT DEP ACME CORP 3,500.00 5,500.00",
    "4/05 PURCHASE AUTHORIZED COSTCO WHSE 145.20 5,354.80",
    "      #1023 SEATTLE WA",               # continuation line of the COSTCO row
    "4/09 ONLINE TRANSFER TO CHASE CARD 600.00 4,754.80",
    "Ending balance on 4/30 4,754.80",        # trailer -> stop
    "Totals 3,500.00 745.20",                 # after table -> ignored
]


def parsed():
    return wells_fargo.parse(LINES, stmt_year=2024)


def test_summary_boxes_ignored():
    rows = parsed()
    assert all("Beginning balance" not in r.rawMerchant for r in rows)
    assert all("Total deposits" not in r.rawMerchant for r in rows)


def test_deposit_positive():
    rows = parsed()
    dep = next(r for r in rows if "PAYROLL" in r.rawMerchant)
    assert dep.amount == "3500.00"
    assert dep.txType == "credit"


def test_withdrawal_negative():
    rows = parsed()
    cost = next(r for r in rows if "COSTCO" in r.rawMerchant)
    assert cost.amount == "-145.20"
    assert cost.txType == "purchase"


def test_multiline_description_merged():
    rows = parsed()
    cost = next(r for r in rows if "COSTCO" in r.rawMerchant)
    assert "SEATTLE WA" in cost.rawMerchant


def test_trailer_stops_ingest():
    rows = parsed()
    assert all("Ending balance" not in r.rawMerchant for r in rows)
    # 3 real transactions only.
    assert len(rows) == 3
