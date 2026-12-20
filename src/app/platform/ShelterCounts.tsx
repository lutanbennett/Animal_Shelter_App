"use client";

import { useState, useTransition } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { loadShelterCounts } from "./waiting-actions";

/** The per-queue counts behind a card, fetched when opened. A failure says so; it never shows zeros. Names are the ones What is waiting uses. */
export function ShelterCounts({ shelterId }: { shelterId: string }) {
  const { t } = useI18n();
  const g = t.review.graph;
  const parts = t.review.parts as Record<string, string>;
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState<Record<string, number> | null | undefined>(undefined);
  const [pending, start] = useTransition();
  const load = () => start(async () => setCounts(await loadShelterCounts(shelterId)));
  const keys = counts ? Object.keys(counts).filter((k) => k in parts) : [];
  const total = keys.reduce((a, k) => a + (counts?.[k] ?? 0), 0);
  const tr = keys.filter((k) => k.startsWith("translations.")).reduce((a, k) => a + (counts?.[k] ?? 0), 0);
  return (
    <div className="mt-2 text-sm">
      <button
        type="button"
        className="font-medium text-primary underline"
        aria-expanded={open}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next && counts === undefined) load();
        }}
      >
        {open ? g.hideQueues : g.showQueues}
      </button>
      {open && (
        <div className="mt-2">
          {pending && <p className="text-muted">{g.loading}</p>}
          {!pending && counts === null && (
            <p role="alert" className="text-danger">
              {g.couldNotRead}{" "}
              <button type="button" className="underline" onClick={load}>{g.retry}</button>
            </p>
          )}
          {!pending && counts && (
            <>
              <ul className="grid gap-x-4 gap-y-0.5 sm:grid-cols-2">
                {keys.map((k) => (
                  <li key={k} className="flex justify-between gap-2 text-foreground">
                    <span>{parts[k]}</span>
                    <span className="tabular-nums">{counts[k]}</span>
                  </li>
                ))}
              </ul>
              {total > 0 && tr / total > 0.5 && <p className="mt-2 text-xs text-muted">{g.translationsShare(tr, total)}</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
