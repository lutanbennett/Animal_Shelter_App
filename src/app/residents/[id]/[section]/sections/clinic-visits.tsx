import { shelterRegionOfRequest } from "@/lib/shelter-settings";
import { CLINIC_EMBED, clinicNameTh, type EmbeddedClinic } from "@/lib/clinics/organisations";
import { withVisitCosts } from "@/lib/clinics/visit-cost";
import Link from "@/components/Link";
import { formatBaht, formatDate, todayIso } from "@/lib/format";
import { localLabel } from "@/lib/translations/labels";
import { appointmentStatusLabel } from "@/lib/i18n/enum-labels";
import { can } from "@/lib/permissions/can";
import { ArchiveRecordControl } from "@/components/ArchiveRecordControl";
import { visitDate } from "@/lib/clinics/linkable";
import { ActionLink } from "@/components/ActionLink";
import { SECTION_ICONS } from "@/components/hub-icons";
import { placementActionsFor } from "@/lib/placements/available";
import type { SectionContext } from "./types";
import { shelterCalendarOn } from "@/lib/clinics/calendar-sync";
import { heldPagesByBill } from "@/lib/bills/held-pages";
import { photoStorage } from "@/lib/google/photo-storage";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { RetryCalendarForm } from "@/app/clinic-visits/RetryCalendarForm";
import { RecordList } from "./shared";
import { loadBillPhotos } from "@/lib/bills/photos";
import { VisitButtons, type DocumentKind, type VisitKind } from "@/app/residents/[id]/visit-popup/VisitButtons";
import { loadVisitForm, loadVisitRecords, type VisitForm } from "@/app/residents/[id]/visit-popup/actions";

export async function renderClinicVisitsSection(ctx: SectionContext): Promise<React.ReactNode> {
  const { id, resident, residentState, isDeceased, perms, t, locale, supabase, showArchived, canArchive, archivedCount, archivedToggle, archivedList } = ctx;
  const region = await shelterRegionOfRequest();
  const [{ data }, { data: visitWeights }] = await Promise.all([
    supabase
      .from("clinic_visits")
      .select(`id, appointment_date, status, reason, doctor_name, on_site, notes, calendar_synced_at, calendar_out_of_date_at, cancel_reason, ${CLINIC_EMBED}`)
      .is("archived_at", null)
      .eq("resident_id", id)
      .order("appointment_date", { ascending: false })
      .returns<
        {
          id: string;
          appointment_date: string;
          status: string;
          reason: string | null;
          doctor_name: string | null;
          on_site: boolean;
          notes: string | null;
          cost: number | null;
          calendar_synced_at: string | null;
          calendar_out_of_date_at: string | null;
          cancel_reason: string | null;
          clinics: EmbeddedClinic;
        }[]
      >(),
    supabase
      .from("weight")
      .select("id, clinic_visit_id")
      .is("archived_at", null)
      .eq("resident_id", id)
      .not("clinic_visit_id", "is", null)
      .returns<{ id: string; clinic_visit_id: string }[]>(),
  ]);
  // One weight per visit (0106): a visit that has its reading offers to
  // correct it, and a visit still to come offers nothing, since a
  // reading can't be dated in the future.
  const weightByVisit = new Map(
    (visitWeights ?? []).map((w) => [w.clinic_visit_id, w.id]),
  );
  // Pages of the doctor's report filed on each visit (0220); private, so the count is all the list shows.
  const visitIds = (data ?? []).map((row) => row.id);
  const { data: reportRows } = visitIds.length
    ? await supabase
        .from("attachments")
        .select("owner_id, purpose")
        .eq("owner_type", "clinic_visit")
        .in("purpose", ["report", "prescription", "procedure"])
        .in("owner_id", visitIds)
        .returns<{ owner_id: string; purpose: string }[]>()
    : { data: [] as { owner_id: string; purpose: string }[] };
  const documentCount = (visitId: string, purpose: string) => (reportRows ?? []).filter((r) => r.owner_id === visitId && r.purpose === purpose).length;
  // What was recorded at each visit, for the line and the count beside Records (#pgfx2 t10): only the kinds this login may read.
  const countBy = (rows: { clinic_visit_id: string | null }[] | null) => {
    const map = new Map<string, number>();
    for (const r of rows ?? []) if (r.clinic_visit_id) map.set(r.clinic_visit_id, (map.get(r.clinic_visit_id) ?? 0) + 1);
    return map;
  };
  const none = Promise.resolve({ data: [] as { clinic_visit_id: string | null }[] });
  const recordedRows = (table: "blood_tests" | "procedures" | "prescriptions") => {
    const query = supabase.from(table).select("clinic_visit_id").eq("resident_id", id).not("clinic_visit_id", "is", null);
    return (table === "prescriptions" ? query.is("archived_at", null) : query).returns<{ clinic_visit_id: string | null }[]>();
  };
  // One question per kind, asked one at a time.
  const readBlood = can(perms, "medical.blood_tests", "read");
  const readProcedures = can(perms, "medical.procedures", "read");
  const readPrescriptions = can(perms, "medical.prescriptions", "read");
  const [bloodRows, procRows, rxRows, billPhotoMap] = await Promise.all([
    readBlood ? recordedRows("blood_tests") : none,
    readProcedures ? recordedRows("procedures") : none,
    readPrescriptions ? recordedRows("prescriptions") : none,
    loadBillPhotos(supabase, "clinic_visit", visitIds),
  ]);
  const bloodBy = countBy(bloodRows.data);
  const procBy = countBy(procRows.data);
  const rxBy = countBy(rxRows.data);
  const visitCount = await archivedCount("clinic_visits");
  const { data: archivedVisits } = showArchived
    ? await supabase
        .from("clinic_visits")
        .select(`id, appointment_date, status, reason, doctor_name, on_site, archive_reason, ${CLINIC_EMBED}`)
        .not("archived_at", "is", null)
        .eq("resident_id", id)
        .order("appointment_date", { ascending: false })
        .returns<
          {
            id: string;
            appointment_date: string;
            status: string;
            reason: string | null;
            doctor_name: string | null;
            on_site: boolean;
            archive_reason: string | null;
            clinics: EmbeddedClinic;
          }[]
        >()
    : { data: [] };
  const today = todayIso();
  const sv = t.shelterVisits;
  // Where a booked visit to come stands with the shelter calendar: not switched on in this app (checked in
  // the app that served this page, which is the one that served the booking), waiting (Google down, or
  // just booked; the 15-minute sweep sends it), or matching.
  const calendarOn = await shelterCalendarOn(await actingShelterId());
  const calendarState = (row: { status: string; appointment_date: string; calendar_synced_at: string | null; calendar_out_of_date_at: string | null }): "off" | "waiting" | "sent" | null => {
    if (row.status !== "scheduled" || visitDate(row) < today) return null;
    if (!calendarOn) return "off";
    const waiting = !row.calendar_synced_at || (row.calendar_out_of_date_at !== null && row.calendar_out_of_date_at > row.calendar_synced_at);
    return waiting ? "waiting" : "sent";
  };
  // A visit can end with the resident admitted; offer that on each record
  // unless they're already in hospital, adopted out, or gone.
  const canSendToHospital = placementActionsFor(
    perms,
    isDeceased ? "Deceased" : residentState?.current_status,
  ).includes("hospital");
  const visitSubject = (row: { reason: string | null; appointment_date: string }) =>
    `${row.reason ?? t.residents.sections.vetVisitFallback} · ${formatDate(row.appointment_date, locale)}`;
  const visits = await withVisitCosts(supabase, data ?? []);
  // Pages kept while Drive is disconnected or slow to answer (#nodoc t53): asked per visit only while storage is not known to work; each visit asks its own read check.
  const { usable: storageOk, unknown: storageUnknown } = await photoStorage();
  const heldOnVisit = await heldPagesByBill(visits.map((v) => v.id), storageOk && !storageUnknown, async (vid) => (await supabase.rpc("record_files_waiting", { p_owner_type: "clinic_visit", p_owner_id: vid })).data as number | null);
  const mainVisits = visits.filter((v) => v.status !== "cancelled");
  const cancelledVisits = visits.filter((v) => v.status === "cancelled");
  type Row = (typeof visits)[number];
  const recordedAt = (row: Row): Partial<Record<VisitKind, number>> => {
    const counts: [VisitKind, number][] = [
      ["blood", bloodBy.get(row.id) ?? 0],
      ["prescription", (rxBy.get(row.id) ?? 0) + documentCount(row.id, "prescription")],
      ["procedure", (procBy.get(row.id) ?? 0) + documentCount(row.id, "procedure")],
      ["weight", can(perms, "medical.weight", "read") && weightByVisit.has(row.id) ? 1 : 0],
      ["report", documentCount(row.id, "report")],
      ["bill", billPhotoMap.get(row.id)?.length ?? (row.cost != null ? 1 : 0)],
    ];
    return Object.fromEntries(counts.filter(([, n]) => n > 0));
  };
  // Each entry asks the card its own page asks; a dead resident takes only the hospital and archive rules they had.
  const formsFor = (row: Row): VisitForm[] => {
    const forms: VisitForm[] = [];
    const started = visitDate(row) <= today;
    if (!isDeceased) {
      if (can(perms, "medical.visits")) forms.push("edit");
      if (weightByVisit.has(row.id)) {
        if (can(perms, "medical.weight")) forms.push("weightEdit");
      } else if (started && can(perms, "medical.weight")) forms.push("weightNew");
    }
    if (canSendToHospital) forms.push("hospital");
    if (!isDeceased) {
      if (can(perms, "medical.blood_tests")) forms.push("blood");
      if (started && can(perms, "medical.prescriptions")) forms.push("prescription");
      if (can(perms, "medical.procedures")) forms.push("procedure");
    }
    return forms;
  };
  // record_attachment() asks medical.visits edit for all three, plus the card of the kind (0681).
  const documentsFor = (): DocumentKind[] => {
    if (isDeceased || !can(perms, "medical.visits")) return [];
    const kinds: DocumentKind[] = ["report"];
    if (can(perms, "medical.prescriptions")) kinds.push("prescription");
    if (can(perms, "medical.procedures")) kinds.push("procedure");
    if (can(perms, "medical.blood_tests")) kinds.push("blood");
    return kinds;
  };
  const renderRow = (row: Row) => (
      <div className="relative -mx-4 -my-3 flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="flex flex-col">
          {/* The whole card is the way in: this link's ::after covers it; the small actions sit above it (z-10). */}
          <Link
            href={`/clinic-visits/${row.id}`}
            aria-label={`${t.vetVisits.record.open}: ${visitSubject(row)}`}
            className="font-medium after:absolute after:inset-0 after:content-['']"
          >
            {row.reason ?? t.residents.sections.vetVisitFallback}
          </Link>
          {heldOnVisit.has(row.id) && <span role="status" className="text-xs text-muted">{t.bills.photo.heldWaiting(heldOnVisit.get(row.id)!)}</span>}
          {((row.clinics && localLabel(locale, row.clinics.name, clinicNameTh(row.clinics))) || row.on_site || row.doctor_name) && (
            <span className="text-xs text-muted">
              {[(row.clinics && localLabel(locale, row.clinics.name, clinicNameTh(row.clinics))), row.on_site && t.vetVisits.onSite, row.doctor_name].filter(Boolean).join(" · ")}
            </span>
          )}
        </div>
        <div className="relative z-10 flex flex-col items-start gap-1 sm:items-end">
          <span className="text-xs text-muted">
            {formatDate(row.appointment_date, locale)}
          </span>
          <span className="text-xs capitalize text-muted">
            {appointmentStatusLabel(t, row.status)}
            {row.cost != null && ` · ${formatBaht(Number(row.cost), locale, region.currencyCode)}`}
          </span>
          {/* Says when the entry reaches the shelter calendar, so a silent failure never looks like a working feature. */}
          {calendarState(row) === "off" && <span className="text-xs text-muted">{sv.calendarOff}</span>}
          {calendarState(row) === "sent" && <span className="text-xs text-muted">{sv.inCalendar}</span>}
          {calendarState(row) === "waiting" && (
            <RetryCalendarForm visitId={row.id} residentId={id} canRetry={can(perms, "medical.visits")} />
          )}
          <VisitButtons
            residentId={id}
            visitId={row.id}
            weightId={weightByVisit.get(row.id) ?? null}
            subject={visitSubject(row)}
            recorded={recordedAt(row)}
            forms={formsFor(row)}
            documents={documentsFor()}
            canArchive={canArchive("visit")}
            loadForm={loadVisitForm}
            loadRecords={loadVisitRecords}
          />
        </div>
      </div>
  );
  return (
    <div className="flex flex-col gap-4">
      {!isDeceased && can(perms, "visit.book") && (
        <div className="flex justify-end">
          <ActionLink
            href={`/clinic-visits/new?residentId=${id}`}
            label={t.residents.sections.bookVetVisit}
            icon={SECTION_ICONS["clinic-visits"]}
            variant="primary"
            iconOnlyOnMobile={false}
          />
        </div>
      )}
      <RecordList rows={mainVisits} empty={t.residents.sections.empty.vetAppointments} render={renderRow} />
      {cancelledVisits.length > 0 && (
        <details className="rounded-lg border border-border bg-surface">
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium">
            {t.residents.sections.cancelledVisits(cancelledVisits.length)}
          </summary>
          <RecordList rows={cancelledVisits} empty="" render={renderRow} />
        </details>
      )}
      {archivedToggle(visitCount)}
      {archivedList(archivedVisits ?? [], (row) => (
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col">
            <span className="font-medium">
              {row.reason ?? t.residents.sections.vetVisitFallback}
            </span>
            {((row.clinics && localLabel(locale, row.clinics.name, clinicNameTh(row.clinics))) || row.on_site || row.doctor_name) && (
              <span className="text-xs text-muted">
                {[(row.clinics && localLabel(locale, row.clinics.name, clinicNameTh(row.clinics))), row.on_site && t.vetVisits.onSite, row.doctor_name].filter(Boolean).join(" · ")}
              </span>
            )}
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className="text-xs text-muted">
              {formatDate(row.appointment_date, locale)} ·{" "}
              {appointmentStatusLabel(t, row.status)}
            </span>
            {canArchive("visit") && (
              <ArchiveRecordControl
                kind="visit"
                residentId={id}
                id={row.id}
                archived
                subject={`${row.reason ?? t.residents.sections.vetVisitFallback} · ${formatDate(row.appointment_date, locale)}`}
              />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
