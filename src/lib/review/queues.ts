import type { ActivityKey, Level } from "@/lib/permissions/catalogue";
import { can, type Permissions } from "@/lib/permissions/can";
import { canOpenAwaiting } from "@/lib/awaiting/access";
import { canOpen, routeFor } from "@/lib/permissions/routes";

/**
 * What is waiting (#rvhub, docs/decisions/2026-12-20-review-hub-shape.md): the hub's tiles. A tile is a list of parts, each with its own
 * count key, link and lock. "Acts under" is copied from section 1 of that file (the activity the queue's own action asks), never from a label
 * and never from a role. Pure and client-safe.
 */

/** The keys public.waiting_counts() returns that the hub draws. The two overlap.* keys are for a roll-up (#dhlth) and are ignored here. */
export const COUNT_KEYS = [
  "photos.residents", "photos.who", "photos.events", "photos.projects", "photos.origins",
  "website.drafts", "text.review", "medical.triage",
  "bills.review", "bills.slips", "bills.no_supplier",
  "files.held", "uploads.staged", "receipts.not_on_drive",
  "adoption.news", "animals.reports", "documents.awaiting",
  "translations.missing", "translations.proposed", "translations.stale",
] as const;
export type CountKey = (typeof COUNT_KEYS)[number];

export type ReviewPart = {
  key: CountKey;
  /** The activity the queue's own action asks. Every one of these must be held for the part to open. */
  needs: { activity: ActivityKey; level?: Level }[];
  /** Where the queue's own screen is, or null when there is none yet. */
  href: string | null;
  /** Admin only (files held: the one human act is reconnecting Drive). */
  adminOnly?: boolean;
  /** documents.awaiting opens by the route registry's own rule. */
  awaitingRule?: boolean;
  /** Opens by the route registry entry for its own address (any of several cards), read by the page guard too. */
  routeRule?: boolean;
};
export type ReviewTileDef = { id: string; parts: ReviewPart[] };

const photos = (key: CountKey, tab: string): ReviewPart => ({ key, needs: [{ activity: "photos.approve" }], href: `/photos/approve?tab=${tab}` });

export const REVIEW_TILES: ReviewTileDef[] = [
  { id: "photos", parts: [photos("photos.residents", "residents"), photos("photos.who", "who"), photos("photos.events", "events"), photos("photos.projects", "projects"), photos("photos.origins", "origins")] },
  { id: "website", parts: [{ key: "website.drafts", needs: [{ activity: "website.approve" }, { activity: "photos.approve" }], href: "/photos/approve?tab=website" }] },
  { id: "text", parts: [{ key: "text.review", needs: [{ activity: "text.approve" }], href: "/text/approve" }] },
  { id: "medical", parts: [{ key: "medical.triage", needs: [{ activity: "medical.triage" }], href: "/medical/triage" }] },
  {
    id: "bills",
    parts: [
      { key: "bills.review", needs: [{ activity: "bills.all" }], href: "/bills" },
      { key: "bills.slips", needs: [{ activity: "bills.all" }], href: "/bills#slips" },
    ],
  },
  { id: "billsNoSupplier", parts: [{ key: "bills.no_supplier", needs: [{ activity: "bills.all" }], href: "/bills/list?queue=1" }] },
  { id: "filesHeld", parts: [{ key: "files.held", needs: [], href: "/admin/held-files", adminOnly: true }] },
  { id: "uploadsStaged", parts: [{ key: "uploads.staged", needs: [], href: "/uploads/waiting", routeRule: true }] },
  { id: "receipts", parts: [{ key: "receipts.not_on_drive", needs: [{ activity: "donation.receipt" }], href: "/management/donations?show=notondrive" }] },
  { id: "adoptionNews", parts: [{ key: "adoption.news", needs: [{ activity: "resident.adoption_news", level: "read" }], href: "/website-updates" }] },
  { id: "animalReports", parts: [{ key: "animals.reports", needs: [{ activity: "animal_report.manage", level: "read" }], href: "/management/animal-reports?status=new" }] },
  { id: "awaiting", parts: [{ key: "documents.awaiting", needs: [], href: "/awaiting-documents", awaitingRule: true }] },
  {
    id: "translations",
    parts: [
      { key: "translations.missing", needs: [{ activity: "translations.manage" }], href: "/management/translations?show=missing" },
      { key: "translations.proposed", needs: [{ activity: "translations.manage" }], href: "/management/translations?show=proposed" },
      { key: "translations.stale", needs: [{ activity: "translations.manage" }], href: "/management/translations?show=stale" },
    ],
  },
];

/** A part's number, or a failure. A missing key is a failure and never zero. */
export type PartCount = { n: number } | { failed: true };

/** Turns the rows of public.waiting_counts(), or its error, into one answer per counted key. */
export function partsFrom(rows: { queue: string; waiting: number | null }[] | null | undefined, error?: unknown): Record<CountKey, PartCount> {
  const out = {} as Record<CountKey, PartCount>;
  const byKey = new Map<string, number>();
  if (!error && Array.isArray(rows)) {
    for (const r of rows) if (r && typeof r.queue === "string" && typeof r.waiting === "number" && Number.isFinite(r.waiting)) byKey.set(r.queue, r.waiting);
  }
  for (const k of COUNT_KEYS) {
    const v = byKey.get(k);
    out[k] = v === undefined ? { failed: true } : { n: v };
  }
  return out;
}

/** Whether this login may open the part's queue: the same activity the queue's own action asks. The lock is courtesy; the queue's own page still refuses. */
export function partOpens(perms: Permissions | null | undefined, part: ReviewPart): boolean {
  if (!part.href) return false;
  if (part.awaitingRule) return canOpenAwaiting(perms);
  if (part.routeRule) { const route = routeFor(part.href.split("?")[0]); return !!route && canOpen(perms, route); }
  if (part.adminOnly) return !!perms?.isAdmin;
  return part.needs.every((n) => (n.level ? can(perms, n.activity as never, n.level as never) : can(perms, n.activity as never)));
}
