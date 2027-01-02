"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import type { Target } from "@/lib/unplaced/load";
import { placeUnplacedLine, setAsideUnplaced } from "./actions";

/** Join a line to a visit or a bill line already recorded. A null list means the login's cards do not allow that save: no control. */
export function PlaceLine({ lineId, visits, billLines }: { lineId: string; visits: Target[] | null; billLines: Target[] | null }) {
  const { t } = useI18n();
  const s = t.unplacedDocuments;
  const router = useRouter();
  const write = useWriteCall();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [visit, setVisit] = useState("");
  const [billLine, setBillLine] = useState("");

  const place = (type: "bill_line" | "clinic_visit", target: string) =>
    start(async () => {
      setError(null);
      const r = await write((requestId) => placeUnplacedLine(lineId, type, target, requestId));
      if (!r.ok) setError("error" in r && r.error ? r.error : s.couldNotSave);
      else router.refresh();
    });

  const picker = (label: string, options: Target[], value: string, set: (v: string) => void, type: "bill_line" | "clinic_visit", button: string) => (
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label={label} className="min-w-0 flex-1 rounded border border-border bg-background px-2 py-1 text-sm" value={value} onChange={(e) => set(e.target.value)}>
        <option value="">{options.length ? label : s.noneFound}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>{o.label}</option>
        ))}
      </select>
      <button type="button" disabled={pending || !value} className="rounded border border-border px-3 py-1 text-sm disabled:opacity-50" onClick={() => place(type, value)}>
        {button}
      </button>
    </div>
  );

  return (
    <div className="mt-2 flex flex-col gap-2">
      {visits && picker(s.pickVisit, visits, visit, setVisit, "clinic_visit", s.joinVisit)}
      {billLines && picker(s.pickBillLine, billLines, billLine, setBillLine, "bill_line", s.joinBill)}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

/** "This is not ours to place", with the reason. */
export function SetAside({ documentId }: { documentId: string }) {
  const { t } = useI18n();
  const s = t.unplacedDocuments;
  const router = useRouter();
  const write = useWriteCall();
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input aria-label={s.setAsideReason} placeholder={s.setAsideReason} className="min-w-0 flex-1 rounded border border-border bg-background px-2 py-1 text-sm" value={note} onChange={(e) => setNote(e.target.value)} />
      <button
        type="button"
        disabled={pending || !note.trim()}
        className="rounded border border-border px-3 py-1 text-sm disabled:opacity-50"
        onClick={() =>
          start(async () => {
            setError(null);
            const r = await write((requestId) => setAsideUnplaced(documentId, note, requestId));
            if (!r.ok) setError("error" in r && r.error ? r.error : s.couldNotSave);
            else router.refresh();
          })
        }
      >
        {s.setAside}
      </button>
      {error && <p role="alert" className="w-full text-sm text-danger">{error}</p>}
    </div>
  );
}
