// The wording is written as data and read back (#cfsiz t4). This renders every
// key of every language from the source and from the data and compares them, so
// no phrase can change what it shows. Every choice inside a phrase is made to go
// both ways, so no branch passes unrendered.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { compileDictionary } from "../../../scripts/lib/dictionary-data.mjs";
import { reviveDictionary } from "./interpret.ts";
import en from "./dictionaries/en.ts";
import th from "./dictionaries/th.ts";
import lo from "./dictionaries/lo.ts";

/** Seeded, so a failure repeats. */
function random(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 2 ** 32;
  };
}

/** The values a phrase compares against ("move", 1), so its branches can be reached. */
function compared(node, out = new Set()) {
  if (!Array.isArray(node)) return out;
  if (node[0] === "b" && ["===", "!==", "==", "!=", ">", "<", ">=", "<="].includes(node[1])) {
    for (const side of [node[2], node[3]]) if (["string", "number"].includes(typeof side)) out.add(side);
  }
  node.forEach((n) => compared(n, out));
  return out;
}

const BASE = [0, 1, 2, 3, 5, 21, -1, -3, 0.5, 1234.5, 10000, "", "x", "Dog", "2026-01-02", "a, b", true, false, null, undefined];

/** A value, and for an object any property asked of it: the same value each time it is asked. */
function value(next, pool, depth = 0, own = []) {
  const roll = next();
  if (depth < 2 && roll < 0.22) {
    const made = new Map();
    const seed = (next() * 2 ** 32) >>> 0;
    return new Proxy({}, {
      get(_, key) {
        if (typeof key === "symbol") return key === Symbol.toPrimitive ? () => "[object Object]" : undefined;
        if (key === "toString") return () => "[object Object]";
        if (!made.has(key)) {
          let h = seed;
          for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
          made.set(key, value(random(h), pool, depth + 1, own));
        }
        return made.get(key);
      },
    });
  }
  if (depth < 2 && roll < 0.34) return Array.from({ length: Math.floor(next() * 4) }, () => value(next, pool, depth + 1, own));
  // Half the time one of the words or numbers the phrase itself asks about, or 0 or 1, so rare branches are met.
  const from = next() < 0.5 ? own : pool;
  return from[Math.floor(next() * from.length)];
}

function render(fn, args) {
  try {
    return { ok: JSON.stringify(fn(...args)) ?? "undefined" };
  } catch (e) {
    return { threw: e.constructor.name };
  }
}

for (const [name, source] of Object.entries({ en, th, lo })) {
  test(`${name}: every key shows the same from data as from source`, () => {
    const data = JSON.parse(JSON.stringify(compileDictionary(source)));
    const taken = new Map();
    const revived = reviveDictionary(data, (node, way) => {
      let ways = taken.get(node);
      if (!ways) taken.set(node, (ways = new Set()));
      ways.add(way);
    });
    let phrases = 0;
    let rendered = 0;

    function walk(a, b, raw, at) {
      if (typeof a === "function") {
        assert.equal(typeof b, "function", at);
        phrases++;
        const own = [0, 1, ...compared(raw["§"])];
        const pool = [...BASE, ...own];
        const next = random([...at].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7));
        const arity = raw["§"][0].length;
        for (let i = 0; i < 800; i++) {
          const args = Array.from({ length: arity }, () => value(next, pool, 0, own));
          const want = render(a, args);
          assert.deepEqual(render(b, args), want, `${at} with arguments #${i}`);
          if (want.ok !== undefined) rendered++;
        }
        return;
      }
      if (a && typeof a === "object") {
        assert.deepEqual(Object.keys(b), Object.keys(a), `${at}: keys`);
        assert.equal(Array.isArray(b), Array.isArray(a), at);
        for (const k of Object.keys(a)) walk(a[k], b[k], raw[k], at ? `${at}.${k}` : k);
        return;
      }
      assert.equal(b, a, at);
    }
    walk(source, revived, data, "");

    // Every choice written in the data was reached, and reached both ways.
    const choices = [];
    const find = (n, at) => {
      if (Array.isArray(n)) {
        if (n[0] === "?" || n[0] === "if" || (n[0] === "b" && ["&&", "||", "??"].includes(n[1]))) choices.push([n, at]);
        n.forEach((x) => find(x, at));
      } else if (n && typeof n === "object") for (const [k, x] of Object.entries(n)) find(x, at ? `${at}.${k}` : k);
    };
    find(data, "");
    const unreached = choices.filter(([node]) => taken.get(node)?.size !== 2).map(([, at]) => at);
    assert.deepEqual(unreached, [], "phrases with a branch never rendered");
    assert.ok(phrases > 600 && rendered > phrases * 100, `${phrases} phrases, ${rendered} renders`);
    console.log(`${name}: ${phrases} function phrases, ${rendered} renders, ${choices.length} choices both ways`);
  });
}

test("a construct the data form does not know fails the build instead of guessing", () => {
  assert.throws(() => compileDictionary({ a: (n) => `${new Date(n)}` }), /cannot write/);
  assert.throws(() => compileDictionary({ a: (s) => s.replace("a", "b") }), /the method replace/);
});

test("no file in the app imports a language's words (one static import puts them back in the program)", () => {
  const src = fileURLToPath(new URL("../../", import.meta.url));
  // script-entry.ts is bundled only by a script; the other two are the loaders themselves.
  const allowed = new Set(["lib/i18n/get-dictionary.ts", "lib/i18n/I18nProvider.tsx", "lib/home-icons/script-entry.ts"]);
  const offenders = [];
  for (const file of readdirSync(src, { recursive: true })) {
    const rel = file.replaceAll("\\", "/");
    if (!/\.tsx?$/.test(rel) || rel.startsWith("lib/i18n/dictionaries/") || allowed.has(rel)) continue;
    const text = readFileSync(src + rel, "utf8");
    if (/^import (?!type )[^;]*?i18n\/dictionaries\/|import\(\s*["'][^"']*i18n\/dictionaries\//m.test(text)) offenders.push(rel);
  }
  assert.deepEqual(offenders, []);
});
