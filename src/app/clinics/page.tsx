import { CLINIC_COLUMNS, contactLine, toClinic, type ClinicOrgRow } from "@/lib/clinics/organisations";
import { ActionLink } from "@/components/ActionLink";
import { ACTION_ICONS } from "@/components/hub-icons";
import { can } from "@/lib/permissions/can";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { labelOr } from "@/lib/i18n/labels";
import { ClinicGrid, type ClinicSummary } from "./ClinicGrid";
import { dbErrorText } from "@/lib/db-error-text";

/** One row per clinic from public.clinic_visit_counts (0690): the rules of src/lib/clinics/stats.ts, counted in SQL. */
type CountRow = {
  clinic_id: string;
  visit_count: number;
  resident_count: number;
  upcoming_count: number;
  overdue_count: number;
  last_visit: string | null;
};

export default async function ClinicsPage() {
  const { t, locale } = await getT();
  const { supabase, perms } = await requirePermission("clinics.list", "read");

  // Counted per clinic in the database (0690, #pgfx5 t4) instead of loading every
  // visit ever recorded; the view applies the hub's rules, so the numbers still match.
  const [clinicsResult, visitsResult] = await Promise.all([
    supabase.from("suppliers").select(CLINIC_COLUMNS).eq("is_vet", true).order("name").returns<ClinicOrgRow[]>(),
    supabase
      .from("clinic_visit_counts")
      .select("clinic_id, visit_count, resident_count, upcoming_count, overdue_count, last_visit")
      .returns<CountRow[]>(),
  ]);

  const byClinic = new Map<string, CountRow>();
  for (const row of visitsResult.data ?? []) byClinic.set(row.clinic_id, row);

  const clinics: ClinicSummary[] = (clinicsResult.data ?? []).map(toClinic).map((clinic) => {
    const counts = byClinic.get(clinic.id);
    return {
      id: clinic.id,
      labels: clinic.labels,
      contact_info: contactLine(clinic),
      name: labelOr(clinic.labels, "name", locale, clinic.name),
      visitCount: counts?.visit_count ?? 0,
      residentCount: counts?.resident_count ?? 0,
      upcomingCount: counts?.upcoming_count ?? 0,
      overdueCount: counts?.overdue_count ?? 0,
      lastVisit: counts?.last_visit ?? null,
    };
  });

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            {t.vets.pageTitle}
          </h1>
          <p className="text-sm text-muted">{t.vets.pageSubtitle}</p>
        </div>
        {can(perms, "clinics.list") && (
          <ActionLink href="/management/clinics" label={t.vets.manageInAdmin} icon={ACTION_ICONS.manage} iconOnlyOnMobile={false} />
        )}
      </div>

      {clinicsResult.error && (
        <p className="text-sm text-danger">
          {t.vets.couldntLoadVets}: {await dbErrorText("clinics", clinicsResult.error)}
        </p>
      )}
      {visitsResult.error && (
        <p className="text-sm text-danger">
          {t.vets.couldntLoadVisits}: {await dbErrorText("clinics", visitsResult.error)}
        </p>
      )}

      <ClinicGrid clinics={clinics} />
    </main>
  );
}
