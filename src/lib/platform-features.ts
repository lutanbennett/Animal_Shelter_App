/**
 * The product site's pages (#psubp): the home page and one detail page per feature, English and Thai.
 * ONE list feeds every place that used to hard-code "/platform/about": the public-path lists and the Thai rewrite
 * (public-paths.ts), the platform host's keep-list (site-hosts.ts), and robots.txt and the sitemap (platform-seo.ts).
 * Add a page by adding its slug here and its words to the dictionaries; nothing else needs to know its address.
 * No imports on purpose: the proxy and the tests load this file.
 */
export const PRODUCT_HOME = "/platform/about";
export const PRODUCT_FEATURE_SLUGS = ["residents", "medical", "adoptions", "volunteers", "website", "money", "daily", "access"] as const;
export type ProductFeatureSlug = (typeof PRODUCT_FEATURE_SLUGS)[number];

/** Cooper's page (#cpstr). Its words and photo are the product administrator's, typed in the console as page "cooper"; until the `heading` line exists the page answers not-found and the sitemap leaves it out. */
export const PRODUCT_COOPER = "/platform/cooper";
export const PRODUCT_COOPER_PAGE = "cooper";

/** Where the contributions go (#cstrn). Its words are page "spending" rows over the dictionaries, so it is always live; its figures are the cost ledger (0503). */
export const PRODUCT_SPENDING = "/platform/spending";
export const PRODUCT_SPENDING_PAGE = "spending";

/** The questions page (#cjfaq): what a shelter asks before it enquires. Words in the dictionaries, so it is always live. */
export const PRODUCT_FAQ = "/platform/faq";
/** Positions in the FAQ page’s items shown on the Overview (#objin): how staff sign in, where records are kept, where photos go. The Overview reads the answers from the FAQ itself, so they cannot drift; if the FAQ items are reordered, update this. */
export const PRODUCT_FAQ_ON_OVERVIEW = [1, 2, 3] as const;

export const productFeaturePath = (slug: string, th = false): string => `${th ? "/th" : ""}/platform/features/${slug}`;

/** Every English product page address, home first. */
export const PRODUCT_PAGES_EN: string[] = [PRODUCT_HOME, ...PRODUCT_FEATURE_SLUGS.map((s) => productFeaturePath(s)), PRODUCT_COOPER, PRODUCT_SPENDING, PRODUCT_FAQ];
/** Every Thai product page address, home first. */
export const PRODUCT_PAGES_TH: string[] = PRODUCT_PAGES_EN.map((p) => `/th${p}`);

/** Whether `rest` (a path with any /th prefix already removed) is a product page. */
export function isProductPage(rest: string): boolean {
  return PRODUCT_PAGES_EN.includes(rest);
}

/** The enquiry form: open to a stranger while the site is open, but not for search engines, so not in the lists above. */
export const PRODUCT_ENQUIRE = "/platform/enquire";

/**
 * What the product site's lock closes (#cjlck): every product page, the enquiry form, any address under
 * /platform/features/, and the site's own pictures. `rest` has any language prefix already removed. Not the console, the
 * shelter chooser or a shelter's download link: those are not the website and keep their own checks.
 */
export function isLockableProductPath(rest: string): boolean {
  return isProductPage(rest) || rest === PRODUCT_ENQUIRE || rest.startsWith("/platform/features/") || rest.startsWith("/platform/photo/");
}

/** The Thai and English addresses of an English product page, for hreflang. */
export function productAlternates(en: string): { en: string; th: string } {
  return { en, th: `/th${en}` };
}
