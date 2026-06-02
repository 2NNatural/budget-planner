import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

const ISSUERS = ["wells_fargo", "chase", "discover"];

export async function GET() {
  const accounts = await prisma.account.findMany({ orderBy: { createdAt: "asc" } });
  return NextResponse.json(accounts);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body?.issuer || !ISSUERS.includes(body.issuer)) {
    return NextResponse.json({ error: "Valid issuer required." }, { status: 400 });
  }
  if (!body?.label) {
    return NextResponse.json({ error: "Label required." }, { status: 400 });
  }
  const account = await prisma.account.create({
    data: {
      issuer: body.issuer,
      kind: body.kind === "bank" ? "bank" : "credit_card",
      label: String(body.label).slice(0, 80),
      last4: body.last4 ? String(body.last4).slice(0, 4) : null,
    },
  });
  return NextResponse.json(account, { status: 201 });
}
