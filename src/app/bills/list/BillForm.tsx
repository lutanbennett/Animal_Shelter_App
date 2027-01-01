"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "@/components/Link";
import { Ban, Plus, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { uploadAttachmentFile } from "@/components/AttachmentUploader";
import { BillDateField } from "@/components/BillDateField";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { formatBahtExact, todayIso } from "@/lib/format";
import { addVatOffer, lineVat, vatReconciles } from "@/lib/bills/vat";
import { kindsForSupplier, lineShape, vatPreset, type EntryKind } from "@/lib/bills/entry";
import { PayerSelect } from "@/components/PayerSelect";
import { IPaidTick } from "@/components/IPaidTick";
import { useIPaid } from "@/lib/bills/paid-memory";
import type { Payee } from "@/lib/bills/payer";
import { LookalikeWarning } from "../LookalikeWarning";
import { findLookalikeBills, findRepeatInvoice, saveBill, type BillInput, type LineInput, type Lookalike } from "./actions";
import { readPackText, UNIT } from "@/lib/bills/pack-reading.mjs";
import { PhotoStorageNotice, usePhotoStorage } from "@/components/PhotoStorage";
import { SupplierPicker } from "@/components/SupplierPicker";

const inputClass =
  "w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";
const labelClass = "flex min-w-0 flex-col gap-1 text-sm font-medium text-muted";

export type FormOptions = {
  /** suppliers.directory at edit: whether the supplier picker draws stars (#spfav). */
  canStarSupplier?: boolean;
  kinds: EntryKind[];
  suppliers: { id: string; name: string; kindIds: string[]; /** Treats animals (suppliers.is_vet, 0566): medicine bought here carries VAT. */ isVet: boolean }[];
  places: { id: string; name: string }[];
  accounts: { id: string; label: string; premisesId: string | null }[];
  residents: { id: string; name: string }[];
  visits: { id: string; residentId: string; label: string; date: string; clinicName: string }[];
  jobs: { id: string; label: string }[];
  /** Who can have paid with their own money (bill_payees()). */
  payees: Payee[];
  /** The signed-in login's id: the "I paid for this" tick names them as the payer (#whopd t4). */
  me: string;
  /** Open deposits a Deposit line may settle (any supplier). */
  deposits: { id: string; supplierId: string; date: string; balance: number }[];
  /** #bagcs t3: stock items an accepted quantity can be delivered to; empty unless the login may record a delivery (stock.delivery). */
  stockItems?: { id: string; name: string; unit: string }[];
};

const NO_READING = { opening: "", closing: "", units: "", label: "", rate: "" };

const blankLine = (kindId = ""): LineInput => ({
  kindId, description: "", amount: "", vatApplicable: null, vatTyped: "", premisesId: "", accountId: "", coversMonth: "",
  maintenanceId: "", residentId: "", clinicVisitId: "", stockReceiptId: "", depositBillId: "", reading: { ...NO_READING },
});

const blankBill = (): BillInput => ({
  id: "", supplierId: "", supplierLocationId: "", noName: false, date: todayIso(), precision: "day", amount: "", vat: "", note: "", reason: "", invoiceNumber: "",
  lines: [blankLine()],
});

/**
 * "Add a bill" from a vet visit (#bphfl t2): one vet treatment line naming the animal and the visit, dated the day of the visit
 * (today for one still to come). There is no link from a clinic to a supplier, so the supplier is chosen only where exactly
 * one carries the clinic's name; otherwise the person picks. Null when the visit is not one a bill may name.
 */
function billForVisit(options: FormOptions, visitId: string): BillInput | null {
  const visit = options.visits.find((v) => v.id === visitId);
  if (!visit) return null;
  const treatment = options.kinds.filter((k) => !k.archived && lineShape(k) === "treatment");
  const kind = treatment.find((k) => k.key === "vet_appointment") ?? treatment[0];
  const fold = (s: string) => s.trim().toLocaleLowerCase();
  const named = options.suppliers.filter((s) => fold(visit.clinicName) === fold(s.name));
  const today = todayIso();
  return {
    ...blankBill(),
    supplierId: named.length === 1 ? named[0].id : "",
    date: visit.date < today ? visit.date : today,
    lines: [{ ...blankLine(kind?.id), residentId: visit.residentId, clinicVisitId: visit.id }],
  };
}

const num = (v: string) => {
  const n = Number(v.trim().replace(/,/g, ""));
  return v.trim() && Number.isFinite(n) ? n : null;
};
const cents = (n: number) => Math.round(n * 100) / 100;

/**
 * Enter a bill, or correct one (initial.id set). Drawn only on a page that asked bills.all, and for a correction only
 * with bills.correct: the two activities saveBill and save_bill() ask.
 */
export function BillForm({ options, initial, onDone, cardId, fromVisit, fromSlip }: { options: FormOptions; initial?: BillInput; onDone?: () => void; /** A waiting card being finalised: the bill takes its photos. */ cardId?: string; /** Entering the bill for this vet visit: the invoice is chosen here and filed on the new bill. */ fromVisit?: string; /** The card is a payment slip a person is deliberately making a new bill from (make_bill_from_slip, 0582). */ fromSlip?: boolean }) {
  const storage = usePhotoStorage();
  const { t, locale, region } = useI18n();
  const cur = region.currencyCode;
  // The shelter's tax (#regst t2): its rate feeds the arithmetic below, and a shelter with no tax draws no tax box and no check. A bill
  // that already holds a tax amount still shows it, so a figure on record is never hidden.
  const hasTax = region.taxName != null;
  const rate = region.taxRate ?? 7;
  const b = t.bills.entry;
  const u = t.bills.utilities;
  const router = useRouter();
  const write = useWriteCall();
  const [bill, setBill] = useState<BillInput>(() => (initial ? { ...initial, invoiceNumber: initial.invoiceNumber ?? "" } : null) ?? (fromVisit ? billForVisit(options, fromVisit) : null) ?? blankBill());
  const [lookalikes, setLookalikes] = useState<Lookalike[] | null>(null);
  const [repeatOf, setRepeatOf] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [savedForVisit, setSavedForVisit] = useState(false);
  const [pending, startTransition] = useTransition();

  const set = (patch: Partial<BillInput>) => setBill((v) => ({ ...v, ...patch }));
  // "I paid for this" names the signed-in person as the payer; offered only to someone the Who paid list offers (Can pay for things on).
  const mine = options.me ? `user:${options.me}` : "";
  const iCanPay = !!mine && options.payees.some((p) => p.kind === "user" && p.id === options.me && p.current);
  // A new bill starts on the person's last choice. A filed bill, or a card that already says who paid, is left as it is.
  const [rememberedPaid, rememberPaid] = useIPaid();
  const payer = bill.payer ?? (!initial?.id && initial?.payer === undefined && iCanPay && rememberedPaid ? mine : undefined);
  const lines = bill.lines.filter((l) => !l.unallocated);
  const rest = bill.lines.find((l) => l.unallocated) ?? { ...blankLine(), unallocated: true };
  const setLines = (next: LineInput[], nextRest: LineInput = rest) => set({ lines: [...next, nextRest] });
  const setLine = (i: number, patch: Partial<LineInput>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const declared = options.suppliers.find((s) => s.id === bill.supplierId)?.kindIds ?? [];
  const kindOf = (id: string) => options.kinds.find((k) => k.id === id);
  const vetSupplier = options.suppliers.find((s) => s.id === bill.supplierId)?.isVet ?? false;

  const isMinusKind = (id: string) => ["discount", "deposit"].includes(kindOf(id)?.key ?? "");
  const settles = lines.some((l) => l.depositBillId);
  const total = num(bill.amount);
  const showTax = hasTax || !!bill.vat.trim();
  const header = num(bill.vat);
  const price = (l: LineInput) => num(l.amount) ?? (lines.length === 1 && !l.amount.trim() ? (total ?? 0) : 0);
  // A Discount takes the VAT its bill's items carry (#bdisc t4): a minus share, worked out like an item's, so nobody types it.
  const isDiscount = (id: string) => kindOf(id)?.key === "discount";
  const itemCarriesVat = lines.some((l) => !isMinusKind(l.kindId) && (l.vatApplicable ?? vatPreset(kindOf(l.kindId), vetSupplier)));
  const applies = (l: LineInput) => l.vatApplicable ?? (isDiscount(l.kindId) ? itemCarriesVat : vatPreset(kindOf(l.kindId), vetSupplier));
  const sum = cents(lines.reduce((a, l) => a + price(l), 0));
  const left = total == null ? 0 : cents(total - sum);
  const restApplies = rest.vatApplicable ?? vatPreset(kindOf(declared.length === 1 ? declared[0] : ""), vetSupplier);
  const lineVats = lines.reduce((a, l) => a + lineVat(price(l), applies(l), num(l.vatTyped), rate), 0);
  const vatSum = cents(lineVats + (left > 0 ? lineVat(left, restApplies, num(rest.vatTyped), rate) : 0));
  const offer = total == null || !hasTax ? null : addVatOffer(lines.map((l) => ({ amount: price(l), applies: applies(l) })), total, header, rate);
  const over = total != null && left < 0;
  const refund = total != null && total < 0;
  const minusWrong = lines.some((l) => l.amount.trim().startsWith("-") && !isMinusKind(l.kindId));
  const refundWrong = refund && !settles;
  const vatOff = hasTax && total != null && !over && !vatReconciles(vatSum, header);

  const save = (confirmed = false) =>
    startTransition(async () => {
      setMessage(null);
      setLookalikes(null);
      setRepeatOf("");
      if (!confirmed && bill.invoiceNumber?.trim()) {
        const same = await findRepeatInvoice({ supplierId: bill.supplierId, invoiceNumber: bill.invoiceNumber, billId: bill.id || undefined });
        if (same.length > 0) {
          setRepeatOf(bill.invoiceNumber.trim());
          setLookalikes(same.map((r) => ({ id: r.id, date: r.date, amount: r.amount, note: "" })));
          return;
        }
      }
      if (!confirmed && !bill.id) {
        const found = await findLookalikeBills({ supplierId: bill.supplierId, amount: bill.amount, date: bill.date, precision: bill.precision });
        if (found.length > 0) {
          setLookalikes(found);
          return;
        }
      }
      const sent = lines.map((l) => {
        // No tax: every line says so, so nothing is worked out for a tax that does not exist.
        const one = !hasTax ? { ...l, vatApplicable: false, vatTyped: "" } : isDiscount(l.kindId) && l.vatApplicable == null ? { ...l, vatApplicable: applies(l) } : l;
        return lineShape(kindOf(l.kindId)) === "utility" ? one : { ...one, reading: undefined };
      });
      if (left > 0) sent.push({ ...rest, reading: undefined });
      const result = await write((id) => saveBill({ ...bill, payer, lines: sent }, id, cardId, fromSlip));
      if (!result.ok) {
        setMessage({ ok: false, text: result.error });
        return;
      }
      // The bill is saved whatever happens to its pages, which the list below can take again.
      let failed: string | null = null;
      for (const file of files) {
        const up = await uploadAttachmentFile(t, `/api/bills/bill/${result.id}`, file, () => {});
        if (up.error) failed = up.error;
      }
      setFiles([]);
      setSavedForVisit(!!fromVisit);
      setMessage(failed ? { ok: false, text: `${t.bills.page.recorded} ${t.bills.photo.failed} ${failed}` } : { ok: true, text: t.bills.page.recorded });
      if (!bill.id && !cardId) setBill(blankBill());
      router.refresh();
      onDone?.();
    });

  const vatBoxes = (l: LineInput, on: boolean, amount: number, patch: (p: Partial<LineInput>) => void) => !hasTax ? null : (
    <div className="flex flex-wrap items-end gap-3">
      <label className="flex min-h-11 items-center gap-2 text-sm text-foreground">
        <input type="checkbox" name="line-vat-applies" checked={on} onChange={(e) => patch({ vatApplicable: e.target.checked, vatTyped: "" })} />
        {b.vatApplies}
      </label>
      {on && (
        <label className={`${labelClass} w-32`}>
          {b.lineVat}
          <input inputMode="decimal" value={l.vatTyped} placeholder={lineVat(amount, true, null, rate).toFixed(2)} onChange={(e) => patch({ vatTyped: e.target.value })} className={inputClass} />
        </label>
      )}
    </div>
  );

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-surface p-4">
      <h2 className="text-lg font-semibold text-foreground">{bill.id ? b.change : cardId ? b.finalise : b.add}</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className={labelClass}>
          {b.supplier}
          <SupplierPicker
            name="bill-supplier"
            label={b.supplier}
            emptyLabel={b.noSupplier}
            suppliers={options.suppliers}
            canStar={options.canStarSupplier}
            value={bill.supplierId}
            onChange={(id) => {
              const s = options.suppliers.find((x) => x.id === id);
              // A supplier with exactly one type fills in a line that has none yet.
              const only = s?.kindIds.length === 1 ? s.kindIds[0] : "";
              set({ supplierId: id, supplierLocationId: "", noName: false, lines: bill.lines.map((l) => (l.unallocated || l.kindId ? l : { ...l, kindId: only })) });
            }}
            className={inputClass}
          />
        </div>
        <label className={labelClass}>
          {b.total}
          <input name="bill-total" inputMode="decimal" value={bill.amount} onChange={(e) => set({ amount: e.target.value })} className={inputClass} />
        </label>
        {showTax && (
          <label className={labelClass}>
            {t.bills.page.vat}
            <input name="bill-vat" inputMode="decimal" value={bill.vat} onChange={(e) => set({ vat: e.target.value })} className={inputClass} />
          </label>
        )}
        <label className={labelClass}>
          {b.invoiceNumber}
          <input name="bill-invoice-number" value={bill.invoiceNumber ?? ""} onChange={(e) => set({ invoiceNumber: e.target.value })} placeholder={b.invoiceNumberHint} className={inputClass} />
        </label>
        <label className={labelClass}>
          {t.bills.page.note}
          <input name="bill-note" value={bill.note} onChange={(e) => set({ note: e.target.value })} className={inputClass} />
        </label>
        <PayerSelect payees={options.payees} value={payer ?? ""} onChange={(p) => set({ payer: p })} className={inputClass} />
      </div>
      {iCanPay && <IPaidTick checked={payer === mine} onChange={(v) => { rememberPaid(v); set({ payer: v ? mine : "" }); }} />}
      <BillDateField precision={bill.precision} value={bill.date} onChange={(precision, date) => set({ precision, date })} />
      {!bill.supplierId && (
        <label className="flex min-h-11 items-center gap-2 text-sm text-foreground">
          <input type="checkbox" checked={bill.noName} onChange={(e) => set({ noName: e.target.checked })} />
          {t.bills.page.noNameOnReceipt}
        </label>
      )}

      <ol className="flex flex-col gap-3">
        {lines.map((l, i) => {
          const shape = lineShape(kindOf(l.kindId));
          return (
            <li key={i} className="flex flex-col gap-3 rounded border border-border bg-background p-3">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className={labelClass}>
                  {b.type}
                  <select
                    name="line-type"
                    value={l.kindId}
                    onChange={(e) => setLine(i, { kindId: e.target.value, depositBillId: "", vatApplicable: null, vatTyped: "", accountId: "", residentId: "", clinicVisitId: "", coversMonth: "",
                      // The job link survives a change between types that can carry one (Maintenance, Materials).
                      maintenanceId: ["maintenance", "plain"].includes(lineShape(kindOf(e.target.value))) ? l.maintenanceId : "" })}
                    className={inputClass}
                  >
                    <option value="">{b.chooseType}</option>
                    {kindsForSupplier(options.kinds, declared, l.kindId).map((k) => (
                      <option key={k.id} value={k.id}>{k.label}</option>
                    ))}
                  </select>
                </label>
                <label className={labelClass}>
                  {b.price}
                  <input name="line-price" inputMode="decimal" value={l.amount} placeholder={lines.length === 1 ? bill.amount : b.notPriced} onChange={(e) => setLine(i, { amount: e.target.value })} className={inputClass} />
                </label>
                <label className={labelClass}>
                  {b.description}
                  <input name="line-description" value={l.description} onChange={(e) => setLine(i, { description: e.target.value, stockItemId: "" })} className={inputClass} />
                </label>
                {(() => {
                  // #bagcs t3: the quantity read from the description, offered and never required. Left on "Not now" nothing is stored.
                  const pack = (options.stockItems?.length ?? 0) > 0 ? readPackText(l.description) : null;
                  const fits = pack ? (options.stockItems ?? []).filter((it) => { const a = (UNIT as Record<string, [string, number]>)[pack.unit]; const c = (UNIT as Record<string, [string, number]>)[it.unit.trim().toLowerCase()]; return a && c && a[0] === c[0]; }) : [];
                  if (!pack || fits.length === 0) return null;
                  return (
                    <label className={labelClass}>
                      {b.packSuggest.replace("{n}", String(pack.count)).replace("{size}", `${pack.size} ${pack.unit}`)}
                      <select name="line-stock-item" value={l.stockItemId ?? ""} onChange={(e) => setLine(i, { stockItemId: e.target.value })} className={inputClass}>
                        <option value="">{b.packNotNow}</option>
                        {fits.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}
                      </select>
                    </label>
                  );
                })()}
                {kindOf(l.kindId)?.key === "deposit" && (
                  <label className={labelClass}>
                    {b.settles}
                    <select
                      name="line-settles"
                      value={l.depositBillId ?? ""}
                      onChange={(e) => {
                        const d = options.deposits.find((x) => x.id === e.target.value);
                        // The amount starts as minus the open balance; a person may still change it.
                        setLine(i, { depositBillId: e.target.value, ...(d ? { amount: String(-d.balance) } : {}) });
                      }}
                      className={inputClass}
                    >
                      <option value="">{b.settlesNone}</option>
                      {l.depositBillId && !options.deposits.some((d) => d.id === l.depositBillId) && <option value={l.depositBillId}>{b.settles}</option>}
                      {options.deposits
                        .filter((d) => d.id !== bill.id)
                        .map((d) => (
                          <option key={d.id} value={d.id}>
                            {b.settlesOption(options.suppliers.find((s) => s.id === d.supplierId)?.name ?? b.noSupplier, d.date, formatBahtExact(d.balance, locale, cur))}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                {shape === "treatment" ? (
                  <label className={labelClass}>
                    {b.animal}
                    <select name="line-animal" value={l.residentId} onChange={(e) => setLine(i, { residentId: e.target.value, clinicVisitId: "" })} className={inputClass}>
                      <option value="">{b.chooseAnimal}</option>
                      {options.residents.map((r) => (
                        <option key={r.id} value={r.id}>{r.name}</option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label className={labelClass}>
                    {shape === "utility" ? b.property : t.bills.page.placeLabel}
                    <select name="line-place" value={l.premisesId} onChange={(e) => setLine(i, { premisesId: e.target.value, accountId: "" })} className={inputClass}>
                      <option value="">{t.bills.page.placeNone}</option>
                      {options.places.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </label>
                )}
                {shape === "treatment" && l.residentId && (
                  <label className={labelClass}>
                    {b.visit}
                    <select name="line-visit" value={l.clinicVisitId} onChange={(e) => setLine(i, { clinicVisitId: e.target.value })} className={inputClass}>
                      <option value="">{b.noVisit}</option>
                      {/* A visit since cancelled or removed is still the line's visit. */}
                      {l.clinicVisitId && !options.visits.some((v) => v.id === l.clinicVisitId) && <option value={l.clinicVisitId}>{b.visit}</option>}
                      {options.visits.filter((v) => v.residentId === l.residentId).map((v) => (
                        <option key={v.id} value={v.id}>{v.label}</option>
                      ))}
                    </select>
                  </label>
                )}
                {((shape === "maintenance" && options.jobs.length > 0) || ((shape === "maintenance" || shape === "plain") && l.maintenanceId)) && (
                  <label className={labelClass}>
                    {b.job}
                    <select name="line-job" value={l.maintenanceId} onChange={(e) => setLine(i, { maintenanceId: e.target.value })} className={inputClass}>
                      <option value="">{b.noJob}</option>
                      {/* A job older than the newest hundred is still the line's job. */}
                      {l.maintenanceId && !options.jobs.some((j) => j.id === l.maintenanceId) && <option value={l.maintenanceId}>{b.job}</option>}
                      {options.jobs.map((j) => (
                        <option key={j.id} value={j.id}>{j.label}</option>
                      ))}
                    </select>
                  </label>
                )}
                {shape === "utility" && (
                  <>
                    <label className={labelClass}>
                      {t.bills.page.accountLabel}
                      <select name="line-account" value={l.accountId} onChange={(e) => setLine(i, { accountId: e.target.value })} className={inputClass}>
                        <option value="">{t.bills.page.accountNone}</option>
                        {options.accounts
                          .filter((a) => !l.premisesId || !a.premisesId || a.premisesId === l.premisesId || a.id === l.accountId)
                          .map((a) => (
                            <option key={a.id} value={a.id}>{a.label}</option>
                          ))}
                      </select>
                    </label>
                    <label className={labelClass}>
                      {u.covers}
                      <input name="line-month" type="month" value={l.coversMonth.slice(0, 7)} onChange={(e) => setLine(i, { coversMonth: e.target.value })} className={inputClass} />
                    </label>
                  </>
                )}
              </div>
              {shape === "utility" && (
                <details open={Object.values(l.reading ?? NO_READING).some(Boolean) || undefined}>
                  <summary className="cursor-pointer text-sm font-medium text-muted">{u.readingHeading}</summary>
                  <div className="grid gap-3 pt-2 sm:grid-cols-3 lg:grid-cols-5">
                    {([
                      ["opening", u.readingOpening],
                      ["closing", u.readingClosing],
                      ["units", u.readingUnits],
                      ["label", u.readingLabel],
                      ["rate", u.readingRate],
                    ] as const).map(([field, label]) => (
                      <label key={field} className={labelClass}>
                        {label}
                        <input
                          name={`reading-${field}`}
                          inputMode={field === "label" ? "text" : "decimal"}
                          value={l.reading?.[field] ?? ""}
                          onChange={(e) => setLine(i, { reading: { ...(l.reading ?? NO_READING), [field]: e.target.value } })}
                          className={inputClass}
                        />
                      </label>
                    ))}
                  </div>
                </details>
              )}
              <div className="flex flex-wrap items-end justify-between gap-3">
                {vatBoxes(l, applies(l), price(l), (p) => setLine(i, p))}
                {lines.length > 1 && (
                  <ActionButton compact icon={Trash2} onClick={() => setLines(lines.filter((_, j) => j !== i))}>{b.removeLine}</ActionButton>
                )}
              </div>
            </li>
          );
        })}
        {left > 0 && (
          <li className="flex flex-col gap-2 rounded border border-dashed border-border p-3">
            <p className="text-sm font-medium text-foreground">{b.unallocated(formatBahtExact(left, locale, cur))}</p>
            {vatBoxes(rest, restApplies, left, (p) => setLines(lines, { ...rest, ...p }))}
          </li>
        )}
      </ol>
      <div>
        <ActionButton
          compact
          icon={Plus}
          onClick={() =>
            // The first line's price stops being "the whole bill" once there is a second one, so it is written in.
            setLines([...lines.map((l) => (lines.length === 1 && !l.amount.trim() ? { ...l, amount: bill.amount } : l)), blankLine(declared.length === 1 ? declared[0] : "")])
          }
        >
          {b.addLine}
        </ActionButton>
      </div>

      {minusWrong && <p role="alert" className="text-sm text-danger">{b.minusOnly}</p>}
      {refund && <p role="status" className={`text-sm ${refundWrong ? "text-danger" : "text-muted"}`}>{refundWrong ? b.refundNeedsDeposit : b.refund}</p>}
      {over && <p role="alert" className="text-sm text-danger">{b.over(formatBahtExact(-left, locale, cur))}</p>}
      {hasTax && header != null && !over && <p className={`text-sm ${vatOff ? "text-danger" : "text-muted"}`}>{b.vatSum(formatBahtExact(vatSum, locale, cur), formatBahtExact(header, locale, cur))}</p>}
      {vatOff && <p role="alert" className="text-sm text-danger">{b.vatReview}</p>}
      {offer && (
        <div className="flex flex-wrap items-center gap-3 rounded border border-warning p-3 text-sm">
          <span className="text-foreground">{b.netTyped}</span>
          <ActionButton compact icon={Plus} onClick={() => setLines(lines.map((l, i) => ({ ...l, amount: String(offer[i]), vatTyped: "" })))}>{b.addVat}</ActionButton>
        </div>
      )}
      {bill.id && (
        <label className={labelClass}>
          {t.bills.correct.reasonChange}
          <input name="bill-reason" value={bill.reason} onChange={(e) => set({ reason: e.target.value })} className={inputClass} />
        </label>
      )}
      {fromVisit && !savedForVisit && (
        <label className={labelClass}>
          {b.invoiceFile}
          <PhotoStorageNotice />
          <input disabled={!storage.usable} name="bill-files" type="file" accept="image/*,application/pdf" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []))} className={inputClass} />
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <ActionButton variant="primary" icon={ACTION_ICONS.save} disabled={pending || over || vatOff || minusWrong || refundWrong || total == null || (!!bill.id && !bill.reason.trim())} onClick={() => save()}>
          {bill.id ? t.bills.correct.saveChange : cardId ? b.finalise : b.save}
        </ActionButton>
        {onDone && <ActionButton icon={Ban} disabled={pending} onClick={onDone}>{t.bills.correct.cancel}</ActionButton>}
      </div>
      {lookalikes && <LookalikeWarning repeatOfInvoice={repeatOf || undefined} matches={lookalikes} pending={pending} onNo={() => setLookalikes(null)} onYes={() => save(true)} />}
      {message && <p role="status" className={`text-sm ${message.ok ? "text-success" : "text-danger"}`}>{message.text}</p>}
      {savedForVisit && (
        <Link href={`/clinic-visits/${fromVisit}`} className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
          {b.backToVisit}
        </Link>
      )}
    </section>
  );
}
