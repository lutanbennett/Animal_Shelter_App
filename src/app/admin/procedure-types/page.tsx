import Link from "@/components/Link";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { ProcedureTypesTable } from "./ProcedureTypesTable";
import { loadProcedureTypes } from "./load";
import { MedicalSettingsLink } from "@/app/admin/medical-settings/HubLink";
import { requirePermission } from "@/lib/permissions/require";

export default async function ProcedureTypesPage() {
  await requirePermission("reference.types", "edit");
  const { t } = await getT();

  const supabase = await createClient();
  const { procedureTypes, typesError, usageError } = await loadProcedureTypes(supabase);

  const p = t.admin.procedureTypes;

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{p.title}</h1>
        <p className="text-sm text-muted">{p.subtitle}</p>
      </div>

      {typesError && (
        <p className="text-sm text-danger">
          {p.couldntLoad}: {typesError}
        </p>
      )}
      {usageError && (
        <p className="text-sm text-danger">
          {p.couldntLoadUsage}: {usageError}
        </p>
      )}

      <MedicalSettingsLink t={t} />
      <Link href="/admin/procedure-types/new" className="inline-flex min-h-11 w-fit items-center rounded border border-primary px-4 text-sm font-medium text-primary hover:bg-surface-hover">{t.nav.procedureTypesNew}</Link>
      <ProcedureTypesTable procedureTypes={procedureTypes} />
    </main>
  );
}
