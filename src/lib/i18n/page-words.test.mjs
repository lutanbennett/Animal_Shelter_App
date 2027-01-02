import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { PUBLIC_WORDS, pageSlice } from "./page-words.ts";
import { PUBLIC_PAGE_PREFIXES } from "../public-paths.ts";

const root = path.resolve(import.meta.dirname, "../../..");

function resolve(from, spec) {
  const base = spec.startsWith("@/") ? path.join(root, "src", spec.slice(2)) : spec.startsWith(".") ? path.resolve(path.dirname(from), spec) : null;
  if (!base) return null;
  return ["", ".tsx", ".ts", "/index.ts", "/index.tsx"].map((e) => base + e).find((p) => existsSync(p) && statSync(p).isFile()) ?? null;
}

/** Every file reachable from `starts` that runs in the browser, stopping at server actions and the dictionaries. */
export function browserFiles(starts) {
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

/** The route files (page, layout, loading, error, not-found) under one folder of src/app. */
function routeFiles(dir) {
  const out = [];
  const abs = path.join(root, "src/app", dir);
  if (!existsSync(abs)) return out;
  for (const e of readdirSync(abs, { withFileTypes: true })) {
    if (e.isDirectory()) out.push(...routeFiles(path.join(dir, e.name)));
    else if (/^(page|layout|loading|error|not-found)\.tsx$/.test(e.name)) out.push(path.join("src/app", dir, e.name).replaceAll("\\", "/"));
  }
  return out;
}

// What the public website draws in the browser: every public page's route files, the home page ("/", which is also
// the locked landing), and the parts of the root layout that are not behind PublicPathGate (that draws nothing there).
// HoldingBanner and RecentVisitRecorder are drawn on public pages for a signed-in login, so they count too.
export const DRAWN = [
  ...PUBLIC_PAGE_PREFIXES.flatMap((p) => routeFiles(p.slice(1))),
  "src/app/page.tsx",
  "src/app/loading.tsx",
  "src/app/LockedLanding.tsx",
  "src/app/HydrationMark.tsx",
  "src/app/HoldingBanner.tsx",
  "src/app/RecentVisitRecorder.tsx",
  "src/components/ConfirmProvider.tsx",
  "src/components/PhotoStorage.tsx",
  "src/components/MoveAfterSave.tsx",
  "src/app/MobileNavContext.tsx",
];

/**
 * The top-level parts of the dictionary a file's source reads: `t.x`, `t["x"]`, and a part taken apart from t
 * (`const { x, y: z } = t`, or `= useI18n().t`). Only for a file that has the words in hand: it calls useI18n()
 * or takes a Dictionary.
 */
export function partsRead(source) {
  if (!/useI18n\(\)|\bDictionary\b/.test(source)) return [];
  const parts = new Set();
  for (const m of source.matchAll(/\bt\??\.(\w+)/g)) parts.add(m[1]);
  for (const m of source.matchAll(/\bt\[["'](\w+)["']\]/g)) parts.add(m[1]);
  for (const m of source.matchAll(/\{([^{}]*)\}\s*=\s*(?:useI18n\(\)\.)?t\b(?!\.)/g)) {
    for (const piece of m[1].split(",")) {
      const key = piece.trim().replace(/^\.\.\./, "").split(/[:=\s]/)[0];
      if (key) parts.add(key);
    }
  }
  return [...parts];
}

test("every public page reads no wording outside the public slice", () => {
  assert.ok(DRAWN.filter((f) => f.endsWith("/page.tsx")).length >= 29, "the public pages were not found");
  const missing = [];
  for (const file of browserFiles(DRAWN)) {
    if (file.endsWith("I18nProvider.tsx")) continue;
    for (const part of partsRead(readFileSync(file, "utf8"))) if (!PUBLIC_WORDS.includes(part)) missing.push(`${path.relative(root, file)}: t.${part}`);
  }
  assert.deepEqual(missing, [], "add the part to PUBLIC_WORDS in page-words.ts");
});

test("a part taken apart from t is caught", () => {
  const src = `"use client";\nconst { t } = useI18n();\nconst { shelterFriends, adopt: a } = t;\nconst { bills } = useI18n().t;\n`;
  assert.deepEqual(partsRead(src).sort(), ["adopt", "bills", "shelterFriends"]);
  assert.deepEqual(partsRead(`const { t } = useI18n(); return t["header"].x;`), ["header"]);
});

test("every public address is sliced, in any language, and staff pages are not", () => {
  for (const p of ["/", "/adopt", "/th/adopt", "/lo/adopt", "/adopt/123", "/th", "/donate", "/r/ABC", "/privacy"]) assert.equal(pageSlice(p), true, p);
  for (const p of ["/residents", "/my", "/login", "/adoptive", "/admin/diets"]) assert.equal(pageSlice(p), false, p);
});
