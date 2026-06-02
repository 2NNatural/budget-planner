import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { parsePdf } from "@/lib/parser-client";
import { dedupeKey, fileHash } from "@/lib/dedupe";
import { flagSubscriptions, flagTransfers } from "@/lib/flags";

const MAX_BYTES = 15 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const file = form.get("file");
  const accountId = form.get("accountId");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided." }, { status: 400 });
  }
  if (typeof accountId !== "string" || !accountId) {
    return NextResponse.json({ error: "accountId is required." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "File exceeds 15 MB limit." }, { status: 413 });
  }

  const account = await prisma.account.findUnique({ where: { id: accountId } });
  if (!account) {
    return NextResponse.json({ error: "Unknown account." }, { status: 404 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const hash = fileHash(bytes);

  // Failure-mode 4.5(a): same file blocked outright.
  const existing = await prisma.statement.findUnique({ where: { fileHash: hash } });
  if (existing) {
    return NextResponse.json(
      { error: "This exact file was already uploaded.", duplicate: true },
      { status: 409 },
    );
  }

  // Parse via the stateless Python sidecar.
  let parsed;
  try {
    parsed = await parsePdf(new Blob([bytes]), file.name);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Parse failed." },
      { status: 502 },
    );
  }

  // Sanity: issuer should match the account the user chose.
  const warnings = [...parsed.warnings];
  if (parsed.issuer !== account.issuer) {
    warnings.push(
      `Statement looks like '${parsed.issuer}' but account is '${account.issuer}'. Imported anyway — verify.`,
    );
  }

  const statement = await prisma.statement.create({
    data: {
      accountId,
      fileName: file.name,
      fileHash: hash,
      periodStart: parsed.periodStart ? new Date(parsed.periodStart) : null,
      periodEnd: parsed.periodEnd ? new Date(parsed.periodEnd) : null,
    },
  });

  // Failure-mode 4.5(b): per-row dedupe via unique dedupeKey. skipDuplicates lets
  // overlapping statements coexist without duplicating shared rows. We de-dup within
  // this batch first (a statement could list the same charge twice), then rely on the
  // unique index to skip rows already present from prior uploads.
  const seen = new Set<string>();
  const candidates = [];
  for (const t of parsed.transactions) {
    const key = dedupeKey(t.txDate, t.amount, t.rawMerchant, accountId);
    if (seen.has(key)) continue; // de-dup within this batch
    seen.add(key);
    candidates.push({
      accountId,
      statementId: statement.id,
      txDate: new Date(t.txDate),
      rawMerchant: t.rawMerchant,
      amount: t.amount,
      txType: t.txType,
      dedupeKey: key,
    });
  }

  // Exclude rows already present from prior uploads (provider-portable; no
  // reliance on createMany skipDuplicates which SQLite's client doesn't type).
  const keys = candidates.map((c) => c.dedupeKey);
  const existingRows = await prisma.transaction.findMany({
    where: { dedupeKey: { in: keys } },
    select: { dedupeKey: true },
  });
  const existingKeys = new Set(existingRows.map((r) => r.dedupeKey));
  const rows = candidates.filter((c) => !existingKeys.has(c.dedupeKey));

  const result = await prisma.transaction.createMany({ data: rows });
  const inserted = result.count;
  const skipped = parsed.transactions.length - inserted;

  // Post-ingest flagging.
  const transfersFlagged = await flagTransfers();
  const subsFlagged = await flagSubscriptions();

  return NextResponse.json({
    statementId: statement.id,
    issuer: parsed.issuer,
    inserted,
    skipped,
    transfersFlagged,
    subsFlagged,
    warnings,
  });
}
