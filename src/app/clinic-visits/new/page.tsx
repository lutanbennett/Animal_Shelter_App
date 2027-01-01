import { CLINIC_COLUMNS, toClinic, type ClinicOrgRow } from "@/lib/clinics/organisations";
import { can } from "@/lib/permissions/can";
import { canTagNote } from "@/lib/note-tags/can";
import { requirePermission } from "@/lib/permissions/require";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { notDeceasedOr } from "@/lib/residents/status";
import { loadDoctorNamesByClinic } from "@/lib/clinics/doctors";
import { bookingReturnPath } from "@/lib/clinics/booking-return";
import { ClinicVisitForm, type ResidentOption, type ClinicOption } from "./ClinicVisitForm";
import { dbErrorText } from "@/lib/db-error-text";

export default async function NewClinicVisitPage(
  props: PageProps<"/clinic-visits/new">,
) {
  const { perms } = await requirePermission("visit.book");
  const searchParams = await props.searchParams;
  const { t, locale } = await getT();

  const preselectedIds = new Set<string>();
  const residentIdParam = searchParams.residentId;
  const residentIdsParam = searchParams.residentIds;

  if (typeof residentIdParam === "string" && residentIdParam) {
    preselectedIds.add(residentIdParam);
  }
  if (typeof residentIdsParam === "string" && residentIdsParam) {
    for (const id of residentIdsParam.split(",")) {
      if (id) preselectedIds.add(id);
    }
  }

  const clinicIdParam = searchParams.clinicId;

  const supabase = await createClient();

  const clinicsQuery = supabase.from("suppliers").select(CLINIC_COLUMNS).eq("is_vet", true).is("archived_at", null).order("name");

  const [residentsResult, clinicsResult, doctorNamesByClinic] = await Promise.all([
    supabase
      .from("resident_list_view")
      .select("resident_id, name, thai_name, current_status")
      .or(notDeceasedOr(preselectedIds))
      .order("name"),
    clinicsQuery,
    loadDoctorNamesByClinic(supabase),
  ]);

  const residents: ResidentOption[] = (residentsResult.data ?? []).map(
    (r) => ({
      id: r.resident_id,
      name: r.name,
      thai_name: r.thai_name,
      current_status: r.current_status,
    }),
  );

  const clinics: ClinicOption[] = ((clinicsResult.data ?? []) as unknown as ClinicOrgRow[]).map(toClinic).map(
    ({ id, name, labels }) => ({ id, name: labelOr(labels, "name", locale, name) }),
  );

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {t.vetVisits.pageTitle}
        </h1>
        <p className="text-sm text-muted">{t.vetVisits.pageSubtitle}</p>
      </div>

      {residentsResult.error && (
        <p className="text-sm text-danger">
          {t.vetVisits.couldntLoadResidents}: {await dbErrorText("clinic-visits.new", residentsResult.error)}
        </p>
      )}
      {clinicsResult.error && (
        <p className="text-sm text-danger">
          {t.vetVisits.couldntLoadVets}: {await dbErrorText("clinic-visits.new", clinicsResult.error)}
        </p>
      )}

      <ClinicVisitForm
        canTagNotes={canTagNote(perms, ["medical.visits"])}
        residents={residents}
        clinics={clinics}
        doctorNamesByClinic={doctorNamesByClinic}
        canAddDoctor={can(perms, "clinics.doctors")}
        preselectedResidentIds={[...preselectedIds]}
        preselectedClinicId={
          typeof clinicIdParam === "string" && clinics.some((c) => c.id === clinicIdParam)
            ? clinicIdParam
            : ""
        }
        returnTo={bookingReturnPath(searchParams.from) ?? ""}
      />
    </main>
  );
}
