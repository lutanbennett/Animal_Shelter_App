import { can } from "@/lib/permissions/can";
import { requirePermission } from "@/lib/permissions/require";
import { BackLink } from "@/components/BackLink";
import Link from "@/components/Link";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { loadPrescriptionOptions } from "@/lib/prescriptions/options";
import { PrescriptionForm } from "../PrescriptionForm";
import { canTagNote } from "@/lib/note-tags/can";
import { loadReportSource } from "@/lib/prescriptions/source";
import { driveImageUrl } from "@/lib/google/drive-client";
import type { Course } from "@/lib/prescriptions/courses";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/**
 * Reached from the resident's Prescriptions tab, the hub's prescriptions
 * card, or a row on the Clinic Visits tab (which also preselects the
 * visit and defaults the start date to it) — same shape as /blood-tests/new.
 */
export default async function NewPrescriptionPage(
  props: PageProps<"/prescriptions/new">,
) {
  const { perms } = await requirePermission("medical.prescriptions", "edit");
  const searchParams = await props.searchParams;
  const { t, locale } = await getT();

  const residentId = searchParams.residentId;
  const clinicVisitId = searchParams.clinicVisitId;
  const sourceAttachmentId = searchParams.sourceAttachmentId;

  if (typeof residentId !== "string" || !residentId) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold text-foreground">
          {t.prescriptions.pageTitle}
        </h1>
        <p className="text-sm text-muted">{t.prescriptions.noResidentSelected}</p>
        {can(perms, "resident.record", "read") && (
          <BackLink
          href="/residents">
          {t.residents.hub.backToResidents}
        </BackLink>
        )}
      </main>
    );
  }

  const supabase = await createClient();

  const [residentResult, stateResult, options] = await Promise.all([
    supabase
      .from("residents")
      .select("id, name, thai_name")
      .eq("id", residentId)
      .limit(1)
      .returns<{ id: string; name: string; thai_name: string | null }[]>(),
    supabase
      .from("resident_current_state")
      .select("is_deceased")
      .eq("resident_id", residentId)
      .limit(1)
      .returns<{ is_deceased: boolean }[]>(),
    loadPrescriptionOptions(supabase, residentId, locale),
  ]);
  const { medications, clinicVisits, rounds, roundsError } = options;

  const resident = residentResult.data?.[0];
  if (!resident) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold text-foreground">
          {t.prescriptions.pageTitle}
        </h1>
        <p className="text-sm text-danger">{t.prescriptions.residentNotFound}</p>
      </main>
    );
  }

  const displayName = resident.thai_name
    ? `${resident.name} (${resident.thai_name})`
    : resident.name;

  // The database would reject the insert anyway (migration 0026); say so
  // up front rather than after the form is filled in.
  if (stateResult.data?.[0]?.is_deceased) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold text-foreground">
          {t.prescriptions.pageTitle}
        </h1>
        <p className="text-sm text-muted">{t.residents.deceased.recordClosed}</p>
        <BackLink
          href={`/residents/${residentId}`}>
          {t.residents.sections.backTo(displayName)}
        </BackLink>
      </main>
    );
  }

  const canReadWeight = can(perms, "medical.weight", "read");
  const [source, weightResult, courseResult] = await Promise.all([
    typeof sourceAttachmentId === "string" ? loadReportSource(supabase, sourceAttachmentId, residentId) : null,
    canReadWeight
      ? supabase
          .from("weight")
          .select("weight_kg, date")
          .eq("resident_id", residentId)
          .is("archived_at", null)
          .order("date", { ascending: false })
          .limit(1)
          .returns<{ weight_kg: number; date: string }[]>()
      : null,
    supabase
      .from("prescriptions")
      .select("id, medication_id, start_date, end_date, dose_quantity")
      .eq("resident_id", residentId)
      .is("archived_at", null)
      .returns<Course[]>(),
  ]);
  const weighed = weightResult?.data?.[0];

  const loadErrors = [
    [t.prescriptions.couldntLoadMedications, medications.error],
    [t.prescriptions.couldntLoadVetAppointments, clinicVisits.error],
    [t.prescriptions.couldntLoadRounds, roundsError ? { message: roundsError } : null],
  ] as const;

  const shownErrors = await Promise.all(
    loadErrors.map(async ([label, error]) => [label, await dbErrorTextOrNull("prescriptions", error)] as const),
  );

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link
        href={`/residents/${residentId}/prescriptions`}
        className="text-sm text-muted hover:text-foreground"
      >
        {t.residents.sections.backTo(displayName)}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {t.prescriptions.pageTitle}
        </h1>
        <p className="text-sm text-muted">{t.prescriptions.pageSubtitle}</p>
      </div>

      {shownErrors.map(
        ([label, error]) =>
          error && (
            <p key={label} className="text-sm text-danger">
              {label}: {error}
            </p>
          ),
      )}

      <PrescriptionForm
        canTagNotes={canTagNote(perms, ["medical.prescriptions"])}
        residentId={residentId}
        residentDisplayName={displayName}
        medications={medications.data ?? []}
        clinicVisits={clinicVisits.data ?? []}
        rounds={rounds}
        preselectedClinicVisitId={
          source?.visitId ?? (typeof clinicVisitId === "string" && clinicVisitId ? clinicVisitId : null)
        }
        canAddMedication={can(perms, "stock.medications")}
        latestWeight={canReadWeight ? (weighed ? { kg: Number(weighed.weight_kg), date: weighed.date } : null) : "hidden"}
        courses={courseResult.data ?? []}
        source={source ? { id: source.id, href: driveImageUrl(source.driveFileId), name: source.fileName ?? t.vetVisits.record.reports.title } : null}
        cancelHref={`/residents/${residentId}/prescriptions`}
      />
    </main>
  );
}
