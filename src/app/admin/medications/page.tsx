import { MedicinesFoodLink } from "@/app/medicines-food/HubLink";
import Link from "@/components/Link";
import { ActionLink } from "@/components/ActionLink";
import { Boxes } from "lucide-react";
import { getT } from "@/lib/i18n/get-t";
import { LargerScreenNotice } from "@/components/LargerScreenNotice";
import { UnitsPanel } from "@/components/UnitsPanel";
import { doseUnitLabel } from "@/lib/i18n/enum-labels";
import { loadConversions } from "@/lib/units-server";
import { refuseFor } from "@/lib/auth/require-role";
import { canEditItemSettings } from "@/lib/permissions/item-settings";
import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import { MedicationsTable, type MedicationDefinitionRow } from "./MedicationsTable";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * Settings → Medications: the medication list as the prescription form's
 * picker offers it — name, dose unit, merging duplicates and the units each
 * is bought and counted in. Split from Management on 2026-10-08
 * (docs/decisions/2026-10-07-management-settings-split.md); the stock half,
 * with prices, counts, labels and the forecast, is /management/medications.
 *
 * Admin only (item-settings.ts). The Director's, at her desk: the
 * desktop-only notice stands.
 */
export default async function MedicationSettingsPage() {
  const { supabase, perms } = await requirePermission("reference.types", "edit");
  if (!canEditItemSettings(perms, "medication")) refuseFor(perms);
  const { t } = await getT();

  const [medicationsResult, conversions] = await Promise.all([
    supabase
      .from("medication")
      // The counts gate the delete buttons; the database counts them, so no prescription row is sent.
      .select("id, name, labels, dose_unit, strength_value, strength_unit, prescriptions(count)")
      .order("name")
      .returns<(Omit<MedicationDefinitionRow, "prescription_count"> & { prescriptions: { count: number }[] })[]>(),
    loadConversions(supabase, "medication"),
  ]);

  const medications: MedicationDefinitionRow[] = (medicationsResult.data ?? []).map(({ prescriptions, ...row }) => ({
    ...row,
    prescription_count: prescriptions[0]?.count ?? 0,
  }));

  const m = t.management.medications;
  const s = t.admin.medications;

  return (
    <main className="flex flex-1 flex-col gap-8 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{s.title}</h1>
        <p className="text-sm text-muted">{s.subtitle}</p>
        {/*
          The cupboard order (0161) is set on the stock half, under Cupboard order, not here
          (docs/decisions/2026-10-08-cupboard-order-on-the-stock-half.md).
        */}
        <div className="mt-3 flex flex-wrap gap-2">
          <MedicinesFoodLink perms={perms} t={t} />
          {can(perms, "stock.medications", "read") && (
            <ActionLink href="/management/medications" label={s.stockLink} icon={Boxes} iconOnlyOnMobile={false} />
          )}
        </div>
      </div>

      <LargerScreenNotice>
        {medicationsResult.error && (
          <p className="text-sm text-danger">
            {m.couldntLoad}: {await dbErrorText("admin.medications", medicationsResult.error)}
          </p>
        )}

        <section className="flex flex-col gap-4">
          <Link href="/admin/medications/new" className="inline-flex min-h-11 w-fit items-center rounded border border-primary px-4 text-sm font-medium text-primary hover:bg-surface-hover">{t.nav.medicationsNew}</Link>
          <MedicationsTable medications={medications} />
        </section>

        {conversions.error && (
          <p className="text-sm text-danger">
            {t.units.title}: {conversions.error}
          </p>
        )}
        <UnitsPanel
          kind="medication"
          mode="conversions"
          items={medications.map((medication) => ({
            id: medication.id,
            name: medication.name,
            baseUnit: doseUnitLabel(t, medication.dose_unit),
            conversions: conversions.data[medication.id] ?? [],
            costPerBase: null,
          }))}
        />
      </LargerScreenNotice>
    </main>
  );
}
