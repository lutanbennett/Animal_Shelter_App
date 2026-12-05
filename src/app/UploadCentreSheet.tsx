"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FilePlus2, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { discardDocumentUpload, listVisitsForReport, recordDocumentUpload, registerStagedUpload, type VisitChoice } from "./upload-centre-actions";
import { BILL_TYPES, STAGED_TYPES, type DocumentType } from "@/lib/uploads/document-types";
import { todayIso } from "@/lib/format";
import { DateInput } from "@/components/DateInput";

const RESIDENT_PATH = /^\/residents\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(\/|$)/i;

type Done = { uploadId: string; type: DocumentType; message: string; href: string | null };

/**
 * The sheet behind the floating control. The person picks the file, says what it is (the type is a value in state, never implied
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
  const { t } = useI18n();
  const u = t.uploadCentre;
  const pathname = usePathname();
  const residentId = RESIDENT_PATH.exec(pathname)?.[1] ?? null;
  const types = residentId ? residentTypes : neutralTypes;
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [type, setType] = useState<DocumentType | "">("");
  const [folder, setFolder] = useState("");
  const [date, setDate] = useState(todayIso());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  // The file stored once in Drive before the person says what it is (/api/uploads/stage); only the staged types are filed from it.
  const [staged, setStaged] = useState<{ driveFileId: string; fileName: string; mimeType: string } | null>(null);
  const [staging, setStaging] = useState(false);
  const [visits, setVisits] = useState<VisitChoice[]>([]);
  const [visitId, setVisitId] = useState("");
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

  async function submitStaged(chosen: DocumentType, f: File) {
    const isBill = BILL_TYPES.includes(chosen);
    if (!residentId && !isBill) return setError(u.errors.generic);
    if (chosen === "clinic_visit_report" && !visitId) return setError(u.noVisit);
    let s = staged;
    if (!s) {
      // The early upload failed or has not finished: store it now, still before any form or filing.
      const body = new FormData();
      body.set("file", f);
      const res = await fetch("/api/uploads/stage", { method: "POST", body });
      const json = (await res.json().catch(() => ({}))) as { error?: string; driveFileId?: string; fileName?: string; mimeType?: string };
      if (!res.ok || !json.driveFileId) return setError(json.error ?? u.errors.generic);
      s = { driveFileId: json.driveFileId, fileName: json.fileName ?? f.name, mimeType: json.mimeType ?? f.type };
      setStaged(s);
    }
    const reg = await register((id) => registerStagedUpload({ chosenType: chosen, driveFileId: s.driveFileId, fileName: s.fileName, mimeType: s.mimeType, residentId: isBill ? null : residentId }, id));
    if (!reg.ok || !("uploadId" in reg)) return setError(reg.ok ? u.errors.generic : (reg.error ?? u.errors.generic));
    if (chosen === "blood_work") {
      // The activity's own form opens with the file already on it; its Save files the file by reference.
      setOpen(false);
      router.push(`/blood-tests/new?residentId=${residentId}&upload=${reg.uploadId}`);
      return;
    }
    const res = await fetch(`/api/uploads/${reg.uploadId}/attach`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        chosen === "clinic_visit_report"
          ? { ownerId: visitId }
          : { ownerId: residentId ?? "", category: chosen === "shelter_photo" ? "Shelter" : folder || photoFolders[0] || "", dateTaken: date },
      ),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setDone({ uploadId: reg.uploadId, type: chosen, message: u.stagedNotFiled, href: null });
      return setError(json.error ?? u.errors.generic);
    }
    setDone({
      uploadId: reg.uploadId,
      type: chosen,
      message: isBill ? u.doneBill : chosen === "clinic_visit_report" ? u.doneReport : u.donePhoto,
      href: isBill ? "/bills" : null,
    });
  }
  const input = useRef<HTMLInputElement>(null);
  const record = useWriteCall();
  const discard = useWriteCall();

  if (types.length === 0) return null;

  function reset() {
    setFile(null);
    setType("");
    setError(null);
    setDone(null);
    if (input.current) input.current.value = "";
  }

  async function submit() {
    if (!file || !type) return;
    setBusy(true);
    setError(null);
    try {
      if (STAGED_TYPES.includes(type)) {
        await submitStaged(type, file);
        return;
      }
      const body = new FormData();
      body.set("file", file);
      let url = "/api/bills/new";
      if (type === "resident_photo" || type === "shelter_photo") {
        if (!residentId) return setError(u.errors.generic);
        body.set("category", type === "shelter_photo" ? "Shelter" : folder || photoFolders[0] || "");
        body.set("dateTaken", date);
        url = type === "shelter_photo" ? `/api/photos/shelter/${residentId}` : `/api/residents/${residentId}/photos`;
      }
      const res = await fetch(url, { method: "POST", body });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        cardId?: string;
        attachmentId?: string;
        driveFileId?: string;
        mimeType?: string;
      };
      if (!res.ok || !json.driveFileId) return setError(json.error ?? u.errors.generic);
      const isBill = BILL_TYPES.includes(type);
      const recordId = isBill ? json.cardId : json.attachmentId;
      if (!recordId) return setError(u.errors.generic);
      const saved = await record((id) =>
        recordDocumentUpload(
          {
            chosenType: type,
            driveFileId: json.driveFileId!,
            fileName: file.name,
            mimeType: json.mimeType ?? file.type,
            residentId: isBill ? null : residentId,
            recordKind: isBill ? "bills_inbox" : "attachments",
            recordId,
          },
          id,
        ),
      );
      setDone({
        // The file and its record are already saved; if only this note failed, say so rather than hide the file.
        uploadId: saved.ok && "uploadId" in saved ? saved.uploadId : "",
        type,
        message: isBill ? u.doneBill : u.donePhoto,
        href: isBill ? "/bills" : null,
      });
      if (!saved.ok) setError(saved.error ?? u.errors.generic);
    } catch {
      setError(u.errors.generic);
    } finally {
      setBusy(false);
    }
  }

  async function wrongType() {
    if (!done?.uploadId) return;
    const r = await discard((id) => discardDocumentUpload(done.uploadId, id));
    setError(r.ok ? null : (r.error ?? u.errors.generic));
    if (r.ok) setDone({ ...done, uploadId: "", message: u.discarded, href: done.href });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={u.open}
        className="fixed bottom-20 right-3 z-40 flex h-12 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground shadow-lg md:bottom-6 md:right-6 print:hidden"
      >
        <FilePlus2 className="h-5 w-5" aria-hidden />
        <span className="hidden sm:inline">{u.open}</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center print:hidden" role="dialog" aria-modal="true" aria-label={u.title}>
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-lg bg-background p-4 shadow-xl sm:rounded-lg">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold">{u.title}</h2>
              <button type="button" aria-label={u.close} onClick={() => { setOpen(false); reset(); }}>
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            {done ? (
              <div className="flex flex-col gap-3 text-sm">
                <p>{done.message}</p>
                {error && <p role="alert" className="text-red-700">{error}</p>}
                {done.href && <Link href={done.href} onClick={() => setOpen(false)} className="font-medium text-primary underline">{u.openInbox}</Link>}
                {done.uploadId && (
                  <button type="button" onClick={wrongType} className="self-start text-muted-foreground underline">{u.wrongType}</button>
                )}
                <button type="button" onClick={reset} className="self-start rounded border border-border px-3 py-2">{u.another}</button>
              </div>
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
                  <input ref={input} type="file" accept="image/*,application/pdf" onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      setFile(f);
                      if (f) void stage(f);
                    }} />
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
                <button type="submit" disabled={!file || !type || busy || staging} className="rounded bg-primary px-4 py-2 font-medium text-primary-foreground disabled:opacity-50">
                  {busy ? u.sending : u.send}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
