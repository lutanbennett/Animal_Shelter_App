"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { AddFileForm } from "@/app/AddFileForm";
import { ResidentPicker } from "@/components/ResidentPicker";
import type { AssistantContext } from "@/lib/assistant/data";
import { residentIdFromPath } from "@/lib/uploads/resident-path";

/**
 * The files picked with the paperclip, on the same form Add a file uses. The animal starts as the page the person is on and can be
 * chosen here, which is what opens the kinds that need one. Nothing is saved until Save.
 */
export function AttachCard({
  files,
  context,
  onClose,
  onLeave,
}: {
  files: File[];
  context: AssistantContext;
  onClose: () => void;
  onLeave: () => void;
}) {
  const { t } = useI18n();
  const a = t.assistant.attach;
  const [residentId, setResidentId] = useState<string | null>(residentIdFromPath(usePathname()));
  const { neutralTypes, residentTypes, photoFolders } = context.upload;

  return (
    <div className="rounded-lg border border-border bg-surface p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">{a.title}</h3>
        <button type="button" onClick={onClose} aria-label={t.common.close} className="inline-flex h-11 w-11 items-center justify-center rounded text-muted hover:bg-surface-hover md:h-8 md:w-8">
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
      <AddFileForm
        assistant
        initialFiles={files}
        neutralTypes={neutralTypes}
        residentTypes={residentTypes}
        photoFolders={photoFolders}
        residentId={residentId}
        onLeave={onLeave}
        onDone={onClose}
        animalPicker={
          residentTypes.length > neutralTypes.length ? (
            <div className="flex flex-col gap-1">
              {a.animal}
              <ResidentPicker
                single
                residents={context.residents.map((r) => ({ id: r.id, name: r.name, thai_name: r.thaiName, current_status: r.status, code: r.code }))}
                selectedIds={residentId ? [residentId] : []}
                onChange={(ids) => setResidentId(ids[0] ?? null)}
                triggerLabel={a.chooseAnimal}
              />
            </div>
          ) : null
        }
      />
    </div>
  );
}
