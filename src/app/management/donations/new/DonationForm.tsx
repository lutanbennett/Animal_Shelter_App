"use client";

import { useMoveAfterSave } from "@/components/MoveAfterSave";
import { useEffect, useRef, useState, useTransition } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { ResidentPicker, type ResidentOption } from "@/components/ResidentPicker";
import { formatBahtExact } from "@/lib/format";
import {
  DONATION_DESIGNATIONS,
  DONATION_METHODS,
  MAX_DONATION_LINES,
  parseBaht,
  type DonationFields,
} from "@/lib/donations/donations";
import { RECEIPT_COUNTRIES } from "@/lib/donations/issuer";
import { checkTaxId, NO_TAX_ID, TAX_HOLDER_KINDS, type TaxHolderKind, type TaxIdFields } from "@/lib/donations/tax-id";
import { recordDonation } from "../actions";
import { giftsReceivedOn, type GiftOnDay } from "../reads";
import { createSupporter } from "../donors/actions";
import type { SupporterRow } from "@/lib/donations/supporters";
import { DateInput } from "@/components/DateInput";

export type AppealOption = { id: string; title: string; residentName: string; target: number; raised: number; status: string };

export type DonorContact = { id: string; name: string; email: string | null; phone: string | null; line_id: string | null };

const inputClass =
  "min-h-11 w-full rounded border border-border bg-background px-3 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40 sm:text-sm";
const labelClass = "text-sm font-medium text-muted";

/**
 * The donation form. One column on a phone. Description lines are added and
 * removed in place; an in-kind gift hides the amounts, because its lines
 * describe goods rather than price them (checkDonation refuses a mix).
 */
export function DonationForm({
  contacts,
  supporters: initialSupporters = [],
  residents,
  residentsFailed = false,
  today,
  appeals = [],
  presetAppealId = "",
  presetReceivedOn = "",
  presetMethod,
}: {
  contacts: DonorContact[];
  /** Live (unarchived) donors from the supporters list. */
  supporters?: SupporterRow[];
  residents: ResidentOption[];
  residentsFailed?: boolean;
  today: string;
  /** The appeals this login can see and that still take gifts (not closed). */
  appeals?: AppealOption[];
  /** Arriving from an appeal's own page: the designation starts on it. */
  presetAppealId?: string;
  /** Arriving from "Record another gift": the date and method of the one just saved. */
  presetReceivedOn?: string;
  presetMethod?: DonationFields["method"];
}) {
  const { t, locale, region } = useI18n();
  const f = t.donations.form;
  const move = useMoveAfterSave();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [supporters, setSupporters] = useState(initialSupporters);
  const [adding, setAdding] = useState(false);
  const [newDonor, setNewDonor] = useState({ name: "", email: "", phone: "", line: "", note: "" });
  const [addError, setAddError] = useState<string | null>(null);
  // One per action: a request id kept from an unknown save must never reach another action.
  const createDonorCall = useWriteCall();
  const recordCall = useWriteCall();
  const startOn = presetReceivedOn || "";
  const [tax, setTax] = useState<TaxIdFields>(NO_TAX_ID);
  const [fields, setFields] = useState<DonationFields>({
    receivedOn: startOn,
    donorName: "",
    contactId: "",
    supporterId: "",
    donorEmail: "",
    donorPhone: "",
    donorLine: "",
    method: presetMethod ?? "bank_transfer",
    designation: presetAppealId && appeals.some((a) => a.id === presetAppealId) ? "appeal" : "general",
    designationResidentId: "",
    designationAppealId: presetAppealId && appeals.some((a) => a.id === presetAppealId) ? presetAppealId : "",
    designationNote: "",
    note: "",
    country: "TH",
    lines: [{ description: "", amount: "" }],
  });

  const set = <K extends keyof DonationFields>(key: K, value: DonationFields[K]) => setFields((p) => ({ ...p, [key]: value }));
  const setLine = (i: number, key: "description" | "amount", value: string) =>
    setFields((p) => ({ ...p, lines: p.lines.map((l, j) => (j === i ? { ...l, [key]: value } : l)) }));

  // What is already on record for the chosen date: asked on open and again
  // whenever the date changes. A failed ask says so rather than showing an empty
  // list — "nothing recorded that day" is the one answer that would invite the
  // duplicate this panel exists to prevent.
  const [already, setAlready] = useState<GiftOnDay[]>([]);
  const [alreadyState, setAlreadyState] = useState<"ok" | "checking" | "failed">("checking");
  const askedFor = useRef("");
  useEffect(() => {
    const on = fields.receivedOn;
    if (on === askedFor.current || !/^\d{4}-\d{2}-\d{2}$/.test(on)) return;
    askedFor.current = on;
    setAlreadyState("checking");
    // Guarded on the date alone, never on a cleanup flag: React runs this effect
    // twice on mount in development, and a flag cleared by the first run's
    // cleanup would throw away the only answer — the second run asks for the
    // same date and returns early. A reply for a date the person has since moved
    // off is what askedFor rejects.
    void giftsReceivedOn(on).then((r) => {
      if (askedFor.current !== on) return;
      if (!r.ok) {
        setAlready([]);
        setAlreadyState("failed");
        return;
      }
      setAlready(r.gifts);
      setAlreadyState("ok");
    });
  }, [fields.receivedOn]);

  const inKind = fields.method === "in_kind";
  const total = fields.lines.reduce((s, l) => s + Math.round((parseBaht(l.amount) ?? 0) * 100), 0) / 100;

  function pickContact(id: string) {
    const c = contacts.find((x) => x.id === id);
    setFields((p) => ({
      ...p,
      contactId: id,
      supporterId: id ? "" : p.supporterId,
      donorName: c ? c.name : p.donorName,
      donorEmail: c?.email ?? (c ? "" : p.donorEmail),
      donorPhone: c?.phone ?? (c ? "" : p.donorPhone),
      donorLine: c?.line_id ?? (c ? "" : p.donorLine),
    }));
  }

  function applySupporter(s: SupporterRow | undefined) {
    setFields((p) => ({
      ...p,
      supporterId: s ? s.id : "",
      contactId: s ? "" : p.contactId,
      donorName: s ? s.name : p.donorName,
      donorEmail: s ? (s.email ?? "") : p.donorEmail,
      donorPhone: s ? (s.phone ?? "") : p.donorPhone,
      donorLine: s ? (s.line ?? "") : p.donorLine,
    }));
  }

  function addDonor() {
    setAddError(null);
    startTransition(async () => {
      const r = await createDonorCall((requestId) => createSupporter(newDonor, requestId));
      if (!r.ok) return setAddError(r.error);
      setSupporters((p) => [...p, r.supporter]);
      applySupporter(r.supporter);
      setAdding(false);
      setNewDonor({ name: "", email: "", phone: "", line: "", note: "" });
    });
  }

  function save() {
    setError(null);
    if (tax.wanted) {
      const problem = checkTaxId(tax.taxId, tax.holderKind);
      if (problem) return setError(problem === "length" ? t.donations.taxId.errLength : t.donations.taxId.errChecksum);
    }
    const sent = inKind ? { ...fields, lines: fields.lines.map((l) => ({ ...l, amount: "" })) } : fields;
    startTransition(async () => {
      const result = await recordCall((requestId) => recordDonation(sent, requestId, tax));
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const notice = result.savedToDrive ? "issued" : "notOnDrive";
      move.push(`/management/donations/${result.donationId}?receipt=${result.receiptId}&notice=${notice}`);
    });
  }

  return (
    <form
      className="flex max-w-2xl flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <fieldset className="flex flex-col gap-3 rounded border border-border bg-surface p-4">
        <legend className="px-1 text-base font-semibold text-foreground">{f.donor}</legend>
        <div className="flex flex-col gap-1">
          <label htmlFor="dn-supporter" className={labelClass}>{f.supporter}</label>
          <select id="dn-supporter" value={fields.supporterId} onChange={(e) => applySupporter(supporters.find((x) => x.id === e.target.value))} className={inputClass}>
            <option value="">{f.supporterNone}</option>
            {supporters.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <span className="text-xs text-muted">{f.supporterHint}</span>
          {!adding ? (
            <button type="button" onClick={() => setAdding(true)} className="min-h-11 self-start rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover">
              {f.supporterAdd}
            </button>
          ) : (
            <div className="flex flex-col gap-2 rounded border border-border bg-background p-3">
              <input aria-label={f.donorName} placeholder={f.donorName} value={newDonor.name} onChange={(e) => setNewDonor((p) => ({ ...p, name: e.target.value }))} className={inputClass} lang="und" />
              <div className="grid gap-2 sm:grid-cols-3">
                <input aria-label={f.email} placeholder={f.email} type="email" inputMode="email" value={newDonor.email} onChange={(e) => setNewDonor((p) => ({ ...p, email: e.target.value }))} className={inputClass} />
                <input aria-label={f.phone} placeholder={f.phone} type="tel" value={newDonor.phone} onChange={(e) => setNewDonor((p) => ({ ...p, phone: e.target.value }))} className={inputClass} />
                <input aria-label={f.line} placeholder={f.line} value={newDonor.line} onChange={(e) => setNewDonor((p) => ({ ...p, line: e.target.value }))} className={inputClass} />
              </div>
              {addError && <p role="alert" className="text-sm text-danger">{addError}</p>}
              <div className="flex gap-2">
                <button type="button" disabled={pending} onClick={addDonor} className="min-h-11 rounded bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-60">{f.supporterAddSave}</button>
                <button type="button" onClick={() => { setAdding(false); setAddError(null); }} className="min-h-11 rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover">{f.supporterAddCancel}</button>
              </div>
            </div>
          )}
        </div>
        {contacts.length > 0 && (
          <div className="flex flex-col gap-1">
            <label htmlFor="dn-contact" className={labelClass}>{f.contact}</label>
            <select id="dn-contact" value={fields.contactId} onChange={(e) => pickContact(e.target.value)} className={inputClass}>
              <option value="">{f.contactNone}</option>
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <span className="text-xs text-muted">{f.contactHint}</span>
          </div>
        )}
        <div className="flex flex-col gap-1">
          <label htmlFor="dn-name" className={labelClass}>{f.donorName}</label>
          <input id="dn-name" required value={fields.donorName} onChange={(e) => set("donorName", e.target.value)} className={inputClass} lang="und" />
          <span className="text-xs text-muted">{f.donorNameHint}</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="dn-email" className={labelClass}>{f.email}</label>
            <input id="dn-email" type="email" inputMode="email" value={fields.donorEmail} onChange={(e) => set("donorEmail", e.target.value)} className={inputClass} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="dn-phone" className={labelClass}>{f.phone}</label>
            <input id="dn-phone" type="tel" value={fields.donorPhone} onChange={(e) => set("donorPhone", e.target.value)} className={inputClass} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="dn-line" className={labelClass}>{f.line}</label>
            <input id="dn-line" value={fields.donorLine} onChange={(e) => set("donorLine", e.target.value)} className={inputClass} />
          </div>
        </div>
        <span className="text-xs text-muted">{f.reachHint}</span>
      </fieldset>

      <fieldset className="flex flex-col gap-3 rounded border border-border bg-surface p-4">
        <legend className="px-1 text-base font-semibold text-foreground">{f.gift}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="dn-date" className={labelClass}>{f.receivedOn}</label>
            <DateInput id="dn-date" required max={today} value={fields.receivedOn} onChange={(e) => set("receivedOn", e.target.value)} className={inputClass} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="dn-method" className={labelClass}>{f.method}</label>
            <select id="dn-method" value={fields.method} onChange={(e) => set("method", e.target.value as DonationFields["method"])} className={inputClass}>
              {DONATION_METHODS.map((m) => (
                <option key={m} value={m}>{t.donations.methods[m]}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex flex-col gap-2 rounded border border-border bg-background p-3">
          <h3 className="text-sm font-semibold text-foreground">{f.alreadyTitle}</h3>
          {alreadyState === "failed" ? (
            <p role="alert" className="text-sm text-danger">{f.alreadyFailed}</p>
          ) : alreadyState === "checking" ? (
            <p className="text-sm text-muted">{f.alreadyChecking}</p>
          ) : already.length === 0 ? (
            <p className="text-sm text-muted">{f.alreadyNone}</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {already.map((g) => (
                <li key={g.id} className="flex flex-wrap items-baseline gap-x-3 text-sm text-foreground">
                  <span className="min-w-0 flex-1 font-medium" lang="und">{g.donorName}</span>
                  <span className="text-muted">{t.donations.methods[g.method]}</span>
                  <span className="w-24 text-right">{g.amount == null ? f.alreadyInKind : formatBahtExact(g.amount, locale, region.currencyCode)}</span>
                </li>
              ))}
            </ul>
          )}
          <span className="text-xs text-muted">{f.alreadyHint}</span>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="dn-designation" className={labelClass}>{f.designation}</label>
          <select id="dn-designation" value={fields.designation} onChange={(e) => set("designation", e.target.value as DonationFields["designation"])} className={inputClass}>
            {DONATION_DESIGNATIONS.map((x) => (
              <option key={x} value={x}>{t.donations.designations[x]}</option>
            ))}
          </select>
        </div>
        {fields.designation === "resident" && (
          <div className="flex flex-col gap-1">
            <span className={labelClass}>{f.resident}</span>
            {residentsFailed && (
              <p role="alert" className="rounded border border-danger bg-danger/10 px-3 py-2 text-sm text-danger">
                {f.residentsLoadFailed}
              </p>
            )}
            <ResidentPicker
              single
              residents={residents}
              selectedIds={fields.designationResidentId ? [fields.designationResidentId] : []}
              onChange={(ids) => set("designationResidentId", ids[0] ?? "")}
              triggerLabel={f.residentPick}
            />
          </div>
        )}
        {fields.designation === "appeal" && (
          <div className="flex flex-col gap-1">
            <label htmlFor="dn-appeal" className={labelClass}>{f.appeal}</label>
            {appeals.length === 0 ? (
              <p className="rounded border border-border bg-background px-3 py-2 text-sm text-muted">{f.appealNone}</p>
            ) : (
              <>
                <select id="dn-appeal" value={fields.designationAppealId} onChange={(e) => set("designationAppealId", e.target.value)} className={inputClass}>
                  <option value="">{f.appealPick}</option>
                  {appeals.map((a) => (
                    <option key={a.id} value={a.id}>{a.title} · {a.residentName}</option>
                  ))}
                </select>
                {(() => {
                  const chosen = appeals.find((a) => a.id === fields.designationAppealId);
                  return chosen ? (
                    <span className="text-xs text-muted">{f.appealRaised(formatBahtExact(chosen.raised, locale, region.currencyCode), formatBahtExact(chosen.target, locale, region.currencyCode))}</span>
                  ) : null;
                })()}
              </>
            )}
          </div>
        )}
        {(fields.designation === "project" || fields.designation === "appeal") && (
          <div className="flex flex-col gap-1">
            <label htmlFor="dn-designation-note" className={labelClass}>{f.designationNote}</label>
            <input id="dn-designation-note" value={fields.designationNote} onChange={(e) => set("designationNote", e.target.value)} className={inputClass} />
          </div>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-3 rounded border border-border bg-surface p-4">
        <legend className="px-1 text-base font-semibold text-foreground">{f.lines}</legend>
        <span className="text-xs text-muted">{inKind ? f.linesHintInKind : f.linesHint}</span>
        {fields.lines.map((line, i) => (
          <div key={i} className="flex flex-col gap-2 border-b border-border pb-3 last:border-b-0 sm:flex-row sm:items-end">
            <div className="flex flex-1 flex-col gap-1">
              <label htmlFor={`dn-desc-${i}`} className={labelClass}>{`${f.description} ${i + 1}`}</label>
              <textarea id={`dn-desc-${i}`} rows={2} value={line.description} onChange={(e) => setLine(i, "description", e.target.value)} className={inputClass} lang="und" />
            </div>
            {!inKind && (
              <div className="flex flex-col gap-1 sm:w-36">
                <label htmlFor={`dn-amount-${i}`} className={labelClass}>{f.amount}</label>
                <input id={`dn-amount-${i}`} inputMode="decimal" value={line.amount} onChange={(e) => setLine(i, "amount", e.target.value)} className={`${inputClass} text-right`} />
              </div>
            )}
            {fields.lines.length > 1 && (
              <button
                type="button"
                onClick={() => setFields((p) => ({ ...p, lines: p.lines.filter((_, j) => j !== i) }))}
                className="min-h-11 self-start rounded border border-border px-3 text-sm text-danger hover:bg-surface-hover sm:self-end"
              >
                {f.removeLine}
              </button>
            )}
          </div>
        ))}
        {fields.lines.length < MAX_DONATION_LINES && (
          <button
            type="button"
            onClick={() => setFields((p) => ({ ...p, lines: [...p.lines, { description: "", amount: "" }] }))}
            className="min-h-11 self-start rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover"
          >
            {f.addLine}
          </button>
        )}
        {!inKind && (
          <p className="text-right text-base font-semibold text-foreground">
            {f.total}: {formatBahtExact(total, locale, region.currencyCode)}
          </p>
        )}
      </fieldset>

      {/* The whole form is behind donation.receipt (the page and recordDonation ask it), so this block is too. */}
      <fieldset className="flex flex-col gap-3 rounded border border-border bg-surface p-4">
        <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-foreground">
          <input type="checkbox" checked={tax.wanted} onChange={(e) => setTax((p) => ({ ...p, wanted: e.target.checked }))} />
          {t.donations.taxId.tick}
        </label>
        <span className="text-xs text-muted">{t.donations.taxId.tickHint}</span>
        {tax.wanted && (
          <>
            <div className="flex flex-col gap-1">
              <label htmlFor="dn-tax-kind" className={labelClass}>{t.donations.taxId.holderKind}</label>
              <select id="dn-tax-kind" value={tax.holderKind} onChange={(e) => setTax((p) => ({ ...p, holderKind: e.target.value as TaxHolderKind }))} className={inputClass}>
                {TAX_HOLDER_KINDS.map((k) => (
                  <option key={k} value={k}>{t.donations.taxId[k]}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="dn-tax-id" className={labelClass}>{t.donations.taxId.field}</label>
              <input id="dn-tax-id" inputMode="numeric" autoComplete="off" value={tax.taxId} onChange={(e) => setTax((p) => ({ ...p, taxId: e.target.value }))} className={inputClass} />
              <span className="text-xs text-muted">{t.donations.taxId.fieldHint}</span>
            </div>
          </>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-3 rounded border border-border bg-surface p-4">
        <legend className="px-1 text-base font-semibold text-foreground">{f.country}</legend>
        <div className="flex flex-wrap gap-4">
          {RECEIPT_COUNTRIES.map((c) => (
            <label key={c} className="flex min-h-11 items-center gap-2 text-sm text-foreground">
              <input type="radio" name="dn-country" value={c} checked={fields.country === c} onChange={() => set("country", c)} />
              {t.donations.countries[c]}
            </label>
          ))}
        </div>
        <span className="text-xs text-muted">{f.countryHint}</span>
        <div className="flex flex-col gap-1">
          <label htmlFor="dn-note" className={labelClass}>{f.note}</label>
          <textarea id="dn-note" rows={2} value={fields.note} onChange={(e) => set("note", e.target.value)} className={inputClass} />
        </div>
      </fieldset>

      {error && (
        <p role="alert" className="rounded border border-danger bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="min-h-11 self-start rounded bg-primary px-5 text-base font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
      >
        {pending ? f.saving : f.save}
      </button>
    </form>
  );
}
