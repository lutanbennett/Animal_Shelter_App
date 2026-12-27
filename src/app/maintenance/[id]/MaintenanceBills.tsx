"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { BillPhotosSection } from "@/components/BillPhotosSection";
import { uploadAttachmentFile } from "@/components/AttachmentUploader";
import { useWriteCall } from "@/lib/use-write-form";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatBahtExact, formatDate } from "@/lib/format";
import type { JobBill, JobCard, JobCost } from "@/lib/maintenance/bills";
import { addJobBill } from "../bills-actions";
import Link from "@/components/Link";
import { recordPhotolessCard, saveCard } from "@/app/bills/actions";
import { LookalikeWarning } from "@/app/bills/LookalikeWarning";
import { findLookalikeBills, type Lookalike } from "@/app/bills/list/actions";
import { billDateText } from "@/lib/bills/date-precision";
import { PayerSelect } from "@/components/PayerSelect";
import type { Payee } from "@/lib/bills/payer";
import { DateInput } from "@/components/DateInput";
import { PhotoStorageNotice, usePhotoStorage } from "@/components/PhotoStorage";

const inputClass =
  "rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/** A job's bills. Each control is drawn by the activity its action asks. */
export function MaintenanceBills({
  jobId,
  bills,
  cost,
  cards,
  canEnterBill,
  canRecordBill,
  canCorrectBill,
  payees = [],
}: {
  jobId: string;
  bills: JobBill[];
  cost: JobCost | null;
  cards: JobCard[];
  /** bills.all: enters a final bill, and adds pages to one. */
  canEnterBill: boolean;
  /** bills.record: photographs a receipt for review. */
  canRecordBill: boolean;
  /** bills.correct: with bills.all, changes or voids a bill on the bill list. */
  canCorrectBill: boolean;
  /** For "who paid", offered with canEnterBill only. */
  payees?: Payee[];
}) {
  const storage = usePhotoStorage();
  // Someone who may enter a bill is not offered the slower way.
  const recordsOnly = canRecordBill && !canEnterBill;
  const { t, locale, region } = useI18n();
  const addWrite = useWriteCall();
  const cardWrite = useWriteCall();
  const b = t.maintenance.bills;
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [lookalikes, setLookalikes] = useState<Lookalike[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [payer, setPayer] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const reset = () => {
    setAmount("");
    setDate("");
    setNote("");
    setPayer("");
    setFiles([]);
  };

  // Each photo of one receipt goes onto one card: the first makes it, the rest are its further pages.
  const record = () =>
    startTransition(async () => {
      setError(null);
      setNotice(null);
      // #nodoc t41: like the typed route, a receipt may be saved without its photo; it waits, marked, until the photo is added.
      if (files.length === 0) {
        if (!amount.trim() && !note.trim()) {
          setError(b.errors.photoRequired);
          return;
        }
        const bare = await cardWrite((id) => recordPhotolessCard(jobId, { amount, note }, id));
        if (!bare.ok) {
          setError(bare.error);
          return;
        }
        reset();
        setOpen(false);
        setNotice(b.recordedNoPhoto);
        router.refresh();
        return;
      }
      let cardId = "";
      let heldCount = 0;
      const failed: string[] = [];
      for (const file of files) {
        const up = await uploadAttachmentFile(t, cardId ? `/api/bills/bill_inbox/${cardId}` : `/api/bills/new?job=${jobId}`, file, () => {});
        if (up.error) failed.push(`${file.name}: ${up.error}`);
        else if (up.held) heldCount += 1;
        else if (!cardId) cardId = up.cardId ?? "";
      }
      if (heldCount > 0 && !cardId) {
        reset();
        if (failed.length === 0) {
          setOpen(false);
          setNotice(b.held(heldCount));
        }
        router.refresh();
      }
      if (cardId) {
        const id_ = cardId;
        const result = await cardWrite((id) => saveCard(id_, { amount, note }, id));
        if (!result.ok) failed.push(result.error);
        reset();
        if (failed.length === 0) {
          setOpen(false);
          setNotice(b.recorded);
        }
        router.refresh();
      }
      if (failed.length > 0) setError(failed.join("; "));
    });

  const save = (confirmed = false) =>
    startTransition(async () => {
      setError(null);
      setNotice(null);
      setLookalikes(null);
      if (!date) {
        setError(b.errors.dateRequired);
        return;
      }
      if (!confirmed) {
        const found = await findLookalikeBills({ amount, date, precision: "day" });
        if (found.length > 0) {
          setLookalikes(found);
          return;
        }
      }
      const result = await addWrite((id) => addJobBill(jobId, { amount, date, note, payer }, id));
      if (!result.ok) {
        setError(result.error);
        return;
      }
      // The bill exists now; a photo that fails can be added again from the bill itself.
      const failed: string[] = [];
      for (const file of files) {
        const up = await uploadAttachmentFile(t, `/api/bills/bill/${result.billId}`, file, () => {});
        if (up.error) failed.push(`${file.name}: ${up.error}`);
      }
      reset();
      if (failed.length > 0) setError(`${b.photoFailed} ${failed.join("; ")}`);
      else setOpen(false);
      router.refresh();
    });

  return (
    <section className="flex flex-col gap-3" aria-label={b.title}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-col">
          <h2 className="text-lg font-semibold text-foreground">
            {b.title} {canEnterBill && <span className="text-sm text-muted">({bills.length})</span>}
          </h2>
          <span className="text-xs text-muted">{recordsOnly ? b.recordHint : b.hint}</span>
        </div>
        {(canEnterBill || recordsOnly) && (
          <ActionButton icon={open ? ACTION_ICONS.clear : ACTION_ICONS.uploadImage} onClick={() => setOpen((v) => !v)}>
            {open ? t.common.close : canEnterBill ? b.add : b.record}
          </ActionButton>
        )}
      </div>

      {cost && <CostSummary cost={cost} />}

      {open && (
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm font-medium text-muted">
              {b.amount}
              <input
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={`${inputClass} w-36`}
              />
            </label>
            {canEnterBill && (
              <label className="flex flex-col gap-1 text-sm font-medium text-muted">
                {b.date} <span className="text-danger">*</span>
                <DateInput required value={date} onChange={(e) => setDate(e.target.value)} className={`${inputClass} w-44`} />
              </label>
            )}
            <label className="flex min-w-0 flex-1 basis-48 flex-col gap-1 text-sm font-medium text-muted">
              {b.note}
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={b.notePlaceholder} className={`${inputClass} w-full`} />
            </label>
            {canEnterBill && <PayerSelect payees={payees} value={payer} onChange={setPayer} className={inputClass} />}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <ActionButton disabled={!(storage.usable || (recordsOnly && storage.holding))} compact icon={ACTION_ICONS.uploadImage} onClick={() => fileInput.current?.click()}>
              {files.length > 0 ? b.photosChosen(files.length) : b.choosePhoto}
            </ActionButton>
            <PhotoStorageNotice holds={recordsOnly} />
            <input disabled={!(storage.usable || (recordsOnly && storage.holding))}
              ref={fileInput}
              type="file"
              accept="image/*,application/pdf"
              multiple
              hidden
              onChange={(e) => {
                setFiles(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
          </div>
          <div>
            {canEnterBill && (
              <ActionButton variant="primary" icon={ACTION_ICONS.save} disabled={pending} onClick={() => save()}>
                {pending ? t.common.saving : b.save}
              </ActionButton>
            )}
            {recordsOnly && (
              <ActionButton variant="primary" icon={ACTION_ICONS.save} disabled={pending} onClick={record}>
                {pending ? t.common.saving : b.recordSave}
              </ActionButton>
            )}
          </div>
          {canEnterBill && lookalikes && <LookalikeWarning matches={lookalikes} pending={pending} onNo={() => setLookalikes(null)} onYes={() => save(true)} />}
        </div>
      )}
      {notice && <p role="status" className="text-sm text-success">{notice}</p>}
      {cards.length > 0 && (
        <div className="flex flex-col gap-1 rounded-lg border border-dashed border-border p-3 text-sm">
          <p className="font-medium text-foreground">{b.waiting(cards.length)}</p>
          {cards.map((c) => (
            <span key={c.id} className="text-xs text-muted">
              {[c.amount == null ? null : formatBahtExact(c.amount, locale, region.currencyCode), c.note, c.noPhoto ? t.bills.page.photoDidNotStore : null].filter(Boolean).join(" · ")}
            </span>
          ))}
          <Link href="/bills" className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">
            {t.bills.title}
          </Link>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      {!canEnterBill ? null : bills.length === 0 ? (
        <p className="rounded border border-dashed border-border px-4 py-5 text-center text-sm text-muted">{b.none}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {bills.map((bill) => {
            const money = bill.amount == null ? t.bills.entry.notPriced : formatBahtExact(bill.amount, locale, region.currencyCode);
            const dated = billDateText({ bill_date: bill.date, bill_period: bill.period, date_precision: bill.precision }, locale, t.bills.page.dateUnreadable);
            return (
              <li key={bill.id} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-col">
                    <span className="text-base font-semibold text-foreground">{money}</span>
                    <span className="text-xs text-muted">
                      {dated}
                      {bill.note ? ` · ${bill.note}` : ""}
                    </span>
                  </div>
                  {canCorrectBill && (
                    <Link href="/bills/list" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
                      {b.changeOnList}
                    </Link>
                  )}
                </div>
                <BillPhotosSection
                  kind="bill"
                  ownerId={bill.id}
                  photos={bill.photos}
                  canAdd={canEnterBill}
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Which number is the job's actual cost, and why; both are shown when both exist. */
export function CostSummary({ cost }: { cost: JobCost }) {
  const { t, locale, region } = useI18n();
  const b = t.maintenance.bills;
  if (cost.billCount === 0) return null;
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-3 text-sm" role="status">
      <p className="font-medium text-foreground">
        {b.total(formatBahtExact(cost.billsTotal, locale, region.currencyCode), cost.billCount)}
      </p>
      <p className="text-xs text-muted">{b.usedBills}</p>
      {cost.typedActual != null && (
        <p className="text-xs text-muted">{b.typedNotUsed(formatBahtExact(cost.typedActual, locale, region.currencyCode))}</p>
      )}
    </div>
  );
}
