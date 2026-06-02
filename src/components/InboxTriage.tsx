"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/Badge";
import { suggestCategory } from "@/lib/categorize";
import { formatUSD } from "@/lib/money";
import type { CategoryDTO, TxnDTO } from "@/lib/serialize";

export function InboxTriage({
  txns,
  categories,
}: {
  txns: TxnDTO[];
  categories: CategoryDTO[];
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(
    () => txns.find((t) => t.id === selectedId) ?? null,
    [txns, selectedId],
  );

  if (txns.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-white p-10 text-center text-muted-foreground">
        Inbox is empty. Upload a statement to import transactions.
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div className="overflow-x-auto rounded-lg border border-border bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/50 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Date</th>
              <th className="px-3 py-2">Merchant</th>
              <th className="px-3 py-2 text-right">Amount</th>
              <th className="px-3 py-2">Flags</th>
            </tr>
          </thead>
          <tbody>
            {txns.map((t) => (
              <tr
                key={t.id}
                onClick={() => setSelectedId(t.id)}
                className={`cursor-pointer border-b border-border last:border-0 hover:bg-muted/40 ${
                  selectedId === t.id ? "bg-blue-50" : ""
                }`}
              >
                <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                  {t.txDate.slice(0, 10)}
                </td>
                <td className="px-3 py-2">
                  <div className="font-medium">{t.rawMerchant}</div>
                  <div className="text-xs text-muted-foreground">{t.accountLabel}</div>
                </td>
                <td
                  className={`whitespace-nowrap px-3 py-2 text-right tabular-nums ${
                    t.amount.startsWith("-") ? "text-foreground" : "text-success"
                  }`}
                >
                  {formatUSD(t.amount)}
                </td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-1">
                    <Badge variant="type">{t.txType}</Badge>
                    {t.isProbableSubscription && (
                      <Badge variant="subscription">Probable Subscription</Badge>
                    )}
                    {t.isProbableTransfer && (
                      <Badge variant="transfer">Probable Transfer</Badge>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="lg:sticky lg:top-4 lg:self-start">
        {selected ? (
          <ReconcilePanel
            key={selected.id}
            txn={selected}
            categories={categories}
            onDone={() => {
              setSelectedId(null);
              router.refresh();
            }}
          />
        ) : (
          <div className="rounded-lg border border-border bg-white p-6 text-sm text-muted-foreground">
            Select a transaction to reconcile or dismiss.
          </div>
        )}
      </div>
    </div>
  );
}

function ReconcilePanel({
  txn,
  categories,
  onDone,
}: {
  txn: TxnDTO;
  categories: CategoryDTO[];
  onDone: () => void;
}) {
  const [memo, setMemo] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Suggestion is derived from the USER MEMO, not the merchant (per spec).
  const suggestedName = suggestCategory(memo);
  const suggested = categories.find((c) => c.name === suggestedName);
  const effectiveCategory = categoryId || suggested?.id || "";

  async function reconcile() {
    setError(null);
    if (!memo.trim()) return setError("Enter what this purchase actually was.");
    if (!effectiveCategory) return setError("Pick a category.");
    setBusy(true);
    const res = await fetch(`/api/transactions/${txn.id}/reconcile`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userDescription: memo.trim(), categoryId: effectiveCategory }),
    });
    setBusy(false);
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      return setError(d.error || "Failed to reconcile.");
    }
    onDone();
  }

  async function dismiss() {
    setBusy(true);
    const res = await fetch(`/api/transactions/${txn.id}/dismiss`, { method: "POST" });
    setBusy(false);
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      return setError(d.error || "Failed to dismiss.");
    }
    onDone();
  }

  return (
    <div className="rounded-lg border border-border bg-white p-4">
      <div className="mb-3">
        <div className="text-xs uppercase text-muted-foreground">Reconcile</div>
        <div className="mt-1 font-medium">{txn.rawMerchant}</div>
        <div className="text-sm text-muted-foreground">
          {txn.txDate.slice(0, 10)} · {formatUSD(txn.amount)} · {txn.accountLabel}
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          <Badge variant="type">{txn.txType}</Badge>
          {txn.isProbableSubscription && (
            <Badge variant="subscription">Probable Subscription</Badge>
          )}
          {txn.isProbableTransfer && <Badge variant="transfer">Probable Transfer</Badge>}
        </div>
      </div>

      {(txn.isProbableTransfer || txn.txType === "transfer") && (
        <div className="mb-3 rounded-md bg-slate-50 p-2 text-xs text-slate-600">
          Looks like a transfer between your accounts. Dismiss it to keep it out of
          spending analytics.
        </div>
      )}

      <label className="mb-1 block text-sm font-medium">What was this purchase?</label>
      <textarea
        autoFocus
        value={memo}
        onChange={(e) => setMemo(e.target.value)}
        placeholder='e.g. "Chicken and rice bulk prep"'
        rows={2}
        className="mb-3 w-full resize-none rounded-md border border-border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-200"
      />

      <label className="mb-1 block text-sm font-medium">
        Category
        {suggested && !categoryId && (
          <span className="ml-2 text-xs font-normal text-blue-600">
            suggested: {suggested.name}
          </span>
        )}
      </label>
      <select
        value={effectiveCategory}
        onChange={(e) => setCategoryId(e.target.value)}
        className="mb-3 w-full rounded-md border border-border bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-200"
      >
        <option value="">Select…</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>

      {error && <div className="mb-2 text-sm text-destructive">{error}</div>}

      <div className="flex gap-2">
        <button
          onClick={reconcile}
          disabled={busy}
          className="flex-1 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
        >
          {busy ? "Saving…" : "Reconcile"}
        </button>
        <button
          onClick={dismiss}
          disabled={busy}
          className="rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
