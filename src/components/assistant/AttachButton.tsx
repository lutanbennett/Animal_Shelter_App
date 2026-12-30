"use client";

import { useRef, useState } from "react";
import { Camera, FileUp, Paperclip } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";

const item = "flex min-h-11 w-full items-center gap-2 whitespace-nowrap px-3 text-sm text-foreground hover:bg-surface-hover";

/**
 * The paperclip beside the assistant's typing box: take a photo, or choose files (one or several). It only picks them; nothing is
 * stored until Save on the form that follows. Draw it only for a login that can file something.
 */
export function AttachButton({ onFiles }: { onFiles: (files: File[]) => void }) {
  const { t } = useI18n();
  const a = t.assistant.attach;
  const [open, setOpen] = useState(false);
  const camera = useRef<HTMLInputElement>(null);
  const files = useRef<HTMLInputElement>(null);

  function picked(e: React.ChangeEvent<HTMLInputElement>) {
    const list = Array.from(e.target.files ?? []);
    e.target.value = "";
    setOpen(false);
    if (list.length > 0) onFiles(list);
  }

  return (
    <div className="relative flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={a.open}
        title={a.open}
        aria-expanded={open}
        className="flex min-h-11 min-w-11 items-center justify-center rounded border border-border text-foreground hover:bg-surface-hover md:min-h-9 md:min-w-9"
      >
        <Paperclip aria-hidden="true" className="h-4 w-4" />
      </button>
      {open && (
        <div className="absolute bottom-full left-0 z-10 mb-1 rounded border border-border bg-surface py-1 shadow-lg">
          <button type="button" className={item} onClick={() => camera.current?.click()}>
            <Camera aria-hidden="true" className="h-4 w-4" />
            {a.photo}
          </button>
          <button type="button" className={item} onClick={() => files.current?.click()}>
            <FileUp aria-hidden="true" className="h-4 w-4" />
            {a.files}
          </button>
        </div>
      )}
      <input ref={camera} type="file" accept="image/*" capture="environment" onChange={picked} className="hidden" data-attach="camera" />
      <input ref={files} type="file" accept="image/*,application/pdf" multiple onChange={picked} className="hidden" data-attach="files" />
    </div>
  );
}
