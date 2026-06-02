import { prisma } from "@/lib/db";
import { toCents } from "@/lib/money";

export type MonthlyBurn = { month: string; spendCents: number };
export type CategoryTotal = { name: string; color: string | null; spendCents: number };
export type Subscription = { merchant: string; amountCents: number; count: number };

export type AnalyticsData = {
  monthly: MonthlyBurn[];
  topCategories: CategoryTotal[];
  subscriptions: Subscription[];
  suggestions: string[];
  totalSpendCents: number;
  avgMonthlyCents: number;
};

// Analytics are driven ONLY by reconciled, expense-type rows (spec requirement).
// Transfers/dismissed/unreconciled never count.
export async function getAnalytics(): Promise<AnalyticsData> {
  const rows = await prisma.transaction.findMany({
    where: { status: "reconciled", txType: { in: ["purchase"] } },
    include: { category: true },
    orderBy: { txDate: "asc" },
  });

  const monthlyMap = new Map<string, number>();
  const catMap = new Map<string, CategoryTotal>();
  let totalSpend = 0;

  for (const r of rows) {
    const cents = Math.abs(toCents(r.amount.toString()));
    totalSpend += cents;

    const month = r.txDate.toISOString().slice(0, 7); // YYYY-MM
    monthlyMap.set(month, (monthlyMap.get(month) ?? 0) + cents);

    const cname = r.category?.name ?? "Uncategorized";
    const existing = catMap.get(cname) ?? {
      name: cname,
      color: r.category?.color ?? null,
      spendCents: 0,
    };
    existing.spendCents += cents;
    catMap.set(cname, existing);
  }

  const monthly = [...monthlyMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, spendCents]) => ({ month, spendCents }));

  const topCategories = [...catMap.values()]
    .sort((a, b) => b.spendCents - a.spendCents)
    .slice(0, 3);

  // Subscriptions surfaced from the flag, restricted to reconciled spend.
  const subRows = await prisma.transaction.findMany({
    where: { isProbableSubscription: true, status: "reconciled" },
    select: { rawMerchant: true, amount: true },
  });
  const subMap = new Map<string, Subscription>();
  for (const s of subRows) {
    const cents = Math.abs(toCents(s.amount.toString()));
    const key = `${s.rawMerchant}|${cents}`;
    const ex = subMap.get(key) ?? { merchant: s.rawMerchant, amountCents: cents, count: 0 };
    ex.count++;
    subMap.set(key, ex);
  }
  const subscriptions = [...subMap.values()].sort((a, b) => b.amountCents - a.amountCents);

  const avgMonthly = monthly.length ? Math.round(totalSpend / monthly.length) : 0;
  const suggestions = buildSuggestions(monthly, topCategories, subscriptions);

  return {
    monthly,
    topCategories,
    subscriptions,
    suggestions,
    totalSpendCents: totalSpend,
    avgMonthlyCents: avgMonthly,
  };
}

function buildSuggestions(
  monthly: MonthlyBurn[],
  cats: CategoryTotal[],
  subs: Subscription[],
): string[] {
  const out: string[] = [];
  const fmt = (c: number) => `$${(c / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

  if (cats[0]) {
    out.push(
      `Your heaviest category is ${cats[0].name} at ${fmt(cats[0].spendCents)}. Trimming it 15% saves ~${fmt(Math.round(cats[0].spendCents * 0.15))}.`,
    );
  }
  if (monthly.length >= 2) {
    const last = monthly[monthly.length - 1];
    const prev = monthly[monthly.length - 2];
    if (last.spendCents > prev.spendCents) {
      out.push(
        `Spending rose from ${fmt(prev.spendCents)} (${prev.month}) to ${fmt(last.spendCents)} (${last.month}) — up ${Math.round(((last.spendCents - prev.spendCents) / prev.spendCents) * 100)}%.`,
      );
    }
  }
  if (subs.length) {
    const monthlySubTotal = subs.reduce((n, s) => n + s.amountCents, 0);
    out.push(
      `You have ${subs.length} probable subscription(s) totaling ~${fmt(monthlySubTotal)}/cycle. Review for unused services.`,
    );
  }
  if (out.length === 0) out.push("Reconcile more transactions to unlock cutback insights.");
  return out;
}
