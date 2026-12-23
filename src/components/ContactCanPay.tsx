"use client";

import { useState, useTransition } from "react";
import { setContactCanPay } from "@/app/management/contacts/actions";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";

/** "Can pay for things" on a contact's page (#whopd t3). Drawn only for a login the save behind it (contacts.directory) lets through. */
export function ContactCanPay({ contactId, initial }: { contactId: string; initial: boolean }) {
  const { t } = useI18n();
  const r = t.repayPeople;
  const [on, setOn] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const save = useWriteCall();
  function change(next: boolean) {
    const previous = on;
    setOn(next);
    setMessage(null);
    start(async () => {
      let result;
      try {
        result = await save((id) => setContactCanPay(contactId, next, id));
      } catch {
        result = { ok: false as const, error: r.canPayFailed };
      }
      if (result.ok) setMessage(r.canPaySaved);
      else {
        setOn(previous);
        setMessage(result.error ?? r.canPayFailed);
      }
    });
  }
  return (
    <div className="flex flex-col gap-0.5 self-start text-sm">
      <label className="flex min-h-11 items-center gap-2 text-foreground">
        <input type="checkbox" name="contact-can-pay" checked={on} disabled={pending} onChange={(e) => change(e.target.checked)} />
        <span className="font-medium">{r.canPay}</span>
      </label>
      <span className="text-xs text-muted">{r.canPayHelp}</span>
      {message && <span role="status" className="text-xs text-muted">{message}</span>}
    </div>
  );
}
