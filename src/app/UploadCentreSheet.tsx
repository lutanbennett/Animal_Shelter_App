"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FilePlus2, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { discardDocumentUpload, listVisitsForReport, recordDocumentUpload, registerStagedUpload, type VisitChoice } from "./upload-centre-actions";
import { IPaidTick } from "@/components/IPaidTick";
import { rememberedIPaid, rememberIPaid } from "@/lib/bills/paid-memory";
import { BILL_TYPES, STAGED_TYPES, type DocumentType } from "@/lib/uploads/document-types";
import { todayIso } from "@/lib/format";
import { DateInput } from "@/components/DateInput";
import { PhotoStorageNotice, usePhotoStorage } from "@/components/PhotoStorage";

const RESIDENT_PATH = /^\/residents\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(\/|$)/i;

type Outcome = { file: File; ok: boolean; held?: boolean; error?: string; uploadId: string; message: string; href: string | null };

/**
 * The header's "Add a file" button and the sheet behind it. The person picks the file, says what it is (the type is a value in state, never implied
 * by a button), and the type's own existing route saves it and its record; this then notes the upload in document_uploads with
 * chosen_type. Every prop defaults to offering nothing.
 */
export function UploadCentreSheet({
  neutralTypes = [],
  residentTypes = [],
  photoFolders = [],
}: {
  neutralTypes?: DocumentType[];
  residentTypes?: DocumentType[];
  photoFolders?: string[];
}) {
  const storage = usePhotoStorage();
  const { t } = useI18n();
  const u = t.uploadCentre;
  const pathname = usePathname();
  const residentId = RESIDENT_PATH.exec(pathname)?.[1] ?? null;
  const offered = residentId ? residentTypes : neutralTypes;
  // Drive disconnected (#emhld t6, #hldrs t1): only a file bound for the Bills inbox, or a photo of a resident (their own photo route holds it), can be taken and held; the rest need Drive now.
  const holdable = (k: DocumentType) => BILL_TYPES.includes(k) || ((k === "resident_photo" || k === "shelter_photo") && residentId !== null);
  const holding = !storage.usable && storage.holding && offered.some(holdable);
  const types = holding ? offered.filter(holdable) : offered;
  const canAdd = storage.usable || holding;
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [type, setType] = useState<DocumentType | "">("");
  const [folder, setFolder] = useState("");
  const [date, setDate] = useState(todayIso());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState<Outcome[] | null>(null);
  const [doneType, setDoneType] = useState<DocumentType | "">("");
  // The file stored once in Drive before the person says what it is (/api/uploads/stage); only the staged types are filed from it.
  const [staged, setStaged] = useState<{ driveFileId: string; fileName: string; mimeType: string } | null>(null);
  const [staging, setStaging] = useState(false);
  const [visits, setVisits] = useState<VisitChoice[]>([]);
  const [visitId, setVisitId] = useState("");
  // "I paid for this" on a bill photo (#whopd t4): the person who took it paid with their own money. Starts on their last choice.
  const [iPaid, setIPaid] = useState(false);
  useEffect(() => setIPaid(rememberedIPaid()), []);
  const router = useRouter();
  const register = useWriteCall();
  const wantsStaging = types.some((k) => STAGED_TYPES.includes(k));

  useEffect(() => {
    if (type !== "clinic_visit_report" || !residentId) return;
    let live = true;
    void listVisitsForReport(residentId).then((v) => {
      if (!live) return;
      setVisits(v);
      setVisitId(v[0]?.id ?? "");
    });
    return () => {
      live = false;
    };
  }, [type, residentId]);

  async function stage(f: File) {
    setStaged(null);
    if (!wantsStaging) return;
    setStaging(true);
    try {
      const body = new FormData();
      body.set("file", f);
      const res = await fetch("/api/uploads/stage", { method: "POST", body });
      const json = (await res.json().catch(() => ({}))) as { error?: string; driveFileId?: string; fileName?: string; mimeType?: string };
      if (res.ok && json.driveFileId) setStaged({ driveFileId: json.driveFileId, fileName: json.fileName ?? f.name, mimeType: json.mimeType ?? f.type });
      else setError(json.error ?? u.errors.generic);
    } catch {
      setError(u.errors.generic);
    } finally {
      setStaging(false);
    }
  }

  const fail = (f: File, error: string): Outcome => ({ file: f, ok: false, error, uploadId: "", message: "", href: null });

  /** One file, start to finish. Never throws and never touches the others: each file's success or failure is its own. */
  async function submitStaged(chosen: DocumentType, f: File, early: typeof staged): Promise<Outcome> {
    const isBill = BILL_TYPES.includes(chosen);
    if (!residentId && !isBill) return fail(f, u.errors.generic);
    if (chosen === "clinic_visit_report" && !visitId) return fail(f, u.noVisit);
    let s = early;
    if (!s) {
      // No early upload (several files, or it failed or has not finished): store it now, still before any form or filing.
      const body = new FormData();
      body.set("file", f);
      const res = await fetch("/api/uploads/stage", { method: "POST", body });
      const json = (await res.json().catch(() => ({}))) as { error?: string; driveFileId?: string; fileName?: string; mimeType?: string };
      // Drive went away since this page loaded: the bill's own route holds it, or says why not.
      if (res.status === 503 && isBill) return submitDirect(chosen, f);
      if (!res.ok || !json.driveFileId) return fail(f, json.error ?? u.errors.generic);
      s = { driveFileId: json.driveFileId, fileName: json.fileName ?? f.name, mimeType: json.mimeType ?? f.type };
    }
    const reg = await register((id) => registerStagedUpload({ chosenType: chosen, driveFileId: s.driveFileId, fileName: s.fileName, mimeType: s.mimeType, residentId: isBill ? null : residentId }, id));
    if (!reg.ok || !("uploadId" in reg)) return fail(f, reg.ok ? u.errors.generic : (reg.error ?? u.errors.generic));
    if (chosen === "blood_work") {
      // The activity's own form opens with the file already on it; its Save files the file by reference.
      setOpen(false);
      router.push(`/blood-tests/new?residentId=${residentId}&upload=${reg.uploadId}`);
      return { file: f, ok: true, uploadId: reg.uploadId, message: "", href: null };
    }
    const res = await fetch(`/api/uploads/${reg.uploadId}/attach`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        chosen === "clinic_visit_report"
          ? { ownerId: visitId }
          : isBill ? { ownerId: "", paidByTaker: iPaid } : { ownerId: residentId ?? "", category: chosen === "shelter_photo" ? "Shelter" : folder || photoFolders[0] || "", dateTaken: date },
      ),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) return fail(f, `${u.stagedNotFiled} ${json.error ?? ""}`.trim());
    return { file: f, ok: true, uploadId: reg.uploadId, message: "", href: isBill ? "/bills" : null };
  }

  /** The direct types: the type's own route stores the file and its record, then the upload is noted. */
  async function submitDirect(chosen: DocumentType, f: File): Promise<Outcome> {
    const body = new FormData();
    body.set("file", f);
    let url = iPaid ? "/api/bills/new?paidByTaker=1" : "/api/bills/new";
    if (chosen === "resident_photo" || chosen === "shelter_photo") {
      if (!residentId) return fail(f, u.errors.generic);
      body.set("category", chosen === "shelter_photo" ? "Shelter" : folder || photoFolders[0] || "");
      body.set("dateTaken", date);
      url = chosen === "shelter_photo" ? `/api/photos/shelter/${residentId}` : `/api/residents/${residentId}/photos`;
    }
    const res = await fetch(url, { method: "POST", body });
    const json = (await res.json().catch(() => ({}))) as { error?: string; cardId?: string; attachmentId?: string; driveFileId?: string; mimeType?: string; held?: boolean };
    if (res.ok && json.held) return { file: f, ok: true, held: true, uploadId: "", message: t.common.filesHeld(1), href: null };
    if (!res.ok || !json.driveFileId) return fail(f, json.error ?? u.errors.generic);
    const isBill = BILL_TYPES.includes(chosen);
    const recordId = isBill ? json.cardId : json.attachmentId;
    if (!recordId) return fail(f, u.errors.generic);
    const saved = await record((id) =>
      recordDocumentUpload(
        { chosenType: chosen, driveFileId: json.driveFileId!, fileName: f.name, mimeType: json.mimeType ?? f.type, residentId: isBill ? null : residentId, recordKind: isBill ? "bills_inbox" : "attachments", recordId },
        id,
      ),
    );
    // The file and its record are already saved; if only this note failed, say so rather than hide the file.
    return { file: f, ok: true, uploadId: saved.ok && "uploadId" in saved ? saved.uploadId : "", message: saved.ok ? "" : (saved.error ?? u.errors.generic), href: isBill ? "/bills" : null };
  }

  const input = useRef<HTMLInputElement>(null);
  const record = useWriteCall();
  const discard = useWriteCall();

  if (types.length === 0) return null;

  function reset() {
    setFiles([]);
    setType("");
    setError(null);
    setOutcomes(null);
    setStaged(null);
    if (input.current) input.current.value = "";
  }

  async function submit() {
    if (files.length === 0 || !type) return;
    if (type === "blood_work" && files.length > 1) return setError(u.bloodOneAtATime);
    setBusy(true);
    setError(null);
    const results: Outcome[] = [];
    try {
      for (const f of files) {
        try {
          results.push(STAGED_TYPES.includes(type) && !holding ? await submitStaged(type, f, files.length === 1 ? staged : null) : await submitDirect(type, f));
        } catch {
          results.push(fail(f, u.errors.generic));
        }
        // Sequential on purpose: a flaky phone connection should fail one file, not all of them at once.
      }
      if (type === "blood_work" && results[0]?.ok) return; // navigated away to the activity's own form
      setOutcomes(results);
      setDoneType(type);
    } finally {
      setBusy(false);
    }
  }

  /** Keep only the files that failed, in the form, so the person can press Add again for just those. */
  function retryFailed() {
    const failed = (outcomes ?? []).filter((o) => !o.ok).map((o) => o.file);
    setFiles(failed);
    setOutcomes(null);
    setStaged(null);
    setError(null);
    if (input.current) input.current.value = "";
  }

  async function wrongType(o: Outcome) {
    if (!o.uploadId) return;
    const r = await discard((id) => discardDocumentUpload(o.uploadId, id));
    setError(r.ok ? null : (r.error ?? u.errors.generic));
    if (r.ok) setOutcomes((all) => (all ?? []).map((x) => (x === o ? { ...x, uploadId: "", message: u.discarded } : x)));
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={u.open}
        title={u.open}
        data-action="HeaderButton"
        className="flex min-h-11 min-w-11 items-center justify-center gap-2 whitespace-nowrap rounded bg-primary px-2 text-sm font-medium text-primary-foreground md:min-h-9 md:min-w-9 print:hidden"
      >
        <FilePlus2 className="h-4 w-4" aria-hidden />
        <span className="hidden lg:inline">{u.open}</span>
      </button>
      {/* In document.body: the header is a sticky z-30 stacking context that would trap the sheet. */}
      {open && createPortal(
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center print:hidden" role="dialog" aria-modal="true" aria-label={u.title}>
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-lg bg-background p-4 shadow-xl sm:rounded-lg">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold">{u.title}</h2>
              <button type="button" aria-label={u.close} onClick={() => { setOpen(false); reset(); }}>
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            {outcomes ? (
              (() => {
                const landed = outcomes.filter((o) => o.ok);
                const failed = outcomes.filter((o) => !o.ok);
                const isBill = doneType !== "" && BILL_TYPES.includes(doneType);
                const kept = landed.filter((o) => o.held).length;
                const allHeld = kept > 0 && kept === outcomes.length;
                const summary =
                  allHeld
                    ? t.common.filesHeld(kept)
                    : failed.length > 0
                    ? landed.length === 0 ? u.nothingAdded : u.partial(landed.length, outcomes.length)
                    : landed.length === 1
                      ? isBill ? u.doneBill : doneType === "clinic_visit_report" ? u.doneReport : u.donePhoto
                      : isBill ? u.doneBills(landed.length) : doneType === "clinic_visit_report" ? u.doneReports(landed.length) : u.donePhotos(landed.length);
                const href = landed.find((o) => o.href)?.href ?? null;
                return (
                  <div className="flex flex-col gap-3 text-sm">
                    <p>{summary}</p>
                    {failed.length > 0 && (
                      <ul role="alert" className="list-disc pl-5 text-red-700">
                        {failed.map((o, i) => <li key={i}>{o.file.name}: {o.error ?? u.errors.generic}</li>)}
                      </ul>
                    )}
                    {landed.map((o, i) => (
                      <div key={i} className="flex flex-col gap-1">
                        {landed.length > 1 && <span>{o.file.name}</span>}
                        {o.message && !allHeld && <span className={o.uploadId ? "" : "text-muted-foreground"}>{o.message}</span>}
                        {o.uploadId && <button type="button" onClick={() => void wrongType(o)} className="self-start text-muted-foreground underline">{u.wrongType}</button>}
                      </div>
                    ))}
                    {error && <p role="alert" className="text-red-700">{error}</p>}
                    {href && <Link href={href} onClick={() => setOpen(false)} className="font-medium text-primary underline">{u.openInbox}</Link>}
                    {failed.length > 0 && <button type="button" onClick={retryFailed} className="self-start rounded bg-primary px-3 py-2 font-medium text-primary-foreground">{u.retryFailed}</button>}
                    <button type="button" onClick={reset} className="self-start rounded border border-border px-3 py-2">{u.another}</button>
                  </div>
                );
              })()
            ) : (
              <form
                className="flex flex-col gap-3 text-sm"
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit();
                }}
              >
                <label className="flex flex-col gap-1">
                  {u.chooseFile}
                  <PhotoStorageNotice holds={holding} file={holding && types.some((k) => !BILL_TYPES.includes(k))} />
                  <input disabled={!canAdd} ref={input} type="file" multiple accept="image/*,application/pdf" onChange={(e) => {
                      const picked = Array.from(e.target.files ?? []);
                      setFiles(picked);
                      setStaged(null);
                      // One file is stored early, as before; several are stored one by one when Add file is pressed.
                      if (picked.length === 1 && !holding) void stage(picked[0]);
                    }} />
                  <span className="text-xs text-muted-foreground">{files.length > 0 ? u.filesChosen(files.length) : u.multipleHint}</span>
                </label>
                <label className="flex flex-col gap-1">
                  {u.whatIs}
                  <select value={type} onChange={(e) => setType(e.target.value as DocumentType | "")} className="rounded border border-border bg-background px-3 py-2">
                    <option value="">{u.pickOne}</option>
                    {types.map((k) => (
                      <option key={k} value={k}>{u.types[k as keyof typeof u.types]}</option>
                    ))}
                  </select>
                </label>
                {type === "resident_photo" && photoFolders.length > 1 && (
                  <label className="flex flex-col gap-1">
                    {u.folder}
                    <select value={folder || photoFolders[0]} onChange={(e) => setFolder(e.target.value)} className="rounded border border-border bg-background px-3 py-2">
                      {photoFolders.map((f) => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </label>
                )}
                {BILL_TYPES.includes(type as DocumentType) && <IPaidTick checked={iPaid} onChange={(v) => { rememberIPaid(v); setIPaid(v); }} />}
                {type === "clinic_visit_report" && (
                  <label className="flex flex-col gap-1">
                    {u.whichVisit}
                    <select value={visitId} onChange={(e) => setVisitId(e.target.value)} className="rounded border border-border bg-background px-3 py-2">
                      {visits.length === 0 && <option value="">{u.noVisit}</option>}
                      {visits.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                    </select>
                  </label>
                )}
                {(type === "resident_photo" || type === "shelter_photo") && (
                  <label className="flex flex-col gap-1">
                    {u.dateTaken}
                    <DateInput value={date} onChange={(e) => setDate(e.target.value)} className="rounded border border-border bg-background px-3 py-2" />
                  </label>
                )}
                {error && <p role="alert" className="text-red-700">{error}</p>}
                <button type="submit" disabled={files.length === 0 || !type || busy || staging} className="rounded bg-primary px-4 py-2 font-medium text-primary-foreground disabled:opacity-50">
                  {busy ? u.sending : u.send}
                </button>
              </form>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
