"""Generate a synthetic Chase-style statement PDF for end-to-end smoke testing.

This is NOT a real statement — it's a layout-faithful stand-in so we can exercise the
full pdfplumber extraction path. Run: python tests/make_sample_pdf.py out.pdf
"""

import sys

from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

LINES = [
    "Chase Sapphire Preferred                         www.chase.com",
    "Statement Period 01/01/2024 to 01/31/2024",
    "Account ending in 4242",
    "",
    "ACCOUNT SUMMARY",
    "Previous Balance        500.00",
    "Minimum Payment Due      35.00",
    "",
    "Payments and Other Credits",
    "01/05 AUTOMATIC PAYMENT - THANK YOU      -1,200.00",
    "01/18 AMAZON REFUND #123                    -45.30",
    "",
    "Purchases",
    "01/03 WHOLE FOODS MARKET                    102.55",
    "01/09 SHELL OIL 8123                         54.20",
    "01/22 NETFLIX.COM                            15.49",
    "",
    "Interest Charged",
    "01/31 PURCHASE INTEREST CHARGE               12.99",
]


def build(path: str):
    c = canvas.Canvas(path, pagesize=letter)
    c.setFont("Helvetica", 10)
    y = 740
    for line in LINES:
        c.drawString(54, y, line)
        y -= 16
    c.showPage()
    c.save()


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "sample_chase.pdf"
    build(out)
    print(f"wrote {out}")
