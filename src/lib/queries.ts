import { prisma } from "@/lib/db";
import type { CategoryDTO, TxnDTO } from "@/lib/serialize";

function toDTO(t: {
  id: string;
  txDate: Date;
  rawMerchant: string;
  amount: { toString(): string };
  txType: string;
  status: string;
  userDescription: string | null;
  categoryId: string | null;
  category: { name: string } | null;
  isProbableSubscription: boolean;
  isProbableTransfer: boolean;
  account: { label: string };
}): TxnDTO {
  return {
    id: t.id,
    txDate: t.txDate.toISOString(),
    rawMerchant: t.rawMerchant,
    amount: t.amount.toString(),
    txType: t.txType,
    status: t.status,
    userDescription: t.userDescription,
    categoryId: t.categoryId,
    categoryName: t.category?.name ?? null,
    isProbableSubscription: t.isProbableSubscription,
    isProbableTransfer: t.isProbableTransfer,
    accountLabel: t.account.label,
  };
}

const include = { category: true, account: true } as const;

export async function getInbox(): Promise<TxnDTO[]> {
  const rows = await prisma.transaction.findMany({
    where: { status: "unreconciled" },
    include,
    orderBy: { txDate: "desc" },
  });
  return rows.map(toDTO);
}

export async function getLedger(): Promise<TxnDTO[]> {
  const rows = await prisma.transaction.findMany({
    where: { status: "reconciled" },
    include,
    orderBy: { txDate: "desc" },
  });
  return rows.map(toDTO);
}

export async function getCategories(): Promise<CategoryDTO[]> {
  const rows = await prisma.category.findMany({ orderBy: { name: "asc" } });
  return rows.map((c) => ({ id: c.id, name: c.name, color: c.color }));
}
