import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// Dismiss: one-click removal of a transfer/payment from the Inbox without
// categorizing it as an expense (failure-mode 4.4). Sets status = dismissed.
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const txn = await prisma.transaction.findUnique({ where: { id } });
  if (!txn) return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
  if (txn.status !== "unreconciled") {
    return NextResponse.json({ error: "Already processed." }, { status: 409 });
  }
  const updated = await prisma.transaction.update({
    where: { id },
    data: { status: "dismissed" },
  });
  return NextResponse.json(updated);
}
