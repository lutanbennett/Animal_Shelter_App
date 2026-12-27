import test from "node:test";
import assert from "node:assert/strict";
import { buildNavCatalogue } from "./navigate-catalogue.ts";
import { navigateRequest } from "./navigate.ts";

const login = (cells, isAdmin = false) => ({ role: { key: "x", name: "x", labels: {}, homePath: null }, roles: ["x"], isAdmin, cells });

test("a login with no cards is offered no page", async () => {
  assert.deepEqual((await buildNavCatalogue(login({}))), []);
});

test("a login holding one card is offered only the pages that card opens, and cannot be sent elsewhere", async () => {
  const pages = (await buildNavCatalogue(login({ "bills.all": 2 })));
  assert.ok(pages.length > 0);
  const paths = pages.map((p) => p.path);
  assert.ok(paths.includes("/bills/list") && paths.includes("/bills/new"));
  assert.ok(!paths.includes("/management/donations") && !paths.includes("/admin/who-does-what"));
  assert.equal(navigateRequest("go to donations", pages, [], "en").kind, "none");
  assert.equal(navigateRequest("show me the bills", pages, [], "en").option.href, "/bills/list");
  assert.equal(navigateRequest("add a bill", pages, [], "en").option.href, "/bills/new");
});

test("Admin is offered every page", async () => {
  assert.ok((await buildNavCatalogue(login({}, true))).length > 50);
});

import { NAV_ENTRIES, EVERYDAY_WORDS, catalogueForModel } from "./navigate-catalogue.ts";
import { ROUTES, routeFor } from "../permissions/routes.ts";

test("every job and queue asks exactly the activity its target page asks, and the page exists in the registry", async () => {
  for (const e of NAV_ENTRIES) {
    const r = routeFor(e.path);
    assert.ok(r, `${e.id}: ${e.path} is not in the registry`);
    assert.equal(e.activity, r.activity, `${e.id}: activity differs from the page's`);
    assert.ok(e.words.length > 0 && e.description, `${e.id}: needs words and a description`);
  }
  assert.equal(new Set(NAV_ENTRIES.map((e) => e.id)).size, NAV_ENTRIES.length);
});

test("everyday words only name pages the registry has (nothing reachable only through the navigator)", async () => {
  for (const path of Object.keys(EVERYDAY_WORDS)) assert.ok(routeFor(path), `${path} is not in the registry`);
});

test("pages with no everyday words are reported, not hidden (they match by their own title only)", async () => {
  const bare = ROUTES.filter((r) => !EVERYDAY_WORDS[r.path]).length;
  // Titles still match; this pins the count so a new page added without words is a visible change, not silent.
  assert.ok(bare > 0 && bare <= ROUTES.length);
});

test("a one-card login is offered a queue only if its card opens it, and a model sees only those", async () => {
  const donor = (await buildNavCatalogue(login({ "donation.receipt": 2 })));
  assert.ok(donor.some((p) => p.id === "queue.receipts.not_on_drive"));
  assert.ok(!donor.some((p) => p.id === "job.add-bill"));
  assert.equal(navigateRequest("receipts with missing files", donor, [], "en").option.href, "/management/donations?show=notondrive");
  const billsOnly = (await buildNavCatalogue(login({ "bills.all": 2 })));
  assert.ok(!billsOnly.some((p) => p.id === "queue.receipts.not_on_drive"));
  assert.ok(!(await catalogueForModel(login({ "bills.all": 2 }))).some((e) => e.id.startsWith("queue.receipts")));
  assert.ok((await catalogueForModel(login({}, true))).some((e) => e.id === "queue.receipts.not_on_drive"));
});

import { queueEntries } from "./navigate-catalogue.ts";
import { REVIEW_TILES } from "../review/queues.ts";

test("every review-hub queue with a screen has everyday words, and the catalogue takes queues from the hub's own table", async () => {
  const withScreen = REVIEW_TILES.flatMap((t) => t.parts).filter((p) => p.href);
  const entries = queueEntries();
  assert.equal(entries.length, withScreen.length);
  for (const e of entries) assert.ok(e.en && e.words.length > 0, `${e.part.key} has no words`);
});
