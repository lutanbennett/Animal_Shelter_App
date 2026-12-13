// The invoice-kind dropdown is derived from the login's cards (kindsFor), the way photoCategoriesFor does for photos, and a
// kind the code does not know gets the plain form, never a named kind's (docs/decisions/2026-11-03-bills-interface-half.md).
import test from "node:test";
import assert from "node:assert/strict";
import { kindsFor, tailoringOf, keyFromLabel } from "./kinds.ts";
import { canUseBills } from "./access.ts";
import { parsePermissions } from "../permissions/can.ts";

const perms = (permissions, isAdmin = false) =>
  parsePermissions({ role: { key: "x", name: "x", name_th: null, kind: "custom", opens_app: true, home_path: null }, is_admin: isAdmin, permissions });

const BEHAVIOUR = { vet_appointment: "visit", food: "delivery", medicine: "delivery", maintenance: "job", utilities: "utility", utility_water: "utility" };
const k = (key, parentId = null, id = key, archived = false) => ({ id, key, label: key, parentId, behaviour: BEHAVIOUR[key] ?? "general", sort: 1, archived });
const all = [
  k("vet_appointment"), k("food"), k("medicine"), k("maintenance"), k("materials"), k("cleaning_products"),
  k("utilities"), k("utility_water", "utilities"), k("other"), k("annual_fees"), k("archived_one", null, "a", true),
];
const keys = (p) => kindsFor(p, all).map((x) => x.key);

test("a login holding only bills.general is offered every kind that files as a general bill, food and medicine included", () => {
  assert.deepEqual(keys(perms({ "bills.general": 2 })), ["vet_appointment", "food", "medicine", "maintenance", "materials", "cleaning_products", "other", "annual_fees"]);
});

test("a login holding only stock.delivery is still offered the kinds attached to a delivery", () => {
  assert.deepEqual(keys(perms({ "stock.delivery": 2 })), ["food", "medicine"]);
});

test("a login holding only bills.utilities is offered Utilities and its types, nothing else", () => {
  assert.deepEqual(keys(perms({ "bills.utilities": 2 })), ["utilities", "utility_water"]);
});

test("a login holding neither new bill card, nor any older one, is offered no kind at all", () => {
  assert.deepEqual(keys(perms({ "bills.sites": 2 })), []);
  assert.deepEqual(keys(perms({})), []);
  assert.deepEqual(keys(null), []);
});

test("bills.sites alone does not open the inbox, and bills.record or bills.all do", () => {
  assert.equal(canUseBills(perms({ "bills.sites": 2 })), false);
  assert.equal(canUseBills(perms({ "bills.record": 2 })), true);
  assert.equal(canUseBills(perms({ "bills.all": 2 })), true);
});

test("Admin is offered every kind that is not archived", () => {
  assert.equal(keys(perms({}, true)).length, all.length - 1);
});

test("Other and an unknown kind get the plain form; a utility type behaves as one", () => {
  const plain = { route: "general", premises: true, account: true };
  assert.deepEqual(tailoringOf(all.find((x) => x.key === "other")), plain);
  assert.deepEqual(tailoringOf(all.find((x) => x.key === "annual_fees")), plain);
  assert.equal(tailoringOf(all.find((x) => x.key === "utility_water")).route, "utility");
  assert.equal(tailoringOf(all.find((x) => x.key === "utility_water")).premises, true);
});

test("a kind added in settings gets a valid key", () => {
  assert.match(keyFromLabel("Domain renewal"), /^[a-z][a-z0-9_]*$/);
  assert.match(keyFromLabel("2026 fees"), /^[a-z][a-z0-9_]*$/);
  assert.match(keyFromLabel("ค่าธรรมเนียม"), /^[a-z][a-z0-9_]*$/);
});

test("a kind's form is its stored behaviour, at any depth and wherever it is moved", () => {
  const tree = [
    { ...k("operating"), behaviour: "general" },
    { ...k("food", "operating") },
    { ...k("dry_food", "food"), behaviour: "delivery" },
  ];
  assert.deepEqual(tree.map((x) => tailoringOf(x).route), ["general", "delivery", "delivery"]);
  // The same kind moved under medicine, or under Utilities, asks what it asked before.
  for (const parent of ["medicine", "utilities", null]) assert.equal(tailoringOf({ ...k("annual_fees"), parentId: parent }).route, "general");
});
