import Link from "@/components/Link";
import { getT } from "@/lib/i18n/get-t";
import { requirePermission } from "@/lib/permissions/require";
import { refuseFor } from "@/lib/auth/require-role";
import { canEditItemSettings } from "@/lib/permissions/item-settings";
import { CreateMedicationForm } from "../CreateMedicationForm";

/**
 * /admin/medications/new — the create form (#fmspl t5), split off the list at /admin/medications.
 * Asks reference.types, edit, as the list and its create action do.
 */
export default async function NewMedicationPage() {
  const { perms } = await requirePermission("reference.types", "edit");
  if (!canEditItemSettings(perms, "medication")) refuseFor(perms);
  const { t } = await getT();
  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold text-foreground">{t.nav.medicationsNew}</h1>
      <Link href="/admin/medications" className="inline-flex min-h-11 w-fit items-center text-sm font-medium text-primary hover:underline">{t.nav.medications}</Link>
      <CreateMedicationForm />
    </main>
  );
}
