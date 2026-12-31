import { labelOr } from "@/lib/i18n/labels";
import { clinicLabels, type EmbeddedClinic } from "@/lib/clinics/organisations";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { BackLink } from "@/components/BackLink";
import { AddDoctorForm } from "./AddDoctorForm";
import { DoctorsTable, type DoctorRow, type ElsewhereDoctor } from "./DoctorsTable";
import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import { dbErrorText } from "@/lib/db-error-text";

type PersonRow = {
  id: string;
  name: string;
  user_id: string | null;
  doctor_clinics: { clinic_id: string; active: boolean; clinics: { name: string } | null }[];
};

/**
 * One clinic's doctors (doctors, 0102; the clinics a doctor works at are
 * doctor_clinics, 0125). The list fills itself from the names typed on
 * visits; this page is where it is seen and corrected — renamed, merged,
 * marked as left, or a doctor from another clinic added as working here too.
 * Management and admin only: every booking role may write the table under
 * RLS (a visit can add a name), but a rename or merge rewrites past visits,
 * so it is a manager's correction.
 */
export default async function ClinicDoctorsPage(
  props: PageProps<"/management/clinics/[id]/doctors">,
) {
  const { perms } = await requirePermission("clinics.doctors");
  const { id } = await props.params;
  const { t, locale } = await getT();
  const d = t.management.vetDoctors;

  const supabase = await createClient();
  const [clinicResult, doctorsResult, visitsResult] = await Promise.all([
    supabase
      .from("suppliers")
      .select("id, name, supplier_clinic_details(labels)")
      .eq("is_vet", true)
      .eq("id", id)
      .limit(1)
      .returns<{ id: string; name: string; supplier_clinic_details: unknown }[]>(),
    // Every doctor with every clinic they work at: this clinic's roster is
    // the ones linked here, the rest are who "same person as…" and "also
    // works here" can pick from.
    supabase
      .from("doctors")
      .select("id, name, user_id, doctor_clinics(clinic_id, active, clinics:suppliers(name))")
      .returns<PersonRow[]>(),
    supabase
      .from("clinic_visits")
      .select("doctor_id, appointment_date")
      .eq("clinic_id", id)
      .not("doctor_id", "is", null)
      .neq("status", "cancelled")
      .returns<{ doctor_id: string; appointment_date: string }[]>(),
  ]);

  if (clinicResult.error) throw new Error(clinicResult.error.message);
  const found = clinicResult.data?.[0];
  const clinic = found && { ...found, labels: clinicLabels(found as EmbeddedClinic) };
  if (!clinic) notFound();

  const stats = new Map<string, { count: number; last: string }>();
  for (const visit of visitsResult.data ?? []) {
    const s = stats.get(visit.doctor_id);
    stats.set(visit.doctor_id, {
      count: (s?.count ?? 0) + 1,
      last: s && s.last > visit.appointment_date ? s.last : visit.appointment_date,
    });
  }
  const doctors: DoctorRow[] = [];
  const elsewhere: ElsewhereDoctor[] = [];
  for (const person of doctorsResult.data ?? []) {
    const here = person.doctor_clinics.find((link) => link.clinic_id === id);
    const otherClinics = person.doctor_clinics
      .filter((link) => link.clinic_id !== id)
      .map((link) => link.clinics?.name ?? "")
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
    if (here) {
      doctors.push({
        id: person.id,
        name: person.name,
        active: here.active,
        hasLogin: person.user_id !== null,
        otherClinics,
        visit_count: stats.get(person.id)?.count ?? 0,
        last_visit: stats.get(person.id)?.last ?? null,
      });
    } else {
      elsewhere.push({ id: person.id, name: person.name, hasLogin: person.user_id !== null, clinics: otherClinics });
    }
  }
  doctors.sort((a, b) => a.name.localeCompare(b.name));
  elsewhere.sort((a, b) => a.name.localeCompare(b.name));

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      {can(perms, "clinics.list") && <BackLink href="/management/clinics">{d.back}</BackLink>}
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{d.title(labelOr(clinic.labels, "name", locale, clinic.name))}</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          {d.subtitle}{" "}
          {can(perms, "clinics.list", "read") && (
            <Link href={`/clinics/${clinic.id}`} className="text-primary hover:underline">
              {d.viewHub}
            </Link>
          )}
        </p>
      </div>

      {/* No larger-screen notice: opened by Management or the 2IC on a phone (decision 2026-10-07). */}


      <>
        {doctorsResult.error && (
          <p className="text-sm text-danger">
            {d.couldntLoad}: {await dbErrorText("management.clinics.id.doctors", doctorsResult.error)}
          </p>
        )}
        {visitsResult.error && (
          <p className="text-sm text-danger">
            {d.couldntLoadVisits}: {await dbErrorText("management.clinics.id.doctors", visitsResult.error)}
          </p>
        )}

        <AddDoctorForm clinicId={clinic.id} elsewhere={elsewhere} />
        <DoctorsTable
          clinicId={clinic.id}
          doctors={doctors}
          elsewhere={elsewhere}
          isAdmin={perms.isAdmin}
        />
      </>
    </main>
  );
}
