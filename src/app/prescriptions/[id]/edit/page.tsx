import { requirePermission } from "@/lib/permissions/require";
import { BackLink } from "@/components/BackLink";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { loadPrescriptionOptions } from "@/lib/prescriptions/options";
import { PrescriptionForm, type PrescriptionInitial } from "../../PrescriptionForm";
import { can } from "@/lib/permissions/can";
import { canTagNote } from "@/lib/note-tags/can";
import { loadTagsForNote } from "@/lib/note-tags/sync";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/**
 * Reached from a row's Edit link on the resident's Prescriptions tab. Same
 * form as /prescriptions/new, prefilled; a deceased resident's record is
 * closed, so the page says so instead of offering a form the database
 * (0026) would reject.
 */
export default async function EditPrescriptionPage(
  props: PageProps<"/prescriptions/[id]/edit">,
) {
  const { perms } = await requirePermission("medical.prescriptions", "edit");
  const { id } = await props.params;
  const { t, locale } = await getT();
  const supabase = await createClient();

  const { data: rows, error } = await supabase
    .from("prescriptions")
    .select(
      "id, resident_id, medication_id, clinic_visit_id, dose_quantity, start_date, end_date, notes, owner_supplied, schedule_unit, schedule_every, schedule_weekdays, schedule_month_days",
    )
    .eq("id", id)
    .limit(1)
    .returns<(PrescriptionInitial & { resident_id: string })[]>();
  if (error) throw new Error(error.message);
  const prescription = rows?.[0];
  if (!prescription) notFound();

  const residentId = prescription.resident_id;
  const [residentResult, stateResult, options, tickedResult] = await Promise.all([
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
    loadPrescriptionOptions(supabase, residentId, locale, prescription.clinic_visit_id),
    supabase
      .from("prescription_rounds")
      .select("round_id, dose_quantity")
      .eq("prescription_id", id)
      .returns<{ round_id: string; dose_quantity: number | null }[]>(),
  ]);
  const { medications, clinicVisits, rounds, roundsError } = options;

  const resident = residentResult.data?.[0];
  if (!resident) notFound();

  const displayName = resident.thai_name
    ? `${resident.name} (${resident.thai_name})`
    : resident.name;
  const tabHref = `/residents/${residentId}/prescriptions`;

  if (stateResult.data?.[0]?.is_deceased) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold text-foreground">
          {t.prescriptions.editPageTitle}
        </h1>
        <p className="text-sm text-muted">{t.residents.deceased.recordClosed}</p>
        <BackLink href={tabHref}>
          {t.residents.sections.backTo(displayName)}
        </BackLink>
      </main>
    );
  }

  const canReadWeight = can(perms, "medical.weight", "read");
  const weighed = canReadWeight
    ? (
        await supabase
          .from("weight")
          .select("weight_kg, date")
          .eq("resident_id", residentId)
          .is("archived_at", null)
          .order("date", { ascending: false })
          .limit(1)
          .returns<{ weight_kg: number; date: string }[]>()
      ).data?.[0]
    : undefined;

  const loadErrors = [
    [t.prescriptions.couldntLoadMedications, medications.error],
    [t.prescriptions.couldntLoadVetAppointments, clinicVisits.error],
    [t.prescriptions.couldntLoadRounds, roundsError ? { message: roundsError } : tickedResult.error],
  ] as const;

  const shownErrors = await Promise.all(
    loadErrors.map(async ([label, error]) => [label, await dbErrorTextOrNull("prescriptions", error)] as const),
  );

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link href={tabHref} className="text-sm text-muted hover:text-foreground">
        {t.residents.sections.backTo(displayName)}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {t.prescriptions.editPageTitle}
        </h1>
        <p className="text-sm text-muted">{t.prescriptions.editPageSubtitle}</p>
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
        mode="edit"
        canAddMedication={can(perms, "stock.medications")}
        latestWeight={canReadWeight ? (weighed ? { kg: Number(weighed.weight_kg), date: weighed.date } : null) : "hidden"}
        canTagNotes={canTagNote(perms, ["medical.prescriptions"])}
        noteTags={await loadTagsForNote(supabase, "prescriptions", "notes", prescription.id)}
        residentId={residentId}
        residentDisplayName={displayName}
        medications={medications.data ?? []}
        clinicVisits={clinicVisits.data ?? []}
        rounds={rounds}
        initial={{
          ...prescription,
          round_ids: (tickedResult.data ?? []).map((r) => r.round_id),
          round_doses: Object.fromEntries((tickedResult.data ?? []).map((r) => [r.round_id, r.dose_quantity])),
        }}
        cancelHref={tabHref}
      />
    </main>
  );
}
