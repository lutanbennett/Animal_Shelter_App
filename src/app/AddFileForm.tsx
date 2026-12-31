"use client";

import { useMoveAfterSave } from "@/components/MoveAfterSave";
import { useEffect, useRef, useState } from "react";
import Link from "@/components/Link";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { discardDocumentUpload, listVisitsForReport, readFileWords, recordDocumentUpload, registerStagedUpload, type VisitChoice, type WordsRead } from "./upload-centre-actions";
import { ResidentPicker, type ResidentOption } from "@/components/ResidentPicker";
import { IPaidTick } from "@/components/IPaidTick";
import { useIPaid } from "@/lib/bills/paid-memory";
import { BILL_TYPES, STAGED_TYPES, type DocumentType } from "@/lib/uploads/document-types";
import { todayIso } from "@/lib/format";
import { DateInput } from "@/components/DateInput";
import { PhotoStorageNotice, usePhotoStorage } from "@/components/PhotoStorage";
import { statusLabel } from "@/lib/i18n/enum-labels";
import { canHold } from "@/lib/uploads/resident-path";

type Outcome = { file: File; ok: boolean; held?: boolean; error?: string; uploadId: string; message: string; href: string | null };

/**
 * The Add a file form: the header's sheet and the assistant's paperclip (#updct t4) both draw it, so there is one way a file is
 * typed, stored and filed. The person says what it is (the type is a value in state, never implied by a button), the type's own
 * route saves it and its record, and document_uploads keeps chosen_type. With `assistant` set the files were already picked and
 * nothing at all is stored until Save.
 */
export function AddFileForm({
  neutralTypes = [],
  residentTypes = [],
  photoFolders = [],
  residentId: pageResidentId,
  initialFiles = [],
  initialWords = "",
  residents,
  assistant = false,
  onLeave,
  onDone,
}: {
  neutralTypes?: DocumentType[];
  residentTypes?: DocumentType[];
  photoFolders?: string[];
  /** The animal the file is about; null offers only the types that need none. */
  residentId: string | null;
  initialFiles?: File[];
  assistant?: boolean;
  /** Words already typed with the files (the assistant's box). */
  initialWords?: string;
  /** The assistant's "which animal?" list; the sheet takes the animal from the page's address, or from the words. */
  residents?: ResidentOption[];
  /** The form is being left for another page (a blood-work form, the Bills inbox). */
  onLeave: () => void;
  /** The assistant's Close after a result. */
  onDone?: () => void;
}) {
  const storage = usePhotoStorage();
  const { t } = useI18n();
  const u = t.uploadCentre;
  // #updct t5: what the words say, and what the person chose instead. A person's own choice always wins over the words.
  const [words, setWords] = useState(initialWords);
  const [read, setRead] = useState<{ words: string; got: WordsRead | null } | null>(null);
  const reading = words.trim() !== "" && read?.words !== words;
  const got = words.trim() ? read?.got : null;
  const [chosenResident, setChosenResident] = useState<string | null>(null);
  const named = got?.animals ?? [];
  const askWhich = named.length > 1 && !named.some((r) => r.id === pageResidentId);
  const residentId = chosenResident ?? (named.length === 1 ? named[0].id : askWhich ? null : pageResidentId);

  useEffect(() => {
    if (!words.trim()) return;
    let live = true;
    const timer = setTimeout(() => {
      void readFileWords(words)
        .catch(() => null)
        .then((g) => live && setRead({ words, got: g }));
    }, 400);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [words]);

  const offered = residentId ? residentTypes : neutralTypes;
  // Drive disconnected: only what can be held is offered (canHold).
  const holding = !storage.usable && storage.holding && offered.some((k) => canHold(k, residentId));
  const types = holding ? offered.filter((k) => canHold(k, residentId)) : offered;
  const canAdd = storage.usable || holding;
  const [files, setFiles] = useState<File[]>(initialFiles);
  const [type, setType] = useState<DocumentType | "">("");
  const [folder, setFolder] = useState("");
  const [typedDate, setDate] = useState<string | null>(null);
  const date = typedDate ?? got?.date ?? todayIso();
  const [typedBillDate, setBillDate] = useState<string | null>(null);
  const billDate = typedBillDate ?? got?.date ?? "";
  const [typedAmount, setAmount] = useState<string | null>(null);
  // One amount cannot belong to several files: each becomes its own bill.
  const amount = files.length === 1 ? (typedAmount ?? got?.amount ?? "") : "";
  const [typedSupplier, setSupplier] = useState<string | null>(null);
  const supplierId = typedSupplier ?? (got?.supplierIds.length === 1 ? got.supplierIds[0] : "");
  const hasBillWords = !!got && !!(got.date || got.amount || got.supplierIds.length);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState<Outcome[] | null>(null);
  const [doneType, setDoneType] = useState<DocumentType | "">("");
  // The file stored once in Drive before the person says what it is (/api/uploads/stage); only the staged types are filed from it.
  const [staged, setStaged] = useState<{ driveFileId: string; fileName: string; mimeType: string } | null>(null);
  const [staging, setStaging] = useState(false);
  const [visits, setVisits] = useState<VisitChoice[]>([]);
  const [typedVisit, setVisitId] = useState<string | null>(null);
  // The visit on the day (and at the clinic) the words name; with a day but no visit on it, none is chosen.
  const onDay = got?.date ? visits.filter((v) => v.date === got.date) : null;
  const atClinic = onDay?.filter((v) => got!.supplierIds.includes(v.clinicId ?? "")) ?? [];
  const wordsVisit = onDay ? (atClinic.length === 1 ? atClinic[0].id : onDay.length === 1 ? onDay[0].id : "") : null;
  const visitId = typedVisit !== null && visits.some((v) => v.id === typedVisit) ? typedVisit : (wordsVisit ?? visits[0]?.id ?? "");
  // "I paid for this" on a bill photo (#whopd t4): the person who took it paid with their own money. Starts on their last choice.
  const [iPaid, setIPaid] = useIPaid();
  const move = useMoveAfterSave();
  const register = useWriteCall();
  const wantsStaging = types.some((k) => STAGED_TYPES.includes(k));

  useEffect(() => {
    if (type !== "clinic_visit_report" || !residentId) return;
    let live = true;
    void listVisitsForReport(residentId).then((v) => {
      if (!live) return;
      setVisits(v);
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
      onLeave();
      move.push(`/blood-tests/new?residentId=${residentId}&upload=${reg.uploadId}`);
      return { file: f, ok: true, uploadId: reg.uploadId, message: "", href: null };
    }
    const res = await fetch(`/api/uploads/${reg.uploadId}/attach`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        chosen === "clinic_visit_report"
          ? { ownerId: visitId }
          : isBill
            ? {
                ownerId: "",
                paidByTaker: iPaid,
                billDate: billDate || undefined,
                amount,
                supplierId,
                words,
                fromWords: [
                  typedBillDate === null && billDate ? "bill_date" : null,
                  typedAmount === null && amount ? "amount" : null,
                  typedSupplier === null && supplierId ? "supplier_id" : null,
                ].filter(Boolean),
              }
            : { ownerId: residentId ?? "", category: chosen === "shelter_photo" ? "Shelter" : folder || photoFolders[0] || "", dateTaken: date },
      ),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      const notSaved = isBill ? u.stagedNotSavedBill : chosen === "clinic_visit_report" ? u.stagedNotFiled : u.stagedNotSavedPhoto;
      return fail(f, `${notSaved} ${json.error ?? ""}`.trim());
    }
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

  function reset() {
    setFiles([]);
    setType("");
    setError(null);
    setOutcomes(null);
    setStaged(null);
    setWords("");
    setChosenResident(null);
    setDate(null);
    setBillDate(null);
    setAmount(null);
    setSupplier(null);
    setVisitId(null);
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

  // A change of animal can take the picked kind off the list; never send a kind that is not offered.
  if (type && !types.includes(type)) setType("");

  const fromWords = (on: boolean) => (on ? <span className="text-xs text-muted-foreground">{u.fromWords}</span> : null);
  const field = "rounded border border-border bg-background px-3 py-2";

  return (
    <>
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
                    {href && <Link href={href} onClick={onLeave} className="font-medium text-primary underline">{u.openInbox}</Link>}
                    {failed.length > 0 && <button type="button" onClick={retryFailed} className="self-start rounded bg-primary px-3 py-2 font-medium text-primary-foreground">{u.retryFailed}</button>}
                    <button type="button" onClick={onDone ?? reset} className="self-start rounded border border-border px-3 py-2">{onDone ? u.close : u.another}</button>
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
                {assistant ? (
                  <div className="flex flex-col gap-1">
                    <PhotoStorageNotice holds={holding} file={holding && types.some((k) => !BILL_TYPES.includes(k))} />
                    <ul className="list-disc pl-5">
                      {files.map((f, i) => <li key={i} className="break-all">{f.name}</li>)}
                    </ul>
                  </div>
                ) : (
                <label className="flex flex-col gap-1">
                  {u.chooseFile}
                  <PhotoStorageNotice holds={holding} file={holding && types.some((k) => !BILL_TYPES.includes(k))} />
                  <input disabled={!canAdd} ref={input} type="file" multiple accept="image/*,application/pdf" onChange={(e) => {
                      const picked = Array.from(e.target.files ?? []);
                      setFiles(picked);
                      setStaged(null);
                      // One file is stored early, as before; several are stored one by one when Add file is pressed.
                      if (picked.length === 1 && !holding && !assistant) void stage(picked[0]);
                    }} />
                  <span className="text-xs text-muted-foreground">{files.length > 0 ? u.filesChosen(files.length) : u.multipleHint}</span>
                </label>
                )}
                <label className="flex flex-col gap-1">
                  {u.words}
                  <textarea value={words} rows={2} maxLength={1000} onChange={(e) => setWords(e.target.value)} className={field} />
                  <span className="text-xs text-muted-foreground">{reading ? u.reading : u.wordsHint}</span>
                </label>
                {residents && residentTypes.length > neutralTypes.length ? (
                  <div className="flex flex-col gap-1">
                    {t.assistant.attach.animal}
                    <ResidentPicker
                      single
                      residents={residents}
                      selectedIds={residentId ? [residentId] : []}
                      onChange={(ids) => setChosenResident(ids[0] ?? null)}
                      triggerLabel={t.assistant.attach.chooseAnimal}
                    />
                  </div>
                ) : null}
                {named.length > 1 && (
                  <fieldset className="flex flex-col gap-1">
                    <legend>{u.whichAnimal}</legend>
                    {named.map((r) => (
                      <label key={r.id} className="flex min-h-11 items-center gap-2 md:min-h-9">
                        <input type="radio" name="which-animal" checked={residentId === r.id} onChange={() => setChosenResident(r.id)} />
                        {[r.name, r.thai_name, r.code, r.current_status ? statusLabel(t, r.current_status) : null].filter(Boolean).join(" · ")}
                      </label>
                    ))}
                  </fieldset>
                )}
                {named.length === 1 && residentId === named[0].id && (
                  <p className="flex flex-col">
                    {u.animalIs([named[0].name, named[0].code].filter(Boolean).join(" · "))}
                    {fromWords(chosenResident === null)}
                  </p>
                )}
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
                {BILL_TYPES.includes(type as DocumentType) && <IPaidTick checked={iPaid} onChange={setIPaid} />}
                {BILL_TYPES.includes(type as DocumentType) && !holding && hasBillWords && (
                  <>
                    <label className="flex flex-col gap-1">
                      {u.billDate}
                      <DateInput value={billDate} onChange={(e) => setBillDate(e.target.value)} className={field} />
                      {fromWords(typedBillDate === null && !!got?.date)}
                    </label>
                    {files.length === 1 && (
                      <label className="flex flex-col gap-1">
                        {u.amount}
                        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/,/g, ""))} pattern="\d{1,9}(\.\d{1,2})?" className={field} />
                        {fromWords(typedAmount === null && !!got?.amount)}
                      </label>
                    )}
                    <label className="flex flex-col gap-1">
                      {u.from}
                      <select value={supplierId} onChange={(e) => setSupplier(e.target.value)} className={field}>
                        <option value="">{u.pickOne}</option>
                        {got!.suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                      </select>
                      {fromWords(typedSupplier === null && !!supplierId)}
                      {typedSupplier === null && got!.supplierIds.length > 1 && (
                        <span className="text-xs">{u.whichSupplier(got!.suppliers.filter((x) => got!.supplierIds.includes(x.id)).map((x) => x.name).join(", "))}</span>
                      )}
                    </label>
                  </>
                )}
                {type === "clinic_visit_report" && (
                  <label className="flex flex-col gap-1">
                    {u.whichVisit}
                    <select value={visitId} onChange={(e) => setVisitId(e.target.value)} className="rounded border border-border bg-background px-3 py-2">
                      {visits.length === 0 && <option value="">{u.noVisit}</option>}
                      {visits.length > 0 && !visitId && <option value="">{u.pickOne}</option>}
                      {visits.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                    </select>
                    {fromWords(typedVisit === null && !!wordsVisit)}
                    {typedVisit === null && wordsVisit === "" && visits.length > 0 && <span className="text-xs">{u.noVisitThatDay}</span>}
                  </label>
                )}
                {(type === "resident_photo" || type === "shelter_photo") && (
                  <label className="flex flex-col gap-1">
                    {u.dateTaken}
                    <DateInput value={date} onChange={(e) => setDate(e.target.value)} className="rounded border border-border bg-background px-3 py-2" />
                    {fromWords(typedDate === null && !!got?.date)}
                  </label>
                )}
                {error && <p role="alert" className="text-red-700">{error}</p>}
                <button type="submit" disabled={files.length === 0 || !type || !canAdd || busy || staging || reading} className="rounded bg-primary px-4 py-2 font-medium text-primary-foreground disabled:opacity-50">
                  {busy ? u.sending : assistant ? t.common.save : u.send}
                </button>
              </form>
            )}
    </>
  );
}
