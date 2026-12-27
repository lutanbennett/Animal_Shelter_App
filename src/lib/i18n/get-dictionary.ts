import type { Dictionary } from "./dictionaries/en";
import { reviveDictionary } from "./interpret";
import { readContentJson } from "@/lib/content/public-bytes";
import type { Locale } from "./locales";

const cache = new Map<Locale, Promise<Dictionary>>();

/**
 * One language's dictionary, for code running on a server. In a build it is
 * read from .content/ (written from dictionaries/ by scripts/build-content.mjs)
 * so no language is in the program (#cfsiz t4). `next dev` and tests import the
 * source, so an edit shows at once.
 *
 * Never import a dictionary's value anywhere else in src/: one static import
 * puts that whole language back into the program. Types are fine.
 */
export function getDictionary(locale: Locale): Promise<Dictionary> {
  if (process.env.NODE_ENV !== "production") return importSource(locale);
  let p = cache.get(locale);
  if (!p) {
    p = readContentJson(`${process.env.BUILD_CONTENT_ID}/${locale}.json`).then((data) => reviveDictionary(data));
    // A failed read is not remembered: the next request tries again.
    p.catch(() => cache.delete(locale));
    cache.set(locale, p);
  }
  return p;
}

async function importSource(locale: Locale): Promise<Dictionary> {
  if (process.env.NODE_ENV === "production") throw new Error("unreachable");
  if (locale === "th") return (await import("./dictionaries/th")).default;
  if (locale === "lo") return (await import("./dictionaries/lo")).default;
  return (await import("./dictionaries/en")).default;
}
