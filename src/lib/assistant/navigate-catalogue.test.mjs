import test from "node:test";
import assert from "node:assert/strict";
import { buildNavCatalogue } from "./navigate-catalogue.ts";
import { navigateRequest } from "./navigate.ts";

const login = (cells, isAdmin = false) => ({ role: { key: "x", name: "x", labels: {}, homePath: null }, roles: ["x"], isAdmin, cells });

test("a login with no cards is offered no page", () => {
  assert.deepEqual(buildNavCatalogue(login({})), []);
});

test("a login holding one card is offered only the pages that card opens, and cannot be sent elsewhere", () => {
  const pages = buildNavCatalogue(login({ "bills.all": 2 }));
  assert.ok(pages.length > 0);
  const paths = pages.map((p) => p.path);
  assert.ok(paths.includes("/bills/list") && paths.includes("/bills/new"));
  assert.ok(!paths.includes("/management/donations") && !paths.includes("/admin/who-does-what"));
  assert.equal(navigateRequest("go to donations", pages, [], "en").kind, "none");
  assert.equal(navigateRequest("show me the bills", pages, [], "en").option.href, "/bills/list");
  assert.equal(navigateRequest("add a bill", pages, [], "en").option.href, "/bills/new");
});

test("Admin is offered every page", () => {
  assert.ok(buildNavCatalogue(login({}, true)).length > 50);
});
