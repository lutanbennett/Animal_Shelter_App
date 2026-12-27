"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "@/components/Link";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { normalizeSlipRef, type SlipRefHolder } from "@/lib/bills/slip-ref";
import { formatBahtExact } from "@/lib/format";
import { checkSlipRef } from "./actions";

const inputClass =
  "rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/**
 * The slip's own transaction ID (#bphfl t16, 0590): optional, never blocks saving a slip by itself. When another slip already holds it the
 * screen says so BEFORE anything is saved and offers to stop or keep both. `onBlocked` tells the caller to hold its Save until the person chooses.
 * A login that may not open the other slip is told only that the payment is recorded (the database returns no id, date or amount for it).
 */
export function SlipRefField({ value, onChange, keepBoth, onKeepBoth, onBlocked, onStop, exceptOwner = null }: {
  value: string;
  onChange: (v: string) => void;
  keepBoth: boolean;
  onKeepBoth: (v: boolean) => void;
  onBlocked?: (blocked: boolean) => void;
  /** Stop also drops what the caller was about to save (a chosen file), so Stop really means nothing is saved. */
  onStop?: () => void;
  exceptOwner?: string | null;
}) {
  const { t, locale, region } = useI18n();
  const b = t.bills.page;
  const [found, setFound] = useState<SlipRefHolder[]>([]);
  const tidy = normalizeSlipRef(value);
  const holders = useMemo(() => (tidy && tidy.length >= 6 ? found : []), [tidy, found]);
  const change = (v: string) => { onKeepBoth(false); onChange(v); };

  useEffect(() => {
    let live = true;
    if (!tidy || tidy.length < 6) return;
    const timer = setTimeout(() => { void checkSlipRef(tidy, exceptOwner).then((h) => { if (live) setFound(h); }); }, 350);
    return () => { live = false; clearTimeout(timer); };
  }, [tidy, exceptOwner]);

  useEffect(() => { onBlocked?.(holders.length > 0 && !keepBoth); }, [holders, keepBoth, onBlocked]);

  const words = (h: SlipRefHolder) => (!h.mayOpen ? b.slipRefDupHidden : h.kind === "waiting" ? b.slipRefDupWaiting : h.kind === "bill" ? b.slipRefDupBill : b.slipRefDupRepayment);
  const href = (h: SlipRefHolder) => (h.kind === "waiting" ? "/bills" : h.kind === "bill" ? "/bills/list" : "/bills/owed");

  return (
    <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
      <label className="flex flex-col gap-1 text-sm font-medium text-muted">
        {b.slipRefLabel}
        <input name="slip-ref" value={value} onChange={(e) => change(e.target.value)} autoComplete="off" className={`${inputClass} w-full`} />
      </label>
      <p className="text-xs text-muted">{b.slipRefHint}</p>
      {holders.length > 0 && (
        <div role="alert" className="flex flex-col gap-2 rounded border border-border bg-surface p-3 text-sm text-foreground">
          {holders.map((h, i) => (
            <p key={i}>
              {words(h)}
              {h.mayOpen && (h.date || h.amount != null) ? <span className="text-muted"> {b.slipRefDetail(h.date ?? "", h.amount != null ? formatBahtExact(h.amount, locale, region.currencyCode) : "")}</span> : null}
              {h.keptBothReason ? <span className="text-muted"> ({b.slipRefKeptReason})</span> : null}
              {h.mayOpen && h.href ? <> <Link href={h.href} className="underline">{b.slipRefOpen}</Link></> : null}
            </p>
          ))}
          {keepBoth ? (
            <p className="text-muted">{b.slipRefKept}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <ActionButton compact icon={ACTION_ICONS.back} onClick={() => { change(""); onStop?.(); }}>{b.slipRefStop}</ActionButton>
              <ActionButton compact icon={ACTION_ICONS.save} onClick={() => onKeepBoth(true)}>{b.slipRefKeep}</ActionButton>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
