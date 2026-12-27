"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { uploadAttachmentFile } from "@/components/AttachmentUploader";
import { smallPhotoUrl } from "@/lib/google/drive-client";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { SlipRefField } from "@/app/bills/SlipRefField";
import { setSlipRef } from "@/app/bills/actions";
import { useWriteCall } from "@/lib/use-write-form";
import { PhotoStorageNotice, usePhotoStorage } from "@/components/PhotoStorage";

export type BillPhoto = { id: string; url: string; name: string; isPdf: boolean };

/**
 * The bill photos already filed on a delivery or a clinic visit, with a button to add another (a
 * second page, or a bill photographed after the record was saved). On a phone the picker offers
 * the camera. Not shown to anyone who may not see bills: the page decides, the database enforces.
 */
export function BillPhotosSection({
  kind,
  ownerId,
  photos,
  canAdd,
  slips = [],
  canAddSlip = false,
}: {
  kind: "stock_receipt" | "stock_delivery" | "clinic_visit" | "bill" | "bill_remittance";
  ownerId: string;
  photos: BillPhoto[];
  canAdd: boolean;
  /** Payment slips (0542), kept apart from the tax receipt pages. Only a bill of the one-bill path carries them. */
  slips?: BillPhoto[];
  canAddSlip?: boolean;
}) {
  const storage = usePhotoStorage();
  const { t } = useI18n();
  const p = t.bills.photo;
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const slipRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const idWrite = useWriteCall();
  const [txnRef, setTxnRef] = useState("");
  const [keepBoth, setKeepBoth] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = async (list: FileList | null, purpose?: "payment_slip") => {
    const files = Array.from(list ?? []);
    if (files.length === 0) return;
    setBusy(true);
    setError(null);
    for (const file of files) {
      const result = await uploadAttachmentFile(t, `/api/bills/${kind}/${ownerId}${purpose ? `?purpose=${purpose}` : ""}`, file, () => {});
      if (result.error) setError(result.error);
      else if (purpose === "payment_slip" && txnRef.trim() && result.attachment?.attachmentId) {
        // The slip stands whatever happens to its ID; a refusal is told, never undone.
        const r = await idWrite((id) => setSlipRef(result.attachment!.attachmentId, txnRef, keepBoth, id));
        if (!r.ok) setError(r.error);
      }
    }
    setBusy(false);
    if (purpose === "payment_slip") { setTxnRef(""); setKeepBoth(false); }
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-2">
      {photos.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {photos.map((ph) => (
            <li key={ph.id} className="h-20 w-16 overflow-hidden rounded border border-border bg-surface-hover">
              <a href={ph.url} target="_blank" rel="noreferrer" className="block h-full w-full" aria-label={p.alt}>
                {ph.isPdf ? (
                  <span className="flex h-full w-full items-center justify-center text-muted">
                    <FileText aria-hidden="true" className="h-6 w-6" />
                  </span>
                ) : (
                  <img src={smallPhotoUrl(ph.url, 160)} alt={p.alt} className="h-full w-full object-cover" />
                )}
              </a>
            </li>
          ))}
        </ul>
      )}
      {canAdd && (
        <div className="flex flex-wrap items-center gap-3">
          <ActionButton compact icon={ACTION_ICONS.uploadImage} disabled={!storage.usable || busy} onClick={() => inputRef.current?.click()}>
            {busy ? t.common.saving : photos.length > 0 ? p.addAnother : p.add}
          </ActionButton>
          <PhotoStorageNotice />
          <input disabled={!storage.usable}
            ref={inputRef}
            type="file"
            accept="image/*,application/pdf"
            multiple
            hidden
            onChange={(e) => {
              void add(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
      )}
      {(slips.length > 0 || canAddSlip) && (
        <div className="flex flex-col gap-2 border-t border-border pt-2">
          <p className="text-sm font-medium">{p.slipTitle}</p>
          {slips.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {slips.map((ph) => (
                <li key={ph.id} className="h-20 w-16 overflow-hidden rounded border border-border bg-surface-hover">
                  <a href={ph.url} target="_blank" rel="noreferrer" className="block h-full w-full" aria-label={p.slipAlt}>
                    {ph.isPdf ? (
                      <span className="flex h-full w-full items-center justify-center text-muted">
                        <FileText aria-hidden="true" className="h-6 w-6" />
                      </span>
                    ) : (
                      <img src={smallPhotoUrl(ph.url, 160)} alt={p.slipAlt} className="h-full w-full object-cover" />
                    )}
                  </a>
                </li>
              ))}
            </ul>
          )}
          {canAddSlip && (
            <>
              <SlipRefField value={txnRef} onChange={setTxnRef} keepBoth={keepBoth} onKeepBoth={setKeepBoth} onBlocked={setBlocked} />
              <div>
                <ActionButton compact icon={ACTION_ICONS.uploadImage} disabled={!storage.usable || busy || blocked} onClick={() => slipRef.current?.click()}>
                  {busy ? t.common.saving : p.addSlip}
                </ActionButton>
              </div>
              <p className="text-xs text-muted">{p.slipHint}</p>
              <input disabled={!storage.usable}
                ref={slipRef}
                type="file"
                accept="image/*,application/pdf"
                multiple
                hidden
                onChange={(e) => {
                  void add(e.target.files, "payment_slip");
                  e.target.value = "";
                }}
              />
            </>
          )}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
