// Money helpers. Amounts arrive from the parser as fixed-2-decimal strings and are
// stored as Prisma Decimal. For display/aggregation we work in integer cents.

export function toCents(amount: string | number): number {
  const n = typeof amount === "number" ? amount : parseFloat(amount);
  return Math.round(n * 100);
}

export function centsToString(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const a = Math.abs(cents);
  return `${sign}${Math.floor(a / 100)}.${String(a % 100).padStart(2, "0")}`;
}

export function formatUSD(amount: string | number): string {
  const cents = toCents(amount);
  const sign = cents < 0 ? "-" : "";
  const a = Math.abs(cents);
  const dollars = Math.floor(a / 100).toLocaleString("en-US");
  return `${sign}$${dollars}.${String(a % 100).padStart(2, "0")}`;
}
