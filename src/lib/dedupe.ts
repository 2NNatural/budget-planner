import { createHash } from "crypto";

// Must hash identically to parser/normalize.py:dedupe_key —
// sha256(date|amount|UPPER(rawMerchant)|accountId).
export function dedupeKey(
  isoDate: string,
  amount: string,
  rawMerchant: string,
  accountId: string,
): string {
  const payload = `${isoDate}|${amount}|${rawMerchant.trim().toUpperCase()}|${accountId}`;
  return createHash("sha256").update(payload, "utf8").digest("hex");
}

export function fileHash(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}
