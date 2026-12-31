import { CLINIC_COLUMNS, contactLine, toClinic, type ClinicOrgRow } from "@/lib/clinics/organisations";
import { allRowsResult } from "@/lib/bills/export";
import { ActionLink } from "@/components/ActionLink";
import { ACTION_ICONS } from "@/components/hub-icons";
import { can } from "@/lib/permissions/can";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { labelOr } from "@/lib/i18n/labels";
import {
  lastVisit,
  scheduleSummary,
  visitsInPeriod,
  type ClinicVisit,
} from "@/lib/clinics/stats";
import { ClinicGrid, type ClinicSummary } from "./ClinicGrid";
import { dbErrorText } from "@/lib/db-error-text";

type VisitRow = ClinicVisit & { clinic_id: string };

export default async function ClinicsPage() {
  const { t, locale } = await getT();
  const { supabase, perms } = await requirePermission("clinics.list", "read");

  // Every visit is loaded once and bucketed per clinic here — the same rows
  // the hub reads, so the numbers on the cards match the numbers inside.
  const [clinicsResult, visitsResult] = await Promise.all([
    supabase.from("suppliers").select(CLINIC_COLUMNS).eq("is_vet", true).order("name").returns<ClinicOrgRow[]>(),
    allRowsResult<VisitRow>((from, to) =>
      supabase
        .from("clinic_visits")
        .select("id, clinic_id, resident_id, appointment_date, status, reason")
        .is("archived_at", null)
        .not("clinic_id", "is", null)
        .order("id")
        .range(from, to),
    ),
  ]);

  const now = new Date();
  const byClinic = new Map<string, ClinicVisit[]>();
  for (const row of visitsResult.data ?? []) {
    const list = byClinic.get(row.clinic_id) ?? [];
    list.push(row);
    byClinic.set(row.clinic_id, list);
  }

  const clinics: ClinicSummary[] = (clinicsResult.data ?? []).map(toClinic).map((clinic) => {
    const visits = byClinic.get(clinic.id) ?? [];
    const happened = visitsInPeriod(visits, null, now);
    const schedule = scheduleSummary(visits, now);
    return {
      id: clinic.id,
      labels: clinic.labels,
      contact_info: contactLine(clinic),
      name: labelOr(clinic.labels, "name", locale, clinic.name),
      visitCount: happened.length,
      residentCount: new Set(happened.map((v) => v.resident_id)).size,
      upcomingCount: schedule.upcoming.length,
      overdueCount: schedule.overdue.length,
      lastVisit: lastVisit(visits, now)?.appointment_date ?? null,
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
