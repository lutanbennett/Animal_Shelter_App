"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Ban } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { BillDateField } from "@/components/BillDateField";
import type { DatePrecision } from "@/lib/bills/date-precision";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { correctBill, voidBill } from "./correct-actions";

const inputClass =
  "rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

export type BillToChange = {
  table: "general_bills" | "utility_bills";
  id: string;
  amount: string;
  vat: string;
  note: string;
  precision: DatePrecision;
  /** YYYY-MM-DD, YYYY-MM or YYYY according to the precision, "" for none. */
  dateValue: string;
};

/**
 * Change and Void on one filed bill. The page draws this only for a login holding bills.correct (the activity correctBill and voidBill
 * ask, with the table's own); an action the login may not do is never drawn. `others` are the bills a void may point at as the one kept.
 */
export function BillRowActions({ bill, others }: { bill: BillToChange; others: { id: string; label: string }[] }) {
  const { t } = useI18n();
  const c = t.bills.correct;
  const router = useRouter();
  const write = useWriteCall();
  const [mode, setMode] = useState<"none" | "change" | "void">("none");
  const [amount, setAmount] = useState(bill.amount);
  const [vat, setVat] = useState(bill.vat);
  const [note, setNote] = useState(bill.note);
  const [precision, setPrecision] = useState<DatePrecision>(bill.precision);
  const [date, setDate] = useState(bill.dateValue);
  const [reason, setReason] = useState("");
  const [keptId, setKeptId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const finish = (result: { ok: boolean; error?: string }) => {
    if (!result.ok) {
      setMessage(result.error ?? "");
      return;
    }
    setMode("none");
    setReason("");
    router.refresh();
  };
  const saveChange = () =>
    startTransition(async () => {
      setMessage(null);
      finish(await write((id) => correctBill(bill.table, bill.id, { amount, vat, note, date, datePrecision: precision, reason }, id)));
    });
  const saveVoid = () =>
    startTransition(async () => {
      setMessage(null);
      finish(await write((id) => voidBill(bill.table, bill.id, reason, keptId, id)));
    });

  if (mode === "none") {
    return (
      <div className="flex flex-wrap gap-2">
        <ActionButton icon={Pencil} compact onClick={() => setMode("change")}>{c.change}</ActionButton>
        <ActionButton icon={Ban} compact variant="danger" onClick={() => setMode("void")}>{c.void}</ActionButton>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded border border-border bg-background p-3">
      {mode === "change" && (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm font-medium text-muted">
              {c.amount}
              <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" className={`${inputClass} w-36`} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-muted">
              {c.vat}
              <input value={vat} onChange={(e) => setVat(e.target.value)} inputMode="decimal" className={`${inputClass} w-36`} />
            </label>
          </div>
          <BillDateField precision={precision} value={date} onChange={(p, v) => { setPrecision(p); setDate(v); }} />
          <label className="flex flex-col gap-1 text-sm font-medium text-muted">
            {c.note}
            <input value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
          </label>
        </>
      )}
      {mode === "void" && (
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {c.duplicateOf}
          <select value={keptId} onChange={(e) => setKeptId(e.target.value)} className={inputClass}>
            <option value="">{c.noDuplicate}</option>
            {others.map((o) => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </select>
        </label>
      )}
      <label className="flex flex-col gap-1 text-sm font-medium text-muted">
        {mode === "change" ? c.reasonChange : c.reasonVoid}
        <input value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} />
      </label>
      {message && <p className="text-sm text-danger">{message}</p>}
      <div className="flex flex-wrap gap-2">
        <ActionButton icon={mode === "change" ? Pencil : Ban} variant={mode === "change" ? "primary" : "danger"} disabled={pending || !reason.trim()} onClick={mode === "change" ? saveChange : saveVoid}>
          {mode === "change" ? c.saveChange : c.confirmVoid}
        </ActionButton>
        <ActionButton icon={Ban} disabled={pending} onClick={() => { setMode("none"); setMessage(null); }}>{c.cancel}</ActionButton>
      </div>
    </div>
  );
}
