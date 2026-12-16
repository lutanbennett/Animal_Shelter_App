"use client";

import Link from "next/link";
import { createContext, useContext, useMemo } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";

/**
 * Whether the shelter has photo storage to upload into (#upbtn), asked once per request by the root layout. Upload controls are
 * DISABLED, not hidden, and say why. The default is UNUSABLE, so a tree that forgot the provider fails safe. It is a precondition
 * of the whole shelter and grants nothing: the card checks on each control are unchanged and sit in front of this.
 */
const PhotoStorageContext = createContext({ usable: false, canConnect: false });

export function PhotoStorageProvider({ usable, canConnect, children }: { usable: boolean; canConnect: boolean; children: React.ReactNode }) {
  const value = useMemo(() => ({ usable, canConnect }), [usable, canConnect]);
  return <PhotoStorageContext.Provider value={value}>{children}</PhotoStorageContext.Provider>;
}

export const usePhotoStorage = () => useContext(PhotoStorageContext);

/** The sentence beside a disabled upload control. Nothing when storage is usable. */
export function PhotoStorageNotice() {
  const { usable, canConnect } = usePhotoStorage();
  const { t } = useI18n();
  if (usable) return null;
  return (
    <p data-photo-storage-off className="text-sm text-muted">
      {t.common.photoStorageOff}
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
