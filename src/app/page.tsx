import { InboxTriage } from "@/components/InboxTriage";
import { getCategories, getInbox } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const [txns, categories] = await Promise.all([getInbox(), getCategories()]);
  return (
    <div>
      <div className="mb-4 flex items-baseline justify-between">
        <h1 className="text-xl font-semibold">Unreconciled Inbox</h1>
        <span className="text-sm text-muted-foreground">{txns.length} pending</span>
      </div>
      <InboxTriage txns={txns} categories={categories} />
    </div>
  );
}
