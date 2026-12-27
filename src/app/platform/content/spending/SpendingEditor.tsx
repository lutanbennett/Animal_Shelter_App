"use client";

import Link from "@/components/Link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/ConfirmProvider";
import { DateInput } from "@/components/DateInput";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import type { Cost, CostRate } from "@/lib/site/spending";
import { deletePlatformCost, savePlatformCost } from "./actions";

const field = "min-h-11 w-full rounded border border-border bg-background px-2 py-1 text-sm text-foreground disabled:opacity-70 md:min-h-9";
const btn = "min-h-11 rounded border border-border bg-surface px-3 py-1 text-sm font-medium text-foreground hover:text-primary disabled:opacity-50 md:min-h-9";
const primary = "min-h-11 rounded bg-primary px-4 py-1 text-sm font-medium !text-white hover:opacity-90 disabled:opacity-50 md:min-h-9";

const blankRate: CostRate = { amount: null, startsOn: null, endsOn: null, approximate: false };
const newCost: Cost = { id: "", name: "", kind: "recurring", periodMonths: 1, currency: "THB", rates: [blankRate] };

const dayBefore = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);

/** Each cost is its own form and saves on its own. Without the second sign-in step the figures are shown and no control that acts is drawn. */
export function SpendingEditor({ costs, canWrite, stepUpPath }: { costs: Cost[]; canWrite: boolean; stepUpPath: string }) {
  const { t } = useI18n();
  const e = t.admin.productAdmin.content.spendingEditor;
  const [adding, setAdding] = useState(false);
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      {!canWrite && (
        <p className="rounded-lg border border-border bg-surface p-3 text-sm text-foreground">
          {t.admin.productAdmin.content.needsTwoStep}{" "}
          <Link href={stepUpPath} className="font-medium underline">
            {t.admin.productAdmin.content.verify}
          </Link>
        </p>
      )}
      {costs.map((c) => (
        <CostForm key={c.id} initial={c} canWrite={canWrite} />
      ))}
      {canWrite &&
        (adding ? (
          <CostForm initial={newCost} canWrite={canWrite} onDone={() => setAdding(false)} />
        ) : (
          <button type="button" className={`${btn} self-start`} onClick={() => setAdding(true)}>
            {e.add}
          </button>
        ))}
    </div>
  );
}

function CostForm({ initial, canWrite, onDone }: { initial: Cost; canWrite: boolean; onDone?: () => void }) {
  const { t } = useI18n();
  const e = t.admin.productAdmin.content.spendingEditor;
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();
  const saveCall = useWriteCall();
  const deleteCall = useWriteCall();
  const [cost, setCost] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const recurring = cost.kind === "recurring";
  const off = !canWrite || pending;

  const change = (patch: Partial<Cost>) => {
    setMsg(null);
    setCost((c) => ({ ...c, ...patch }));
  };
  const setRate = (i: number, patch: Partial<CostRate>) => {
    const rates = cost.rates.map((r, n) => (n === i ? { ...r, ...patch } : r));
    // Giving a new rate its start date ends the one before it the day before, so the two never count the same month.
    if (patch.startsOn && i > 0 && !rates[i - 1].endsOn) rates[i - 1] = { ...rates[i - 1], endsOn: dayBefore(patch.startsOn) };
    change({ rates });
  };

  function save() {
    setMsg(null);
    startTransition(async () => {
      const result = await saveCall((id) => savePlatformCost(cost, id));
      if (!result.ok) return setMsg({ ok: false, text: result.error ?? t.common.somethingWentWrong });
      setMsg({ ok: true, text: e.saved });
      onDone?.();
      router.refresh();
    });
  }

  async function remove() {
    if (!(await confirm({ body: e.deleteConfirm(initial.name) }))) return;
    startTransition(async () => {
      const result = await deleteCall((id) => deletePlatformCost(initial.id, id));
      if (!result.ok) return setMsg({ ok: false, text: result.error ?? t.common.somethingWentWrong });
      router.refresh();
    });
  }

  return (
    <fieldset className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4" data-cost={initial.name || "new"}>
      <label className="flex flex-col gap-1 text-sm text-muted">
        {e.name}
        <input className={field} value={cost.name} disabled={off} maxLength={200} onChange={(ev) => change({ name: ev.target.value })} />
      </label>
      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col gap-1 text-sm text-muted">
          {e.kind}
          <select className={field} value={cost.kind} disabled={off} onChange={(ev) => change(ev.target.value === "recurring" ? { kind: "recurring", periodMonths: cost.periodMonths ?? 1 } : { kind: "one_off", periodMonths: null })}>
            <option value="recurring">{e.recurring}</option>
            <option value="one_off">{e.oneOff}</option>
          </select>
        </label>
        {recurring && (
          <label className="flex flex-col gap-1 text-sm text-muted">
            {e.everyMonths}
            <input className={field} type="number" min={1} max={120} value={cost.periodMonths ?? ""} disabled={off} onChange={(ev) => change({ periodMonths: ev.target.value ? Number(ev.target.value) : null })} />
          </label>
        )}
      </div>
      {cost.rates.map((r, i) => (
        <div key={i} className="grid gap-3 border-t border-border pt-3 sm:grid-cols-4">
          <label className="flex flex-col gap-1 text-sm text-muted">
            {e.amount(cost.currency)}
            <input className={field} type="number" min={0} step="0.01" value={r.amount ?? ""} disabled={off} onChange={(ev) => setRate(i, { amount: ev.target.value === "" ? null : Number(ev.target.value) })} />
          </label>
          <label className="flex flex-col gap-1 text-sm text-muted">
            {recurring ? e.from : e.bought}
            <DateInput className={field} value={r.startsOn ?? ""} disabled={off} onChange={(ev) => setRate(i, { startsOn: ev.target.value || null })} />
          </label>
          {recurring && (
            <label className="flex flex-col gap-1 text-sm text-muted">
              {e.until}
              <DateInput className={field} value={r.endsOn ?? ""} disabled={off} onChange={(ev) => setRate(i, { endsOn: ev.target.value || null })} />
            </label>
          )}
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input type="checkbox" checked={r.approximate} disabled={off} onChange={(ev) => setRate(i, { approximate: ev.target.checked })} />
            {e.approximate}
          </label>
          {canWrite && cost.rates.length > 1 && (
            <button type="button" className={`${btn} sm:col-start-1`} disabled={pending} onClick={() => change({ rates: cost.rates.filter((_, n) => n !== i) })}>
              {e.removeRate}
            </button>
          )}
        </div>
      ))}
      {canWrite && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={primary} disabled={pending} onClick={save}>
            {pending ? t.common.saving : e.save}
          </button>
          {recurring && (
            <button type="button" className={btn} disabled={pending} onClick={() => change({ rates: [...cost.rates, blankRate] })}>
              {e.newRate}
            </button>
          )}
          <button type="button" className={btn} disabled={pending} onClick={initial.id ? remove : onDone}>
            {initial.id ? e.delete : t.common.cancel}
          </button>
          {msg && <p role="status" className={`text-sm ${msg.ok ? "text-foreground" : "text-red-600"}`}>{msg.text}</p>}
        </div>
      )}
    </fieldset>
  );
}
