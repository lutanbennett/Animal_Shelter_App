import test from "node:test";
import assert from "node:assert/strict";
import { readIngredientMap, matchIngredient, readDeliveryLine, planDeliveries, deliverySql, mergeConfirmedAliases } from "./lib/bills-deliveries.mjs";

// Every name and figure here is invented.
const map = readIngredientMap("alias,ingredient\nbrand a,Kibble\nkibble,Kibble\nchicken,Chicken\nbrand a chicken,Chicken\nrice,Rice\n");
const held = new Map([
  ["kibble", { id: "i-kibble", unit: "g" }],
  ["chicken", { id: "i-chicken", unit: "g" }],
  ["rice", { id: "i-rice", unit: "ml" }],
]);
const read = (d, a = null) => readDeliveryLine(d, a, map, held);

test("the map needs its two columns", () => {
  assert.throws(() => readIngredientMap("a,b\nx,y\n"), /alias, ingredient/);
});

test("the longest alias wins; two ingredients on equal footing are ambiguous", () => {
  assert.equal(matchIngredient("Brand A chicken", map).ingredient, "Chicken");
  assert.equal(matchIngredient("Brand A", map).ingredient, "Kibble");
  const both = readIngredientMap("alias,ingredient\nmix,Kibble\nmix,Rice\n");
  assert.equal(matchIngredient("mix", both).reason, "twoIngredients");
});

test("packs: size, count and price reproduce the line", () => {
  assert.deepEqual(read("Brand A 20 kg 30 @430.00 = 12,900.00", 12900), { status: "delivered", ingredient: "Kibble", ingredientId: "i-kibble", quantity: 600000 });
  assert.equal(read("Brand A 20kg x2 @450").status, "ambiguous"); // no figure to check
  assert.equal(read("Brand A 20kg x2 @450", 900).quantity, 40000);
});

test("loose weight: size times price", () => {
  const r = read("frozen chicken 1.278 kg @63 = 80.50", 80.5);
  assert.equal(r.status, "delivered");
  assert.equal(r.quantity, 1278);
});

test("a figure that does not reproduce the line is never delivered", () => {
  assert.equal(read("Brand A 20 kg 30 @430 = 12,900", 9999).reason, "figuresDisagree");
  assert.equal(read("Brand A 20 kg @450 = 450", 450).reason, "figuresDisagree"); // one pack, no count: could be 20 x 450
});

test("words in the way, a unit the ingredient cannot take, and unknown names stay plain lines", () => {
  assert.equal(read("Brand A 1.5 kg low fat 3 @345 = 1,035", 1035).reason, "wordsInTheWay");
  assert.equal(read("rice 2 kg 2 @60 = 120", 120).reason, "unitMismatch"); // rice is held in ml
  assert.equal(read("something else 5 kg 2 @10 = 20", 20).status, "noIngredient");
  assert.equal(read("Brand A for the dogs", 100).reason, "noQuantity");
  assert.equal(read("kibble 3 kg 0 @10 = 0", 0).reason, "nothingReceived");
});

test("planDeliveries attaches deliveries only to a dated, named-supplier, unaccounted line, and adds no money", () => {
  const good = [{ line: 2, kindLabel: "Food supplies" }, { line: 3, kindLabel: "Food supplies" }, { line: 4, kindLabel: "Food supplies" }];
  const bill = { supplier_id: "s1", date_precision: "day", bill_date: "2024-03-02" };
  const entries = [
    { p_bill: bill, p_lines: [{ kind_id: "k", amount: 900 }, { kind_id: "k", amount: 50 }] },
    { p_bill: { ...bill, supplier_id: null }, p_lines: [{ kind_id: "k", amount: 900 }] },
    { p_bill: { ...bill, date_precision: "month", bill_date: null }, p_lines: [{ kind_id: "k", amount: 900 }] },
  ];
  const lines = new Map([
    [2, [{ description: "Brand A 20kg x2 @450", amount: 900 }, { description: "mystery item", amount: 50 }]],
    [3, [{ description: "Brand A 20kg x2 @450", amount: 900 }]],
    [4, [{ description: "Brand A 20kg x2 @450", amount: 900 }]],
  ]);
  const plan = planDeliveries(good, entries, lines, map, held);
  assert.deepEqual(entries[0].deliveries, [{ position: 1, diet_type_id: "i-kibble", quantity: 40000, kind_id: "k" }]);
  assert.equal(entries[1].deliveries, undefined);
  assert.equal(entries[2].deliveries, undefined);
  assert.deepEqual(plan.byCategory["Food supplies"], { delivered: 1, ambiguous: 0, noIngredient: 1, notRead: 2 });
  assert.equal(plan.deliveries, 1);
  const sql = deliverySql(entries);
  assert.ok(!/cost|amount/.test(sql.replace(/bill_date/g, "")), "no money on the receipt or the header");
  assert.equal(deliverySql([{ p_bill: bill }]), "");
});

test("confirmed aliases are read first and the file only fills the gaps (#lrnnm t6)", () => {
  const merged = mergeConfirmedAliases([{ alias: " Brand A ", ingredient: "Chicken" }], readIngredientMap("alias,ingredient\nbrand a,Kibble\nrice,Rice\n"));
  assert.deepEqual(merged, [{ alias: "brand a", ingredient: "Chicken" }, { alias: "rice", ingredient: "Rice" }]);
  assert.equal(mergeConfirmedAliases([], null), null);
});
