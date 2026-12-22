"use client";

import { useState, useTransition } from "react";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { FALLBACK_REGION } from "@/lib/region";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { setShelterRegion } from "./actions";

export type RegionRow = {
  shelter_id: string;
  country_code: string;
  tax_name: string | null;
  tax_rate: number | string | null;
  currency_code: string;
  time_zone: string;
};

const input = "min-h-11 rounded border border-border bg-background px-3 md:min-h-9";

/**
 * A shelter's country, tax and currency (#regst t1, 0589). The zone is SHOWN and not editable: nothing follows it yet.
 * The tax and currency are read by the bills screens and Expenses (#regst t2, t3); the country is recorded only. The page that draws this says so, field by field. The server function, not this form, is the gate.
 */
export function RegionForm({ shelterId, region, canWrite }: { shelterId: string; region: RegionRow | undefined; canWrite: boolean }) {
  const { t } = useI18n();
  const p = t.admin.productAdmin;
  const call = useWriteCall();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState({
    country: region?.country_code ?? "TH",
    taxName: region?.tax_name ?? "",
    taxRate: region?.tax_rate == null ? "" : String(Number(region.tax_rate)),
    currency: region?.currency_code ?? "THB",
  });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (k: keyof typeof draft) => (e: React.ChangeEvent<HTMLInputElement>) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  return (
    <form
      className="flex max-w-xl flex-col gap-2 border-t border-border pt-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        startTransition(async () => {
          const r = await call((id) => setShelterRegion(shelterId, draft.country, draft.taxName, draft.taxRate, draft.currency, id));
          setMsg({ ok: r.ok, text: r.ok ? p.regionSet : (r.error ?? "") });
        });
      }}
    >
      <h3 className="text-sm font-semibold text-foreground">{p.regionTitle}</h3>
      <span className="max-w-prose text-xs text-muted">{p.regionNote}</span>
      {canWrite ? (
        <>
          <label className="flex flex-col gap-1 text-sm">
            {p.regionCountry}
            <input value={draft.country} onChange={set("country")} maxLength={2} className={input} autoComplete="off" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {p.regionTaxName}
            <input value={draft.taxName} onChange={set("taxName")} maxLength={30} className={input} autoComplete="off" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {p.regionTaxRate}
            <input value={draft.taxRate} onChange={set("taxRate")} inputMode="decimal" maxLength={6} className={input} autoComplete="off" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {p.regionCurrency}
            <input value={draft.currency} onChange={set("currency")} maxLength={3} className={input} autoComplete="off" />
          </label>
        </>
      ) : (
        <p className="text-sm text-foreground">
          {draft.country} · {draft.taxName === "" ? "—" : `${draft.taxName} ${draft.taxRate}%`} · {draft.currency}
        </p>
      )}
      <p className="text-sm text-foreground">
        {p.regionZone}: {region?.time_zone ?? FALLBACK_REGION.timeZone}
      </p>
      <span className="max-w-prose text-xs text-muted">{p.regionZoneNote}</span>
      {canWrite && (
        <div>
          <ActionButton icon={ACTION_ICONS.add} variant="primary" compact type="submit" disabled={pending || draft.country.trim().length !== 2 || draft.currency.trim().length !== 3}>
            {p.setRegion}
          </ActionButton>
        </div>
      )}
      {msg && (
        <p role="status" className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`}>
          {msg.text}
        </p>
      )}
    </form>
  );
}
