import type { SupabaseClient } from "@supabase/supabase-js";
import type { PhotoWidth } from "@/lib/google/drive-client";
import type { Locale } from "@/lib/i18n/locales";
import type { PublicTranslations } from "@/lib/translations/types";
import { labelLocales } from "@/lib/i18n/labels";

/**
 * The cooperjaidee.org product pages' words and photos (#pcmsx, 0441). One row per (page, key). The English is typed in the console; the
 * Thai is NOT typed there any more (#ptxlq, 0476/0477): it is a `translations` row in the same queue the shelters use, machine-drafted and
 * approved by a person on Management -> Translations, and the view carries APPROVED rows only. So `th` below is the approved Thai or '' (the
 * old `platform_content.th` column is unused and is dropped by a later migration). Pages are 'home' and 'feature-<slug>'; a key is a dotted
 * path ('heading', 'bands.0.name'). A new page or a new line is rows, never a migration.
 */
export type ProductEntry = { en: string; th: string; /** The approved text in every listed language but English (#mulng t11); `th` is the same as `tr.th`. */ tr?: Record<string, string>; driveFileId: string | null; /** The queue state of the Thai (console only; the public view carries approved rows alone). */ thStatus?: string | null };
export type ProductPageContent = Map<string, ProductEntry>;

type Row = { key: string; en: string; translations: PublicTranslations; drive_file_id: string | null };

/**
 * The Thai of a line, or '' while there is none a person has approved. The view carries approved rows only, so a pending, draft or stale
 * translation is simply absent here: the page falls back to the English, never to a draft or to Thai that is out of date (widen, never narrow).
 */
export function approvedIn(translations: PublicTranslations | undefined, locale: string): string {
  const text = translations?.en?.[locale];
  return typeof text === "string" ? text : "";
}
export function approvedThai(translations: PublicTranslations | undefined): string {
  return approvedIn(translations, "th");
}
/** The approved text of every listed language but English, one key each, "" while none is approved (#mulng t11). */
export function approvedAll(translations: PublicTranslations | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of labelLocales) out[l] = approvedIn(translations, l);
  return out;
}

/** Every row of one page, by key. A page with no rows (or a failed read) is an empty map, so a caller falls back to its own words. */
export async function loadProductPage(supabase: SupabaseClient, page: string): Promise<ProductPageContent> {
  const { data } = await supabase
    .from("public_platform_content")
    .select("key, en, translations, drive_file_id")
    .eq("page", page)
    .returns<Row[]>();
  return new Map((data ?? []).map((r) => [r.key, { en: r.en, th: approvedThai(r.translations), tr: approvedAll(r.translations), driveFileId: r.drive_file_id }]));
}

/**
 * A line in the reader's language. Thai that has not been written reads as the English rather than as blank, and a key with
 * no row (or a blank English) gives `fallback`, so the page never goes empty.
 */
export function productText(content: ProductPageContent, key: string, locale: Locale, fallback = ""): string {
  const e = content.get(key);
  if (!e) return fallback;
  const en = e.en.trim();
  const own = (e.tr?.[locale] ?? (locale === "th" ? e.th : "")).trim();
  if (locale !== "en" && own) return own;
  return en || fallback;
}

/** The Drive file id of a key's photo, or null when it has none. */
export function productPhotoId(content: ProductPageContent, key: string): string | null {
  return content.get(key)?.driveFileId?.trim() || null;
}

/** The shapes the database accepts (0441 checks), so the console can refuse before asking. */
export const PRODUCT_PAGE_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
export const PRODUCT_KEY_RE = /^[A-Za-z0-9._-]{1,200}$/;

/**
 * The dictionary's words with the console's rows laid over them (#pcmsx). Walks `base` (a dictionary subtree, already in the
 * reader's language) and, for every string, asks the rows for `prefix + path` and keeps the dictionary's own string when there is
 * no row, so a missing or deleted row can never blank a page: the dictionary is the fallback, by design. Arrays are walked by
 * index and objects by key, matching the dotted keys the seed (0442) was generated with. `skip` names keys that are code, not
 * words (a link's slug, a nested subtree read as its own page), and they are copied as they are.
 */
export function overlayProductText<T>(content: ProductPageContent, locale: Locale, base: T, skip: readonly string[] = [], prefix = ""): T {
  if (typeof base === "string") return productText(content, prefix, locale, base) as T;
  if (Array.isArray(base)) return base.map((v, i) => overlayProductText(content, locale, v, skip, prefix ? `${prefix}.${i}` : `${i}`)) as T;
  if (base && typeof base === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(base as Record<string, unknown>)) {
      out[k] = skip.includes(k) ? v : overlayProductText(content, locale, v, skip, prefix ? `${prefix}.${k}` : k);
    }
    return out as T;
  }
  return base;
}

/**
 * Every key `overlayProductText` would ask for when walking `base` (#hsfl0): the same path rules, so a key in this set is one
 * the page reads and a key outside it is one nothing renders. Pure, so the console and the tests share it.
 */
export function overlayKeys(base: unknown, skip: readonly string[] = [], prefix = "", out: Set<string> = new Set()): Set<string> {
  if (typeof base === "string") out.add(prefix);
  else if (Array.isArray(base)) base.forEach((v, i) => overlayKeys(v, skip, prefix ? `${prefix}.${i}` : `${i}`, out));
  else if (base && typeof base === "object") {
    for (const [k, v] of Object.entries(base as Record<string, unknown>)) if (!skip.includes(k)) overlayKeys(v, skip, prefix ? `${prefix}.${k}` : k, out);
  }
  return out;
}

/**
 * Which console keys each product page actually reads (#hsfl0). Mirrors the page files: home overlays the about subtree
 * (skipping `features` and `slug`) and reads `hero.photo`; each feature page overlays its own subtree and reads `photo`; the
 * Cooper page reads its fixed lines. A page name not in the map is read by no page at all. KEEP IN STEP with
 * src/app/platform/about/page.tsx, src/app/platform/features/[slug]/page.tsx and src/app/platform/cooper/page.tsx: a page that
 * starts reading a new key must add it here, or the console marks a live line as inert.
 */
export function renderedProductKeys(about: { features: Record<string, unknown>; bands?: unknown }, featureSlugs: readonly string[], cooperPage: string, spending?: unknown, spendingPage = "spending"): Map<string, Set<string>> {
  const pages = new Map<string, Set<string>>();
  pages.set("home", overlayKeys(homeShape(about)).add("hero.photo"));
  for (const slug of featureSlugs) {
    const base = about.features[slug];
    if (base) pages.set(`feature-${slug}`, overlayKeys(base).add("photo"));
  }
  pages.set(cooperPage, new Set(["heading", "kicker", "story", "description", "photo"]));
  if (spending) pages.set(spendingPage, overlayKeys(spending));
  return pages;
}

/**
 * The part of the home subtree that the home page (and Cooper's page, which reads the same overlay for its header) actually
 * draws. NOT the whole subtree: the overlay walks every string, but since #cjtwo only band 0's mock-up is drawn (the hero,
 * when there is no photo), and `otherPages` and the `signIn*` lines are read from the dictionary by other files, so a row
 * for any of them changes nothing. KEEP IN STEP with src/app/platform/about/page.tsx and src/app/platform/cooper/page.tsx.
 */
export const HOME_DRAWN = ["searchTitle", "metaDescription", "kicker", "heading", "lead", "seeMore", "navHome", "navLabel", "menuButton", "menuFeatures", "menuAbout", "backHome", "sampleNote", "claims", "questionsTitle", "moreQuestions", "costTitle", "costText", "priceLine", "spendingLink", "featuresTitle", "bands", "whoTitle", "who", "whoMore", "joinTitle", "joinText", "enquire"] as const;

export function homeShape(about: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of HOME_DRAWN) if (k in about) out[k] = about[k];
  if (Array.isArray(out.bands)) {
    out.bands = (out.bands as Record<string, unknown>[]).map((b, i) => {
      const { slug: _slug, mock, ...rest } = b;
      return i === 0 ? { ...rest, mock } : rest;
    });
  }
  return out;
}

/** Whether a stored line is read by any page (#hsfl0): false means editing it changes nothing anywhere. */
export function isRenderedKey(rendered: Map<string, Set<string>>, page: string, key: string): boolean {
  return rendered.get(page)?.has(key) ?? false;
}

/** A product page's picture: the product's own doorway, readable signed out even while the shelter's site is locked (#hrosb). Never /api/photos/. */
export function productImageUrl(fileId: string, width: PhotoWidth): string {
  return `/platform/photo/${fileId}?w=${width}`;
}
