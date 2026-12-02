import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_SHELTER_NAMES, PRODUCT_NAMES, namesFromRow } from "./shelter-names-default.ts";

// #cjlgn: a request naming no shelter carries the product's identity, never a customer's.
test("the product's names are one word and are not a shelter's", () => {
  assert.equal(PRODUCT_NAMES.displayName, "CooperJaidee");
  assert.equal(PRODUCT_NAMES.shortName, "CooperJaidee");
  assert.notEqual(PRODUCT_NAMES.displayName, DEFAULT_SHELTER_NAMES.displayName);
});

test("a shelter's row still resolves to the shelter's own names", () => {
  assert.deepEqual(namesFromRow({ display_name: "Own Trust", short_name: "Own" }), { displayName: "Own Trust", shortName: "Own" });
});

test("shelterNames() answers PRODUCT_NAMES when no shelter is on the request, DEFAULT only with no request scope", () => {
  const src = readFileSync(new URL("./shelter-settings.ts", import.meta.url), "utf8");
  const fn = src.slice(src.indexOf("export async function shelterNames()"), src.indexOf("export async function shelterNamesOf"));
  assert.match(fn, /if \(!shelterId\) return PRODUCT_NAMES;/);
  assert.match(fn, /catch \{\s*return DEFAULT_SHELTER_NAMES;/);
});

test("the sign-in pages take their logo from loginLogo(), never the static customer logo", () => {
  for (const f of ["page.tsx", "forgot/page.tsx", "request/page.tsx"]) {
    const s = readFileSync(new URL(`../app/login/${f}`, import.meta.url), "utf8");
    assert.match(s, /loginLogo\(\)/, f);
    assert.doesNotMatch(s, /src="\/lca-logo/, f);
  }
});
