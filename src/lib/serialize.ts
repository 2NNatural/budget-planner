// Prisma Decimal / Date aren't directly serializable to client components.
// These shapes are the plain objects we pass across the server/client boundary.

export type TxnDTO = {
  id: string;
  txDate: string; // ISO
  rawMerchant: string;
  amount: string; // signed decimal string
  txType: string;
  status: string;
  userDescription: string | null;
  categoryId: string | null;
  categoryName: string | null;
  isProbableSubscription: boolean;
  isProbableTransfer: boolean;
  accountLabel: string;
};

export type CategoryDTO = { id: string; name: string; color: string | null };
