"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { FilePlus2, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { DocumentType } from "@/lib/uploads/document-types";
import { canHold, residentIdFromPath } from "@/lib/uploads/resident-path";
import { usePhotoStorage } from "@/components/PhotoStorage";
import { AddFileForm } from "./AddFileForm";

/** The header's "Add a file" button and the sheet behind it; the form is AddFileForm. Every prop defaults to offering nothing. */
export function UploadCentreSheet({
  neutralTypes = [],
  residentTypes = [],
  photoFolders = [],
}: {
  neutralTypes?: DocumentType[];
  residentTypes?: DocumentType[];
  photoFolders?: string[];
}) {
  const storage = usePhotoStorage();
  const { t } = useI18n();
  const u = t.uploadCentre;
  const residentId = residentIdFromPath(usePathname());
  const offered = residentId ? residentTypes : neutralTypes;
  const [open, setOpen] = useState(false);

  // Nothing to offer here, or Drive is down and nothing offered could be held: no button.
  if (offered.length === 0 || (!storage.usable && storage.holding && !offered.some((k) => canHold(k, residentId)))) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={u.open}
        title={u.open}
        data-action="HeaderButton"
        className="flex min-h-11 min-w-11 items-center justify-center gap-2 whitespace-nowrap rounded bg-primary px-2 text-sm font-medium text-primary-foreground md:min-h-9 md:min-w-9 print:hidden"
      >
        <FilePlus2 className="h-4 w-4" aria-hidden />
        <span className="hidden lg:inline">{u.open}</span>
      </button>
      {/* In document.body: the header is a sticky z-30 stacking context that would trap the sheet. */}
      {open && createPortal(
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center print:hidden" role="dialog" aria-modal="true" aria-label={u.title}>
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-lg bg-background p-4 shadow-xl sm:rounded-lg">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold">{u.title}</h2>
              <button type="button" aria-label={u.close} onClick={() => setOpen(false)}>
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <AddFileForm neutralTypes={neutralTypes} residentTypes={residentTypes} photoFolders={photoFolders} residentId={residentId} onLeave={() => setOpen(false)} />
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
