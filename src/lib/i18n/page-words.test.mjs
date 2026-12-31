import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { PAGE_WORDS, pageSlice } from "./page-words.ts";

const root = path.resolve(import.meta.dirname, "../../..");

function resolve(from, spec) {
  const base = spec.startsWith("@/") ? path.join(root, "src", spec.slice(2)) : spec.startsWith(".") ? path.resolve(path.dirname(from), spec) : null;
  if (!base) return null;
  return ["", ".tsx", ".ts", "/index.ts", "/index.tsx"].map((e) => base + e).find((p) => existsSync(p) && statSync(p).isFile()) ?? null;
}

/** Every file reachable from `starts` that runs in the browser, stopping at server actions and the dictionaries. */
function browserFiles(starts) {
  const seen = new Map();
  const walk = (file, inBrowser) => {
    const source = readFileSync(file, "utf8");
    const directive = /^["']use (client|server)["']/m.exec(source.slice(0, 600))?.[1];
    if (directive === "server") return;
    const browser = inBrowser || directive === "client";
    if (seen.has(file) && (seen.get(file) || !browser)) return;
    seen.set(file, browser);
    for (const m of source.matchAll(/(?:^import\s+(?!type)[^;]*?from\s+|^export\s+(?!type)[^;]*?from\s+|import\()["']([^"']+)["']/gms)) {
      const next = resolve(file, m[1]);
      if (next && !next.includes("dictionaries") && /\.tsx?$/.test(next)) walk(next, browser);
    }
  };
  for (const s of starts) walk(path.join(root, s), false);
  return [...seen].filter(([, browser]) => browser).map(([file]) => file);
}

// What each sliced page draws in the browser for any visitor: the page, and the parts of the root layout that are
// not behind PublicPathGate (which draws nothing on the public website).
const DRAWN = {
  "/adopt": ["src/app/adopt/page.tsx", "src/app/loading.tsx", "src/components/ConfirmProvider.tsx"],
};

test("a sliced page reads no wording outside its slice", () => {
  for (const [page, sections] of Object.entries(PAGE_WORDS)) {
    const missing = [];
    for (const file of browserFiles(DRAWN[page])) {
      const source = readFileSync(file, "utf8");
      if (!/useI18n\(\)/.test(source) || file.endsWith("I18nProvider.tsx")) continue;
      for (const m of source.matchAll(/\bt\.(\w+)/g)) if (!sections.includes(m[1])) missing.push(`${path.relative(root, file)}: t.${m[1]}`);
    }
    assert.deepEqual(missing, [], `${page}: add the part to PAGE_WORDS in page-words.ts`);
  }
});

test("only the listed address is sliced, in any language", () => {
  assert.equal(pageSlice("/adopt"), "/adopt");
  assert.equal(pageSlice("/th/adopt"), "/adopt");
  assert.equal(pageSlice("/lo/adopt"), "/adopt");
  assert.equal(pageSlice("/adopt/123"), null);
  assert.equal(pageSlice("/"), null);
});
