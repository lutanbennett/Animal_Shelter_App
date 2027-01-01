"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, FileText } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { uploadAttachmentFile } from "@/components/AttachmentUploader";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { IPaidTick } from "@/components/IPaidTick";
import { useIPaid } from "@/lib/bills/paid-memory";
import { BillForm } from "./list/BillForm";
import { loadCardDetail, type CardDetail, type CardDetailResult, type SlipBill, type SlipHint } from "./card-detail";
import { SlipRefField } from "./SlipRefField";
import { attachSlip, markSlip, rejectCard, saveCard } from "./actions";
import { EmailBodyText } from "@/components/EmailBodyText";
import { PhotoStorageNotice, usePhotoStorage } from "@/components/PhotoStorage";

export type BillCard = {
  id: string;
  addedBy: string;
  amount: string;
  /** YYYY-MM-DD the bill form starts on: the card's date, else the day the photo was added. */
  date: string;
  note: string;
  supplierId: string;
  /** An emailed card's sender check (0550): "matched", "not_listed", "unverified", or null. */
  sender: string | null;
  rejectReason: string;
  /** The invoice of goods received: its items come in as the bill's lines. */
  fromDelivery: boolean;
  /** The maintenance job the receipt was recorded on, "" if none. */
  maintenanceId: string;
  /** A payment slip waiting for a bill (0574), and the payee typed when it was marked. */
  isSlip: boolean;
  slipPayee: string;
  photos: { id: string; url: string; name: string; isPdf: boolean }[];
  /** Photos kept while Google Drive is disconnected, to be filed on this card (0586). */
  heldPhotos: number;
  /** "I paid for this" on the photo (bills_inbox.paid_by_taker): the bill form starts with the person who took it as the payer. */
  paidBy: string;
};

const inputClass =
  "rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

export function BillsInbox({
  cards,
  rejected,
  reviews,
}: {
  cards: BillCard[];
  rejected: BillCard[];
  /** bills.all: the card opens with the bill form, read when it is opened (card-detail.ts). False draws the recorder's card. */
  reviews: boolean;
}) {
  const storage = usePhotoStorage();
  const { t } = useI18n();
  const b = t.bills.page;
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [held, setHeld] = useState(0);
  // "I paid for this" on the photos about to be added (#whopd t4). Starts on the person's last choice.
  const [iPaid, setIPaid] = useIPaid();
  const canAdd = storage.usable || storage.holding;
  const [failed, setFailed] = useState<{ name: string; error: string }[]>([]);
  const busy = progress != null;
  const [openId, setOpenId] = useState<string | null>(null);
  // A bill that is filed leaves the list on refresh, which closes its dialog (openCard is then undefined).
  const openCard = cards.find((c) => c.id === openId);
  // The opened card's pickers and slip suggestion, read on opening and again after anything changes the list (router.refresh
  // hands down new cards). Kept by card and kind, so marking or unmarking a slip never starts a form on the other's answer.
  const detailKey = openCard ? `${openCard.id}:${openCard.isSlip}` : null;
  const [loaded, setLoaded] = useState<{ key: string; result: CardDetailResult } | null>(null);
  useEffect(() => {
    if (!reviews || !detailKey) return;
    let live = true;
    const [id] = detailKey.split(":");
    const keep = (result: CardDetailResult) => {
      if (!live) return;
      // A failed re-read keeps the last good answer, so a form half filled in is not thrown away.
      setLoaded((was) => (!result.ok && was?.key === detailKey && was.result.ok ? was : { key: detailKey, result }));
    };
    loadCardDetail(id).then(keep, () => keep({ ok: false, error: t.common.somethingWentWrong("bills-card") }));
    return () => {
      live = false;
    };
  }, [reviews, detailKey, cards, t]);
  const current = loaded && loaded.key === detailKey ? loaded.result : null;
  const open = (id: string) => {
    setLoaded(null);
    setOpenId(id);
  };
  useEffect(() => {
    if (!openCard) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenId(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openCard]);

  // Each picked photo becomes its own card, one after another (the Drive folder lookup is not safe in parallel).
  // A photo that fails is listed; the others are already cards and stay.
  const addBills = async (list: FileList | null) => {
    const files = Array.from(list ?? []).filter((f) => f.type.startsWith("image/") || f.type === "application/pdf");
    if (files.length === 0) return;
    setFailed([]);
    setHeld(0);
    let kept = 0;
    const errors: { name: string; error: string }[] = [];
    for (const [i, file] of files.entries()) {
      setProgress({ done: i, total: files.length });
      const result = await uploadAttachmentFile(t, iPaid ? "/api/bills/new?paidByTaker=1" : "/api/bills/new", file, () => {});
      if (result.error) errors.push({ name: file.name, error: result.error });
      else if (result.held) kept += 1;
    }
    setProgress(null);
    setFailed(errors);
    setHeld(kept);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="text-base font-medium text-foreground" aria-live="polite">
          {b.waiting(cards.length)}
        </p>
        <div>
          <ActionButton variant="primary" icon={ACTION_ICONS.uploadImage} disabled={!canAdd || busy} onClick={() => inputRef.current?.click()}>
            {progress ? b.uploading(progress.done, progress.total) : b.addBills}
          </ActionButton>
          <PhotoStorageNotice holds />
          <input disabled={!canAdd}
            ref={inputRef}
            type="file"
            accept="image/*,application/pdf"
            multiple
            hidden
            onChange={(e) => {
              void addBills(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
        <IPaidTick checked={iPaid} onChange={setIPaid} />
        <p className="text-xs text-muted">{b.addHint}</p>
        {held > 0 && (
          <p role="status" className="text-sm text-foreground">
            {t.common.filesHeld(held)}
          </p>
        )}
        {failed.length > 0 && (
          <div role="alert" className="text-sm text-danger">
            <p>{b.failedSome}</p>
            <ul className="list-disc pl-5">
              {failed.map((f) => (
                <li key={f.name}>{f.name}: {f.error}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {cards.length === 0 ? (
        <p className="rounded border border-border bg-surface p-4 text-sm text-muted">{b.none}</p>
      ) : (
        <CardGrid cards={cards.filter((c) => !isHeld(c) && !c.isSlip)} onOpen={open} />
      )}
      {cards.some((c) => c.isSlip) && (
        <section id="slips" className="flex flex-col gap-2">
          <h2 className="text-sm font-medium text-foreground">{b.slipsHeading(cards.filter((c) => c.isSlip).length)}</h2>
          <p className="text-xs text-muted">{b.slipsHint}</p>
          <ul className="flex flex-col gap-2">
            {cards.filter((c) => c.isSlip).map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => open(c.id)} className="flex min-h-11 w-full flex-wrap items-center gap-x-3 rounded border border-border bg-surface px-3 py-2 text-left text-sm text-foreground hover:bg-surface-hover">
                  <span>{c.date}</span>
                  <span>{c.amount ? c.amount : b.slipNoAmount}</span>
                  <span className="text-muted">{c.slipPayee || b.slipNoPayee}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {cards.some((c) => isHeld(c) && !c.isSlip) && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-medium text-foreground">{b.heldHeading}</h2>
          <p className="text-xs text-muted">{b.heldHint}</p>
          <CardGrid cards={cards.filter((c) => isHeld(c) && !c.isSlip)} onOpen={open} />
        </section>
      )}
      {openCard && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-2 sm:p-6" onClick={() => setOpenId(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={b.detailTitle}
            className="w-full max-w-2xl rounded-lg border border-border bg-surface p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <CardView key={openCard.id} card={openCard} reviews={reviews} detail={current?.ok ? current.detail : null} detailError={current && !current.ok ? current.error : null} waitingCards={cards} onClose={() => setOpenId(null)} />
          </div>
        </div>
      )}
      {cards.length > 0 && <p className="text-xs text-muted">{b.keep}</p>}
      {rejected.length > 0 && (
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-muted">{b.rejectedHeading(rejected.length)}</summary>
          <ul className="flex flex-col gap-2">
            {rejected.map((card) => (
              <li key={card.id} className="flex flex-col gap-1 rounded border border-border bg-surface p-3 text-sm">
                <span className="text-xs text-muted">{[card.addedBy, card.amount, card.note].filter(Boolean).join(" · ")}</span>
                <span className="text-muted">{b.rejectedBecause(card.rejectReason)}</span>
                <span className="flex flex-wrap gap-3">
                  {card.photos.map((p, i) => (
                    <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">
                      {b.photoN(i + 1)}
                    </a>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/** Emailed, and not from a domain a supplier records: shown apart until a person looks. */
const isHeld = (c: BillCard) => c.sender === "not_listed" || c.sender === "unverified";

function CardGrid({ cards, onOpen }: { cards: BillCard[]; onOpen: (id: string) => void }) {
  const { t } = useI18n();
  const b = t.bills.page;
  if (cards.length === 0) return null;
  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
      {cards.map((card) => (
        <li key={card.id}>
          <button
            type="button"
            onClick={() => onOpen(card.id)}
            aria-label={b.openBill(card.addedBy)}
            className="relative block w-full overflow-hidden rounded border border-border bg-surface-hover text-left focus:outline-none focus:ring-2 focus:ring-primary/40"
          >
            <Thumb photo={card.photos[0]} alt={t.bills.photo.alt} />
            {card.photos.length === 0 && card.heldPhotos === 0 && <span className="block p-1 text-xs text-danger">{b.photoDidNotStore}</span>}
            {card.heldPhotos > 0 && <span className="block p-1 text-xs text-muted">{t.bills.photo.heldWaiting(card.heldPhotos)}</span>}
            {card.photos.length > 1 && (
              <span className="absolute right-1 top-1 rounded-full bg-foreground/80 px-2 py-0.5 text-xs font-medium text-background">
                {card.photos.length}
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** One tile: the bill's first page as a picture, or a document mark for a PDF (which has no picture to show). */
function Thumb({ photo, alt }: { photo: BillCard["photos"][number] | undefined; alt: string }) {
  if (!photo || photo.isPdf) {
    return (
      <span className="flex aspect-[3/4] flex-col items-center justify-center gap-1 p-1 text-center text-xs text-muted">
        <FileText aria-hidden="true" className="h-8 w-8" />
        {photo && <span className="line-clamp-2 break-all">{photo.name}</span>}
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`${photo.url}?w=400`} alt={alt} loading="lazy" className="aspect-[3/4] w-full object-cover" />;
}

/** Bills within this many days of the slip, and of the same amount, are offered as a likely duplicate before a new bill is made. */
const DUPLICATE_DAYS = 7;

function Suggestion({ hint, slipBills, waitingCards, pending, onAttach }: { hint: SlipHint; slipBills: SlipBill[]; waitingCards: BillCard[]; pending: boolean; onAttach: (billId: string) => void }) {
  const { t } = useI18n();
  const b = t.bills.page;
  const m = hint.match;
  const label = (id: string) => slipBills.find((x) => x.id === id)?.label ?? "";
  const held = (id: string) => (hint.holders.includes(id) ? " " + b.slipHasSlip : "");
  if (m.kind === "needs") return <p role="status" className="text-sm text-muted">{b.slipNeeds[m.missing]}</p>;
  if (m.kind === "none") return <p role="status" className="text-sm text-muted">{b.slipNoSuggestion}</p>;
  if (m.kind === "flagged") {
    // Only slips this login already sees: waitingCards is the list the page drew for it.
    const otherSlips = m.slipIds.flatMap((id) => waitingCards.filter((c) => c.id === id));
    return (
      <div role="status" className="flex flex-col gap-1 rounded border border-border p-3 text-sm">
        <p className="font-medium text-foreground">{b.slipFlagged}</p>
        <ul className="flex flex-col gap-1">
          {m.billIds.map((id) => (
            <li key={id} className="flex flex-wrap items-center gap-2"><span>{label(id) + held(id)}</span></li>
          ))}
        </ul>
        {otherSlips.length > 0 && (
          <>
            <p className="font-medium text-foreground">{b.slipCompeting}</p>
            <ul className="flex flex-col gap-1">
              {otherSlips.map((c) => (
                <li key={c.id}><span>{[c.date, c.slipPayee, c.amount].filter(Boolean).join(" · ")}</span></li>
              ))}
            </ul>
          </>
        )}
      </div>
    );
  }
  return (
    <div role="status" className="flex flex-col gap-2 rounded border border-primary p-3 text-sm">
      <p className="font-medium text-foreground">{b.slipLikely}</p>
      <p>{label(m.billId) + held(m.billId)}</p>
      <p className="text-muted">{b.slipWhy[m.rung]}</p>
      {m.rung === 3 && m.difference !== null && <p className="font-medium text-amber-700 dark:text-amber-400">{b.slipDifference(m.difference)}</p>}
      <div>
        <ActionButton compact variant="primary" icon={ACTION_ICONS.save} disabled={pending} onClick={() => onAttach(m.billId)}>{b.slipAttachToThis}</ActionButton>
      </div>
    </div>
  );
}

function CardView({ card, reviews, detail, detailError, waitingCards, onClose }: { card: BillCard; reviews: boolean; detail: CardDetail | null; detailError: string | null; waitingCards: BillCard[]; onClose: () => void }) {
  const options = detail?.options ?? null;
  const slipBills = detail?.slipBills ?? [];
  const hint = detail?.hint ?? undefined;
  const canAttach = reviews;
  // A reviewer's forms wait for their pickers; the recorder's card has none to wait for.
  const waitingForDetail = reviews && !detail;
  const storage = usePhotoStorage();
  const { t } = useI18n();
  const b = t.bills.page;
  const router = useRouter();
  const [amount, setAmount] = useState(card.amount);
  const [note, setNote] = useState(card.note);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [adding, setAdding] = useState(false);
  const pageInput = useRef<HTMLInputElement>(null);
  // One useWriteCall per action (use-write-form.ts): an id kept from an unknown Save must never reach Reject.
  const saveWrite = useWriteCall();
  const rejectWrite = useWriteCall();
  const slipWrite = useWriteCall();
  const attachWrite = useWriteCall();
  const [payee, setPayee] = useState(card.slipPayee);
  const [slipRef, setSlipRef] = useState("");
  const [keepBoth, setKeepBoth] = useState(false);
  const [refBlocked, setRefBlocked] = useState(false);
  const [billId, setBillId] = useState("");
  const [making, setMaking] = useState<"no" | "asked" | "form">("no");
  const chosen = slipBills.find((x) => x.id === billId);

  // Same amount as the slip, dated within a week of it. A slip with no amount has nothing to compare, so no bill is offered as a duplicate.
  const slipAmount = Number(card.amount.replace(/,/g, ""));
  const dayMs = 86400000;
  const duplicates = Number.isFinite(slipAmount) && card.amount.trim() !== ""
    ? slipBills.filter((x) => Math.abs(x.amount - slipAmount) < 0.005 && (!card.date || !x.date || Math.abs(Date.parse(x.date) - Date.parse(card.date)) <= DUPLICATE_DAYS * dayMs))
    : [];

  const run = (work: () => Promise<{ ok: true } | { ok: false; error: string }>, done: string) =>
    startTransition(async () => {
      setMessage(null);
      const result = await work();
      if (!result.ok) {
        setMessage({ ok: false, text: result.error });
        return;
      }
      setMessage({ ok: true, text: (result as { notice?: string }).notice ?? done });
      router.refresh();
    });

  const addPage = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    setAdding(true);
    for (const file of Array.from(list)) {
      const result = await uploadAttachmentFile(t, `/api/bills/bill_inbox/${card.id}`, file, () => {});
      if (result.error) setMessage({ ok: false, text: result.error });
    }
    setAdding(false);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-xs text-muted">
          {card.addedBy} · {b.pages(card.photos.length)}
        </p>
        <ActionButton compact icon={ACTION_ICONS.back} onClick={onClose}>
          {b.close}
        </ActionButton>
      </div>
      <EmailBodyText label={b.emailBody} text={detail?.emailBody ?? ""} />

      {card.maintenanceId && <p className="text-sm text-muted">{b.forJob(options?.jobs.find((j) => j.id === card.maintenanceId)?.label ?? "")}</p>}
      {card.fromDelivery && <p className="text-sm text-muted">{b.fromDeliveryGoods}</p>}
      {/* Derived, never stored: a waiting card with no file on it is one whose photo did not store (#nodoc t39). A held file has no card. */}
      {card.photos.length === 0 && <p role="status" className="text-sm font-medium text-danger">{b.photoDidNotStore}</p>}

      <ul className="flex flex-col gap-2">
        {card.photos.map((p) => (
          <li key={p.id} className="overflow-hidden rounded border border-border bg-surface-hover">
            <a href={p.url} target="_blank" rel="noreferrer" className="block">
              {p.isPdf ? (
                <span className="flex flex-col items-center justify-center gap-1 p-6 text-center text-sm text-muted">
                  <FileText aria-hidden="true" className="h-12 w-12" />
                  <span className="break-all">{p.name}</span>
                </span>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.url} alt={t.bills.photo.alt} className="max-h-[70vh] w-full object-contain" />
              )}
            </a>
          </li>
        ))}
      </ul>
      <div>
        <ActionButton compact icon={ACTION_ICONS.uploadImage} disabled={!storage.usable || adding} onClick={() => pageInput.current?.click()}>
          {adding ? t.common.saving : b.addPage}
        </ActionButton>
        <PhotoStorageNotice />
        <input disabled={!storage.usable}
          ref={pageInput}
          type="file"
          accept="image/*,application/pdf"
          multiple
          hidden
          onChange={(e) => {
            void addPage(e.target.files);
            e.target.value = "";
          }}
        />
      </div>


      {waitingForDetail ? (
        <p role="status" className={`text-sm ${detailError ? "text-danger" : "text-muted"}`}>{detailError ?? t.common.loading}</p>
      ) : card.isSlip ? (
        <div className="flex flex-col gap-3 rounded border border-border p-3">
          <p className="text-sm text-foreground">{b.slipExplain}</p>
          {card.slipPayee ? (
            <p className="text-sm text-muted">{b.slipPayeeIs(card.slipPayee)}</p>
          ) : (
            // An emailed slip arrives with no payee (the email route records none): a person types it here, and the remember offer reads it.
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex min-w-0 flex-1 basis-48 flex-col gap-1 text-sm font-medium text-muted">
                {b.slipPayeeLabel}
                <input name="slip-payee" value={payee} onChange={(e) => setPayee(e.target.value)} className={`${inputClass} w-full`} />
              </label>
              <SlipRefField value={slipRef} onChange={setSlipRef} keepBoth={keepBoth} onKeepBoth={setKeepBoth} onBlocked={setRefBlocked} exceptOwner={card.id} />
              <ActionButton compact icon={ACTION_ICONS.save} disabled={pending || refBlocked || !payee.trim()} onClick={() => run(() => slipWrite((id) => markSlip(card.id, true, payee, id, slipRef, keepBoth)), b.slipMarked)}>
                {b.slipMark}
              </ActionButton>
            </div>
          )}
          {canAttach && hint && <Suggestion hint={hint} slipBills={slipBills} waitingCards={waitingCards} pending={pending} onAttach={(id) => run(() => attachWrite((rid) => attachSlip(card.id, id, rid)), b.slipAttached)} />}
          {canAttach && (
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex min-w-0 flex-1 basis-60 flex-col gap-1 text-sm font-medium text-muted">
                {b.slipPickBill}
                <select name="slip-bill" value={billId} onChange={(e) => setBillId(e.target.value)} className={`${inputClass} w-full`}>
                  <option value="">{b.slipPickPlaceholder}</option>
                  {slipBills.map((x) => (
                    <option key={x.id} value={x.id}>{x.label}</option>
                  ))}
                </select>
              </label>
              <ActionButton variant="primary" icon={ACTION_ICONS.save} disabled={pending || !billId} onClick={() => run(() => attachWrite((id) => attachSlip(card.id, billId, id)), b.slipAttached)}>
                {b.slipAttach}
              </ActionButton>
            </div>
          )}
          {canAttach && options && (
            <div className="flex flex-col gap-2 rounded border border-border p-3">
              {making === "no" ? (
                <>
                  {hint?.kind && <p role="status" className="text-sm font-medium text-amber-700 dark:text-amber-400">{b.slipKindWarning[hint.kind]}</p>}
                  <p className="text-sm text-muted">{b.slipNewBillHint}</p>
                  <div>
                    <ActionButton compact icon={ACTION_ICONS.add} disabled={pending} onClick={() => setMaking(duplicates.length ? "asked" : "form")}>
                      {b.slipNewBill}
                    </ActionButton>
                  </div>
                </>
              ) : making === "asked" ? (
                <div role="status" className="flex flex-col gap-2">
                  <p className="text-sm font-medium text-foreground">{b.slipDuplicateWarning(duplicates.length)}</p>
                  {hint?.match.kind === "matched" && <p className="text-sm text-muted">{b.slipSuggestedAbove}</p>}
                  <ul className="flex flex-col gap-1 text-sm">
                    {duplicates.map((x) => (
                      <li key={x.id} className="flex flex-wrap items-center gap-2">
                        <span>{x.label}</span>
                        <ActionButton compact icon={ACTION_ICONS.save} disabled={pending} onClick={() => run(() => attachWrite((id) => attachSlip(card.id, x.id, id)), b.slipAttached)}>
                          {b.slipAttachToThis}
                        </ActionButton>
                      </li>
                    ))}
                  </ul>
                  <div className="flex gap-2">
                    <ActionButton compact icon={ACTION_ICONS.add} onClick={() => setMaking("form")}>{b.slipNewBillAnyway}</ActionButton>
                    <ActionButton compact icon={ACTION_ICONS.back} onClick={() => setMaking("no")}>{b.close}</ActionButton>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-sm text-muted">{b.slipNewBillNever}</p>
                  <BillForm
                    cardId={card.id}
                    fromSlip
                    options={options}
                    initial={{
                      id: "", supplierId: detail?.supplierId ?? card.supplierId, supplierLocationId: "", noName: false, date: card.date, precision: "day", amount: card.amount, vat: "", note: card.note, reason: "",
                      lines: [{ kindId: "", description: "", amount: "", stockReceiptId: "", vatApplicable: null, vatTyped: "", premisesId: "", accountId: "", coversMonth: "", maintenanceId: "", residentId: "", clinicVisitId: "" }],
                    }}
                  />
                  <div>
                    <ActionButton compact icon={ACTION_ICONS.back} onClick={() => setMaking("no")}>{b.close}</ActionButton>
                  </div>
                </>
              )}
            </div>
          )}
          <div>
            <ActionButton compact icon={ACTION_ICONS.back} disabled={pending} onClick={() => run(() => slipWrite((id) => markSlip(card.id, false, "", id)), b.slipUnmarked)}>
              {b.slipUnmark}
            </ActionButton>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-end gap-3 rounded border border-border p-3">
          <label className="flex min-w-0 flex-1 basis-48 flex-col gap-1 text-sm font-medium text-muted">
            {b.slipPayeeLabel}
            <input name="slip-payee" value={payee} onChange={(e) => setPayee(e.target.value)} className={`${inputClass} w-full`} />
          </label>
          <SlipRefField value={slipRef} onChange={setSlipRef} keepBoth={keepBoth} onKeepBoth={setKeepBoth} onBlocked={setRefBlocked} exceptOwner={card.id} />
          <ActionButton compact icon={ACTION_ICONS.save} disabled={pending || refBlocked} onClick={() => run(() => slipWrite((id) => markSlip(card.id, true, payee, id, slipRef, keepBoth)), b.slipMarked)}>
            {b.slipMark}
          </ActionButton>
        </div>
      )}

      {waitingForDetail || card.isSlip ? null : options ? (
        <>
          {/* What the recorder typed starts the form. Saving it makes the bill, moves the photos and closes the card. */}
          <BillForm
            cardId={card.id}
            options={options}
            initial={{
              id: "", supplierId: detail?.supplierId ?? card.supplierId, supplierLocationId: "", noName: false, date: card.date, precision: "day", amount: card.amount, vat: "", note: card.note, reason: "", ...(card.paidBy ? { payer: card.paidBy } : {}),
              lines: (detail?.lines.length ? detail.lines : [{ kindId: (card.maintenanceId && options.kinds.find((k) => k.key === "maintenance")?.id) || "", description: "", amount: "", stockReceiptId: "" }]).map((l) => ({
                ...l, vatApplicable: null, vatTyped: "", premisesId: "", accountId: "", coversMonth: "", maintenanceId: card.maintenanceId, residentId: "", clinicVisitId: "",
              })),
            }}
          />
          <div className="flex flex-wrap items-end gap-3 rounded border border-border p-3">
            <label className="flex min-w-0 flex-1 basis-48 flex-col gap-1 text-sm font-medium text-muted">
              {b.rejectReason}
              <input name="reject-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={`${inputClass} w-full`} />
            </label>
            <ActionButton variant="danger" icon={Ban} disabled={pending || !reason.trim()} onClick={() => run(() => rejectWrite((id) => rejectCard(card.id, reason, id)), b.rejected)}>
              {b.reject}
            </ActionButton>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm font-medium text-muted">
              {b.cost}
              <input name="card-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inputClass} w-36`} />
            </label>
            <label className="flex min-w-0 flex-1 basis-48 flex-col gap-1 text-sm font-medium text-muted">
              {b.note}
              <input name="card-note" value={note} onChange={(e) => setNote(e.target.value)} className={`${inputClass} w-full`} />
            </label>
          </div>
          <div>
            <ActionButton variant="primary" icon={ACTION_ICONS.save} disabled={pending} onClick={() => run(() => saveWrite((id) => saveCard(card.id, { amount, note }, id)), b.saved)}>
              {b.save}
            </ActionButton>
          </div>
        </>
      )}
      {message && (
        <p role="status" className={`text-sm ${message.ok ? "text-success" : "text-danger"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
