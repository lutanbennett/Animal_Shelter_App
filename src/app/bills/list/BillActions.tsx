"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, Pencil } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { voidBill, type BillInput } from "./actions";
import { BillForm } from "./BillForm";
import { useBillOptions } from "./BillOptions";

const inputClass =
  "w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/** Change (which also names the supplier) and Void on one bill. The page draws this only for bills.all with bills.correct. */
export function BillActions({ bill }: { bill: BillInput }) {
  const { options, others: all } = useBillOptions();
  const others = all.filter((o) => o.id !== bill.id);
  const { t } = useI18n();
  const c = t.bills.correct;
  const router = useRouter();
  const write = useWriteCall();
  const [mode, setMode] = useState<"none" | "change" | "void">("none");
  const [reason, setReason] = useState("");
  const [keptId, setKeptId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (mode === "change") return <BillForm options={options} initial={bill} onDone={() => setMode("none")} />;
  if (mode === "none") {
    return (
      <div className="flex flex-wrap gap-2">
        <ActionButton icon={Pencil} compact onClick={() => setMode("change")}>{c.change}</ActionButton>
        <ActionButton icon={Ban} compact variant="danger" onClick={() => setMode("void")}>{c.void}</ActionButton>
      </div>
    );
  }
  const confirmVoid = () =>
    startTransition(async () => {
      setMessage(null);
      const result = await write((id) => voidBill(bill.id, reason, keptId, id));
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setMode("none");
      router.refresh();
    });
  return (
    <div className="flex flex-col gap-3 rounded border border-border bg-background p-3">
      <label className="flex flex-col gap-1 text-sm font-medium text-muted">
        {c.duplicateOf}
        <select value={keptId} onChange={(e) => setKeptId(e.target.value)} className={inputClass}>
          <option value="">{c.noDuplicate}</option>
          {others.map((o) => (
            <option key={o.id} value={o.id}>{o.label}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-muted">
        {c.reasonVoid}
        <input name="void-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} />
      </label>
      {message && <p className="text-sm text-danger">{message}</p>}
      <div className="flex flex-wrap gap-2">
        <ActionButton icon={Ban} variant="danger" disabled={pending || !reason.trim()} onClick={confirmVoid}>{c.confirmVoid}</ActionButton>
        <ActionButton icon={Ban} disabled={pending} onClick={() => { setMode("none"); setMessage(null); }}>{c.cancel}</ActionButton>
      </div>
    </div>
  );
}
