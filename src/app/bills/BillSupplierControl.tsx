"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { setBillSupplier } from "./name-actions";

const inputClass =
  "rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/** Names a filed general bill, or marks its receipt as carrying no name. The page draws it only for bills.general + bills.correct (what setBillSupplier asks). */
export function BillSupplierControl({ billId, accountId, noName, accounts }: { billId: string; accountId: string; noName: boolean; accounts: { id: string; label: string }[] }) {
  const { t } = useI18n();
  const s = t.bills.general;
  const router = useRouter();
  const write = useWriteCall();
  const [account, setAccount] = useState(accountId);
  const [nameless, setNameless] = useState(noName);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const save = () =>
    startTransition(async () => {
      setMessage(null);
      const result = await write((id) => setBillSupplier(billId, account, nameless, id));
      if (!result.ok) setMessage(result.error ?? "");
      else router.refresh();
    });
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted">
          {s.supplierLabel}
          <select
            value={account}
            disabled={nameless}
            onChange={(e) => { setAccount(e.target.value); setNameless(false); }}
            className={`${inputClass} max-w-full`}
          >
            <option value="">{s.noSupplierOption}</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.label}</option>
            ))}
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm text-foreground">
          <input type="checkbox" checked={nameless} onChange={(e) => { setNameless(e.target.checked); if (e.target.checked) setAccount(""); }} />
          {s.noNameTick}
        </label>
        <ActionButton icon={Check} compact disabled={pending || (account === accountId && nameless === noName)} onClick={save}>{s.saveSupplier}</ActionButton>
      </div>
      {message && <p className="text-sm text-danger">{message}</p>}
    </div>
  );
}
