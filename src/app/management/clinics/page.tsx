import { CLINIC_COLUMNS, toClinic, type ClinicOrgRow } from "@/lib/clinics/organisations";
import { allRowsResult } from "@/lib/bills/export";
import Link from "@/components/Link";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { ClinicsTable, type ClinicRow } from "./ClinicsTable";
import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import { dbErrorText } from "@/lib/db-error-text";

export default async function ClinicsAdminPage() {
  const { perms } = await requirePermission("clinics.list", "edit");
  const { t } = await getT();

  const supabase = await createClient();
  const [clinicsResult, visitsResult, doctorsResult] = await Promise.all([
    supabase.from("suppliers").select(`${CLINIC_COLUMNS}, is_favourite`).eq("is_vet", true).order("name").returns<(ClinicOrgRow & { is_favourite: boolean })[]>(),
    // One row per visit is cheap at shelter scale and avoids a view just
    // for the count that gates the delete button.
    allRowsResult<{ clinic_id: string }>((from, to) =>
      supabase
        .from("clinic_visits")
        .select("clinic_id")
        .not("clinic_id", "is", null)
        .order("id")
        .range(from, to),
    ),
    // A doctor counts at every clinic they work at (doctor_clinics, 0125; 0172 dropped the old single-clinic column).
    supabase.from("doctor_clinics").select("clinic_id").returns<{ clinic_id: string }[]>(),
  ]);

  const counts = new Map<string, number>();
  for (const row of visitsResult.data ?? []) {
    counts.set(row.clinic_id, (counts.get(row.clinic_id) ?? 0) + 1);
  }
  const doctorCounts = new Map<string, number>();
  for (const row of doctorsResult.data ?? []) {
    doctorCounts.set(row.clinic_id, (doctorCounts.get(row.clinic_id) ?? 0) + 1);
  }
  const clinics: ClinicRow[] = (clinicsResult.data ?? []).map((row) => ({
    ...toClinic(row),
    is_favourite: row.is_favourite,
    visit_count: counts.get(clinic.id) ?? 0,
    doctor_count: doctorCounts.get(clinic.id) ?? 0,
  }));

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {t.management.vets.title}
        </h1>
        <p className="text-sm text-muted">
          {t.management.vets.subtitle}{" "}
          <Link href="/clinics" className="text-primary hover:underline">
            {t.management.vets.viewHub}
          </Link>
        </p>
      </div>

      {/* No larger-screen notice: opened by Management or the 2IC on a phone (decision 2026-10-07). */}


      <>
        {clinicsResult.error && (
          <p className="text-sm text-danger">
            {t.management.vets.couldntLoad}: {await dbErrorText("management.clinics", clinicsResult.error)}
          </p>
        )}
        {visitsResult.error && (
          <p className="text-sm text-danger">
            {t.management.vets.couldntLoadVisits}: {await dbErrorText("management.clinics", visitsResult.error)}
          </p>
        )}

        <Link href="/management/clinics/new" className="inline-flex min-h-11 w-fit items-center rounded border border-primary px-4 text-sm font-medium text-primary hover:bg-surface-hover">{t.nav.clinicsNew}</Link>
        <ClinicsTable clinics={clinics} canManageDoctors={can(perms, "clinics.doctors")} canStar={can(perms, "suppliers.directory", "edit")} />
      </>
    </main>
  );
}
