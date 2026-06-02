import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// Reconcile: the human supplies the memo + category, moving the item to the ledger.
// Per spec, a memo is REQUIRED — nothing reaches analytics without manual input.
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const userDescription = body?.userDescription
    ? String(body.userDescription).trim()
    : "";
  const categoryId = body?.categoryId ? String(body.categoryId) : "";

  if (!userDescription) {
    return NextResponse.json(
      { error: "A purchase description (memo) is required to reconcile." },
      { status: 400 },
    );
  }
  if (!categoryId) {
    return NextResponse.json({ error: "A category is required." }, { status: 400 });
  }

  const txn = await prisma.transaction.findUnique({ where: { id } });
  if (!txn) return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
  if (txn.status !== "unreconciled") {
    return NextResponse.json({ error: "Already processed." }, { status: 409 });
  }
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category) return NextResponse.json({ error: "Unknown category." }, { status: 404 });

  const updated = await prisma.transaction.update({
    where: { id },
    data: {
      userDescription,
      categoryId,
      status: "reconciled",
      reconciledAt: new Date(),
    },
  });
  return NextResponse.json(updated);
}
