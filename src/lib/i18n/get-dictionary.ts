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
  // The import() calls sit inside this block on purpose: the build drops the
  // whole block, but it keeps an import() written anywhere else, which would put
  // every language back into the program.
  if (process.env.NODE_ENV !== "production") {
    if (locale === "th") return import("./dictionaries/th").then((m) => m.default);
    if (locale === "lo") return import("./dictionaries/lo").then((m) => m.default);
    return import("./dictionaries/en").then((m) => m.default);
  }
  let p = cache.get(locale);
  if (!p) {
    p = readContentJson(`${process.env.BUILD_CONTENT_ID}/${locale}.json`).then((data) => reviveDictionary(data));
    // A failed read is not remembered: the next request tries again.
    p.catch(() => cache.delete(locale));
    cache.set(locale, p);
  }
  return p;
}
