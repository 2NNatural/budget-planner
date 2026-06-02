import { prisma } from "@/lib/db";

export type AccountDTO = {
  id: string;
  issuer: string;
  kind: string;
  label: string;
  last4: string | null;
};

export async function getAccountsServer(): Promise<AccountDTO[]> {
  const rows = await prisma.account.findMany({ orderBy: { createdAt: "asc" } });
  return rows.map((a) => ({
    id: a.id,
    issuer: a.issuer,
    kind: a.kind,
    label: a.label,
    last4: a.last4,
  }));
}
