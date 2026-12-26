/**
 * The page catalogue for text navigation (#gotxt t1): derived from the route registry, never a second list of pages.
 * Only the pages this login's cards open (`canOpen`; Admin through its own short-circuit in can.ts) are in it, so a page the
 * login cannot open is never offered. The words below are the only thing added: how people say it, by path.
 */
import { ROUTES, canOpen } from "@/lib/permissions/routes";
import type { Permissions } from "@/lib/permissions/can";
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

export function buildNavCatalogue(perms: Permissions): NavPage[] {
  const out: NavPage[] = [];
  for (const r of ROUTES) {
    if (!canOpen(perms, r)) continue;
    const labels = Object.fromEntries(locales.map((l) => [l, r.label(getDictionary(l))]));
    out.push({
      path: r.path,
      labels,
      words: EVERYDAY_WORDS[r.path] ?? [],
      isForm: r.path.endsWith("/new") || /^add\b/i.test(labels.en ?? ""),
    });
  }
  return out;
}
