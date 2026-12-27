import Link from "@/components/Link";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import {
  ImmunizationTypesTable,
  type ImmunizationTypeRow,
} from "./ImmunizationTypesTable";
import { LargerScreenNotice } from "@/components/LargerScreenNotice";
import { requirePermission } from "@/lib/permissions/require";
import { loadStocktakingSwitches } from "@/lib/management/stocktaking-switches";

export default async function ImmunizationTypesPage() {
  await requirePermission("reference.types", "edit");
  const { t } = await getT();

  const supabase = await createClient();
  const switches = await loadStocktakingSwitches(supabase);
  // cost is numeric(12, 2); PostgREST normally sends a JSON number but can
  // send a string, so it is normalised once here.
  const { data, error } = await supabase
    .from("immunization_types")
    .select("id, name, labels, is_mandatory, interval_months, cost, stock_on_hand")
    .order("name")
    .returns<(Omit<ImmunizationTypeRow, "cost" | "stock_on_hand"> & {
      cost: number | string | null;
      stock_on_hand: number | string | null;
    })[]>();

  const immunizationTypes: ImmunizationTypeRow[] = (data ?? []).map((row) => ({
    ...row,
    cost: row.cost == null ? null : Number(row.cost),
    stock_on_hand: row.stock_on_hand == null ? null : Number(row.stock_on_hand),
  }));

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
            {t.admin.immunizationTypes.couldntLoad}: {error.message}
          </p>
        )}

        <Link href="/admin/immunization-types/new" className="inline-flex min-h-11 w-fit items-center rounded border border-primary px-4 text-sm font-medium text-primary hover:bg-surface-hover">{t.nav.immunizationTypesNew}</Link>
        <ImmunizationTypesTable immunizationTypes={immunizationTypes} stocktaking={switches.medical} />
      </LargerScreenNotice>
    </main>
  );
}
