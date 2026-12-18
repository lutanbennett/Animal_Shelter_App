"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, FileText } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { uploadAttachmentFile } from "@/components/AttachmentUploader";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { BillForm, type FormOptions } from "./list/BillForm";
import { rejectCard, saveCard } from "./actions";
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
  lines: { kindId: string; description: string; amount: string; stockReceiptId: string }[];
  photos: { id: string; url: string; name: string; isPdf: boolean }[];
};

const inputClass =
  "rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

export function BillsInbox({
  cards,
  rejected,
  options,
}: {
  cards: BillCard[];
  rejected: BillCard[];
  /** The bill form's pickers, only for a login that reviews (bills.all). Null draws the recorder's card. */
  options: FormOptions | null;
}) {
  const storage = usePhotoStorage();
  const { t } = useI18n();
  const b = t.bills.page;
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [held, setHeld] = useState(0);
  const canAdd = storage.usable || storage.holding;
  const [failed, setFailed] = useState<{ name: string; error: string }[]>([]);
  const busy = progress != null;
  const [openId, setOpenId] = useState<string | null>(null);
  // A bill that is filed leaves the list on refresh, which closes its dialog (openCard is then undefined).
  const openCard = cards.find((c) => c.id === openId);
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
      const result = await uploadAttachmentFile(t, "/api/bills/new", file, () => {});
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
        <CardGrid cards={cards.filter((c) => !isHeld(c))} onOpen={setOpenId} />
      )}
      {cards.some(isHeld) && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-medium text-foreground">{b.heldHeading}</h2>
          <p className="text-xs text-muted">{b.heldHint}</p>
          <CardGrid cards={cards.filter(isHeld)} onOpen={setOpenId} />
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
            <CardView key={openCard.id} card={openCard} options={options} onClose={() => setOpenId(null)} />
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
                <span className="text-danger">{b.rejectedBecause(card.rejectReason)}</span>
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
  return <img src={photo.url} alt={alt} loading="lazy" className="aspect-[3/4] w-full object-cover" />;
}

function CardView({ card, options, onClose }: { card: BillCard; options: FormOptions | null; onClose: () => void }) {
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

  const run = (work: () => Promise<{ ok: true } | { ok: false; error: string }>, done: string) =>
    startTransition(async () => {
      setMessage(null);
      const result = await work();
      if (!result.ok) {
        setMessage({ ok: false, text: result.error });
        return;
      }
      setMessage({ ok: true, text: done });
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

      {card.maintenanceId && <p className="text-sm text-muted">{b.forJob(options?.jobs.find((j) => j.id === card.maintenanceId)?.label ?? "")}</p>}
      {card.fromDelivery && <p className="text-sm text-muted">{b.fromDeliveryGoods}</p>}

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


      {options ? (
        <>
          {/* What the recorder typed starts the form. Saving it makes the bill, moves the photos and closes the card. */}
          <BillForm
            cardId={card.id}
            options={options}
            initial={{
              id: "", supplierId: card.supplierId, supplierLocationId: "", noName: false, date: card.date, precision: "day", amount: card.amount, vat: "", note: card.note, reason: "",
              lines: (card.lines.length ? card.lines : [{ kindId: (card.maintenanceId && options.kinds.find((k) => k.key === "maintenance")?.id) || "", description: "", amount: "", stockReceiptId: "" }]).map((l) => ({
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
