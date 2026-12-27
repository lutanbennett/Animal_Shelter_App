import Link from "@/components/Link";
import { getT } from "@/lib/i18n/get-t";
import { requirePermission } from "@/lib/permissions/require";
import { CreateBloodTestTypeForm } from "../CreateBloodTestTypeForm";

/**
 * /admin/blood-test-types/new — the create form (#fmspl t5), split off the list at /admin/blood-test-types.
 * Asks reference.types, edit, as the list and its create action do.
 */
export default async function NewBloodTestTypePage() {
  await  await requirePermission("reference.types", "edit");
  const { t } = await getT();
  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold text-foreground">{t.nav.bloodTestTypesNew}</h1>
      <Link href="/admin/blood-test-types" className="inline-flex min-h-11 w-fit items-center text-sm font-medium text-primary hover:underline">{t.nav.bloodTestTypes}</Link>
      <CreateBloodTestTypeForm />
    </main>
  );
}
