"use client";

import { useState } from "react";
import Link from "@/components/Link";
import { AdvancedFilters } from "@/components/FoldedBar";
import { FilterTags } from "@/components/FilterTags";
import { useI18n } from "@/lib/i18n/I18nProvider";

export type VetListRow = {
  id: string;
  shelterId: string;
  shelter: string;
  name: string;
  /** Lower-cased text the search box looks in. */
  search: string;
  detail: string;
  photo: string | null;
  clinics: { id: string; name: string }[];
};

type Words = { search: string; shelter: string; allShelters: string; clinic: string; allClinics: string; noMatches: string };

/** The vet's list with search and filters (#vtmod t5). Everything listed came from the server; this only narrows it. */
export default function VetList({ rows, words }: { rows: VetListRow[]; words: Words }) {
  const [query, setQuery] = useState("");
  const [shelter, setShelter] = useState("");
  const [clinic, setClinic] = useState("");
  const { t } = useI18n();

  const shelters = [...new Map(rows.map((r) => [r.shelterId, r.shelter])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  // A clinic is one shelter's own record, so its label carries the shelter: the same name at two shelters stays two choices.
  const clinics = [
    ...new Map(
      rows.filter((r) => !shelter || r.shelterId === shelter).flatMap((r) => r.clinics.map((c) => [c.id, `${c.name} (${r.shelter})`] as const)),
    ).entries(),
  ].sort((a, b) => a[1].localeCompare(b[1]));

  const needle = query.trim().toLowerCase();
  const shown = rows.filter(
    (r) => (!shelter || r.shelterId === shelter) && (!clinic || r.clinics.some((c) => c.id === clinic)) && (!needle || r.search.includes(needle)),
  );
  const tag = (key: string, label: string, onRemove: () => void) => ({ key, label, onRemove, removeLabel: t.common.removeFilter(label) });
  const tags = [
    ...(shelter ? [tag("shelter", shelters.find(([id]) => id === shelter)?.[1] ?? "", () => { setShelter(""); setClinic(""); })] : []),
    ...(clinic ? [tag("clinic", clinics.find(([id]) => id === clinic)?.[1] ?? "", () => setClinic(""))] : []),
  ];
  const field = "border-border bg-background rounded-md border px-3 py-2 text-sm";

  return (
    <div className="space-y-3">
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={words.search} aria-label={words.search} className={`${field} w-full`} />
      <AdvancedFilters label={t.common.advancedFilters} badge={tags.length ? t.common.filtersOn(tags.length) : null}>
        <div className="flex flex-wrap gap-2">
        <select
          value={shelter}
          onChange={(e) => {
            setShelter(e.target.value);
            setClinic("");
          }}
          aria-label={words.shelter}
          className={field}
        >
          <option value="">{words.allShelters}</option>
          {shelters.map(([id, name]) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>
        <select value={clinic} onChange={(e) => setClinic(e.target.value)} aria-label={words.clinic} className={field}>
          <option value="">{words.allClinics}</option>
          {clinics.map(([id, name]) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>
        </div>
      </AdvancedFilters>
      <FilterTags label={t.common.showing} tags={tags} />
      {shown.length === 0 ? (
        <p>{words.noMatches}</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {shown.map((r) => (
            <li key={r.id}>
              <Link href={`/vet/${r.id}?shelter=${r.shelterId}`} className="flex items-center gap-3 p-3">
                {r.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a session-checked proxy, not a static asset
                  <img src={r.photo} alt="" className="h-12 w-12 rounded object-cover" />
                ) : (
                  <span className="bg-muted h-12 w-12 rounded" />
                )}
                <span className="min-w-0">
                  <span className="block font-medium">{r.name}</span>
                  <span className="text-muted-foreground block text-sm">{r.detail}</span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    <span className="border-border rounded-full border px-2 py-0.5 text-xs font-medium">{r.shelter}</span>
                    {r.clinics.map((c) => (
                      <span key={c.id} className="bg-muted rounded-full px-2 py-0.5 text-xs">{c.name}</span>
                    ))}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
