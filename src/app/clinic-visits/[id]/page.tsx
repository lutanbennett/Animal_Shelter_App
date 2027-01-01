import { labelOr, type Labels } from "@/lib/i18n/labels";
import { CLINIC_EMBED, clinicNameTh, type EmbeddedClinic } from "@/lib/clinics/organisations";
import { withVisitCosts } from "@/lib/clinics/visit-cost";
import { NoteText } from "@/components/NoteText";
import { loadTagsForNote } from "@/lib/note-tags/sync";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { appointmentStatusLabel } from "@/lib/i18n/enum-labels";
import { localLabel } from "@/lib/translations/labels";
import { formatBaht, formatDateTime, formatDate, formatWeightKg, todayIso } from "@/lib/format";
import { visitDate } from "@/lib/clinics/linkable";
import { loadBillPhotos, loadVisitBillPhotos } from "@/lib/bills/photos";
import { driveImageUrl } from "@/lib/google/drive-client";
import { BillPhotosSection } from "@/components/BillPhotosSection";
import { ActionLink } from "@/components/ActionLink";
import { ACTION_ICONS, SECTION_ICONS } from "@/components/hub-icons";
import { ReportSection, type ReportPage } from "./ReportSection";

type Visit = {
  id: string;
  resident_id: string;
  clinic_id: string | null;
  on_site: boolean;
  appointment_date: string;
  status: string;
  reason: string | null;
  doctor_name: string | null;
  notes: string | null;
  cost: number | null;
  residents: { name: string; thai_name: string | null; resident_code: string; profile_photo_drive_file_id: string | null } | null;
  clinics: EmbeddedClinic;
};

/**
 * The read-only record of one clinic visit: what it was, the bill photos, the doctor's report, and
 * everything logged at it. Read access (`medical.visits`) is enough to open it, a dead resident's
 * visit opens too, and a doctor login sees only its own clinics' visits: the check is made here, on
 * the server, not by hiding a button. Writing stays behind `medical.visits` edit.
 */
export default async function ClinicVisitPage(props: PageProps<"/clinic-visits/[id]">) {
  await requirePermission("medical.visits", "read");
  const { id } = await props.params;
  const { t, locale, region } = await getT();
  const v = t.vetVisits.record;
  const supabase = await createClient();

  const { data: rows, error } = await supabase
    .from("clinic_visits")
    .select(
      `id, resident_id, clinic_id, on_site, appointment_date, status, reason, doctor_name, notes, residents(name, thai_name, resident_code, profile_photo_drive_file_id), ${CLINIC_EMBED}`,
    )
    .eq("id", id)
    .limit(1)
    .returns<Visit[]>();
  if (error) throw new Error(error.message);
  const [visit] = await withVisitCosts(supabase, rows ?? []);
  if (!visit || !visit.residents) notFound();

  const perms = await loadPermissions();
  const canEdit = can(perms, "medical.visits", "edit");
  const rid = visit.resident_id;

  const [stateRes, reportRes, billMap, bloodRes, procRes, rxRes, weightRes] = await Promise.all([
    supabase.from("resident_current_state").select("is_deceased").eq("resident_id", rid).limit(1).returns<{ is_deceased: boolean }[]>(),
    supabase
      .from("attachments")
      .select("id, drive_file_id, file_name, caption")
      .eq("owner_type", "clinic_visit")
      .eq("owner_id", id)
      .eq("purpose", "report")
      .order("uploaded_at", { ascending: true })
      .returns<{ id: string; drive_file_id: string; file_name: string | null; caption: string | null }[]>(),
    loadBillPhotos(supabase, "clinic_visit", [id]),
    supabase
      .from("blood_tests")
      .select("id, date, blood_test_types(name, labels)")
      .eq("clinic_visit_id", id)
      .returns<{ id: string; date: string; blood_test_types: { name: string; labels: Labels } | null }[]>(),
    supabase
      .from("procedures")
      .select("id, date, procedure_types(name, labels)")
      .eq("clinic_visit_id", id)
      .returns<{ id: string; date: string; procedure_types: { name: string; labels: Labels } | null }[]>(),
    supabase
      .from("prescriptions")
      .select("id, start_date, dose_quantity, medication:picker_medications(name, dose_unit, labels)")
      .eq("clinic_visit_id", id)
      .is("archived_at", null)
      .returns<{ id: string; start_date: string; dose_quantity: number | null; medication: { name: string; dose_unit: string | null; labels: Labels } | null }[]>(),
    supabase
      .from("weight")
      .select("id, date, weight_kg")
      .eq("clinic_visit_id", id)
      .is("archived_at", null)
      .returns<{ id: string; date: string; weight_kg: number }[]>(),
  ]);

  const isDeceased = stateRes.data?.[0]?.is_deceased === true;
  const r = visit.residents;
  const name = r.thai_name ? `${r.name} (${r.thai_name})` : r.name;
  const clinicName = visit.clinics ? localLabel(locale, visit.clinics.name, clinicNameTh(visit.clinics)) : null;
  const tabHref = `/residents/${rid}/clinic-visits`;
  // The activity saveBill asks, so the link and the save cannot disagree. A cancelled visit is not one a bill may name.
  const canBill = can(perms, "bills.all");
  // The visit's own pages, then those on the bills naming it. Opening the visit is the card it asks (0540 answers it in the database: pages, never figures). A file filed on both is shown once.
  const ownPhotos = billMap.get(id) ?? [];
  const billPhotos = [...ownPhotos, ...(await loadVisitBillPhotos(supabase, id)).filter((p) => !ownPhotos.some((o) => o.url === p.url))];
  const reports: ReportPage[] = (reportRes.data ?? []).map((a) => ({
    id: a.id,
    driveFileId: a.drive_file_id,
    name: a.file_name ?? "",
    isPdf: /\.pdf$/i.test(a.file_name ?? ""),
    caption: a.caption,
  }));
  // Pages held while Drive is disconnected (#emhld t7): a number from a function that asks this visit's own card, never the held rows.
  const { data: waitingData } = await supabase.rpc("record_files_waiting", { p_owner_type: "clinic_visit", p_owner_id: id });
  const waitingReports = typeof waitingData === "number" ? waitingData : 0;
  // Prescription and procedure documents attached from the visits tab (0681).
  const { data: documentRows } = await supabase
    .from("attachments")
    .select("id, drive_file_id, file_name, purpose")
    .eq("owner_type", "clinic_visit")
    .eq("owner_id", id)
    .in("purpose", ["prescription", "procedure"])
    .order("uploaded_at", { ascending: true })
    .returns<{ id: string; drive_file_id: string; file_name: string | null; purpose: string }[]>();
  const documents = documentRows ?? [];
  const blood = bloodRes.data ?? [];
  const procs = procRes.data ?? [];
  const rxs = rxRes.data ?? [];
  const weights = weightRes.data ?? [];
  // Files filed on those records (a lab report, procedure photos), shown under each so nothing is hidden behind a tab.
  const recordIds = [...blood.map((b) => b.id), ...procs.map((p) => p.id)];
  const { data: fileRows, error: fileError } = recordIds.length
    ? await supabase
        .from("attachments")
        .select("id, owner_id, drive_file_id, file_name")
        .in("owner_type", ["blood_test", "procedure"])
        .in("owner_id", recordIds)
        .order("uploaded_at", { ascending: true })
        .returns<{ id: string; owner_id: string; drive_file_id: string; file_name: string | null }[]>()
    : { data: [], error: null };
  if (fileError) throw new Error(fileError.message);
  const filesOf = (ownerId: string) => (fileRows ?? []).filter((a) => a.owner_id === ownerId);
  const anyRecorded = blood.length + procs.length + rxs.length + weights.length + documents.length > 0;
  // Split (0310): a dead resident's visit still takes a bill photo, a cost and notes, which record_attachment() and the
  // visit update ask medical.visits edit for. Everything that acts on a living animal stays behind `writable`.
  const canCorrect = canEdit;
  const writable = canEdit && !isDeceased;
  // Each link below opens a page that asks its own activity, so each is drawn only when the login holds that one.
  const canBlood = can(perms, "medical.blood_tests");
  const canRx = can(perms, "medical.prescriptions");
  const canWeight = can(perms, "medical.weight");
  const canProc = can(perms, "medical.procedures");
    const started = visitDate(visit) <= todayIso();

  const recordLink = "text-primary hover:underline";
  const field = (label: string, value: React.ReactNode) => (
    <div className="flex flex-col">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-sm text-foreground">{value ?? v.none}</dd>
    </div>
  );
  const group = (title: string, items: { label: string; files?: { id: string; drive_file_id: string; file_name: string | null }[] }[], href: string) =>
    items.length > 0 && (
      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <ul className="flex flex-col gap-1 text-sm">
          {items.map((item, i) => (
            <li key={i}>
              <Link href={href} className={`${recordLink} inline-flex min-h-11 items-center md:min-h-0`}>
                {item.label}
              </Link>
              {item.files && item.files.length > 0 && (
                <ul className="flex flex-wrap gap-2 pb-1">
                  {item.files.map((a) => (
                    <li key={a.id}>
                      <a href={driveImageUrl(a.drive_file_id)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-xs text-primary hover:underline md:min-h-0">
                        {a.file_name ?? v.file}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </div>
    );

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link href={tabHref} className="inline-flex min-h-11 items-center text-sm text-muted hover:text-foreground md:min-h-0">
        {v.backTo(name)}
      </Link>

      <div className="flex items-center gap-3">
        <Link href={`/residents/${rid}`} className="flex items-center gap-3 hover:underline">
          {r.profile_photo_drive_file_id ? (
            <img src={driveImageUrl(r.profile_photo_drive_file_id, 160)} alt="" className="h-14 w-14 rounded-full object-cover" />
          ) : (
            <span aria-hidden="true" className="h-14 w-14 rounded-full bg-surface-hover" />
          )}
          <span className="flex flex-col">
            <span className="text-lg font-semibold text-foreground">{name}</span>
            <span className="text-xs text-muted">{r.resident_code}</span>
          </span>
        </Link>
      </div>

      <div>
        <h1 className="text-2xl font-semibold text-foreground">{visit.reason ?? t.residents.sections.vetVisitFallback}</h1>
      </div>

      {isDeceased && <p className="text-sm text-muted">{v.deceasedNote}</p>}

      <dl className="grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
        {field(v.clinic, clinicName)}
        {visit.on_site && field(v.where, t.vetVisits.onSite)}
        {field(v.doctor, visit.doctor_name)}
        {field(v.when, formatDateTime(visit.appointment_date, locale))}
        {field(v.status, <span className="capitalize">{appointmentStatusLabel(t, visit.status)}</span>)}
        {field(v.cost, visit.cost == null ? null : formatBaht(Number(visit.cost), locale, region.currencyCode))}
        <div className="sm:col-span-2">{field(v.notes, visit.notes ? <span className="whitespace-pre-wrap"><NoteText text={visit.notes} tags={await loadTagsForNote(supabase, "clinic_visits", "notes", visit.id)} /></span> : null)}</div>
      </dl>

      <section className="flex max-w-2xl flex-col gap-2">
        <h2 className="text-lg font-semibold text-foreground">{v.bills}</h2>
        {billPhotos.length === 0 && <p className="text-sm text-muted">{v.noBills}</p>}
        <BillPhotosSection kind="clinic_visit" ownerId={id} photos={billPhotos} canAdd={false} />
        {canBill && visit.status !== "cancelled" && (
          <div>
            <ActionLink href={`/bills/new?visit=${id}`} label={t.bills.entry.addForVisit} icon={ACTION_ICONS.add} iconOnlyOnMobile={false} />
          </div>
        )}
      </section>

      <section className="flex max-w-2xl flex-col gap-2">
        <h2 className="text-lg font-semibold text-foreground">{v.reports.title}</h2>
        {writable && <p className="text-xs text-muted">{v.reports.hint}</p>}
        <ReportSection visitId={id} pages={reports} canEdit={writable} waiting={waitingReports}
          prescribeHref={!isDeceased && started && canRx ? `/prescriptions/new?residentId=${rid}&sourceAttachmentId=` : undefined}
        />
      </section>

      <section className="flex max-w-2xl flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">{v.recordedHeading}</h2>
        {!anyRecorded && <p className="text-sm text-muted">{v.nothingRecorded}</p>}
        {group(
          v.bloodTests,
          blood.map((b) => ({ files: filesOf(b.id), label: `${b.blood_test_types ? labelOr(b.blood_test_types.labels, "name", locale, b.blood_test_types.name) : v.bloodTests} · ${formatDate(b.date, locale)}` })),
          `/residents/${rid}/blood-tests`,
        )}
        {group(
          v.procedures,
          procs.map((p) => ({ files: filesOf(p.id), label: `${p.procedure_types ? labelOr(p.procedure_types.labels, "name", locale, p.procedure_types.name) : v.procedures} · ${formatDate(p.date, locale)}` })),
          `/residents/${rid}/procedures`,
        )}
        {group(
          v.prescriptions,
          rxs.map((p) => ({ label: `${p.medication ? labelOr(p.medication.labels, "name", locale, p.medication.name) : v.prescriptions} · ${formatDate(p.start_date, locale)}` })),
          `/residents/${rid}/prescriptions`,
        )}
        {documents.length > 0 && (
          <ul className="flex flex-col gap-1 text-sm">
            {documents.map((a) => (
              <li key={a.id}>
                <a href={driveImageUrl(a.drive_file_id)} target="_blank" rel="noreferrer" className={`${recordLink} inline-flex min-h-11 items-center break-all md:min-h-0`}>
                  {`${t.vetVisits.record.rows.documents[a.purpose === "procedure" ? "procedure" : "prescription"]} · ${a.file_name ?? v.file}`}
                </a>
              </li>
            ))}
          </ul>
        )}
        {group(
          v.weight,
          weights.map((w) => ({ label: `${formatWeightKg(Number(w.weight_kg), locale)} · ${formatDate(w.date, locale)}` })),
          `/residents/${rid}/weight`,
        )}
      </section>

      {isDeceased && canCorrect && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold text-foreground">{v.actions}</h2>
          <div className="flex flex-wrap gap-2">
            <ActionLink href={`/clinic-visits/${id}/edit`} label={v.correctCostNotes} icon={ACTION_ICONS.edit} iconOnlyOnMobile={false} />
          </div>
        </section>
      )}

      {writable && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold text-foreground">{v.actions}</h2>
          <div className="flex flex-wrap gap-2">
            <ActionLink href={`/clinic-visits/${id}/edit`} label={t.common.edit} icon={ACTION_ICONS.edit} iconOnlyOnMobile={false} />
            {canBlood && (
              <ActionLink href={`/blood-tests/new?residentId=${rid}&clinicVisitId=${id}`} label={t.residents.sections.logBloodTest} icon={SECTION_ICONS["blood-tests"]} iconOnlyOnMobile={false} />
            )}
            {started && canRx && (
              <ActionLink href={`/prescriptions/new?residentId=${rid}&clinicVisitId=${id}`} label={t.residents.sections.addPrescription} icon={SECTION_ICONS.prescriptions} iconOnlyOnMobile={false} />
            )}
            {started && canWeight && weights.length === 0 && (
              <ActionLink href={`/weight/new?residentId=${rid}&clinicVisitId=${id}`} label={t.residents.sections.logWeight} icon={SECTION_ICONS.weight} iconOnlyOnMobile={false} />
            )}
            {canProc && (
              <ActionLink href={`/procedures/new?residentId=${rid}&clinicVisitId=${id}`} label={t.residents.sections.logProcedure} icon={SECTION_ICONS.procedures} iconOnlyOnMobile={false} />
            )}
          </div>
        </section>
      )}
    </main>
  );
}
