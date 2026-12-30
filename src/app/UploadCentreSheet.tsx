"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { FilePlus2, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { DocumentType } from "@/lib/uploads/document-types";
import { canHold, residentIdFromPath } from "@/lib/uploads/resident-path";
import { usePhotoStorage } from "@/components/PhotoStorage";
import { AddFileForm } from "./AddFileForm";
import { ResidentPicker } from "@/components/ResidentPicker";
import { onAttachRequest, type AttachRequest } from "@/lib/uploads/attach-handoff";

/**
 * The header's "Add a file" button and the sheet behind it; the form is AddFileForm. The assistant's paperclip opens the same sheet
 * with its files already picked and an "which animal?" chooser. Every prop defaults to offering nothing.
 */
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

  // What the paperclip handed over; the key starts a new form for each pick.
  const [attached, setAttached] = useState<(AttachRequest & { key: number; residentId: string | null }) | null>(null);

  useEffect(
    () => onAttachRequest((request) => setAttached((p) => ({ ...request, key: (p?.key ?? 0) + 1, residentId: residentIdFromPath(window.location.pathname) }))),
    [],
  );

  // Nothing to offer here, or Drive is down and nothing offered could be held: no button (the paperclip can still open the sheet).
  const showButton = offered.length > 0 && !(!storage.usable && storage.holding && !offered.some((k) => canHold(k, residentId)));
  const close = () => {
    setOpen(false);
    setAttached(null);
  };

  return (
    <>
      {showButton && (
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
      )}
      {/* In document.body: the header is a sticky z-30 stacking context that would trap the sheet. */}
      {(open || attached) && createPortal(
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center print:hidden" role="dialog" aria-modal="true" aria-label={attached ? t.assistant.attach.title : u.title}>
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-lg bg-background p-4 shadow-xl sm:rounded-lg">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold">{attached ? t.assistant.attach.title : u.title}</h2>
              <button type="button" aria-label={u.close} onClick={close}>
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            {attached ? (
              <AddFileForm
                key={attached.key}
                assistant
                initialFiles={attached.files}
                neutralTypes={neutralTypes}
                residentTypes={residentTypes}
                photoFolders={photoFolders}
                residentId={attached.residentId}
                onLeave={() => {
                  close();
                  attached.onLeave?.();
                }}
                onDone={close}
                animalPicker={
                  residentTypes.length > neutralTypes.length ? (
                    <div className="flex flex-col gap-1">
                      {t.assistant.attach.animal}
                      <ResidentPicker
                        single
                        residents={attached.residents}
                        selectedIds={attached.residentId ? [attached.residentId] : []}
                        onChange={(ids) => setAttached((p) => p && { ...p, residentId: ids[0] ?? null })}
                        triggerLabel={t.assistant.attach.chooseAnimal}
                      />
                    </div>
                  ) : null
                }
              />
            ) : (
              <AddFileForm neutralTypes={neutralTypes} residentTypes={residentTypes} photoFolders={photoFolders} residentId={residentId} onLeave={close} />
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
