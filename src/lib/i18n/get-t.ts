import "server-only";
import { getLocale } from "./get-locale";
import { getDictionary } from "./get-dictionary";
import { loadUnitList } from "@/lib/unit-list-server";
import { unitNameMap } from "@/lib/unit-list";
import { shelterNames, shelterRegionOfRequest } from "@/lib/shelter-settings";
import { fillShelterNames, proseRegion } from "./shelter-prose";

/**
 * Convenience for server components and server actions: current locale + its dictionary.
 * `t.enums.unitNames` is filled from the units table (Settings → Units), so a unit added on screen
 * prints by its own name everywhere with no dictionary edit.
 */
export async function getT() {
  // Four independent reads (each cached per request): started together, so the page waits for the slowest, not their sum
  // (#rsslo: measured ~500 ms in a row on dev, the page's first wait).
  const [locale, region, names, units] = await Promise.all([getLocale(), shelterRegionOfRequest(), shelterNames(), loadUnitList()]);
  const t = fillShelterNames(getDictionary(locale), names, proseRegion(region));
  const unitNames = unitNameMap(units, locale);
  return { t: { ...t, enums: { ...t.enums, unitNames } }, locale, region };
}
