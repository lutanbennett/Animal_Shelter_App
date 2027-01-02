"use server";
// write-requests: read-only -- loadVisitForm and loadVisitRecords only render or select; the writes are in the forms' own actions.

import type { ReactNode } from "react";
import Link from "@/components/Link";
import { dbErrorText } from "@/lib/db-error-text";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { formatDate, formatWeightKg } from "@/lib/format";
import { formatDose } from "@/lib/i18n/enum-labels";
import { driveImageUrl } from "@/lib/google/drive-client";
import { loadBillPhotos, loadVisitBillPhotos } from "@/lib/bills/photos";
import { BillPhotosSection } from "@/components/BillPhotosSection";
import { BloodTestValues, type BloodTestValueRow } from "@/components/BloodTestValues";
import { loadBloodTestDetail } from "@/app/residents/[id]/blood-tests/actions";
import NewBloodTestPage from "@/app/blood-tests/new/page";
import NewPrescriptionPage from "@/app/prescriptions/new/page";
import NewProcedurePage from "@/app/procedures/new/page";
import NewWeightPage from "@/app/weight/new/page";
import EditWeightPage from "@/app/weight/[id]/edit/page";
import EditVisitPage from "@/app/clinic-visits/[id]/edit/page";
import SendToHospitalPage from "@/app/residents/[id]/hospital/page";
import { RemoveDocumentButton } from "./RemoveDocumentButton";

export type VisitForm = "edit" | "weightNew" | "weightEdit" | "hospital" | "blood" | "prescription" | "procedure";

/**
 * One of the existing form pages, for the pop-up on the clinic visits tab (#pgfx2 t11). Each page asks its own card and
 * redirects a login that lacks it, exactly as when it is opened by its address.
 */
export async function loadVisitForm(form: VisitForm, residentId: string, visitId: string, weightId?: string): Promise<ReactNode> {
  const search = Promise.resolve({ residentId, clinicVisitId: visitId });
  const none = Promise.resolve({});
  switch (form) {
    case "edit":
      return EditVisitPage({ params: Promise.resolve({ id: visitId }), searchParams: none });
    case "weightNew":
      return NewWeightPage({ params: none, searchParams: search });
    case "weightEdit":
      return EditWeightPage({ params: Promise.resolve({ id: weightId ?? "" }), searchParams: none });
    case "hospital":
      return SendToHospitalPage({ params: Promise.resolve({ id: residentId }), searchParams: search });
    case "blood":
      return NewBloodTestPage({ params: none, searchParams: search });
    case "prescription":
      return NewPrescriptionPage({ params: none, searchParams: search });
    case "procedure":
      return NewProcedurePage({ params: none, searchParams: search });
  }
}

type Named = { name: string; labels: Labels } | null;
type FileRow = { id: string; owner_id: string; drive_file_id: string; file_name: string | null; purpose: string | null };

/** Everything recorded at one visit, read when the Records button is pressed (#pgfx2 t10). Each kind asks its own card. */
export async function loadVisitRecords(residentId: string, visitId: string): Promise<ReactNode> {
  const { t, locale } = await getT();
  const v = t.vetVisits.record;
  const perms = await loadPermissions();
  if (!can(perms, "medical.visits", "read")) return <p className="text-sm text-danger">{t.common.notAllowed}</p>;
  const supabase = await createClient();
  const readBlood = can(perms, "medical.blood_tests", "read");
  const readRx = can(perms, "medical.prescriptions", "read");
  const readProc = can(perms, "medical.procedures", "read");
  const readWeight = can(perms, "medical.weight", "read");
  const canEdit = can(perms, "medical.visits", "edit");

  const empty = Promise.resolve({ data: [] as never[], error: null });
  const [blood, rx, proc, weight, docs, billMap, visitBills] = await Promise.all([
    readBlood
      ? supabase.from("blood_tests").select("id, date, results, blood_test_types(name, labels)").eq("clinic_visit_id", visitId).eq("resident_id", residentId).returns<{ id: string; date: string; results: string | null; blood_test_types: Named }[]>()
      : empty,
    readRx
      ? supabase.from("prescriptions").select("id, start_date, end_date, dose_quantity, notes, medication:picker_medications(name, dose_unit, labels)").eq("clinic_visit_id", visitId).is("archived_at", null).returns<{ id: string; start_date: string; end_date: string | null; dose_quantity: number | null; notes: string | null; medication: { name: string; dose_unit: string | null; labels: Labels } | null }[]>()
      : empty,
    readProc
      ? supabase.from("procedures").select("id, date, notes, procedure_types(name, labels)").eq("clinic_visit_id", visitId).is("archived_at", null).returns<{ id: string; date: string; notes: string | null; procedure_types: Named }[]>()
      : empty,
    readWeight
      ? supabase.from("weight").select("id, date, weight_kg, notes").eq("clinic_visit_id", visitId).is("archived_at", null).returns<{ id: string; date: string; weight_kg: number; notes: string | null }[]>()
      : empty,
    supabase.from("attachments").select("id, owner_id, drive_file_id, file_name, purpose").eq("owner_type", "clinic_visit").eq("owner_id", visitId).in("purpose", ["report", "prescription", "procedure"]).order("uploaded_at", { ascending: true }).returns<FileRow[]>(),
    loadBillPhotos(supabase, "clinic_visit", [visitId]),
    loadVisitBillPhotos(supabase, visitId),
  ]);
  const failed = blood.error ?? rx.error ?? proc.error ?? weight.error ?? docs.error;
  if (failed) return <p role="alert" className="text-sm text-danger">{await dbErrorText("residents.id.visit-popup", failed)}</p>;

  const recordIds = [...(blood.data ?? []).map((b) => b.id), ...(proc.data ?? []).map((p) => p.id)];
  const { data: files } = recordIds.length
    ? await supabase.from("attachments").select("id, owner_id, drive_file_id, file_name, purpose").in("owner_type", ["blood_test", "procedure"]).in("owner_id", recordIds).order("uploaded_at", { ascending: true }).returns<FileRow[]>()
    : { data: [] as FileRow[] };
  const values = new Map<string, BloodTestValueRow[]>();
  for (const b of blood.data ?? []) {
    const detail = await loadBloodTestDetail(b.id);
    if (detail.ok) values.set(b.id, detail.values);
  }
  const own = billMap.get(visitId) ?? [];
  const bills = [...own, ...visitBills.filter((p) => !own.some((o) => o.url === p.url))];
  const documents = docs.data ?? [];

  const fileLink = (f: FileRow, remove = false) => (
    <li key={f.id} className="flex items-center gap-2">
      <a href={driveImageUrl(f.drive_file_id)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 min-w-0 items-center break-all text-sm text-primary hover:underline md:min-h-0">
        {f.file_name ?? v.file}
      </a>
      {remove && <RemoveDocumentButton visitId={visitId} attachmentId={f.id} name={f.file_name ?? v.file} />}
    </li>
  );
  const filesOf = (ownerId: string) => {
    const list = (files ?? []).filter((f) => f.owner_id === ownerId);
    return list.length > 0 && <ul className="flex flex-col gap-1">{list.map((f) => fileLink(f))}</ul>;
  };
  const documentsOf = (purpose: string) => documents.filter((f) => f.purpose === purpose);
  const section = (title: string, count: number, children: ReactNode) =>
    count > 0 && (
      <section className="flex flex-col gap-2 border-t border-border pt-3 first:border-t-0 first:pt-0">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {children}
      </section>
    );
  const nothing =
    !(blood.data ?? []).length && !(rx.data ?? []).length && !(proc.data ?? []).length && !(weight.data ?? []).length && !documents.length && !bills.length;

  return (
    <div className="flex flex-col gap-3">
      {nothing && <p className="text-sm text-muted">{v.nothingRecorded}</p>}
      {section(
        v.bloodTests,
        (blood.data ?? []).length,
        (blood.data ?? []).map((b) => (
          <div key={b.id} className="flex flex-col gap-1">
            <Link href={`/residents/${residentId}/blood-tests#blood-test-${b.id}`} className="inline-flex min-h-11 items-center text-sm text-primary hover:underline md:min-h-0">
              {`${b.blood_test_types ? labelOr(b.blood_test_types.labels, "name", locale, b.blood_test_types.name) : v.bloodTests} · ${formatDate(b.date, locale)}`}
            </Link>
            <BloodTestValues values={values.get(b.id) ?? []} />
            {b.results && <p className="whitespace-pre-wrap text-sm text-foreground">{b.results}</p>}
            {filesOf(b.id)}
          </div>
        )),
      )}
      {section(
        v.prescriptions,
        (rx.data ?? []).length + documentsOf("prescription").length,
        <>
          {(rx.data ?? []).map((p) => (
            <div key={p.id} className="flex flex-col text-sm">
              <span className="text-foreground">
                {[p.medication ? labelOr(p.medication.labels, "name", locale, p.medication.name) : v.prescriptions, formatDose(t, p.dose_quantity, p.medication?.dose_unit ?? undefined)].filter(Boolean).join(" · ")}
              </span>
              <span className="text-xs text-muted">{[formatDate(p.start_date, locale), p.end_date && formatDate(p.end_date, locale)].filter(Boolean).join(" – ")}</span>
              {p.notes && <span className="whitespace-pre-wrap text-xs text-muted">{p.notes}</span>}
            </div>
          ))}
          <ul className="flex flex-col gap-1">{documentsOf("prescription").map((f) => fileLink(f, canEdit && can(perms, "medical.prescriptions")))}</ul>
        </>,
      )}
      {section(
        v.procedures,
        (proc.data ?? []).length + documentsOf("procedure").length,
        <>
          {(proc.data ?? []).map((p) => (
            <div key={p.id} className="flex flex-col gap-1 text-sm">
              <span className="text-foreground">{`${p.procedure_types ? labelOr(p.procedure_types.labels, "name", locale, p.procedure_types.name) : v.procedures} · ${formatDate(p.date, locale)}`}</span>
              {p.notes && <span className="whitespace-pre-wrap text-xs text-muted">{p.notes}</span>}
              {filesOf(p.id)}
            </div>
          ))}
          <ul className="flex flex-col gap-1">{documentsOf("procedure").map((f) => fileLink(f, canEdit && can(perms, "medical.procedures")))}</ul>
        </>,
      )}
      {section(
        v.weight,
        (weight.data ?? []).length,
        (weight.data ?? []).map((w) => (
          <p key={w.id} className="text-sm text-foreground">
            {`${formatWeightKg(Number(w.weight_kg), locale)} · ${formatDate(w.date, locale)}`}
            {w.notes && <span className="block whitespace-pre-wrap text-xs text-muted">{w.notes}</span>}
          </p>
        )),
      )}
      {section(v.reports.title, documentsOf("report").length, <ul className="flex flex-col gap-1">{documentsOf("report").map((f) => fileLink(f, canEdit))}</ul>)}
      {section(v.bills, bills.length, <BillPhotosSection kind="clinic_visit" ownerId={visitId} photos={bills} canAdd={false} />)}
    </div>
  );
}
