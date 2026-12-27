import { can } from "@/lib/permissions/can";
import { requirePermission } from "@/lib/permissions/require";
import { BackLink } from "@/components/BackLink";
import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { formatDate, formatWeightKg } from "@/lib/format";
import { loadLinkableVisits } from "@/lib/clinics/linkable";
import { WeightForm, type ExistingReading } from "../WeightForm";
import { canTagNote } from "@/lib/note-tags/can";

export default async function NewWeightPage(props: PageProps<"/weight/new">) {
  const { perms } = await requirePermission("medical.weight", "edit");
  const searchParams = await props.searchParams;
  const { t, locale } = await getT();

  const residentId = searchParams.residentId;
  const clinicVisitId = searchParams.clinicVisitId;

  if (typeof residentId !== "string" || !residentId) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold text-foreground">
          {t.weight.pageTitle}
        </h1>
        <p className="text-sm text-muted">{t.weight.noResidentSelected}</p>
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

  // "Log weight" on a visit that already has its reading goes to that
  // reading instead: one weight per visit (0106), so the only thing to do
  // there is correct it.
  if (typeof clinicVisitId === "string" && clinicVisitId) {
    const { data: onVisit } = await supabase
      .from("weight")
      .select("id")
      .is("archived_at", null)
      .eq("clinic_visit_id", clinicVisitId)
      .limit(1)
      .returns<{ id: string }[]>();
    if (onVisit?.[0]) redirect(`/weight/${onVisit[0].id}/edit`);
  }

  const [residentResult, clinicVisitsResult, stateResult, readingsResult] =
    await Promise.all([
      supabase
        .from("residents")
        .select("id, name, thai_name")
        .eq("id", residentId)
        .limit(1)
        .returns<{ id: string; name: string; thai_name: string | null }[]>(),
      loadLinkableVisits(supabase, residentId, { onePerVisit: "weight", notInFuture: true }),
      supabase
        .from("resident_current_state")
        .select("is_deceased")
        .eq("resident_id", residentId)
        .limit(1)
        .returns<{ is_deceased: boolean }[]>(),
      supabase
        .from("weight")
        .select("id, date, weight_kg")
        .is("archived_at", null)
        .eq("resident_id", residentId)
        .order("date", { ascending: false })
        .returns<ExistingReading[]>(),
    ]);

  const resident = residentResult.data?.[0];
  if (!resident) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold text-foreground">
          {t.weight.pageTitle}
        </h1>
        <p className="text-sm text-danger">{t.weight.residentNotFound}</p>
      </main>
    );
  }

  const displayName = resident.thai_name
    ? `${resident.name} (${resident.thai_name})`
    : resident.name;

  // Reached with a resident id rather than a picker, so the "no records for
  // the dead" rule (migration 0026, which would reject the insert anyway)
  // is checked here, as the blood-test form does.
  if (stateResult.data?.[0]?.is_deceased) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold text-foreground">
          {t.weight.pageTitle}
        </h1>
        <p className="text-sm text-muted">{t.residents.deceased.recordClosed}</p>
        <BackLink
          href={`/residents/${residentId}`}>
          {t.residents.sections.backTo(displayName)}
        </BackLink>
      </main>
    );
  }

  const readings = readingsResult.data ?? [];
  const latest = readings[0];

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link
        href={`/residents/${residentId}/weight`}
        className="text-sm text-muted hover:text-foreground"
      >
        {t.residents.sections.backTo(displayName)}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {t.weight.pageTitle}
        </h1>
        <p className="text-sm text-muted">{t.weight.pageSubtitle}</p>
      </div>

      {clinicVisitsResult.error && (
        <p className="text-sm text-danger">
          {t.weight.couldntLoadVetAppointments}: {clinicVisitsResult.error}
        </p>
      )}

      <WeightForm
        canTagNotes={canTagNote(perms, ["medical.weight"])}
        residentId={residentId}
        residentDisplayName={displayName}
        clinicVisits={clinicVisitsResult.visits}
        readings={readings}
        preselectedClinicVisitId={
          typeof clinicVisitId === "string" && clinicVisitId
            ? clinicVisitId
            : null
        }
        previousReading={
          latest
            ? t.weight.previousReading(
                formatWeightKg(latest.weight_kg, locale),
                formatDate(latest.date, locale),
              )
            : null
        }
      />
    </main>
  );
}
