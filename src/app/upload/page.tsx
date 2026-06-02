import { getAccountsServer } from "@/lib/accounts";
import { UploadClient } from "@/components/UploadClient";

export const dynamic = "force-dynamic";

export default async function UploadPage() {
  const accounts = await getAccountsServer();
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-xl font-semibold">Upload Statement</h1>
      <UploadClient accounts={accounts} />
    </div>
  );
}
