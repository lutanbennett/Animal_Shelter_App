import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";

export const dynamic = "force-dynamic";

/** A placeholder so the Repay people card has a page to open (#stexp t2). The screen is #stexp t3. */
export default async function OwedPage() {
  await requirePermission("bills.reimburse");
  const { t } = await getT();
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">{t.appHome.cards.repayPeople}</h1>
      <p>{t.repayPeople.notReady}</p>
    </main>
  );
}
