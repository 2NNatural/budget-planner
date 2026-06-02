# ROADMAP — Budget Planner

The **single** source of truth for what comes next. No competing roadmaps elsewhere.
Labels: **[NEXT]** = do first · **[SOON]** = this/next session · **[LATER]** = backlog ·
**[MAYBE]** = idea, undecided.

See [CONTEXT.md](CONTEXT.md) for reasoning, [PROGRESS.md](PROGRESS.md) for what's done.

---

## [NEXT]

- **Validate parsers against a real statement.** Upload one real PDF per issuer; eyeball
  the Inbox against the paper statement. Fix per-bank regexes where rows are wrong/missing.
  Wells Fargo is the most likely to need tuning (most heuristic). Files:
  `parser/banks/wells_fargo.py`, `parser/banks/chase.py`, `parser/banks/discover.py`.
- **Decide upload depth and import.** User open question. Recommended start: **6 months**
  across all accounts (meaningful dashboards, manageable manual triage). 12 months if annual
  subscriptions matter. Dedupe makes backfilling later safe.

## [SOON]

- **Bulk-dismiss flagged transfers.** One action to clear all `isProbableTransfer` rows from
  the Inbox at once. (Offered to user; pending confirmation.) Touch: `InboxTriage.tsx`, new
  API route e.g. `POST /api/transactions/dismiss-transfers`.
- **Keyboard fast-path for the Inbox.** Shortcuts to move row-to-row, focus memo, submit
  reconcile, dismiss — to make large backlogs less tedious. (Offered; pending.) Touch:
  `InboxTriage.tsx`.
- **Add real-PDF test fixtures.** Once a real statement parses correctly, snapshot its
  extracted text as a regression fixture (redacted) per bank in `parser/tests/`.

## [LATER]

- **Edit / un-reconcile a transaction.** Currently reconcile is one-way; add the ability to
  fix a memo/category or send a row back to the Inbox.
- **Category management UI.** Add/rename/recolor categories from the app (API exists at
  `/api/categories`; no UI yet).
- **Date / category / account filters on the Ledger.** Schema indexes exist; wire up UI.
- **Statement / account management views.** List uploaded statements; delete an account and
  its rows.
- **Tune subscription thresholds** after real data (current: ≥3 occurrences, 28–32d or
  360–370d). `src/lib/flags.ts`.

## [MAYBE]

- **OCR fallback (Tesseract / ocrmypdf)** for scanned/image-only PDFs. Explicitly out of
  scope for v1.
- **More issuers** (Amex, Citi, Capital One) — add a `parser/banks/<issuer>.py` + fingerprints.
- **Export** reconciled ledger to CSV.
- **Budget targets per category** + over/under tracking on the dashboard.
- **Resolve the remaining moderate `npm audit`** (build-time postcss in Next's bundle) once
  an upstream Next release ships it without a downgrade.
