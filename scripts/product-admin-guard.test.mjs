import test from "node:test";
import assert from "node:assert/strict";
import { productAdminRefusal, productAdminNote } from "./lib/product-admin-guard.mjs";

test("the dev/test project is allowed", () => assert.equal(productAdminRefusal("qxkmhwybjggxvsfxsxbd"), null));
test("UAT and production refs are refused outright", () => {
  for (const ref of ["fsjagxmxjosauwmxwype", "dbkodyyxxhtygxcxmfcu"]) assert.match(productAdminRefusal(ref), /refusing --product-admin/);
});
test("a ref nobody has seen, empty or missing is refused (allow-list)", () => {
  for (const ref of ["zzzzzzzzzzzzzzzzzzzz", "", undefined, null, "QXKMHWYBJGGXVSFXSXBD"]) assert.ok(productAdminRefusal(ref));
});
test("the note names the script, the flag, the time and the login", () => {
  const n = productAdminNote("dev-signin-x@example.invalid", new Date("2026-12-09T01:02:03Z"));
  assert.match(n, /dev-signin\.mjs --product-admin/); assert.match(n, /2026-12-09T01:02:03/); assert.match(n, /dev-signin-x/);
});
