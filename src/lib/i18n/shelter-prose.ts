import { SHELTER_TIME_ZONE } from "@/lib/format";
import type { ShelterNames } from "@/lib/shelter-names-default";

/**
 * The dictionaries name the shelter through two placeholders, filled when a dictionary is handed to a reader:
 *   {shelter}      the shelter's full name   (shelters.display_name, 0400)
 *   {shelterShort} the shelter's short name  (shelters.short_name, 0400)
 * A placeholder, not concatenation, so a Thai sentence can put the name where Thai wants it.
 *
 * It fills on the CLIENT side of the boundary (I18nProvider) and in getT() on the server, exactly where the
 * dictionary is already assembled, so the 600-odd readers are untouched and no function crosses a client boundary
 * (#el9zw): a function entry is wrapped here, in the process that uses it, and only plain strings (the two names)
 * are passed as props. With no shelter, or the default names, the output is byte-for-byte the old literal text.
 */
/**
 * THE SHELTER'S TAX AND CURRENCY IN A SENTENCE (#regst t2 and t3). The same mechanism as the names, so no reader changes and
 * no sentence becomes a template function: a sentence that used to say "VAT" says {tax}, and a label that said "(baht" says ({money}.
 *   {tax}      the tax's own name ("VAT", "GST")             {taxTh}   the same word, but for the Thai tax the Thai words
 *   {taxRate}  its rate as typed, "7" or "10" or "7.5"       {money}   "baht", else the currency code ("AUD")   {moneyTh}  "บาท", else the code
 * For Thailand's own values (VAT, 7, THB) every one of them gives back exactly the text the dictionaries had before, so a Thai
 * shelter reads the same letters. A shelter with no tax gets the Thai names in the few sentences still reachable (the box and the
 * check beside it are not drawn at all, so none of them is read); nothing is left as a bare brace.
 */
export type ProseRegion = { taxName: string | null; taxRate: number | null; currencyCode: string; /** The shelter's own time zone (#regst t8); absent means the fallback zone. */ timeZone?: string };
export const THAI_PROSE: ProseRegion = { taxName: "VAT", taxRate: 7, currencyCode: "THB", timeZone: SHELTER_TIME_ZONE };

/** The three plain values the words need, from a whole region. */
export function proseRegion(r: { tax: { name: string; rate: number } | null; currencyCode: string; timeZone?: string }): ProseRegion {
  return { taxName: r.tax?.name ?? null, taxRate: r.tax?.rate ?? null, currencyCode: r.currencyCode, timeZone: r.timeZone };
}

export function fillRegionWords(s: string, r: ProseRegion): string {
  if (!s.includes("{tax") && !s.includes("{money")) return s;
  const name = r.taxName ?? "VAT";
  return s
    .split("{taxRate}").join(String(r.taxRate ?? 7))
    .split("{taxTh}").join(name === "VAT" ? "ภาษีมูลค่าเพิ่ม" : `${name} `)
    .split("{tax}").join(name)
    .split("{moneyTh}").join(r.currencyCode === "THB" ? "บาท" : r.currencyCode)
    .split("{money}").join(r.currencyCode === "THB" ? "baht" : r.currencyCode);
}

export function fillShelterNames<T>(dictionary: T, names: ShelterNames, region: ProseRegion = THAI_PROSE): T {
  const fill = (s: string) => fillRegionWords(s.split("{shelter}").join(names.displayName).split("{shelterShort}").join(names.shortName), region);
  const walk = (v: unknown): unknown => {
    if (typeof v === "string") return v.includes("{") ? fill(v) : v;
    if (typeof v === "function") {
      const f = v as (...a: unknown[]) => unknown;
      return (...a: unknown[]) => {
        const r = f(...a);
        return typeof r === "string" && r.includes("{") ? fill(r) : r;
      };
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) {
      const out: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v)) out[k] = walk(x);
      return out;
    }
    return v;
  };
  return walk(dictionary) as T;
}
