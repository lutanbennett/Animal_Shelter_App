"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, X } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { formatBahtExact } from "@/lib/format";
import { closeDeposit } from "./actions";

const inputClass =
  "w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/** The Close deposit control on one open deposit. The page draws it only for bills.deposit_close. */
export function CloseDeposit({ billId, balance, kinds }: { billId: string; balance: number; kinds: { id: string; label: string }[] }) {
  const { t, locale, region } = useI18n();
  const c = t.management.expenses.deposits;
  const router = useRouter();
  const write = useWriteCall();
  const [open, setOpen] = useState(false);
  const [kindId, setKindId] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!open) return <ActionButton icon={Archive} compact onClick={() => setOpen(true)}>{c.close}</ActionButton>;
  const confirm = () =>
    startTransition(async () => {
      setMessage(null);
      const result = await write((id) => closeDeposit(billId, kindId, reason, balance, id));
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  return (
    <div className="flex min-w-56 flex-col gap-2 rounded border border-border bg-background p-3 text-left">
      <p className="text-xs text-muted">{c.closeHint}</p>
      <label className="flex flex-col gap-1 text-sm font-medium text-muted">
        {c.kind}
        <select name="close-kind" value={kindId} onChange={(e) => setKindId(e.target.value)} className={inputClass}>
          <option value="">{c.chooseKind}</option>
          {kinds.map((k) => (
            <option key={k.id} value={k.id}>{k.label}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-muted">
        {c.reason}
        <input name="close-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} />
      </label>
      {message && <p className="text-sm text-danger">{message}</p>}
      <div className="flex flex-wrap gap-2">
        <ActionButton icon={Archive} variant="danger" disabled={pending || !kindId || !reason.trim()} onClick={confirm}>
          {pending ? c.saving : c.confirm(formatBahtExact(balance, locale, region.currencyCode))}
        </ActionButton>
        <ActionButton icon={X} disabled={pending} onClick={() => { setOpen(false); setMessage(null); }}>{c.cancel}</ActionButton>
      </div>
    </div>
  );
}
