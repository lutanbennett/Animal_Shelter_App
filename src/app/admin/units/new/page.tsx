import Link from "@/components/Link";
import { getT } from "@/lib/i18n/get-t";
import { requirePermission } from "@/lib/permissions/require";
import { refuseFor } from "@/lib/auth/require-role";
import { canEditItemSettings } from "@/lib/permissions/item-settings";
import { CreateUnitForm } from "../CreateUnitForm";

/**
 * /admin/units/new — the create form (#fmspl t5), split off the list at /admin/units.
 * Asks reference.types, edit, as the list and its create action do.
 */
export default async function NewUnitPage() {
  const { perms } = await requirePermission("reference.types", "edit");
  if (!canEditItemSettings(perms, "diet") && !canEditItemSettings(perms, "medication")) refuseFor(perms);
  const { t } = await getT();
  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold text-foreground">{t.nav.unitsNew}</h1>
      <Link href="/admin/units" className="inline-flex min-h-11 w-fit items-center text-sm font-medium text-primary hover:underline">{t.nav.units}</Link>
      <CreateUnitForm />
    </main>
  );
}
