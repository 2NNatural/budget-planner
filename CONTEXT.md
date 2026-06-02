# CONTEXT — Budget Planner

> **Purpose of this file:** the memory / brain dump. Read this cold at the start of any
> new session and you know everything needed to continue. Self-contained by design.
> Upload this to start the next session fresh.

---

## 1. MY EXACT INSTRUCTIONS (verbatim — do not rephrase)

These are direct directives the user gave. Quoted as stated.

### Planning / process
- The user opened in **Plan Mode** with: *"Before writing any code, you must complete the 'Plan and Specify' phase. Output your architecture document inside `<plan>` tags, detail the failure modes, and provide a step-by-step execution list. Do not proceed to implementation until I approve the plan."*
- *"Do NOT execute any code. Ask me if I approve the plan first."*
- The plan was approved before any implementation began.

### Build instructions (from the original spec)
- *"Build a local web application that accepts PDF uploads of bank and credit card statements (Wells Fargo, Chase, Discover)."*
- *"Parse the text/tables from these PDFs accurately to extract Date, Merchant, Amount, and Transaction Type."*
- *"Enforce strict manual reconciliation: Every imported expense must land in an 'Unreconciled Inbox' requiring the user to manually input the specific purchase details (the 'memo' or 'item') before it can be categorized."*
- *"Categorize transactions based on the user's manual input, NOT just the raw merchant name."*
- *"Provide a clean UI with an 'Inbox' view for pending items and a 'Ledger/Analytics' view for reconciled cash flow, actionable cutbacks, and subscriptions."*
- *"100% Local: Local SQLite database or secure JSON datastore."*
- On the schema: *"It MUST include a `status` enum ('unreconciled', 'reconciled'), a `raw_merchant` string, a `user_description` string, and a `category_id`."*
- On priorities: *"Draft a 5-step implementation plan prioritizing the parser and the Triage Inbox first."*
- On the parser stack: *"Backend/Parsing: Python backend (FastAPI/Flask) for PDF parsing OR a robust Node-native library. Justify the best approach for accurate table OCR."*
- On UI: *"UI Components: Shadcn/ui or clean Radix primitives. Min-width 320px support."*

### Documentation system instructions (this session)
- *"You are my project documentation and memory system."*
- *"Preserve my words verbatim wherever possible. Do not paraphrase, summarize, or collapse my specific instructions into generalities."*
- *"COMPLETENESS OVER BREVITY — Do not summarize. Do not group entries. Do not omit anything. If something was said, it belongs in the docs. The docs are the memory. Better to have too much in CONTEXT.md than to lose any detail."*
- *"VERBATIM PRESERVATION — When documenting my instructions, preferences, or corrections: use my exact words. If I said 'never write walls of text' — write exactly that, don't rephrase it as 'be concise'."*
- *"TONE — Write docs like a developer wrote them for another developer. Direct, specific, no filler sentences. Use headers generously — scannable is better than prose-heavy. Dates for every entry in PROGRESS.md."*
- *"README should be the front door — no deep content lives there, only orientation and links."*
- *"One single 'What's Next' section in one canonical file. No competing roadmaps."*
- *"If any of these files already exist, update them in place. Do not create duplicate files with different names."*
- Outdated/completed tasks: *"move them to a DONE log, don't delete."*

> **Note:** No tone/format/style corrections were issued during the build itself (no "keep
> it concise", "don't be formal", etc. were stated). The verbatim format/tone mandates
> above all come from the documentation-system request and govern how these docs are written.

---

## 2. PROJECT GOALS & CONTEXT (in the user's words)

**Core purpose:** *"a secure, localhost-only personal finance and budget analytics
application modeled after corporate card reconciliation workflows (e.g., Ramp)."*

**The defining idea — forced manual reconciliation:** PDF statements are parsed into an
**Unreconciled Inbox**, and **no transaction reaches the analytics ledger until a human
types what the purchase actually was and categorizes it.** Categorization is driven by the
**user's memo**, not the raw merchant string.

**Who it's for / problem solved:** the user (personal finance). Bank/card statements don't
tell you *what* a charge actually was — "WHOLE FOODS MARKET" could be groceries, a gift, or
household supplies. This app forces you to record the real purpose of every charge before it
counts, producing honest analytics and actionable cutbacks.

**Supported issuers:** Wells Fargo, Chase, Discover. **Text-based PDFs only.**

### Recurring themes the user returned to
- **Manual reconciliation is non-negotiable** — nothing auto-categorizes or auto-leaves the inbox.
- **Memo-driven categorization**, never merchant-driven.
- **100% local / localhost-only** — privacy is a hard constraint.
- **Parser accuracy on the three specific banks** — the highest-risk part of the project.
- **Never silently corrupt data** — flag/fail loudly instead of guessing.

---

## 3. TECHNICAL STACK & TOOLING

All decisions were confirmed by the user via multiple-choice during planning (every
"Recommended" option was chosen).

### Frontend / API
- **Next.js 15** (App Router, Server Components) — **`^15.5.19`** (bumped from 15.1.3 to patch security advisories)
- **React 19**
- **Tailwind CSS** `^3.4.17`
- **shadcn/ui style / Radix primitives** (Radix dialog/select/slot installed)
- **Recharts** `^2.15.0` — burn-rate chart
- **lucide-react**, **clsx**, **tailwind-merge**, **class-variance-authority**

### Database
- **SQLite** (single local file `prisma/dev.db`)
- **Prisma ORM** `^6.1.0` (generated client v6.19.3)
- Money stored as **Prisma `Decimal`**; all math done in **integer cents** in app code to avoid float drift

### Parser sidecar
- **Python** 3.11+ (developed/tested on **3.14.3**)
- **FastAPI** `0.136.3` + **uvicorn** `0.48.0` (+ `python-multipart`)
- **pdfplumber** `0.11.9` — word-coordinate extraction (chosen over Camelot)
- **pytest** `9.0.3` — parser tests
- **reportlab** `4.5.1` — dev-only, generates synthetic test PDFs
- Frozen in `parser/requirements.txt`

### Tooling / build
- **Node 24.14.0**, **npm 11.9.0** (dev machine versions)
- **tsx** — runs the Prisma seed in TypeScript
- **concurrently** `^10.0.3` — powers `npm run start:all`
- Platform: **Windows 11**, shell **PowerShell**

### Tools deliberately NOT used / avoided
- **Camelot** — skipped. Its ghostscript/OpenCV dependency stack lags on Python 3.14 and is heavy; pdfplumber's word coordinates are sufficient for these layouts.
- **`npm audit fix --force`** — intentionally NOT applied. It would downgrade Next.js to 9.3.3. The one remaining advisory is a build-time-only transitive `postcss` issue inside Next's own bundle.
- **OCR (Tesseract)** — out of scope for v1 (text-based PDFs only). Possible later add.

---

## 4. KEY DECISIONS & REASONING

### Parser: Python sidecar (not Node-native)
**Why:** word-level x/y coordinate access (pdfplumber) is what makes reliable column
isolation and per-bank sign logic possible. A Node-only text extractor would be brittle on
these specific layouts. The user chose this explicitly.

### Parser is stateless
Accepts PDF bytes → returns structured JSON. **No DB access, no outbound network.** All
persistence happens in Next.js via Prisma. Both services bind to **`127.0.0.1` only**.

### Per-bank parser modules (not one generic parser)
Each of the 5 failure modes is bank-specific; isolated modules keep sign/table rules clean
and make adding banks trivial. Issuer is auto-detected from stable text fingerprints (not
file names, since users rename files). If no fingerprint matches → **return `unknown` and
flag the statement** rather than guess.

### Transfers: auto-flag, manual dismiss
Transfers/credit-card payments land in the Inbox **pre-flagged**; the user one-click
**Dismisses** them. They never auto-leave the inbox — consistent with "every item requires
manual action."

### Categories: seeded defaults + user-editable
11 system categories seeded into SQLite (Groceries, Dining, Transport, Subscriptions,
Utilities, Shopping, Health, Entertainment, Income, Transfer, Uncategorized). User can add
more.

### Categorization engine: deterministic keyword rules on the MEMO
Keyword→category map applied to the **user's typed memo** (e.g. "chicken"/"rice" → Groceries),
NOT the merchant. Transparent, fully local, no model calls. Suggestion is pre-filled but
**always user-overridable**.

### Scope: full vertical slice
Parser + upload + Inbox triage + reconcile + Ledger + Analytics + subscription flagging —
everything in the spec, end-to-end. (User chose this over "parser + inbox first".)

### Sign convention (normalized in the parser, uniform across banks)
- **Expenses / purchases / withdrawals → NEGATIVE**
- **Income / credits / payments / deposits → POSITIVE**

### Dedupe key must hash identically on both sides
`sha256(date | amount | UPPER(rawMerchant) | accountId)` — implemented in both
`parser/normalize.py` and `src/lib/dedupe.ts`. They must stay in sync.

### `createMany` dedupe via explicit pre-filter, NOT `skipDuplicates`
Prisma's SQLite client doesn't type `skipDuplicates`. We query existing `dedupeKey`s and
filter before insert — provider-portable and type-safe.

---

## 5. THE 5 FAILURE MODES (explicit handling — core requirement)

| # | Case | Handling | Code |
|---|------|----------|------|
| 1 | **Chase** Payments vs Purchases | Separate sections parsed independently; payments POSITIVE, purchases NEGATIVE; never merged/inverted; interest section excluded. | `parser/banks/chase.py` |
| 2 | **Wells Fargo** summary boxes & multi-line desc | Table located by column-header band; summaries above it ignored; trailer stops ingest; continuation lines merged into prior row. Deposits positive, withdrawals negative. | `parser/banks/wells_fargo.py` |
| 3 | **Discover** Cashback Bonus / promo APR | Trap sections blacklisted by header fingerprint; only the Transactions / Payments sections ingested. | `parser/banks/discover.py` |
| 4 | **Transfer detection** (WF↔Chase) | Cross-account match: opposite signs, equal magnitude, within ±3 days → flag both legs `isProbableTransfer` + `txType=transfer`; stay in Inbox for one-click Dismiss. | `src/lib/flags.ts:flagTransfers` |
| 5 | **Duplicate uploads** | (a) `Statement.fileHash` unique blocks identical files; (b) `dedupeKey` unique blocks duplicate rows across overlapping statements. | `src/lib/dedupe.ts`, `src/app/api/upload/route.ts` |

**Subscription flagging (4.6):** same merchant+amount, ≥3 occurrences at ~monthly (28–32d)
or ~yearly (360–370d) intervals → `isProbableSubscription`. `src/lib/flags.ts:flagSubscriptions`.

---

## 6. ARCHITECTURE & FILE MAP

```
Browser ──> Next.js 15 (127.0.0.1:3000) ──> Prisma ──> SQLite (prisma/dev.db)
                       │
                       └─ /api/upload ──> FastAPI parser (127.0.0.1:8000)  [stateless]
```

### Parser (`parser/`)
- `main.py` — FastAPI app; `/health`, `POST /parse` (multipart PDF → JSON). 15 MB limit; validates `%PDF` header; binds 127.0.0.1.
- `extract.py` — pdfplumber → flat visual text lines (word clustering by y-coordinate).
- `detect.py` — issuer/kind/period/last4 fingerprinting.
- `normalize.py` — `ParsedTxn` dataclass, money/date parsing, sign normalization, dedupe key.
- `banks/chase.py`, `banks/discover.py`, `banks/wells_fargo.py` — per-bank parsers.
- `tests/` — `test_chase.py`, `test_discover.py`, `test_wells_fargo.py`, `test_normalize_detect.py`, `conftest.py`, `make_sample_pdf.py` (dev tool). **19 tests, all passing.**

### Web app (`src/`)
- `app/layout.tsx` — shell + nav (Inbox / Ledger / Analytics / Upload), `min-w-[320px]`.
- `app/page.tsx` — **Inbox** (server component).
- `app/ledger/page.tsx` — **Ledger** (reconciled rows).
- `app/analytics/page.tsx` — **Analytics** dashboard.
- `app/upload/page.tsx` — **Upload**.
- `app/api/upload/route.ts` — ingestion: fileHash → parse → dedupe → flag → persist.
- `app/api/accounts/route.ts`, `app/api/categories/route.ts`.
- `app/api/transactions/[id]/reconcile/route.ts` — **memo REQUIRED** (400 if empty).
- `app/api/transactions/[id]/dismiss/route.ts`.
- `components/InboxTriage.tsx` — triage table + reconcile/dismiss side panel.
- `components/UploadClient.tsx`, `components/BurnChart.tsx`, `components/Badge.tsx`.
- `lib/` — `db.ts` (Prisma singleton), `money.ts` (cents helpers), `categorize.ts` (keyword engine), `flags.ts` (transfer + subscription detection), `dedupe.ts`, `parser-client.ts`, `queries.ts`, `analytics.ts`, `accounts.ts`, `serialize.ts` (DTOs), `cn.ts`.

### Config / build
- `prisma/schema.prisma`, `prisma/seed.ts`
- `scripts/run-parser.mjs` — cross-platform venv-Python launcher for the parser.
- `next.config.mjs`, `tailwind.config.ts`, `postcss.config.mjs`, `tsconfig.json`
- `.env` — `DATABASE_URL="file:./dev.db"`, `PARSER_URL="http://127.0.0.1:8000"`

### Run commands
```powershell
npm run start:all   # boots parser + web together (concurrently)
# or:
npm run parser      # parser only (uses .venv Python)
npm run dev         # web only
```
**App is on http://127.0.0.1:3000.** Parser is on 8000 and has no homepage — hitting
`127.0.0.1:8000` directly returns 404; that is expected.

---

## 7. CORRECTIONS & BEHAVIOR UPDATES

- **No code-behavior or tone corrections were issued during the build.** The plan was
  approved as written and implemented straight through.
- **One operational correction (user-side, not a code bug):** the user pasted both run
  commands into one PowerShell prompt; uvicorn blocks, so `npm run dev` never started, and
  they hit the parser's port 8000 (404). Resolution: clarified two-terminal vs the new
  one-command `npm run start:all`; user chose to add `start:all`. README updated to note
  port 8000 has no homepage.

---

## 8. EVERYTHING ELSE (named entries)

### Open question raised but not yet answered: how many months to upload
User asked "how many months of statements should I upload?" Guidance given:
- **Subscription detection needs ≥3 occurrences** → minimum 3 months for monthly subs; 12 months to catch annual subs.
- **Burn-rate chart needs ≥2 months.**
- Recommended **6 months** to start (meaningful dashboards, manageable triage), 12 for full analytics.
- Caveat: reconciliation is fully manual, so row count matters — 12 months × 3 cards could be 600+ rows to triage by hand. Dedupe means backfilling later is safe.

### Offered but not yet built (pending user decision)
- **Bulk-dismiss flagged transfers** and/or a **keyboard fast-path** for the Inbox, to make triaging a large backlog less tedious. (See ROADMAP.)

### Validation status caveat (important)
Parsers were validated against unit-test fixtures and a **layout-faithful synthetic Chase
PDF**, **NOT real statements**. Real WF/Chase/Discover PDFs vary by template/year. First real
upload should be eyeballed against the paper statement; tune the per-bank regexes if a row
looks off.

### Dev/test artifacts cleaned
Smoke-test `dev.db` and sample PDFs were deleted; a fresh seeded DB (11 categories) was
recreated for the user. `make_sample_pdf.py` remains as a dev tool.

### User environment
- Windows 11 Home, PowerShell.
- Email: `2randomperson7@gmail.com`.
- Project root: `C:\Users\2rand\budget planner`.
