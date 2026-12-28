"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { ChevronDown, ListFilter } from "lucide-react";

/** A laptop or PC: wide, and pointed at rather than touched. A phone, or an iPad either way up, is not. */
const LAPTOP = "(min-width: 1024px) and (pointer: fine)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(LAPTOP);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * The search box and filter chips behind one bar (Lutan, 2026-12-28): closed on a phone and an iPad, open on a
 * laptop. Until the bar is pressed CSS decides, so nothing jumps as the page loads. The bar says how many filters
 * are on, so a shortened list is never a surprise while closed.
 */
export function FilterPanel({ label, activeLabel, children }: { label: string; activeLabel: string | null; children: ReactNode }) {
  const [chosen, setChosen] = useState<boolean | null>(null);
  const laptop = useSyncExternalStore(subscribe, () => window.matchMedia(LAPTOP).matches, () => false);
  const open = chosen ?? laptop;

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="resident-filters"
        onClick={() => setChosen(!open)}
        className="flex min-h-11 w-full items-center gap-2 rounded border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground hover:bg-surface-hover pointer-fine:lg:min-h-9"
      >
        <ListFilter aria-hidden="true" className="h-4 w-4 shrink-0" />
        {label}
        {activeLabel && <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{activeLabel}</span>}
        <ChevronDown
          aria-hidden="true"
          className={`ml-auto h-4 w-4 shrink-0 ${chosen === null ? "pointer-fine:lg:rotate-180" : chosen ? "rotate-180" : ""}`}
        />
      </button>
      <div
        id="resident-filters"
        className={`flex-col gap-3 ${chosen === null ? "hidden pointer-fine:lg:flex" : chosen ? "flex" : "hidden"}`}
      >
        {children}
      </div>
    </div>
  );
}
