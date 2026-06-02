// Thin client for the stateless Python parser sidecar.

export type ParsedTxn = {
  txDate: string; // ISO YYYY-MM-DD
  rawMerchant: string;
  amount: string; // signed fixed-2-decimal
  txType: "purchase" | "payment" | "credit" | "transfer";
};

export type ParseResult = {
  issuer: string;
  kind: string;
  last4: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  transactions: ParsedTxn[];
  warnings: string[];
};

const PARSER_URL = process.env.PARSER_URL || "http://127.0.0.1:8000";

export async function parsePdf(file: Blob, fileName: string): Promise<ParseResult> {
  const form = new FormData();
  form.append("file", file, fileName);

  let res: Response;
  try {
    res = await fetch(`${PARSER_URL}/parse`, { method: "POST", body: form });
  } catch {
    throw new Error(
      "Parser service unreachable. Start it with: cd parser && uvicorn main:app --host 127.0.0.1 --port 8000",
    );
  }

  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.detail || `Parser returned ${res.status}`);
  }
  return (await res.json()) as ParseResult;
}
