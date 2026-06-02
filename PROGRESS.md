# PROGRESS — Budget Planner

Changelog + current feature status. Newest session on top. See [CONTEXT.md](CONTEXT.md)
for full reasoning, [ROADMAP.md](ROADMAP.md) for what's next.

---

## Feature status (current)

| Feature | Status |
|---|---|
| Python parser sidecar (FastAPI + pdfplumber) | ✅ Done |
| Issuer auto-detection (WF / Chase / Discover) | ✅ Done |
| Per-bank parsers w/ all 5 failure modes | ✅ Done |
| Parser unit tests (19, passing) | ✅ Done |
| Prisma + SQLite schema + seed (11 categories) | ✅ Done |
| Upload + ingestion pipeline (`/api/upload`) | ✅ Done |
| File-hash + row-level dedupe | ✅ Done |
| Transfer auto-flagging | ✅ Done |
| Subscription flagging | ✅ Done |
| Triage Inbox UI (reconcile + dismiss) | ✅ Done |
| Memo-required reconcile guard | ✅ Done |
| Keyword categorization engine (memo-driven) | ✅ Done |
| Ledger view (reconciled only) | ✅ Done |
| Analytics dashboard (burn rate, top-3, subs, cutbacks) | ✅ Done |
| One-command launcher (`npm run start:all`) | ✅ Done |
| Validation against **real** bank statements | ⚠️ Not done — only synthetic/fixture PDFs |
| OCR for scanned PDFs | ❌ Out of scope (v1) |

---

## 2026-06-01 — Initial build (Plan → full vertical slice)

### Planning
- Completed Plan Mode "Plan and Specify" phase; plan approved by user before any code.
- All stack decisions confirmed via multiple-choice (every Recommended option chosen):
  Python sidecar, per-bank modules, auto-flag/manual-dismiss transfers, full vertical slice,
  Next.js 15 App Router, seeded+editable categories, keyword categorization engine.

### Step 1 — Parser sidecar ✅
- `parser/normalize.py` — `ParsedTxn` dataclass; money parsing (`$`, accounting parens `()`, trailing `-`); date parsing incl. year-less MM/DD; sign normalization; `dedupe_key`.
- `parser/detect.py` — issuer fingerprints, kind (bank/credit_card), statement period, last4, statement year.
- `parser/extract.py` — pdfplumber word clustering into flat visual lines.
- `parser/banks/chase.py`, `discover.py`, `wells_fargo.py` — per-bank logic for all failure modes.
- `parser/main.py` — FastAPI `/health` + `POST /parse`; 15 MB cap; `%PDF` header check; binds `127.0.0.1`.
- **19 pytest tests written and passing**, one suite per bank + shared helpers.
- **Decision:** dropped Camelot (heavy/lags on Python 3.14); pdfplumber word coordinates sufficient.
- **Fix during build:** payment-vs-credit tagging in payments section — added markers (`directpay`, `autopay`, `thank you`, `pymt`) so balance payments tag as `payment`, merchant refunds as `credit`.

### Step 2 — DB + ingestion ✅
- `prisma/schema.prisma` — `TxStatus` (unreconciled/reconciled/dismissed), `TxType` (purchase/payment/credit/transfer), Account / Category / Statement / Transaction. Required fields present: `rawMerchant`, `userDescription`, `categoryId`, `status`. Unique `dedupeKey` and `Statement.fileHash`.
- `prisma/seed.ts` — 11 system categories.
- `src/lib/dedupe.ts` — `dedupeKey` (hashes identically to Python side) + `fileHash`.
- `src/lib/flags.ts` — `flagTransfers` (±3 days, equal magnitude, cross-account) + `flagSubscriptions` (≥3 occurrences, monthly/yearly intervals).
- `src/app/api/upload/route.ts` — fileHash dup-block → parse → batch + cross-upload dedupe → flag → persist.
- **Fix during build:** replaced `createMany({ skipDuplicates })` (untyped for SQLite client) with explicit pre-filter querying existing `dedupeKey`s — provider-portable + type-safe.

### Step 3 — Triage Inbox UI ✅
- `src/components/InboxTriage.tsx` — table + side-panel reconcile flow; memo textarea; memo-driven category suggestion (overridable); Reconcile + Dismiss buttons; transfer hint banner.
- `src/app/api/transactions/[id]/reconcile/route.ts` — **memo + category required** (400 otherwise).
- `src/app/api/transactions/[id]/dismiss/route.ts` — sets `dismissed`.
- `src/lib/categorize.ts` — keyword→category engine on the memo.
- `src/components/UploadClient.tsx` + `src/app/upload/page.tsx` — drag/select PDF, account create/select, result summary w/ warnings.

### Step 4 — Ledger + Analytics ✅
- `src/app/ledger/page.tsx` — reconciled rows w/ memo + category.
- `src/lib/analytics.ts` — reconciled-purchase-only: monthly burn, top-3 categories, subscriptions, rule-based cutback suggestions.
- `src/components/BurnChart.tsx` — Recharts line chart.
- `src/app/analytics/page.tsx` — stat cards + chart + top-3 + cutbacks + subscriptions.

### Step 5 — Hardening, smoke test, docs ✅
- Both services bind `127.0.0.1`; 15 MB upload cap; `%PDF` validation; memo guard.
- `npx tsc --noEmit` clean; `npm run build` succeeds (6 routes).
- **End-to-end smoke test passed against live services:**
  - Synthetic Chase PDF → 5 rows, signs correct, interest excluded, issuer/period/last4 detected.
  - Same file re-uploaded → **409** (file-hash block).
  - Overlapping different file → **inserted 1, skipped 2** (row dedupe).
  - Reconcile without memo → **400**; with memo "Chicken and rice bulk prep" → reconciled as Groceries (suggested).
  - Dismiss payment → `dismissed`.
  - Analytics counted **only** the one reconciled $102.55 (dismissed + unreconciled excluded).
- `README.md` written.
- Cleaned smoke-test DB + sample PDFs; recreated fresh seeded DB.

### Security note (handled, not a bug)
- Bumped Next.js `15.1.3` → `^15.5.19` to clear critical advisories (down to 2 → 1 moderate).
- Did **not** run `npm audit fix --force` (would downgrade Next to 9.3.3). Remaining advisory is build-time-only transitive `postcss` inside Next's bundle.

---

## 2026-06-01 (later) — Convenience launcher

- Added `concurrently` dev dep.
- `scripts/run-parser.mjs` — cross-platform venv-Python launcher (Windows `Scripts` / POSIX `bin`); clear error if venv missing.
- `package.json` scripts: `parser`, `start:all`.
- **Verified:** `npm run start:all` boots both services (parser 200, web 200 after first compile).
- README "Run" section updated; noted port 8000 has no homepage (404 expected).

---

## Known issues / risks (discovered, not fixed)

- **Parsers unvalidated against real statements.** Only synthetic Chase + fixture text tested. Real WF/Chase/Discover PDFs vary by template/year — eyeball first real upload; tune per-bank regexes as needed.
- **WF parser** is the least battle-tested (most heuristic: deposit/withdrawal column inference from flattened text). Highest chance of needing tuning on real data.
- **1 moderate `npm audit`** finding remains (build-time-only postcss in Next's bundle) — intentionally not "fixed" to avoid downgrading Next.
- **No bulk Inbox actions yet** — large backlogs (e.g. 12 months × 3 cards = 600+ rows) are tedious to triage one-by-one. (Offered; see ROADMAP.)
