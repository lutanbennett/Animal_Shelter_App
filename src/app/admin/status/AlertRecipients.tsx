"use client";

import { useState, useTransition } from "react";
import { useConfirm } from "@/components/ConfirmProvider";
import type { ActionResult } from "@/lib/action-result";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { type AlertPerson, mailable, wouldLeaveNobody } from "@/lib/status/alert-recipients";
import { useWriteCall } from "@/lib/use-write-form";

type Save = (userId: string, on: boolean, confirmedLast: boolean, requestId: string) => Promise<ActionResult>;

/**
 * #almut: "Gets system alerts by email", one switch a person. Turning off the last one who would be mailed asks first and
 * says nobody will be told; the action asks for the same, so a list that changed under the page cannot empty it silently.
 */
export function AlertRecipients({ people, save, canChange = false }: { people: AlertPerson[]; save: Save; canChange?: boolean }) {
  const { t } = useI18n();
  const r = t.admin.status.alertRecipients;
  const confirm = useConfirm();
  const call = useWriteCall();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  async function toggle(person: AlertPerson, on: boolean) {
    const last = !on && wouldLeaveNobody(people, person.userId);
    if (last && !(await confirm({ destructive: false, body: r.lastBody, confirmLabel: r.lastConfirm }))) return;
    setError(null);
    startTransition(async () => {
      try {
        const res = await call((requestId) => save(person.userId, on, last, requestId));
        if (!res.ok) setError(res.error);
      } catch {
        setError(t.admin.status.alerts.callFailed);
      }
    });
  }

  return (
    <div className="flex flex-col gap-2 rounded border border-border bg-surface p-3 text-sm">
      <h3 className="font-medium text-foreground">{r.heading}</h3>
      <p className="text-xs text-muted">{r.intro}</p>
      {mailable(people).length === 0 && <p className="font-medium text-danger">{r.nobody}</p>}
      <ul className="flex flex-col">
        {people.map((p) => (
          <li key={p.userId}>
            <label className="flex min-h-11 items-center gap-2 md:min-h-8">
              <input type="checkbox" checked={p.gets} disabled={!canChange || isPending} onChange={(e) => toggle(p, e.target.checked)} />
              <span className="break-all text-foreground">{p.name ? `${p.name} (${p.email ?? r.noEmail})` : (p.email ?? r.noEmail)}</span>
            </label>
          </li>
        ))}
      </ul>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
