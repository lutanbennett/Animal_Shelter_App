import { CLINIC_EMBED, clinicNameTh, type EmbeddedClinic } from "@/lib/clinics/organisations";
import { labelIn, type Labels } from "@/lib/i18n/labels";
import { requireFullResident } from "@/lib/residents/who-and-where";
import { canTagNote } from "@/lib/note-tags/can";
import Link from "@/components/Link";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { localLabel } from "@/lib/translations/labels";
import { placeName } from "@/lib/enclosures/names";
import { formatDate, todayIso } from "@/lib/format";
import { visitDate } from "@/lib/clinics/linkable";
import { PLACEMENT_ICONS } from "@/components/hub-icons";
import { SendToHospitalForm } from "./SendToHospitalForm";

type ClinicVisit = {
  id: string;
  appointment_date: string;
  reason: string | null;
  clinics: EmbeddedClinic;
};

export default async function SendToHospitalPage(
  props: PageProps<"/residents/[id]/hospital">,
) {
  await requireFullResident();
  const { id } = await props.params;
  const searchParams = await props.searchParams;
  const { t, locale } = await getT();
  const supabase = await createClient();

  // Reached from a clinic visit record: the visit pre-fills the date and notes
  // so the placement says why the resident went in.
  const clinicVisitId =
    typeof searchParams.clinicVisitId === "string"
      ? searchParams.clinicVisitId
      : null;

  const [residentResult, statusResult, placementResult, perms, visitResult] =
    await Promise.all([
      supabase
        .from("residents")
        .select("id, name, thai_name, resident_code")
        .eq("id", id)
        .limit(1)
        .returns<
          { id: string; name: string; thai_name: string | null; resident_code: string }[]
        >(),
      supabase
        .from("resident_list_view")
        .select("current_status, enclosure_id, enclosure_name, labels, zone_name, zone_colour")
        .eq("resident_id", id)
        .limit(1)
        .returns<
          {
            current_status: string | null;
            enclosure_id: string | null;
            enclosure_name: string | null;

            labels: Labels;
            zone_name: string | null;
            zone_colour: string | null;
          }[]
        >(),
      supabase
        .from("placement_history")
        .select("start_date")
        .eq("resident_id", id)
        .is("end_date", null)
        .limit(1)
        .returns<{ start_date: string }[]>(),
      loadPermissions(),
      clinicVisitId
        ? supabase
            .from("clinic_visits")
            .select(`id, appointment_date, reason, ${CLINIC_EMBED}`)
            .is("archived_at", null)
            .eq("id", clinicVisitId)
            .eq("resident_id", id)
            .limit(1)
            .returns<ClinicVisit[]>()
        : Promise.resolve({ data: null }),
    ]);

  // A query error (e.g. a migration not yet applied) must not look like a
  // missing resident — surface it instead of a 404.
  if (residentResult.error) throw new Error(residentResult.error.message);
  const resident = residentResult.data?.[0];
  if (!resident) notFound();

  const displayName = resident.thai_name
    ? `${resident.name} (${resident.thai_name})`
    : resident.name;
  const status = statusResult.data?.[0];
  const currentStatus = status?.current_status ?? null;
  const canSend = can(perms, "placement.hospital");
  const Icon = PLACEMENT_ICONS.hospital;

  const visit = visitResult.data?.[0] ?? null;
  const today = todayIso();
  const visitDay = visit ? visitDate(visit) : null;
  // Today unless a clinic visit brought them here, then the visit's date (#pgfx3 t8).
  const defaultDate = visitDay && visitDay <= today ? visitDay : today;
  const defaultNotes = visit
    ? t.residents.hospital.visitNote(
        formatDate(visit.appointment_date, locale),
        visit.reason,
        visit.clinics ? localLabel(locale, visit.clinics.name, clinicNameTh(visit.clinics)) : null,
      )
    : "";

  const blocked =
    !canSend
      ? t.residents.hospital.notAuthorized
      : currentStatus === "Deceased"
        ? t.residents.hospital.errors.deceased
        : currentStatus === "Hospitalised"
          ? t.residents.hospital.errors.alreadyInHospital
          : currentStatus === "Adopted"
            ? t.residents.hospital.errors.adopted
            : null;

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link
        href={`/residents/${id}`}
        className="text-sm text-muted hover:text-foreground"
      >
        {t.residents.sections.backTo(displayName)}
      </Link>
      <div>
        <h1 className="text-2xl md:flex md:items-center md:gap-3 font-semibold text-foreground">
          <Icon aria-hidden="true" className="mr-3 inline-block h-6 w-6 shrink-0 align-[-0.15em] text-muted md:mr-0 md:align-baseline" />
          {t.residents.hospital.pageTitle(displayName)}{" "}
          <span className="text-lg font-normal text-muted">
            ({resident.resident_code})
          </span>
        </h1>
        <p className="text-sm text-muted">{t.residents.hospital.pageSubtitle}</p>
      </div>

      {blocked ? (
        <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted">
          {blocked}
        </p>
      ) : (
        <SendToHospitalForm
          canTagNotes={canTagNote(perms, ["placement.hospital"])}
          residentId={id}
          current={{
            enclosureId: status?.enclosure_id ?? null,
            enclosureName: placeName(locale, status?.enclosure_name, labelIn(status?.labels, "enclosure_name", "th")) || null,
            zoneName: placeName(locale, status?.zone_name, labelIn(status?.labels, "zone_name", "th")) || null,
            zoneColour: status?.zone_colour ?? null,
            since: placementResult.data?.[0]?.start_date ?? null,
          }}
          defaultDate={defaultDate}
          defaultNotes={defaultNotes}
          today={today}
        />
      )}
    </main>
  );
}
