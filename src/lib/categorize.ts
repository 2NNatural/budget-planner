// Deterministic keyword -> category suggestion engine.
// IMPORTANT (per spec): this runs on the USER'S typed memo, not the raw merchant.
// The suggestion is always overridable in the UI.

type Rule = { category: string; keywords: string[] };

const RULES: Rule[] = [
  {
    category: "Groceries",
    keywords: ["grocery", "groceries", "chicken", "rice", "beef", "veg", "produce",
      "milk", "eggs", "bulk prep", "meal prep", "costco food", "trader joe", "whole foods",
      "supermarket", "pantry"],
  },
  {
    category: "Dining",
    keywords: ["restaurant", "dinner", "lunch", "breakfast", "takeout", "take out",
      "doordash", "ubereats", "uber eats", "coffee", "cafe", "bar", "drinks", "pizza",
      "burger", "fast food", "snack"],
  },
  {
    category: "Transport",
    keywords: ["gas", "fuel", "uber", "lyft", "taxi", "parking", "transit", "metro",
      "bus", "train", "toll", "car wash", "oil change", "rideshare"],
  },
  {
    category: "Subscriptions",
    keywords: ["subscription", "netflix", "spotify", "hulu", "disney", "membership",
      "monthly plan", "annual plan", "saas", "icloud", "prime", "patreon", "substack"],
  },
  {
    category: "Utilities",
    keywords: ["electric", "electricity", "water bill", "gas bill", "internet", "wifi",
      "phone bill", "cell phone", "utility", "sewer", "trash"],
  },
  {
    category: "Health",
    keywords: ["pharmacy", "doctor", "dentist", "clinic", "gym", "fitness", "medicine",
      "prescription", "copay", "vitamins", "supplements", "therapy"],
  },
  {
    category: "Entertainment",
    keywords: ["movie", "concert", "game", "steam", "playstation", "xbox", "ticket",
      "event", "museum", "streaming", "book"],
  },
  {
    category: "Shopping",
    keywords: ["clothes", "clothing", "shoes", "amazon", "electronics", "gadget",
      "furniture", "home goods", "gift", "online order"],
  },
  {
    category: "Income",
    keywords: ["paycheck", "payroll", "salary", "deposit", "refund", "reimbursement",
      "interest earned", "dividend"],
  },
  {
    category: "Transfer",
    keywords: ["transfer", "moved money", "payment to card", "between accounts"],
  },
];

/** Suggest a category name from the user's memo. Returns null if nothing matches. */
export function suggestCategory(memo: string): string | null {
  if (!memo) return null;
  const m = memo.toLowerCase();
  let best: { category: string; hits: number } | null = null;
  for (const rule of RULES) {
    const hits = rule.keywords.reduce((n, k) => (m.includes(k) ? n + 1 : n), 0);
    if (hits > 0 && (!best || hits > best.hits)) {
      best = { category: rule.category, hits };
    }
  }
  return best?.category ?? null;
}
