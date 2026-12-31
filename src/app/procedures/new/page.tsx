import { canTagNote } from "@/lib/note-tags/can";
import { requirePermission } from "@/lib/permissions/require";
import Link from "@/components/Link";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import {
  ProcedureForm,
  type ProcedureTypeOption,
  type ClinicVisitOption,
} from "./ProcedureForm";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * /procedures/new?residentId=…[&clinicVisitId=…] — reached from the hub's
 * Procedures card and tab, or from a clinic visit row (which preselects
 * the visit and defaults the date to it) — same shape as /weight/new.
 */
export default async function NewProcedurePage(props: PageProps<"/procedures/new">) {
  const { perms: pagePerms } = await requirePermission("medical.procedures", "edit");
  const searchParams = await props.searchParams;
  const { t, locale } = await getT();

  const residentId = searchParams.residentId;
  const clinicVisitId = searchParams.clinicVisitId;

  if (typeof residentId !== "string" || !residentId) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold text-foreground">
          {t.procedures.pageTitle}
        </h1>
        <p className="text-sm text-muted">{t.procedures.noResidentSelected}</p>
        {can(pagePerms, "resident.record", "read") && (
          <Link
          href="/residents"
          className="text-sm font-medium text-primary hover:underline"
        >
          {t.residents.hub.backToResidents}
        </Link>
        )}
      </main>
    );
  }

  const supabase = await createClient();

  const [residentResult, typesResult, clinicVisitsResult, stateResult, perms] =
    await Promise.all([
      supabase
        .from("residents")
        .select("id, name, thai_name, microchip_number, microchip_implanted_on")
        .eq("id", residentId)
        .limit(1)
        .returns<
          {
            id: string;
            name: string;
            thai_name: string | null;
            microchip_number: string | null;
            microchip_implanted_on: string | null;
          }[]
        >(),
      supabase
        .from("procedure_types")
        .select("id, name, labels")
        .order("name", { ascending: true })
        .returns<(ProcedureTypeOption & { labels: Labels })[]>(),
      supabase
        .from("clinic_visits")
        .select("id, appointment_date, reason")
        .is("archived_at", null)
        .eq("resident_id", residentId)
        .order("appointment_date", { ascending: false })
        .returns<ClinicVisitOption[]>(),
      supabase
        .from("resident_current_state")
        .select("is_deceased")
        .eq("resident_id", residentId)
        .limit(1)
        .returns<{ is_deceased: boolean }[]>(),
      // Who is offered "Record the chip number?" after a Microchipping.
      loadPermissions(),
    ]);

  const resident = residentResult.data?.[0];
  if (!resident) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold text-foreground">
          {t.procedures.pageTitle}
        </h1>
        <p className="text-sm text-danger">{t.procedures.residentNotFound}</p>
      </main>
    );
  }

  const displayName = resident.thai_name
    ? `${resident.name} (${resident.thai_name})`
    : resident.name;

  // Reached with a resident id rather than a picker, so the "no records for
  // the dead" rule (migration 0026, which would reject the insert anyway)
  // is checked here, as the weight and blood-test forms do.
  if (stateResult.data?.[0]?.is_deceased) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold text-foreground">
          {t.procedures.pageTitle}
        </h1>
        <p className="text-sm text-muted">{t.residents.deceased.recordClosed}</p>
        <Link
          href={`/residents/${residentId}`}
          className="text-sm font-medium text-primary hover:underline"
        >
          {t.residents.sections.backTo(displayName)}
        </Link>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link
        href={`/residents/${residentId}/procedures`}
        className="text-sm text-muted hover:text-foreground"
      >
        {t.residents.sections.backTo(displayName)}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {t.procedures.pageTitle}
        </h1>
        <p className="text-sm text-muted">{t.procedures.pageSubtitle}</p>
      </div>

      {typesResult.error && (
        <p className="text-sm text-danger">
          {t.procedures.couldntLoadTypes}: {await dbErrorText("procedures.new", typesResult.error)}
        </p>
      )}
      {clinicVisitsResult.error && (
        <p className="text-sm text-danger">
          {t.procedures.couldntLoadVetAppointments}: {await dbErrorText("procedures.new", clinicVisitsResult.error)}
        </p>
      )}

      <ProcedureForm
        canTagNotes={canTagNote(perms, ["medical.procedures"])}
        residentId={residentId}
        residentDisplayName={displayName}
        microchip={
          can(perms, "resident.microchip")
            ? { number: resident.microchip_number, implantedOn: resident.microchip_implanted_on }
            : null
        }
        procedureTypes={(typesResult.data ?? []).map(({ labels, ...type }) => ({
          ...type,
          name: labelOr(labels, "name", locale, type.name),
        }))}
        clinicVisits={clinicVisitsResult.data ?? []}
        preselectedClinicVisitId={
          typeof clinicVisitId === "string" && clinicVisitId
            ? clinicVisitId
            : null
        }
      />
    </main>
  );
}
