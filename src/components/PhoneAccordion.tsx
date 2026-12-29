"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";

/** A heading that folds its content away on a phone, closed to start with; from `md` up it is always open (Lutan, 2026-12-29). */
export function PhoneAccordion({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-foreground">
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center justify-between gap-2 text-left md:hidden">
          {title}
          <ChevronDown aria-hidden="true" className={`h-5 w-5 shrink-0 text-muted transition-transform${open ? " rotate-180" : ""}`} />
        </button>
        <span className="hidden md:inline">{title}</span>
      </h2>
      <div id={id} className={open ? "" : "hidden md:block"}>{children}</div>
    </section>
  );
}
