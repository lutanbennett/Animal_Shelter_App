/**
 * "New" marks on menu pages (#nvsix t8, docs/decisions/2026-12-24-new-page-flag.md). LAYOUT ONLY: a mark never shows a page the
 * login's cards do not open; hubPageTiles still filters by card first. A page is new to a login while it is within NEW_DAYS of its
 * registry `newSince` date, the login has not dismissed it, and has not moved or replicated it itself.
 */
import type { NavLayout } from "@/lib/menu/nav-layout";

export const NEW_DAYS = 60;
export const SEEN_COOKIE = "nav_seen";

export function parseSeen(raw: string | undefined | null): string[] {
  return (raw ?? "").split(",").filter((p) => p.startsWith("/") && p.length <= 300).slice(0, 200);
}

/** A page is dismissed if the login's stored list OR the cookie says so (#nvdsm). */
export function mergeSeen(stored: readonly string[], cookie: readonly string[]): string[] {
  return [...new Set([...stored, ...cookie])];
}

export function isNewPage(route: { path: string; newSince?: string }, layout: NavLayout, seen: readonly string[], now: Date): boolean {
  if (!route.newSince) return false;
  const age = (now.getTime() - new Date(route.newSince).getTime()) / 86_400_000;
  if (!(age >= 0 && age <= NEW_DAYS)) return false;
  if (seen.includes(route.path)) return false;
  return !(route.path in layout.moved) && !(route.path in layout.replicas);
}
