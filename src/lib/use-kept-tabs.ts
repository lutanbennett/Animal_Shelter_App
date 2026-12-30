"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

type Kept = Record<string, { node: ReactNode; version: number }>;

/**
 * Tabs whose content the server renders one at a time (#pgown t3): `?tab=` says which, and the page loads only
 * that one. What has been opened is kept here and stays mounted by the caller, so typed text survives a switch.
 * `versions` (the tab counts) drops a kept tab whose count has changed elsewhere, so it is loaded again.
 */
export function useKeptTabs({
  active,
  loaded,
  panel,
  versions = {},
}: {
  /** The tab the person is looking at. */
  active: string;
  /** The tab the server rendered into `panel`. */
  loaded: string;
  panel: ReactNode;
  versions?: Record<string, number>;
}): Kept {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [kept, setKept] = useState<Kept>(() => ({ [loaded]: { node: panel, version: versions[loaded] ?? 0 } }));

  // Taking the server's newest content while rendering (React's "adjust state on a prop change"), so it is never a frame late.
  const stale = Object.keys(kept).filter((k) => k !== loaded && kept[k].version !== (versions[k] ?? 0));
  if (stale.length > 0 || kept[loaded]?.node !== panel || kept[loaded]?.version !== (versions[loaded] ?? 0)) {
    const next: Kept = { ...kept, [loaded]: { node: panel, version: versions[loaded] ?? 0 } };
    for (const k of stale) delete next[k];
    setKept(next);
  }

  const missing = !kept[active] && active !== loaded;
  useEffect(() => {
    if (!missing) return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", active);
    startTransition(() => router.replace(`${pathname}${url.search}${url.hash}`, { scroll: false }));
  }, [active, missing, pathname, router]);

  // `pending` is read so the transition keeps the old screen up while the new tab loads.
  void pending;
  return kept;
}
