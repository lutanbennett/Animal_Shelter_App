import type { SupabaseClient } from "@supabase/supabase-js";
import { PRODUCT_COOPER_PAGE } from "@/lib/platform-features";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/i18n/locales";
import { loadProductPage, productText, type ProductPageContent } from "@/lib/site/product-content";

/**
 * Cooper's page (#cpstr). Its words are the dictionaries' (t.admin.productAdmin.cooper); any line typed into /platform/content as
 * page "cooper" (`heading`, `kicker`, `story` — a blank line starts a paragraph —, `description`, `photo`) is shown over them.
 * THE PAGE IS ALWAYS LIVE (Lutan, 2026-12-02: it must be reachable from the home page whatever has been uploaded). The words ship in
 * the build; the photograph is an enhancement that appears beside them once uploaded. Menu, sitemap and page all ask
 * cooperHasContent(), so they agree (docs/decisions/2026-12-02-cooper-page-always-reachable.md overrides 2026-12-01-cooper-page-words.md).
 */
export const COOPER_PHOTO_KEY = "photo";

export function cooperHasContent(_content: ProductPageContent): boolean {
  return true;
}

/** Cooper's words: the console's line where there is one, else the dictionary's. */
export async function cooperText(content: ProductPageContent, locale: Locale) {
  const d = (await getDictionary(locale)).admin.productAdmin.cooper;
  const text = (key: string, fallback: string) => productText(content, key, locale, fallback);
  return {
    heading: text("heading", d.heading),
    kicker: text("kicker", d.kicker),
    story: text("story", d.story),
    description: text("description", d.description),
    photoAlt: text(COOPER_PHOTO_KEY, d.photoAlt),
  };
}

export async function cooperIsLive(supabase: SupabaseClient): Promise<boolean> {
  return cooperHasContent(await loadProductPage(supabase, PRODUCT_COOPER_PAGE));
}

/** The story's paragraphs: blank-line separated, empties dropped. */
export function storyParagraphs(text: string): string[] {
  return text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}
