"use client";

import Link from "@/components/Link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { discardDocumentUpload, listVisitsForReport, type VisitChoice } from "@/app/upload-centre-actions";
import { BILL_TYPES } from "@/lib/uploads/document-types";
import { DateInput } from "@/components/DateInput";
import { useWriteCall } from "@/lib/use-write-form";

type Words = {
  fileIt: string; discard: string; filing: string; folder: string; dateTaken: string; billDate: string; visit: string; pickVisit: string;
  openBloodTest: string; failed: string; noVisits: string; sure: string;
};

/**
 * The two ways to finish a staged upload that already exist, and nothing new: filing posts to /api/uploads/[id]/attach (the same
 * route the upload centre uses; it asks the type's own activity), and discarding is discardDocumentUpload. Which buttons are drawn is
 * decided by the server page from the same activities; the route and the database still decide.
 */
export function WaitingUploadActions(props: {
  id: string;
  type: string;
  residentId: string | null;
  folders: string[];
  today: string;
  canFile: boolean;
  canDiscard: boolean;
  w: Words;
}) {
  const { id, type, residentId, folders, today, canFile, canDiscard, w } = props;
  const router = useRouter();
  const [pending, start] = useTransition();
  const discardCall = useWriteCall();
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState(today);
  const [folder, setFolder] = useState(folders[0] ?? "");
  const [visits, setVisits] = useState<VisitChoice[] | null>(null);
  const [visitId, setVisitId] = useState("");
  const isBill = (BILL_TYPES as readonly string[]).includes(type);
  const field = "min-h-11 rounded border border-border bg-background px-2 text-sm text-foreground md:min-h-9";
  const button = "inline-flex min-h-11 items-center rounded border border-border px-3 text-sm text-foreground hover:bg-surface-hover disabled:opacity-60 md:min-h-9";

  async function file(body: Record<string, unknown>) {
    setError(null);
    const res = await fetch(`/api/uploads/${id}/attach`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) { setError(json.error ?? w.failed); return; }
    router.refresh();
  }

  function discard() {
    if (!window.confirm(w.sure)) return;
    setError(null);
    start(async () => {
      const r = await discardCall((requestId) => discardDocumentUpload(id, requestId));
      if (!r.ok) { setError(r.error ?? w.failed); return; }
      router.refresh();
    });
  }

  async function loadVisits() {
    if (visits || !residentId) return;
    setVisits(await listVisitsForReport(residentId));
  }

  return (
    <div className="flex flex-col gap-2">
      {canFile && (
        <div className="flex flex-wrap items-end gap-2">
          {isBill && (
            <>
              <label className="flex flex-col gap-1 text-xs text-muted">{w.billDate}<DateInput name="billDate" value={date} onChange={(e) => setDate(e.target.value)} className={field} /></label>
              <button type="button" disabled={pending} className={button} onClick={() => start(() => file({ billDate: date, datePrecision: "day" }))}>{w.fileIt}</button>
            </>
          )}
          {type === "blood_work" && residentId && (
            <Link href={`/blood-tests/new?residentId=${residentId}&upload=${id}`} className={button}>{w.openBloodTest}</Link>
          )}
          {type === "clinic_visit_report" && residentId && (
            <>
              <label className="flex flex-col gap-1 text-xs text-muted">
                {w.visit}
                <select className={field} value={visitId} onFocus={loadVisits} onChange={(e) => setVisitId(e.target.value)}>
                  <option value="">{visits && visits.length === 0 ? w.noVisits : w.pickVisit}</option>
                  {(visits ?? []).map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                </select>
              </label>
              <button type="button" disabled={pending || !visitId} className={button} onClick={() => start(() => file({ ownerId: visitId }))}>{w.fileIt}</button>
            </>
          )}
          {type === "resident_photo" && residentId && (
            <>
              <label className="flex flex-col gap-1 text-xs text-muted">
                {w.folder}
                <select className={field} value={folder} onChange={(e) => setFolder(e.target.value)}>{folders.map((f) => <option key={f} value={f}>{f}</option>)}</select>
              </label>
              <label className="flex flex-col gap-1 text-xs text-muted">{w.dateTaken}<DateInput name="dateTaken" value={date} onChange={(e) => setDate(e.target.value)} className={field} /></label>
              <button type="button" disabled={pending || !folder} className={button} onClick={() => start(() => file({ ownerId: residentId, category: folder, dateTaken: date }))}>{w.fileIt}</button>
            </>
          )}
          {type === "shelter_photo" && residentId && (
            <button type="button" disabled={pending} className={button} onClick={() => start(() => file({ ownerId: residentId, category: "Shelter" }))}>{w.fileIt}</button>
          )}
        </div>
      )}
      {canDiscard && <button type="button" disabled={pending} onClick={discard} className={`${button} self-start text-danger`}>{w.discard}</button>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
