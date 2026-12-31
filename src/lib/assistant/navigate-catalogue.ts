/**
 * The page catalogue for text navigation (#gotxt t1): derived from the route registry, never a second list of pages.
 * Only the pages this login's cards open (`canOpen`; Admin through its own short-circuit in can.ts) are in it, so a page the
 * login cannot open is never offered. The words below are the only thing added: how people say it, by path.
 */
import { ROUTES, canOpen, routeFor } from "@/lib/permissions/routes";
import { can, type Permissions } from "@/lib/permissions/can";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { locales } from "@/lib/i18n/locales";
import type { NavPage } from "./navigate";
import { REVIEW_TILES, partOpens, type CountKey } from "@/lib/review/queues";

/** Everyday words by path, English and Thai. Titles come from the registry; these are only what people say instead. */
export const EVERYDAY_WORDS: Record<string, string[]> = {
  "/residents": ["animals", "dogs", "cats", "residents", "all the animals", "สัตว์", "น้อง"],
  "/bills/list": ["bills", "invoices", "receipts", "บิล", "ใบแจ้งหนี้", "ใบเสร็จ"],
  "/bills/new": ["add bill", "new bill", "add invoice", "enter a bill", "put in a bill", "เพิ่มบิล", "บิลใหม่"],
  "/bills/owed": ["what we owe", "unpaid bills", "owed", "ค้างจ่าย"],
  "/appointments": ["vet visits", "vet appointments", "appointments", "นัดหมอ", "นัดสัตวแพทย์"],
  "/upcoming-visits": ["next vet visits", "upcoming vet visits", "นัดหมอวันไหนบ้าง", "นัดหมอครั้งหน้า"],
  "/maintenance": ["repairs", "jobs", "maintenance board", "ซ่อม", "งานซ่อมบำรุง", "แจ้งซ่อม"],
  "/deliveries": ["deliveries", "stock coming in", "ของเข้า"],
  "/deliveries/new": ["add delivery", "new delivery", "record a delivery", "delivery arrived", "เพิ่มการส่งของ"],
  "/stocktake": ["stock count", "count stock", "นับสต็อก"],
  "/photos/add": ["add photos", "เพิ่มรูป"],
  "/enclosures": ["kennels", "enclosures", "pens", "คอก", "กรง"],
  "/management/donations": ["donations", "donors", "บริจาค"],
  "/management/dashboard": ["dashboard", "overview", "แดชบอร์ด"],
  "/operations/feeding-list": ["feeding", "feed list", "who eats what", "อาหาร", "ให้อาหาร"],
  "/operations/medication-list": ["medicine round", "meds", "medication list", "ยา", "รอบยา", "รอบให้ยา"],
  "/medical/weight": ["weigh", "weights", "weigh an animal", "น้ำหนัก"],
  "/suppliers": ["supplier phone number", "shop phone number", "ร้านค้า", "เบอร์โทรร้าน"],
  "/photos/approve": ["photos waiting", "approve photos"],
  "/contacts": ["people", "contacts", "ผู้ติดต่อ"],
  "/review": ["review", "waiting for approval", "รออนุมัติ"],
};

/**
 * Jobs and queues (#ainav t5), written by hand: one entry per thing a person asks to DO or to SEE FILTERED, each carrying the
 * activity it needs. The activity must equal the one the target page's own registry entry asks (a test proves it), so an entry
 * can never offer what the page would refuse. A model later picks an `id` from `catalogueForModel`; it reasons about nothing.
 */
export type NavEntry = {
  id: string;
  kind: "job";
  /** The page (registry path) it lands on. */
  path: string;
  /** Where it opens: the path plus any filter. */
  href: string;
  activity: string;
  level?: string;
  /** One line a model reads to pick it. */
  description: string;
  labels: Record<string, string>;
  words: string[];
  isForm: boolean;
};

export const NAV_ENTRIES: readonly NavEntry[] = [
  { id: "job.add-bill", kind: "job", path: "/bills/new", href: "/bills/new", activity: "bills.all", description: "Enter a new bill or invoice", labels: { en: "Add a bill" }, words: ["add a bill", "enter a bill", "new invoice", "เพิ่มบิล"], isForm: true },
  { id: "job.import-bills", kind: "job", path: "/bills/import", href: "/bills/import", activity: "bills.all", description: "Import bills from a file", labels: { en: "Import bills" }, words: ["import bills", "upload bills", "นำเข้าบิล"], isForm: false },
  { id: "job.add-delivery", kind: "job", path: "/deliveries/new", href: "/deliveries/new", activity: "stock.delivery", description: "Record a delivery of stock that arrived", labels: { en: "Record a delivery" }, words: ["record a delivery", "stock arrived", "food arrived", "ของมาส่ง"], isForm: true },
  { id: "job.weigh-animal", kind: "job", path: "/medical/weight", href: "/medical/weight", activity: "medical.weight", description: "Record an animal's weight", labels: { en: "Weigh an animal" }, words: ["weigh an animal", "record a weight", "ชั่งน้ำหนัก"], isForm: false },
];

/**
 * Queues are NOT written here: they are the review hub's own table (`REVIEW_TILES`, with its `partOpens` rule), so the hub and the navigator
 * cannot disagree on what a queue is or who may open it. Only the words for each are added, by count key. A test fails on a queue with none.
 */
export const QUEUE_WORDS: Record<CountKey, { en: string; words: string[] }> = {
  "photos.residents": { en: "Resident photos to approve", words: ["resident photos to approve"] },
  "photos.who": { en: "People photos to approve", words: ["people photos to approve", "who photos"] },
  "photos.events": { en: "Event photos to approve", words: ["event photos to approve"] },
  "photos.projects": { en: "Project photos to approve", words: ["project photos to approve"] },
  "photos.origins": { en: "Origin photos and videos to approve", words: ["origin media to approve", "rescue videos to approve"] },
  "website.drafts": { en: "Website drafts to approve", words: ["website drafts", "website to approve"] },
  "text.review": { en: "Text to approve", words: ["text to approve", "wording to approve"] },
  "medical.triage": { en: "Medical triage", words: ["triage", "medical triage", "sick animals"] },
  "bills.review": { en: "Bills to review", words: ["bills to review", "bills waiting"] },
  "bills.slips": { en: "Payment slips to match", words: ["receipt attachments", "payment attachments", "payment slips", "slips to match"] },
  "bills.no_supplier": { en: "Bills with no supplier", words: ["bills with no supplier", "bills missing a supplier"] },
  "files.held": { en: "Files held back", words: ["held files", "files held back"] },
  "uploads.staged": { en: "Uploads waiting", words: ["uploads waiting", "staged uploads"] },
  "receipts.not_on_drive": { en: "Receipts with missing files", words: ["receipt attachments", "donation receipt files", "receipts with missing files", "missing receipts", "receipts not on drive", "ใบเสร็จที่ไม่มีไฟล์"] },
  "adoption.news": { en: "Adoption news to approve", words: ["adoption news", "adopter updates"] },
  "animals.reports": { en: "Animal reports to look at", words: ["animal reports", "new animal reports", "reports from the public", "รายงานสัตว์"] },
  "documents.awaiting": { en: "Documents awaiting", words: ["documents awaiting", "awaiting documents"] },
  "translations.missing": { en: "Missing translations", words: ["missing translations"] },
  "translations.proposed": { en: "Proposed translations", words: ["proposed translations", "translations to approve"] },
  "translations.stale": { en: "Out-of-date translations", words: ["stale translations", "out of date translations"] },
};

/** Every queue the review hub defines that has a screen, as catalogue rows (before any card filtering). */
export function queueEntries(): (NavEntryLike)[] {
  return REVIEW_TILES.flatMap((t) => t.parts.filter((p) => p.href).map((p) => ({ part: p, ...QUEUE_WORDS[p.key] })));
}
type NavEntryLike = { part: (typeof REVIEW_TILES)[number]["parts"][number]; en: string; words: string[] };

const entryOpen = (perms: Permissions, e: NavEntry) => can(perms, e.activity as never, e.level as never);

export async function buildNavCatalogue(perms: Permissions): Promise<NavPage[]> {
  const out: NavPage[] = [];
  const words = await Promise.all(locales.map(async (l) => [l, await getDictionary(l)] as const));
  for (const r of ROUTES) {
    if (!canOpen(perms, r)) continue;
    const labels = Object.fromEntries(words.map(([l, t]) => [l, r.label(t)]));
    out.push({
      path: r.path,
      kind: "page",
      labels,
      words: EVERYDAY_WORDS[r.path] ?? [],
      isForm: r.path.endsWith("/new") || /^add\b/i.test(labels.en ?? ""),
    });
  }
  for (const e of NAV_ENTRIES) {
    const route = routeFor(e.path);
    if (!route || !canOpen(perms, route) || !entryOpen(perms, e)) continue;
    // An entry that lands exactly on a page is that page with more words and a job id, not a second row (two rows tie).
    const same = out.find((p) => p.path === e.href && !p.id);
    if (same) { same.id = e.id; same.kind = e.kind; same.words = [...same.words, ...e.words]; continue; }
    out.push({ path: e.path, href: e.href, id: e.id, kind: e.kind, labels: e.labels, words: e.words, isForm: e.isForm });
  }
  for (const q of queueEntries()) {
    if (!partOpens(perms, q.part)) continue;
    out.push({ path: q.part.href!.split("?")[0].split("#")[0], href: q.part.href!, id: "queue." + q.part.key, kind: "queue", labels: { en: q.en }, words: q.words, isForm: false });
  }
  return out;
}

/** What a model is shown to pick from: ids and one-line descriptions of what this login may reach, nothing else. */
export async function catalogueForModel(perms: Permissions): Promise<{ id: string; description: string }[]> {
  const pages = await buildNavCatalogue(perms);
  return pages.map((p) => {
    const e = NAV_ENTRIES.find((x) => x.id === p.id);
    return { id: p.id ?? p.path, description: e?.description ?? (p.kind === "queue" ? "Queue: " : "") + (p.labels.en ?? p.path) };
  });
}
