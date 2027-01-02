import { isPublicPage, localePathRest } from "../public-paths.ts";

/**
 * The public website's words (#pgown t6). Every public page (isPublicPage, in any language) is sent one shared slice
 * of the dictionary holding only these top-level parts, instead of the whole language. One file for all of them, so
 * moving between public pages fetches nothing extra. Staff pages keep the whole language.
 * scripts/build-content.mjs writes the slice to .page-words/public.<language>.json and I18nProvider loads it.
 * page-words.test.mjs fails if a component any public page draws reads a part that is not listed here.
 * Trial on /adopt: docs/decisions/2026-12-31-pgown-wording-trial.md; extended: docs/decisions/2027-01-02-pgown-public-words.md.
 */
export const PUBLIC_WORDS = ["common", "header", "format", "share", "websiteUpdate", "adopt", "ourWork", "appeals", "donateWays", "animalReport", "desexing"] as const;

/** Whether this address is sent the public slice. A language prefix (/th/adopt, /th) is the same page. */
export function pageSlice(pathname: string): boolean {
  return isPublicPage(localePathRest(pathname) ?? pathname);
}
