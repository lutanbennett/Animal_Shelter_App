import Link from "@/components/Link";
import { getT } from "@/lib/i18n/get-t";
import { requirePermission } from "@/lib/permissions/require";
import { CreateProcedureTypeForm } from "../CreateProcedureTypeForm";

/**
 * /admin/procedure-types/new — the create form (#fmspl t5), split off the list at /admin/procedure-types.
 * Asks reference.types, edit, as the list and its create action do.
 */
export default async function NewProcedureTypePage() {
  await  await requirePermission("reference.types", "edit");
  const { t } = await getT();
  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold text-foreground">{t.nav.procedureTypesNew}</h1>
      <Link href="/admin/procedure-types" className="inline-flex min-h-11 w-fit items-center text-sm font-medium text-primary hover:underline">{t.nav.procedureTypes}</Link>
      <CreateProcedureTypeForm />
    </main>
  );
}
