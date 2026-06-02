// Transfer detection (4.4) and subscription flagging (4.6), run after persist.

import { prisma } from "@/lib/db";
import { toCents } from "@/lib/money";

const DAY = 24 * 60 * 60 * 1000;

/**
 * Failure-mode 4.4 — Transfer detection.
 * A debit on one account paired with a credit of equal magnitude on a DIFFERENT
 * account within ±3 days is auto-flagged as a transfer (both legs). Items stay in
 * the Inbox pre-flagged; the user dismisses them manually.
 */
export async function flagTransfers(): Promise<number> {
  const txns = await prisma.transaction.findMany({
    where: { status: "unreconciled" },
    select: { id: true, accountId: true, amount: true, txDate: true, isProbableTransfer: true },
  });

  let flagged = 0;
  for (let i = 0; i < txns.length; i++) {
    for (let j = i + 1; j < txns.length; j++) {
      const a = txns[i];
      const b = txns[j];
      if (a.accountId === b.accountId) continue;
      const ca = toCents(a.amount.toString());
      const cb = toCents(b.amount.toString());
      // Opposite signs, equal magnitude.
      if (ca !== -cb || ca === 0) continue;
      const dt = Math.abs(a.txDate.getTime() - b.txDate.getTime());
      if (dt > 3 * DAY) continue;

      for (const t of [a, b]) {
        if (!t.isProbableTransfer) {
          await prisma.transaction.update({
            where: { id: t.id },
            data: { isProbableTransfer: true, txType: "transfer" },
          });
          flagged++;
        }
      }
    }
  }
  return flagged;
}

/**
 * Failure-mode 4.6 — Subscription flagging.
 * Same merchant + ~same amount recurring at ~monthly (28-32d) or ~yearly (360-370d)
 * intervals with >=2 prior occurrences -> flag as probable subscription.
 */
export async function flagSubscriptions(): Promise<number> {
  const txns = await prisma.transaction.findMany({
    where: { txType: "purchase" },
    select: { id: true, rawMerchant: true, amount: true, txDate: true, isProbableSubscription: true },
    orderBy: { txDate: "asc" },
  });

  // Group by (merchant, amount-in-cents).
  const groups = new Map<string, { id: string; date: Date; flagged: boolean }[]>();
  for (const t of txns) {
    const key = `${t.rawMerchant.trim().toUpperCase()}|${toCents(t.amount.toString())}`;
    const arr = groups.get(key) ?? [];
    arr.push({ id: t.id, date: t.txDate, flagged: t.isProbableSubscription });
    groups.set(key, arr);
  }

  let flagged = 0;
  for (const arr of groups.values()) {
    if (arr.length < 3) continue; // need >=3 occurrences (>=2 prior intervals)
    arr.sort((x, y) => x.date.getTime() - y.date.getTime());
    let recurring = 0;
    for (let k = 1; k < arr.length; k++) {
      const days = (arr[k].date.getTime() - arr[k - 1].date.getTime()) / DAY;
      if ((days >= 28 && days <= 32) || (days >= 360 && days <= 370)) recurring++;
    }
    if (recurring >= 2) {
      for (const t of arr) {
        if (!t.flagged) {
          await prisma.transaction.update({
            where: { id: t.id },
            data: { isProbableSubscription: true },
          });
          flagged++;
        }
      }
    }
  }
  return flagged;
}
