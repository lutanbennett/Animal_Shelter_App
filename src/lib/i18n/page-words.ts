/**
 * Pages that are sent only the parts of the wording they use (#pgown t6), a trial on the public list of animals.
 * The names are top-level keys of the dictionary. scripts/build-content.mjs writes each page's slice to
 * .page-words/<page>.<language>.json, and I18nProvider loads that instead of the whole language there.
 * page-words.test.mjs fails if a component on the page reads a part that is not listed here.
 */
export const PAGE_WORDS = {
  "/adopt": ["common", "header", "websiteUpdate"],
} as const;

/** The slice for this address, if it has one. A language prefix (/th/adopt) is the same page. */
export function pageSlice(pathname: string): keyof typeof PAGE_WORDS | null {
  const path = pathname.replace(/^\/(?:th|lo)(?=\/)/, "");
  return path in PAGE_WORDS ? (path as keyof typeof PAGE_WORDS) : null;
}
