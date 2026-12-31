import "server-only";
import { registerErrorWords } from "@/lib/db-error-text";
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
  const localeRead = getLocale();
  const [locale, region, names, units, dictionary] = await Promise.all([localeRead, shelterRegionOfRequest(), shelterNames(), loadUnitList(), localeRead.then(getDictionary)]);
  const t = fillShelterNames(dictionary, names, proseRegion(region));
  const unitNames = unitNameMap(units, locale);
  return { t: { ...t, enums: { ...t.enums, unitNames } }, locale, region };
}

// #crshd t6: database failures are worded in the reader's language (db-error-text.ts cannot import this file).
registerErrorWords(async () => (await getT()).t);
