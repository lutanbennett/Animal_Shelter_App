"use client";

import { createContext, use, useContext, useMemo, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { languagePlace } from "@/lib/public-paths";
import type { Dictionary } from "./dictionaries/en";
import { locales, offeredLocale, type Locale } from "./locales";
import type { ShelterLanguageLists } from "@/lib/shelter-settings";
import { getDictionary } from "./get-dictionary";
import { reviveDictionary } from "./interpret";
import { pageSlice } from "./page-words";
import { unitNameMap, type UnitRow } from "@/lib/unit-list";
import { fillShelterNames, THAI_PROSE, type ProseRegion } from "./shelter-prose";
import { SHELTER_TIME_ZONE } from "@/lib/format";
import { DEFAULT_SHELTER_NAMES, type ShelterNames } from "@/lib/shelter-names-default";

type I18nContextValue = { locale: Locale; t: Dictionary; units: UnitRow[]; shelterNames: ShelterNames; region: ProseRegion; languages: ShelterLanguageLists };

const ALL_LANGUAGES: ShelterLanguageLists = { app: [...locales], website: [...locales] };

const I18nContext = createContext<I18nContextValue | null>(null);

// `t` is resolved here (client side) rather than passed in as a prop from the
// server layout — dictionaries contain formatter functions (pluralization,
// interpolation), and functions can't cross the Server->Client Component
// prop boundary. Only the plain `locale` string crosses that boundary.
//
// Only the active locale is loaded: in the browser each dictionary is its own
// chunk, fetched with a dynamic import() and read with `use()`, so the tree
// suspends until it arrives (server-rendered HTML is already complete; no keys
// ever paint). While rendering on the server it comes from the built data
// instead (get-dictionary.ts): `typeof window` is fixed at build time, so the
// server build carries none of these chunks (#cfsiz t4).
/** The browser's own chunk for one language. Each import() sits inside the block the server build drops. */
function importInBrowser(locale: Locale): Promise<Dictionary> {
  if (typeof window !== "undefined") {
    if (locale === "th") return import("./dictionaries/th").then((m) => m.default);
    if (locale === "lo") return import("./dictionaries/lo").then((m) => m.default);
    return import("./dictionaries/en").then((m) => m.default);
  }
  return getDictionary(locale);
}
const cache = new Map<Locale, Promise<Dictionary>>();

export function loadDictionary(locale: Locale): Promise<Dictionary> {
  let p = cache.get(locale);
  if (!p) {
    p = importInBrowser(locale);
    cache.set(locale, p);
  }
  return p;
}

/** Only the parts of one language that /adopt reads (page-words.ts). Written by the build as data. */
function importAdoptWords(locale: Locale): Promise<unknown> {
  if (locale === "th") return import("../../../.page-words/adopt.th.json").then((m) => m.default);
  if (locale === "lo") return import("../../../.page-words/adopt.lo.json").then((m) => m.default);
  return import("../../../.page-words/adopt.en.json").then((m) => m.default);
}
const sliceCache = new Map<Locale, Promise<Dictionary>>();

/**
 * The words for the page being shown: its slice if it has one, else the whole language. Only in a built browser:
 * the server has the whole language anyway, and `next dev` should show an edit at once. A visitor who already
 * has the whole language keeps using it.
 */
function loadWordsFor(locale: Locale, pathname: string): Promise<Dictionary> {
  if (typeof window === "undefined" || process.env.NODE_ENV !== "production" || cache.has(locale) || !pageSlice(pathname)) return loadDictionary(locale);
  let p = sliceCache.get(locale);
  if (!p) {
    p = importAdoptWords(locale).then((data) => reviveDictionary(data));
    sliceCache.set(locale, p);
  }
  return p;
}

export function I18nProvider({
  locale: chosen,
  units,
  shelterNames = DEFAULT_SHELTER_NAMES,
  region = THAI_PROSE,
  languages = ALL_LANGUAGES,
  children,
}: {
  locale: Locale;
  /** `locale` is the CHOSEN language; what shows is worked out here per page, because the root layout is not re-run on navigation. */
  /** The shelter being served (two plain strings, so they cross the boundary); the dictionaries name it through {shelter}/{shelterShort}. */
  shelterNames?: ShelterNames;
  /** The units table (Settings → Units), read once by the layout: forms offer from it, labels print from it. */
  units: UnitRow[];
  /** The shelter's tax name, rate and currency (plain values, so they cross the boundary): the words fill through {tax} and {money}, and money forms read `region.currencyCode`. */
  region?: ProseRegion;
  /** Which language buttons this shelter's app and website draw (0658). */
  languages?: ShelterLanguageLists;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const locale = offeredLocale(chosen, languages[languagePlace(pathname)]);
  const dictionary = use(loadWordsFor(locale, pathname));
  const { displayName, shortName } = shelterNames;
  const { taxName, taxRate, currencyCode, timeZone } = region;
  const value = useMemo(() => {
    const names = { displayName, shortName };
    const named = fillShelterNames(dictionary, names, { taxName, taxRate, currencyCode });
    const t = { ...named, enums: { ...named.enums, unitNames: unitNameMap(units, locale) } };
    return { locale, t, units, shelterNames: names, region: { taxName, taxRate, currencyCode, timeZone }, languages };
  }, [languages, locale, dictionary, units, displayName, shortName, taxName, taxRate, currencyCode, timeZone]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** The shelter's own time zone, from the page (not the phone): the zone to hand every format.ts helper in a client component (#regst t8). */
export function useShelterZone(): string {
  return useI18n().region.timeZone ?? SHELTER_TIME_ZONE;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within an I18nProvider");
  return ctx;
}
