import test from "node:test";
import assert from "node:assert/strict";
import { readIngredientMap, matchIngredient, readDeliveryLine, planDeliveries, deliverySql, mergeConfirmedAliases, purchaseSizeConversions, readSheetDelivery } from "./lib/bills-deliveries.mjs";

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
  assert.deepEqual(read("Brand A 20 kg 30 @430.00 = 12,900.00", 12900), { status: "delivered", ingredient: "Kibble", ingredientId: "i-kibble", quantity: 600000, packs: 30, entered: [{ quantity: 30, unit: "pack (20 kg)", factor: 20000 }] });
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
  assert.deepEqual(entries[0].deliveries, [{ position: 1, diet_type_id: "i-kibble", quantity: 40000, kind_id: "k", entered: [{ quantity: 2, unit: "pack (20 kg)", factor: 20000 }] }]);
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

// #bagcs t1: the pack count and size are kept, and several lots on one line are read when the sums match.
const hl = readIngredientMap("alias,ingredient\nhi-life,Hi-Life\n");
const hlHeld = new Map([["hi-life", { id: "i-h", unit: "g" }]]);
const cans = readDeliveryLine("Hi-Life cat/dog food 400 g 6 @35 = 210, 8 @35 = 280, 10 @35 = 350, 4 @35 = 140; gross 980 less discounts 315", 665, hl, hlHeld);

test("several lots on one line: 28 packs, 980 gross, 665 paid", () => {
  assert.equal(cans.status, "delivered");
  assert.equal(cans.packs, 28);
  assert.equal(cans.gross, 980);
  assert.equal(cans.paid, 665);
  assert.equal(cans.quantity, 11200);
  assert.deepEqual(cans.entered, [{ quantity: 28, unit: "pack (400 g)", factor: 400 }]);
});

test("a single lot still reads, and keeps its pack count and size", () => {
  const r = readDeliveryLine("Hi-Life cat/dog food 400 g x6 @35 = 210", 210, hl, hlHeld);
  assert.equal(r.status, "delivered");
  assert.equal(r.quantity, 2400);
  assert.deepEqual(r.entered, [{ quantity: 6, unit: "pack (400 g)", factor: 400 }]);
});

test("lots whose sums do not match stay ambiguous", () => {
  const bad = readDeliveryLine("Hi-Life cat/dog food 400 g 6 @35 = 210, 8 @35 = 280; gross 999 less discounts 100", 899, hl, hlHeld);
  assert.deepEqual(bad, { status: "ambiguous", reason: "figuresDisagree" });
  const badPaid = readDeliveryLine("Hi-Life cat/dog food 400 g 6 @35 = 210, 8 @35 = 280; gross 490 less discounts 100", 500, hl, hlHeld);
  assert.equal(badPaid.status, "ambiguous");
});

test("deliverySql writes entered", () => {
  assert.match(deliverySql([{ deliveries: [{}] }]), /quantity, entered, delivery_id[\s\S]*r -> 'entered'/);
});

test("purchase sizes turn a weight into an ingredient counted in cups (made-up figures)", () => {
  const conv = purchaseSizeConversions([{ unit: "20KG", base_units_per: "200" }, { unit: "10KG", base_units_per: "100" }, { unit: "Each", base_units_per: "1" }]);
  assert.deepEqual(conv.weight, ["weight", 100]); // 20 x 1000 g / 200 cups
  const cups = new Map([["kibble", { id: "i-kibble", unit: "cup", conv }], ["rice", { id: "i-rice", unit: "cup" }]]);
  assert.equal(readSheetDelivery({ product: "kibble", qty: "7", weight: "20", unit: "kg" }, [], cups).quantity, 1400); // 7 bags of 20 kg
  assert.equal(readSheetDelivery({ product: "rice", qty: "1", weight: "20", unit: "kg" }, [], cups).reason, "unitMismatch"); // no sizes: still refused
  const m = readIngredientMap("alias,ingredient\nkibble,Kibble\n");
  assert.equal(readDeliveryLine("kibble 20 kg 2 @450 = 900", 900, m, cups).quantity, 400);
});

test("purchase sizes that disagree, or name no weight, give no conversion", () => {
  assert.deepEqual(purchaseSizeConversions([{ unit: "20KG", base_units_per: "200" }, { unit: "10KG", base_units_per: "50" }]), {});
  assert.deepEqual(purchaseSizeConversions([{ unit: "Dozen", base_units_per: "12" }]), {});
  assert.deepEqual(purchaseSizeConversions([{ unit: "Kg", base_units_per: "1000" }]).weight, ["weight", 1]);
});

test("an 'Each' purchase size lets a sheet count in each read an ingredient counted in portions (made-up figures)", () => {
  const conv = purchaseSizeConversions([{ unit: "Dozen Eggs", base_units_per: "12" }, { unit: "Each", base_units_per: "1" }]);
  assert.deepEqual(conv.counts, { ea: 1 });
  const held2 = new Map([["egg", { id: "i-egg", unit: "portion", conv }], ["plain", { id: "i-p", unit: "portion" }]]);
  assert.equal(readSheetDelivery({ product: "egg", qty: "30", unit: "ea" }, [], held2).quantity, 30);
  assert.equal(readSheetDelivery({ product: "plain", qty: "30", unit: "ea" }, [], held2).reason, "unitMismatch"); // no Each size: still refused
  const two = purchaseSizeConversions([{ unit: "Each", base_units_per: "1" }, { unit: "pc", base_units_per: "2" }]);
  assert.equal(two.counts, undefined); // two sizes for the same word that disagree
});
