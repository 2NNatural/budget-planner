import { Badge } from "@/components/Badge";
import { getLedger } from "@/lib/queries";
import { formatUSD } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function LedgerPage() {
  const txns = await getLedger();
  return (
    <div>
      <div className="mb-4 flex items-baseline justify-between">
        <h1 className="text-xl font-semibold">Ledger</h1>
        <span className="text-sm text-muted-foreground">{txns.length} reconciled</span>
      </div>

      {txns.length === 0 ? (
        <div className="rounded-lg border border-border bg-white p-10 text-center text-muted-foreground">
          No reconciled transactions yet. Reconcile items in the Inbox to populate the
          ledger.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-muted/50 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Purchase (memo)</th>
                <th className="px-3 py-2">Merchant</th>
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {txns.map((t) => (
                <tr key={t.id} className="border-b border-border last:border-0">
                  <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                    {t.txDate.slice(0, 10)}
                  </td>
                  <td className="px-3 py-2 font-medium">{t.userDescription}</td>
                  <td className="px-3 py-2 text-muted-foreground">{t.rawMerchant}</td>
                  <td className="px-3 py-2">
                    {t.categoryName && <Badge>{t.categoryName}</Badge>}
                  </td>
                  <td
                    className={`whitespace-nowrap px-3 py-2 text-right tabular-nums ${
                      t.amount.startsWith("-") ? "" : "text-success"
                    }`}
                  >
                    {formatUSD(t.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
