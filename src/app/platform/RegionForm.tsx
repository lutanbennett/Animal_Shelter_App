"use client";

import { useState, useTransition } from "react";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { FALLBACK_REGION } from "@/lib/region";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { setCountrySettings, setShelterCountry } from "./actions";

export type CountryRow = { code: string; tax_name: string | null; tax_rate: number | string | null; currency_code: string; time_zone: string | null };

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
 * A shelter's country (#regst t11, 0607): pick one; its tax, currency and zone are read through the country's own settings,
 * entered once below and followed by every shelter in it. The zone is SHOWN and not editable: nothing follows it yet.
 * Both writes are product-admin only and need the second step; the server functions, not this form, are the gate.
 */
export function RegionForm({ shelterId, region, countries, canWrite }: { shelterId: string; region: RegionRow | undefined; countries: CountryRow[]; canWrite: boolean }) {
  const { t } = useI18n();
  const p = t.admin.productAdmin;
  const call = useWriteCall();
  const [pending, startTransition] = useTransition();
  const [pick, setPick] = useState(region?.country_code ?? "TH");
  const cur = countries.find((c) => c.code === pick);
  const [draft, setDraft] = useState({
    code: pick,
    taxName: cur?.tax_name ?? "",
    taxRate: cur?.tax_rate == null ? "" : String(Number(cur.tax_rate)),
    currency: cur?.currency_code ?? "",
  });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (k: keyof typeof draft) => (e: React.ChangeEvent<HTMLInputElement>) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const choose = (code: string) => {
    setPick(code);
    const c = countries.find((x) => x.code === code);
    setDraft({ code, taxName: c?.tax_name ?? "", taxRate: c?.tax_rate == null ? "" : String(Number(c.tax_rate)), currency: c?.currency_code ?? "" });
  };
  const done = (r: { ok: boolean; error?: string }, ok: string) => setMsg({ ok: r.ok, text: r.ok ? ok : (r.error ?? "") });
  return (
    <div className="flex max-w-xl flex-col gap-2 border-t border-border pt-4">
      <h3 className="text-sm font-semibold text-foreground">{p.regionTitle}</h3>
      <span className="max-w-prose text-xs text-muted">{p.regionPickNote}</span>
      {canWrite ? (
        <>
          <label className="flex flex-col gap-1 text-sm">
            {p.regionPick}
            <select value={pick} onChange={(e) => choose(e.target.value)} className={input}>
              {!countries.some((c) => c.code === pick) && <option value={pick}>{pick}</option>}
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} · {c.currency_code}
                </option>
              ))}
            </select>
          </label>
          <div>
            <ActionButton
              icon={ACTION_ICONS.add}
              variant="primary"
              compact
              type="button"
              disabled={pending || !cur || pick === region?.country_code}
              onClick={() => startTransition(async () => done(await call((id) => setShelterCountry(shelterId, pick, id)), p.regionSet))}
            >
              {p.regionPickSet}
            </ActionButton>
          </div>
          <form
            className="mt-2 flex flex-col gap-2"
            onSubmit={(ev) => {
              ev.preventDefault();
              startTransition(async () => done(await call((id) => setCountrySettings(draft.code, draft.taxName, draft.taxRate, draft.currency, id)), p.regionSet));
            }}
          >
            <h4 className="text-sm font-semibold text-foreground">{p.regionCountryTitle}</h4>
            <span className="max-w-prose text-xs text-muted">{p.regionCountryNote} {p.regionCountryNew}</span>
            <label className="flex flex-col gap-1 text-sm">
              {p.regionCountry}
              <input value={draft.code} onChange={set("code")} maxLength={2} className={input} autoComplete="off" />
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
            <div>
              <ActionButton icon={ACTION_ICONS.add} variant="primary" compact type="submit" disabled={pending || draft.code.trim().length !== 2 || draft.currency.trim().length !== 3}>
                {p.regionCountrySave}
              </ActionButton>
            </div>
          </form>
        </>
      ) : null}
      <p className="text-sm text-foreground">
        {region?.country_code ?? "TH"} · {region?.tax_name == null ? "—" : `${region.tax_name} ${Number(region.tax_rate)}%`} · {region?.currency_code ?? "THB"}
      </p>
      <p className="text-sm text-foreground">
        {p.regionZone}: {region?.time_zone ?? FALLBACK_REGION.timeZone}
      </p>
      <span className="max-w-prose text-xs text-muted">{p.regionZoneNote}</span>
      {msg && (
        <p role="status" className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
