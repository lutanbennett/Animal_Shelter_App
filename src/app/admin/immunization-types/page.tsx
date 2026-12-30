import Link from "@/components/Link";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { ImmunizationTypesTable } from "./ImmunizationTypesTable";
import { LargerScreenNotice } from "@/components/LargerScreenNotice";
import { loadImmunizationTypes } from "./load";
import { MedicalSettingsLink } from "@/app/admin/medical-settings/HubLink";
import { requirePermission } from "@/lib/permissions/require";
import { loadStocktakingSwitches } from "@/lib/management/stocktaking-switches";

export default async function ImmunizationTypesPage() {
  await requirePermission("reference.types", "edit");
  const { t } = await getT();

  const supabase = await createClient();
  const switches = await loadStocktakingSwitches(supabase);
  const { immunizationTypes, error } = await loadImmunizationTypes(supabase);

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {t.admin.immunizationTypes.title}
        </h1>
        <p className="text-sm text-muted">
          {t.admin.immunizationTypes.subtitle}
        </p>
      </div>

      <LargerScreenNotice>
        {error && (
          <p className="text-sm text-danger">
            {t.admin.immunizationTypes.couldntLoad}: {error}
          </p>
        )}

        <MedicalSettingsLink t={t} />
        <Link href="/admin/immunization-types/new" className="inline-flex min-h-11 w-fit items-center rounded border border-primary px-4 text-sm font-medium text-primary hover:bg-surface-hover">{t.nav.immunizationTypesNew}</Link>
        <ImmunizationTypesTable immunizationTypes={immunizationTypes} stocktaking={switches.medical} />
      </LargerScreenNotice>
    </main>
  );
}
