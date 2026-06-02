"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AccountDTO } from "@/lib/accounts";

const ISSUERS = [
  { value: "wells_fargo", label: "Wells Fargo" },
  { value: "chase", label: "Chase" },
  { value: "discover", label: "Discover" },
];

type UploadResult = {
  inserted: number;
  skipped: number;
  transfersFlagged: number;
  subsFlagged: number;
  issuer: string;
  warnings: string[];
};

export function UploadClient({ accounts }: { accounts: AccountDTO[] }) {
  const router = useRouter();
  const [list, setList] = useState(accounts);
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UploadResult | null>(null);

  // New-account inline form
  const [showNew, setShowNew] = useState(accounts.length === 0);
  const [na, setNa] = useState({ issuer: "chase", kind: "credit_card", label: "", last4: "" });

  async function createAccount() {
    setError(null);
    const res = await fetch("/api/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(na),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      return setError(d.error || "Could not create account.");
    }
    const acc: AccountDTO = await res.json();
    setList([...list, acc]);
    setAccountId(acc.id);
    setShowNew(false);
    setNa({ issuer: "chase", kind: "credit_card", label: "", last4: "" });
  }

  async function upload() {
    setError(null);
    setResult(null);
    if (!accountId) return setError("Select or create an account first.");
    if (!file) return setError("Choose a PDF.");
    setBusy(true);
    const form = new FormData();
    form.append("file", file);
    form.append("accountId", accountId);
    const res = await fetch("/api/upload", { method: "POST", body: form });
    setBusy(false);
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return setError(d.error || "Upload failed.");
    setResult(d);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-white p-4">
        <div className="mb-2 flex items-center justify-between">
          <label className="text-sm font-medium">Account</label>
          <button
            onClick={() => setShowNew((s) => !s)}
            className="text-xs text-blue-600 hover:underline"
          >
            {showNew ? "Use existing" : "+ New account"}
          </button>
        </div>

        {showNew ? (
          <div className="grid gap-2 sm:grid-cols-2">
            <select
              value={na.issuer}
              onChange={(e) => setNa({ ...na, issuer: e.target.value })}
              className="rounded-md border border-border px-3 py-2 text-sm"
            >
              {ISSUERS.map((i) => (
                <option key={i.value} value={i.value}>{i.label}</option>
              ))}
            </select>
            <select
              value={na.kind}
              onChange={(e) => setNa({ ...na, kind: e.target.value })}
              className="rounded-md border border-border px-3 py-2 text-sm"
            >
              <option value="credit_card">Credit card</option>
              <option value="bank">Bank</option>
            </select>
            <input
              value={na.label}
              onChange={(e) => setNa({ ...na, label: e.target.value })}
              placeholder="Nickname (e.g. Chase Sapphire)"
              className="rounded-md border border-border px-3 py-2 text-sm"
            />
            <input
              value={na.last4}
              onChange={(e) => setNa({ ...na, last4: e.target.value })}
              placeholder="Last 4 (optional)"
              maxLength={4}
              className="rounded-md border border-border px-3 py-2 text-sm"
            />
            <button
              onClick={createAccount}
              className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground sm:col-span-2"
            >
              Create account
            </button>
          </div>
        ) : (
          <select
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            className="w-full rounded-md border border-border px-3 py-2 text-sm"
          >
            {list.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label} · {a.issuer}{a.last4 ? ` ····${a.last4}` : ""}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="rounded-lg border border-border bg-white p-4">
        <label className="mb-2 block text-sm font-medium">Statement PDF</label>
        <input
          type="file"
          accept="application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-2 file:text-sm"
        />
        <button
          onClick={upload}
          disabled={busy}
          className="mt-3 w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
        >
          {busy ? "Parsing…" : "Upload & parse"}
        </button>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/30 bg-red-50 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {result && (
        <div className="rounded-md border border-success/30 bg-green-50 p-3 text-sm">
          <div className="font-medium text-green-800">
            Imported {result.inserted} transaction{result.inserted === 1 ? "" : "s"} from{" "}
            {result.issuer}.
          </div>
          <ul className="mt-1 list-inside list-disc text-green-700">
            {result.skipped > 0 && <li>{result.skipped} duplicate row(s) skipped</li>}
            {result.transfersFlagged > 0 && (
              <li>{result.transfersFlagged} transfer leg(s) auto-flagged</li>
            )}
            {result.subsFlagged > 0 && (
              <li>{result.subsFlagged} probable subscription(s) flagged</li>
            )}
          </ul>
          {result.warnings?.map((w, i) => (
            <div key={i} className="mt-1 text-amber-700">⚠ {w}</div>
          ))}
          <a href="/" className="mt-2 inline-block text-blue-600 hover:underline">
            Go to Inbox →
          </a>
        </div>
      )}
    </div>
  );
}
