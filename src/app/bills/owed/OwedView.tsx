"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Undo2 } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { uploadAttachmentFile } from "@/components/AttachmentUploader";
import { BillPhotosSection, type BillPhoto } from "@/components/BillPhotosSection";
import { DateInput } from "@/components/DateInput";
import { PhotoStorageNotice, usePhotoStorage } from "@/components/PhotoStorage";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { formatBahtExact, formatDate, formatMonth, todayIso } from "@/lib/format";
import { remitBills, undoRemittance } from "./actions";
import { SlipRefField } from "../SlipRefField";
import { setSlipRef } from "../actions";

type BillFields = { bill_id: string; bill_date: string | null; bill_period: string | null; amount: number | string; supplier_name: string | null; note: string | null };
export type OwedBill = BillFields & { payee_kind: "user" | "contact"; payee_id: string; payee_name: string | null };
export type Remittance = {
  id: string;
  payee_name: string | null;
  paid_on: string;
  amount: number | string;
  note: string | null;
  undone_at: string | null;
  undo_reason: string | null;
  bills: BillFields[] | null;
};

const inputClass =
  "w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";
const labelClass = "flex min-w-0 flex-col gap-1 text-sm font-medium text-muted";
const sum = (list: { amount: number | string }[]) => Math.round(list.reduce((a, b) => a + Number(b.amount) * 100, 0)) / 100;

function useBillLine() {
  const { t, locale, region } = useI18n();
  return (b: BillFields) =>
    [
      // A bill dated to a month or year keeps only the first of it (bill_period).
      b.bill_date ? formatDate(b.bill_date, locale) : b.bill_period ? formatMonth(b.bill_period, locale, true) : t.repayPeople.noDate,
      b.supplier_name ?? t.repayPeople.noSupplier,
      b.note,
    ]
      .filter(Boolean)
      .join(" · ");
}

function PersonOwed({ bills }: { bills: OwedBill[] }) {
  const { t, locale, region } = useI18n();
  const r = t.repayPeople;
  const router = useRouter();
  const write = useWriteCall();
  const storage = usePhotoStorage();
  const line = useBillLine();
  const [ticked, setTicked] = useState<string[]>([]);
  const [paidOn, setPaidOn] = useState(todayIso());
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const idWrite = useWriteCall();
  const [txnRef, setTxnRef] = useState("");
  const [keepBoth, setKeepBoth] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [pickKey, setPickKey] = useState(0);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const chosen = bills.filter((b) => ticked.includes(b.bill_id));
  const total = sum(chosen);

  const record = () =>
    startTransition(async () => {
      setMessage(null);
      const result = await write((id) =>
        remitBills({ kind: bills[0].payee_kind, payeeId: bills[0].payee_id, billIds: chosen.map((b) => b.bill_id), paidOn, note, expected: total }, id),
      );
      if (!result.ok) {
        setMessage({ ok: false, text: result.error });
        router.refresh();
        return;
      }
      // The repayment stands whatever happens to the slip, which its entry below can take again.
      let failed: string | null = null;
      let first = true;
      for (const file of files) {
        const up = await uploadAttachmentFile(t, `/api/bills/bill_remittance/${result.id}?purpose=payment_slip`, file, () => {});
        if (up.error) failed = up.error;
        else if (first && txnRef.trim() && up.attachment?.attachmentId) {
          const sr = await idWrite((id) => setSlipRef(up.attachment!.attachmentId, txnRef, keepBoth, id));
          if (!sr.ok) failed = sr.error;
        }
        first = false;
      }
      setTicked([]);
      setNote("");
      setFiles([]);
      setTxnRef("");
      setKeepBoth(false);
      setMessage(failed ? { ok: false, text: `${r.slipFailed} ${failed}` } : { ok: true, text: r.recorded });
      router.refresh();
    });

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4" aria-label={bills[0].payee_name ?? ""}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-foreground">{bills[0].payee_name}</h2>
        <span className="font-medium text-foreground">{r.owed(formatBahtExact(sum(bills), locale, region.currencyCode))}</span>
      </div>
      <label className={labelClass}>
        {r.slip}
        <PhotoStorageNotice />
        <input key={pickKey} name="slip" type="file" accept="image/*,application/pdf" multiple disabled={!storage.usable} onChange={(e) => setFiles(Array.from(e.target.files ?? []))} className={inputClass} />
      </label>
      {files.length > 0 && <SlipRefField value={txnRef} onChange={setTxnRef} keepBoth={keepBoth} onKeepBoth={setKeepBoth} onBlocked={setBlocked} onStop={() => { setFiles([]); setPickKey((k) => k + 1); }} />}
      <fieldset className="flex flex-col gap-1">
        <legend className="text-sm font-medium text-muted">{r.bills}</legend>
        <label className="flex min-h-11 items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={chosen.length === bills.length} onChange={(e) => setTicked(e.target.checked ? bills.map((b) => b.bill_id) : [])} />
          {r.tickAll}
        </label>
        {bills.map((b) => (
          <label key={b.bill_id} className="flex min-h-11 items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              name="owed-bill"
              checked={ticked.includes(b.bill_id)}
              onChange={(e) => setTicked((v) => (e.target.checked ? [...v, b.bill_id] : v.filter((x) => x !== b.bill_id)))}
            />
            <span className="min-w-0 flex-1">{line(b)}</span>
            <span>{formatBahtExact(Number(b.amount), locale, region.currencyCode)}</span>
          </label>
        ))}
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          {r.paidOn}
          <DateInput value={paidOn} onChange={(e) => setPaidOn(e.target.value)} className={inputClass} />
        </label>
        <label className={labelClass}>
          {r.note}
          <input name="repay-note" value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
        </label>
      </div>
      <p className="text-sm font-medium text-foreground">{r.selected(formatBahtExact(total, locale, region.currencyCode))}</p>
      <div>
        <ActionButton variant="primary" icon={ACTION_ICONS.save} disabled={pending || blocked || chosen.length === 0 || total < 0} onClick={record}>
          {r.record}
        </ActionButton>
      </div>
      {message && <p role="status" className={`text-sm ${message.ok ? "text-success" : "text-danger"}`}>{message.text}</p>}
    </section>
  );
}

function PastRepayment({ item, slips }: { item: Remittance; slips: BillPhoto[] }) {
  const { t, locale, region } = useI18n();
  const r = t.repayPeople;
  const router = useRouter();
  const write = useWriteCall();
  const line = useBillLine();
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const undo = () =>
    startTransition(async () => {
      const result = await write((id) => undoRemittance(item.id, reason, id));
      setMessage(result.ok ? { ok: true, text: r.undoneDone } : { ok: false, text: result.error });
      router.refresh();
    });

  return (
    <li id={`repayment-${item.id}`} className={`flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 scroll-mt-20 text-sm ${item.undone_at ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-medium text-foreground">{item.payee_name}</span>
        <span className="font-medium text-foreground">{formatBahtExact(Number(item.amount), locale, region.currencyCode)}</span>
      </div>
      <span className="text-xs text-muted">{[formatDate(item.paid_on, locale), item.note].filter(Boolean).join(" · ")}</span>
      <ul className="flex flex-col gap-1 text-xs text-muted">
        {(item.bills ?? []).map((b) => (
          <li key={b.bill_id} className="flex flex-wrap justify-between gap-2">
            <span>{line(b)}</span>
            <span>{formatBahtExact(Number(b.amount), locale, region.currencyCode)}</span>
          </li>
        ))}
      </ul>
      {item.undone_at && <span className="text-xs font-medium text-danger">{r.undone(item.undo_reason ?? "")}</span>}
      <BillPhotosSection kind="bill_remittance" ownerId={item.id} photos={[]} canAdd={false} slips={slips} canAddSlip={!item.undone_at} />
      {!item.undone_at && (
        <div className="flex flex-wrap items-end gap-3">
          <label className={`${labelClass} flex-1 basis-48`}>
            {r.undoReason}
            <input name="undo-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} />
          </label>
          <ActionButton variant="danger" icon={Undo2} disabled={pending || !reason.trim()} onClick={undo}>
            {r.undo}
          </ActionButton>
        </div>
      )}
      {message && <p role="status" className={`text-sm ${message.ok ? "text-success" : "text-danger"}`}>{message.text}</p>}
    </li>
  );
}

export function OwedView({ owed, remittances, slips }: { owed: OwedBill[]; remittances: Remittance[]; slips: Record<string, BillPhoto[]> }) {
  const { t } = useI18n();
  const r = t.repayPeople;
  const people = new Map<string, OwedBill[]>();
  for (const b of owed) {
    const key = `${b.payee_kind}:${b.payee_id}`;
    people.set(key, [...(people.get(key) ?? []), b]);
  }
  return (
    <>
      {people.size === 0 ? <p className="text-sm text-muted">{r.nothingOwed}</p> : [...people].map(([key, bills]) => <PersonOwed key={key} bills={bills} />)}
      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">{r.past}</h2>
        {remittances.length === 0 ? (
          <p className="text-sm text-muted">{r.pastNone}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {remittances.map((item) => (
              <PastRepayment key={item.id} item={item} slips={slips[item.id] ?? []} />
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
