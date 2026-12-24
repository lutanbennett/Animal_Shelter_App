/**
 * A shelter's region: country, tax (a NAME and a RATE, separate), currency and time zone (#regst t1, migration 0589).
 *
 * THE ONE READER. The database answers through `shelter_region()` (the caller's own shelter, no argument), and the fallback
 * lives here and in that function only: Thailand, VAT at 7, baht, and the fallback zone `SHELTER_TIME_ZONE` (the one named literal, in format.ts). The zone is read per request by `shelterRegionOfRequest()` and reaches a client component through `useShelterZone()` (t8). `no tax` is `tax === null`; a tax at zero is `{ name: "GST", rate: 0 }`.
 *
 * The receipt countries in `donations/issuer.ts` ("TH" | "US") are NOT this setting: a shelter in Thailand may issue a US receipt.
 */
import { SHELTER_TIME_ZONE } from "@/lib/format";

export type ShelterRegion = {
  countryCode: string;
  tax: { name: string; rate: number } | null;
  currencyCode: string;
  timeZone: string;
  /** True when no row answered and the Thai values are being used. */
  isFallback: boolean;
};

export const FALLBACK_REGION: ShelterRegion = {
  countryCode: "TH",
  tax: { name: "VAT", rate: 7 },
  currencyCode: "THB",
  timeZone: SHELTER_TIME_ZONE,
  isFallback: true,
};

type Row = {
  country_code?: string | null;
  tax_name?: string | null;
  tax_rate?: number | string | null;
  currency_code?: string | null;
  time_zone?: string | null;
  is_fallback?: boolean | null;
};

/** Turns what `shelter_region()` returned into a region. A missing or unusable answer is the fallback, said so by `isFallback`. */
export function parseRegion(data: unknown): ShelterRegion {
  const row = (Array.isArray(data) ? data[0] : data) as Row | null | undefined;
  if (!row || typeof row !== "object" || !row.country_code || !row.currency_code || !row.time_zone) return FALLBACK_REGION;
  const rate = row.tax_rate == null ? null : Number(row.tax_rate);
  const tax = row.tax_name && rate != null && Number.isFinite(rate) ? { name: row.tax_name, rate } : null;
  return { countryCode: row.country_code, tax, currencyCode: row.currency_code, timeZone: row.time_zone, isFallback: row.is_fallback === true };
}

/** Reads the signed-in shelter's region. A failed read is the fallback, never an exception on a page that does not need it. */
export async function readShelterRegion(db: { rpc: (fn: string) => PromiseLike<{ data: unknown; error: unknown }> }): Promise<ShelterRegion> {
  const { data, error } = await db.rpc("shelter_region");
  return error ? FALLBACK_REGION : parseRegion(data);
}

type Loose = { country_code?: string | null; tax_name?: string | null; tax_rate?: unknown; currency_code?: string | null; time_zone?: string | null };

/**
 * A shelter row plus the row of the country it points at (0607). The country's tax and currency win over the shelter's own old columns, and a
 * country with no zone yet leaves the shelter's, exactly as shelter_region() does with coalesce. No country row: the shelter's own columns.
 */
export function regionFromRows(shelter: Loose, country: Loose | null | undefined): ShelterRegion {
  if (!country) return parseRegion(shelter);
  return parseRegion({ ...shelter, tax_name: country.tax_name, tax_rate: country.tax_rate, currency_code: country.currency_code, time_zone: country.time_zone ?? shelter.time_zone });
}
