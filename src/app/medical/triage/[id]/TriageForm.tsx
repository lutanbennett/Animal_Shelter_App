"use client";

import { SupplierPicker } from "@/components/SupplierPicker";
import { useMoveAfterSave } from "@/components/MoveAfterSave";
import { useEffect, useState, useTransition } from "react";
import { DateInput } from "@/components/DateInput";
import { useWriteCall } from "@/lib/use-write-form";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { fileMedicalDocument, setAsideMedical, visitsForTriage, type TriageInput, type VisitOption } from "../actions";

type Option = { id: string; label: string };
type Words = Omit<Dictionary["medicalTriage"], "count" | "age" | "waiting">;

const field = "w-full rounded border border-border bg-background px-2 py-2 text-base";

/** The one form a person (and later a model) fills: which of four, which resident, and what the record needs. */
export function TriageForm({ id, s, residents, bloodTypes, procedureTypes, clinics }: { id: string; s: Words; residents: Option[]; bloodTypes: Option[]; procedureTypes: Option[]; clinics: Option[] }) {
  const move = useMoveAfterSave();
  const write = useWriteCall();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [asideNote, setAsideNote] = useState("");
  const [found, setFound] = useState<{ key: string; rows: VisitOption[] }>({ key: "", rows: [] });
  const clinicList = clinics.map((r) => ({ id: r.id, name: r.label }));
  const [v, setV] = useState<TriageInput>({ docType: "" as TriageInput["docType"], residentId: "", notAboutOneAnimal: false, date: "", typeId: "", notes: "", visit: "", clinicId: "", time: "" });
  const set = (patch: Partial<TriageInput>) => setV((old) => ({ ...old, ...patch }));
  const type = v.docType;
  const bill = type === "vet_bill";
  const test = type === "blood_test" || type === "procedure_result";
  const lookup = type && !bill && v.residentId && v.date ? `${type}|${v.residentId}|${v.date}` : "";
  const loaded = found.key === lookup && lookup !== "";
  const visits = loaded ? found.rows : [];

  useEffect(() => {
    if (!lookup) return;
    let live = true;
    const [kind, resident, date] = lookup.split("|");
    visitsForTriage(resident, date, kind !== "vet_report").then((rows) => {
      if (live) setFound({ key: lookup, rows });
    });
    return () => {
      live = false;
    };
  }, [lookup]);

  const done = (run: (requestId: string | null) => ReturnType<typeof setAsideMedical>) =>
    start(async () => {
      setError(null);
      const r = await write(run);
      if (!r.ok) setError("error" in r && r.error ? r.error : "");
      else move.push("/medical/triage");
    });

  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          done((requestId) => fileMedicalDocument(id, v, requestId));
        }}
      >
        <label className="flex flex-col gap-1 text-sm font-medium">
          {s.type}
          <select name="docType" required className={field} value={type} onChange={(e) => set({ docType: e.target.value as TriageInput["docType"], typeId: "", visit: "", notAboutOneAnimal: false })}>
            <option value="">{s.choose}</option>
            {(["vet_bill", "blood_test", "procedure_result", "vet_report"] as const).map((k) => (
              <option key={k} value={k}>{s.types[k]}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {s.resident}
          <select name="resident" className={field} disabled={v.notAboutOneAnimal} required={!v.notAboutOneAnimal} value={v.residentId} onChange={(e) => set({ residentId: e.target.value, visit: "" })}>
            <option value="">{s.choose}</option>
            {residents.map((r) => (
              <option key={r.id} value={r.id}>{r.label}</option>
            ))}
          </select>
        </label>
        {bill && (
          <>
            <label className="flex items-center gap-2 text-sm">
              <input name="noAnimal" type="checkbox" checked={v.notAboutOneAnimal} onChange={(e) => set({ notAboutOneAnimal: e.target.checked, residentId: "" })} />
              {s.notAboutOneAnimal}
            </label>
            <p className="text-sm text-muted">{s.billHint}</p>
          </>
        )}
        {type && !bill && (
          <label className="flex flex-col gap-1 text-sm font-medium">
            {s.date}
            <DateInput name="date" required className={field} value={v.date} onChange={(e) => set({ date: e.target.value, visit: "" })} />
          </label>
        )}
        {test && (
          <label className="flex flex-col gap-1 text-sm font-medium">
            {type === "blood_test" ? s.bloodType : s.procedureType}
            <select name="kind" required className={field} value={v.typeId} onChange={(e) => set({ typeId: e.target.value })}>
              <option value="">{s.choose}</option>
              {(type === "blood_test" ? bloodTypes : procedureTypes).map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
            </select>
          </label>
        )}
        {type && !bill && (
          <label className="flex flex-col gap-1 text-sm font-medium">
            {s.visit}
            <select name="visit" required={type === "vet_report"} className={field} value={v.visit} onChange={(e) => set({ visit: e.target.value })}>
              <option value="">{type === "vet_report" ? s.choose : s.noVisit}</option>
              {visits.map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
              {type === "vet_report" && loaded && visits.length === 0 && <option value="new">{s.newVisit}</option>}
            </select>
          </label>
        )}
        {type === "vet_report" && v.visit === "new" && (
          <>
            {/* Not a <label>: the picker cannot sit inside one (#clfav). */}
            <div className="flex flex-col gap-1 text-sm font-medium">
              <span>{s.clinic}</span>
              <SupplierPicker flat required suppliers={clinicList} label={s.clinic} emptyLabel={s.choose} name="clinic" value={v.clinicId} onChange={(clinicId) => set({ clinicId })} className={field} />
            </div>
            <label className="flex flex-col gap-1 text-sm font-medium">
              {s.time}
              <input name="time" type="time" required className={field} value={v.time} onChange={(e) => set({ time: e.target.value })} />
            </label>
          </>
        )}
        {type && (
          <label className="flex flex-col gap-1 text-sm font-medium">
            {type === "blood_test" ? s.results : s.notes}
            <textarea name="notes" rows={3} className={field} value={v.notes} onChange={(e) => set({ notes: e.target.value })} />
          </label>
        )}
        {error !== null && <p role="alert" className="text-sm text-danger">{error}</p>}
        <button type="submit" disabled={pending} className="rounded bg-primary px-4 py-2 text-base font-medium text-primary-foreground disabled:opacity-60">{s.file}</button>
      </form>
      <details className="rounded border border-border p-3">
        <summary className="text-sm font-medium">{s.setAside}</summary>
        <p className="mt-2 text-sm text-muted">{s.setAsideHint}</p>
        <input name="asideNote" className={`${field} mt-2`} value={asideNote} onChange={(e) => setAsideNote(e.target.value)} placeholder={s.setAsideNote} />
        <button type="button" disabled={pending} className="mt-2 rounded border border-border px-3 py-2 text-sm" onClick={() => done((requestId) => setAsideMedical(id, asideNote, requestId))}>
          {s.setAside}
        </button>
      </details>
    </div>
  );
}
