"""Shared helpers: money/date parsing, issuer detection, dedupe key."""

import detect
import normalize as nz


def test_parse_cents_formats():
    assert nz.parse_cents("$1,234.56") == 123456
    assert nz.parse_cents("(45.30)") == -4530
    assert nz.parse_cents("12.99-") == -1299
    assert nz.parse_cents("-7.00") == -700
    assert nz.parse_cents("not money") is None


def test_cents_to_str():
    assert nz.cents_to_str(123456) == "1234.56"
    assert nz.cents_to_str(-4530) == "-45.30"
    assert nz.cents_to_str(5) == "0.05"


def test_parse_date_yearless():
    assert nz.parse_date("4/2", 2024) == "2024-04-02"
    assert nz.parse_date("01/05/24") == "2024-01-05"
    assert nz.parse_date("garbage", 2024) is None


def test_detect_issuer():
    assert detect.detect_issuer("Visit chase.com for details") == detect.CHASE
    assert detect.detect_issuer("Your Cashback Bonus from Discover") == detect.DISCOVER
    assert detect.detect_issuer("Wells Fargo Everyday Checking") == detect.WELLS_FARGO
    assert detect.detect_issuer("Some Other Bank") == detect.UNKNOWN


def test_detect_period_and_year():
    ps, pe = detect.detect_period("Statement Period 04/15/2024 to 05/14/2024")
    assert ps == "04/15/2024" and pe == "05/14/2024"
    assert detect.statement_year(pe) == 2024


def test_dedupe_key_stable_and_distinct():
    a = nz.dedupe_key("2024-01-03", "-102.55", "WHOLE FOODS", "acct1")
    b = nz.dedupe_key("2024-01-03", "-102.55", "whole foods", "acct1")  # case-normalized
    c = nz.dedupe_key("2024-01-03", "-102.55", "WHOLE FOODS", "acct2")
    assert a == b      # same key regardless of merchant case
    assert a != c      # different account -> different key
