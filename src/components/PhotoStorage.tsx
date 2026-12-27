"use client";

import Link from "@/components/Link";
import { createContext, useContext, useMemo } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";

/**
 * Whether the shelter has photo storage to upload into (#upbtn), asked once per request by the root layout. Upload controls are
 * DISABLED, not hidden, and say why. The default is UNUSABLE, so a tree that forgot the provider fails safe. It is a precondition
 * of the whole shelter and grants nothing: the card checks on each control are unchanged and sit in front of this.
 */
const PhotoStorageContext = createContext({ usable: false, holding: false, canConnect: false });

export function PhotoStorageProvider({ usable, holding, canConnect, children }: { usable: boolean; holding: boolean; canConnect: boolean; children: React.ReactNode }) {
  const value = useMemo(() => ({ usable, holding, canConnect }), [usable, holding, canConnect]);
  return <PhotoStorageContext.Provider value={value}>{children}</PhotoStorageContext.Provider>;
}

export const usePhotoStorage = () => useContext(PhotoStorageContext);

/**
 * The sentence beside an upload control. Nothing when storage is usable. `holds` is for the controls whose file ends in a triage
 * inbox (#emhld t6): those stay enabled while `holding`, and say the file will wait. Every other control stays disabled.
 */
export function PhotoStorageNotice({ holds = false, record = false, file = false, billPhoto = false }: { holds?: boolean; /** The held file is the photo of a bill or waiting card a delivery form saved first (#hldrs t4). */ billPhoto?: boolean; /** The held file completes a record, not a bill (#emhld t7). */ record?: boolean; /** The held file is any file on a record, not a page of a report (#emhld t18). */ file?: boolean }) {
  const { usable, holding, canConnect } = usePhotoStorage();
  const { t } = useI18n();
  if (usable) return null;
  return (
    <p data-photo-storage-off className="text-sm text-muted">
      {holds && holding ? (billPhoto ? t.common.photoStorageHoldingBillPhoto : file ? t.common.photoStorageHoldingFile : record ? t.common.photoStorageHoldingRecord : t.common.photoStorageHolding) : t.common.photoStorageOff}
      {canConnect && (
        <>
          {" "}
          <Link href="/admin/google-connection" className="underline">
            {t.common.photoStorageConnect}
          </Link>
        </>
      )}
    </p>
  );
}
