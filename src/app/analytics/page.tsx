import { BurnChart } from "@/components/BurnChart";
import { getAnalytics } from "@/lib/analytics";
import { formatUSD } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const a = await getAnalytics();

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Analytics</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="Total reconciled spend" value={formatUSD(-a.totalSpendCents / 100)} />
        <Stat label="Avg monthly burn" value={formatUSD(-a.avgMonthlyCents / 100)} />
        <Stat label="Subscriptions" value={String(a.subscriptions.length)} />
      </div>

      <section className="rounded-lg border border-border bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold uppercase text-muted-foreground">
          Monthly burn rate
        </h2>
        <BurnChart data={a.monthly} />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold uppercase text-muted-foreground">
            Top 3 categories
          </h2>
          {a.topCategories.length === 0 ? (
            <p className="text-sm text-muted-foreground">No data yet.</p>
          ) : (
            <ul className="space-y-2">
              {a.topCategories.map((c) => (
                <li key={c.name} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <span
                      className="inline-block h-3 w-3 rounded-full"
                      style={{ background: c.color ?? "#94a3b8" }}
                    />
                    {c.name}
                  </span>
                  <span className="tabular-nums font-medium">
                    {formatUSD(-c.spendCents / 100)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-lg border border-border bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold uppercase text-muted-foreground">
            Actionable cutbacks
          </h2>
          <ul className="list-inside list-disc space-y-2 text-sm">
            {a.suggestions.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </section>
      </div>

      <section className="rounded-lg border border-border bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold uppercase text-muted-foreground">
          Subscriptions
        </h2>
        {a.subscriptions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            None detected among reconciled transactions.
          </p>
        ) : (
          <ul className="space-y-2">
            {a.subscriptions.map((s) => (
              <li
                key={s.merchant + s.amountCents}
                className="flex items-center justify-between text-sm"
              >
                <span>{s.merchant}</span>
                <span className="tabular-nums text-muted-foreground">
                  {formatUSD(-s.amountCents / 100)} · {s.count}×
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-white p-4">
      <div className="text-xs uppercase text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}
