import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// System categories (failure-safe defaults). User can add/rename later.
const SYSTEM_CATEGORIES: { name: string; color: string }[] = [
  { name: "Groceries", color: "#16a34a" },
  { name: "Dining", color: "#f59e0b" },
  { name: "Transport", color: "#3b82f6" },
  { name: "Subscriptions", color: "#8b5cf6" },
  { name: "Utilities", color: "#06b6d4" },
  { name: "Shopping", color: "#ec4899" },
  { name: "Health", color: "#ef4444" },
  { name: "Entertainment", color: "#a855f7" },
  { name: "Income", color: "#10b981" },
  { name: "Transfer", color: "#64748b" },
  { name: "Uncategorized", color: "#94a3b8" },
];

async function main() {
  for (const c of SYSTEM_CATEGORIES) {
    await prisma.category.upsert({
      where: { name: c.name },
      update: { color: c.color, isSystem: true },
      create: { name: c.name, color: c.color, isSystem: true },
    });
  }
  console.log(`Seeded ${SYSTEM_CATEGORIES.length} system categories.`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
