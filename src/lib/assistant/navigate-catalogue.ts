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

/** Everyday words by path, English and Thai. Titles come from the registry; these are only what people say instead. */
export const EVERYDAY_WORDS: Record<string, string[]> = {
  "/residents": ["animals", "dogs", "cats", "residents", "all the animals", "สัตว์", "น้อง"],
  "/bills/list": ["bills", "invoices", "receipts", "บิล", "ใบแจ้งหนี้", "ใบเสร็จ"],
  "/bills/new": ["add bill", "new bill", "add invoice", "enter a bill", "เพิ่มบิล", "บิลใหม่"],
  "/bills/owed": ["what we owe", "unpaid bills", "owed", "ค้างจ่าย"],
  "/appointments": ["vet visits", "vet appointments", "appointments", "นัดหมอ", "นัดสัตวแพทย์"],
  "/maintenance": ["repairs", "jobs", "maintenance board", "ซ่อม", "งานซ่อมบำรุง"],
  "/deliveries": ["deliveries", "stock coming in", "ของเข้า"],
  "/deliveries/new": ["add delivery", "new delivery", "record a delivery", "เพิ่มการส่งของ"],
  "/enclosures": ["kennels", "enclosures", "pens", "คอก", "กรง"],
  "/management/donations": ["donations", "donors", "บริจาค"],
  "/management/dashboard": ["dashboard", "overview", "แดชบอร์ด"],
  "/operations/feeding-list": ["feeding", "feed list", "who eats what", "อาหาร", "ให้อาหาร"],
  "/operations/medication-list": ["medicine round", "meds", "medication list", "ยา", "รอบยา"],
  "/medical/weight": ["weigh", "weights", "weigh an animal", "น้ำหนัก"],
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
  kind: "job" | "queue";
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
  { id: "job.add-bill", kind: "job", path: "/bills/new", href: "/bills/new", activity: "bills.all", description: "Enter a new bill or invoice", labels: { en: "Add a bill", th: "เพิ่มบิล" }, words: ["add a bill", "enter a bill", "new invoice", "เพิ่มบิล"], isForm: true },
  { id: "job.import-bills", kind: "job", path: "/bills/import", href: "/bills/import", activity: "bills.all", description: "Import bills from a file", labels: { en: "Import bills", th: "นำเข้าบิล" }, words: ["import bills", "upload bills", "นำเข้าบิล"], isForm: false },
  { id: "job.add-delivery", kind: "job", path: "/deliveries/new", href: "/deliveries/new", activity: "stock.delivery", description: "Record a delivery of stock that arrived", labels: { en: "Record a delivery", th: "บันทึกการส่งของ" }, words: ["record a delivery", "stock arrived", "food arrived", "ของมาส่ง"], isForm: true },
  { id: "job.weigh-animal", kind: "job", path: "/medical/weight", href: "/medical/weight", activity: "medical.weight", description: "Record an animal's weight", labels: { en: "Weigh an animal", th: "ชั่งน้ำหนักสัตว์" }, words: ["weigh an animal", "record a weight", "ชั่งน้ำหนัก"], isForm: false },
  { id: "queue.receipts-missing-files", kind: "queue", path: "/management/donations", href: "/management/donations?show=notondrive", activity: "donation.receipt", description: "Donation receipts whose file is not on Drive; takes a financial year or date range", labels: { en: "Receipts with missing files", th: "ใบเสร็จที่ไม่มีไฟล์" }, words: ["receipts with missing files", "missing receipts", "receipts not on drive", "ใบเสร็จไม่มีไฟล์"], isForm: false },
  { id: "queue.waiting-approval", kind: "queue", path: "/review", href: "/review", activity: "hub.waiting", description: "Everything waiting for someone to approve", labels: { en: "Waiting for approval", th: "รออนุมัติ" }, words: ["waiting for approval", "needs approving", "to approve", "รออนุมัติ"], isForm: false },
];

const entryOpen = (perms: Permissions, e: NavEntry) => can(perms, e.activity as never, e.level as never);

export function buildNavCatalogue(perms: Permissions): NavPage[] {
  const out: NavPage[] = [];
  for (const r of ROUTES) {
    if (!canOpen(perms, r)) continue;
    const labels = Object.fromEntries(locales.map((l) => [l, r.label(getDictionary(l))]));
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
  return out;
}

/** What a model is shown to pick from: ids and one-line descriptions of what this login may reach, nothing else. */
export function catalogueForModel(perms: Permissions): { id: string; description: string }[] {
  const pages = buildNavCatalogue(perms);
  return pages.map((p) => {
    const e = NAV_ENTRIES.find((x) => x.id === p.id);
    return { id: p.id ?? p.path, description: e?.description ?? p.labels.en ?? p.path };
  });
}
