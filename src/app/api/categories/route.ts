import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const categories = await prisma.category.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json(categories);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const name = body?.name ? String(body.name).trim().slice(0, 40) : "";
  if (!name) return NextResponse.json({ error: "Name required." }, { status: 400 });
  const existing = await prisma.category.findUnique({ where: { name } });
  if (existing) return NextResponse.json(existing);
  const cat = await prisma.category.create({
    data: { name, color: body.color || "#94a3b8", isSystem: false },
  });
  return NextResponse.json(cat, { status: 201 });
}
