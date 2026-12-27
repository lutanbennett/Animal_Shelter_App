import Link from "@/components/Link";
import { getT } from "@/lib/i18n/get-t";
import { requirePermission } from "@/lib/permissions/require";
import { CreateClinicForm } from "../CreateClinicForm";

/**
 * /management/clinics/new — add a clinic (#fmspl t5), split off the list at /management/clinics.
 * Asks clinics.list, edit, as the list and createClinic (clinics/actions.ts) do.
 */
export default async function NewClinicPage() {
  await requirePermission("clinics.list", "edit");
  const { t } = await getT();
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold text-foreground">{t.nav.clinicsNew}</h1>
      <Link href="/management/clinics" className="inline-flex min-h-11 w-fit items-center text-sm font-medium text-primary hover:underline">{t.management.vets.title}</Link>
      <CreateClinicForm />
    </main>
  );
}
