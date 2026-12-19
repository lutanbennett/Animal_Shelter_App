"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileX, Undo2 } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { declareNoInvoice, undoNoInvoice } from "./actions";

const inputClass =
  "w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/**
 * "The invoice will never come" on a bill that has a payment slip and no invoice (#slgap t5). The page draws it only for bills.correct,
 * the activity declare_no_invoice() asks, and only where a slip exists; the database refuses the rest.
 */
export function DeclareNoInvoice({ billId }: { billId: string }) {
  const { t } = useI18n();
  const c = t.bills.correct;
  const router = useRouter();
  const write = useWriteCall();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!open) return <ActionButton icon={FileX} compact onClick={() => setOpen(true)}>{c.declareNoInvoice}</ActionButton>;
  const confirm = () =>
    startTransition(async () => {
      setMessage(null);
      const result = await write((id) => declareNoInvoice(billId, reason, note, id));
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  return (
    <div className="flex flex-col gap-3 rounded border border-border bg-background p-3">
      <label className="flex flex-col gap-1 text-sm font-medium text-muted">
        {c.noInvoiceWhy}
        <select name="no-invoice-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass}>
          <option value="">{c.noInvoiceChoose}</option>
          <option value="lost">{c.reasonLost}</option>
          <option value="damaged">{c.reasonDamaged}</option>
          <option value="never_issued">{c.reasonNeverIssued}</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-muted">
        {c.noInvoiceNote}
        <input name="no-invoice-note" value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
      </label>
      {message && <p className="text-sm text-danger">{message}</p>}
      <div className="flex flex-wrap gap-2">
        <ActionButton icon={FileX} disabled={pending || !reason} onClick={confirm}>{c.confirmDeclare}</ActionButton>
        <ActionButton icon={Undo2} disabled={pending} onClick={() => { setOpen(false); setMessage(null); }}>{c.cancel}</ActionButton>
      </div>
    </div>
  );
}

/** Takes the reason off again. Drawn for bills.correct on any bill that carries a reason. */
export function UndoNoInvoice({ billId }: { billId: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const write = useWriteCall();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col gap-1">
      <div>
        <ActionButton
          icon={Undo2}
          compact
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              setMessage(null);
              const result = await write((id) => undoNoInvoice(billId, id));
              if (!result.ok) setMessage(result.error);
              else router.refresh();
            })
          }
        >
          {t.bills.correct.undoNoInvoice}
        </ActionButton>
      </div>
      {message && <p className="text-sm text-danger">{message}</p>}
    </div>
  );
}
