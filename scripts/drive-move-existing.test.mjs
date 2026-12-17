import test from "node:test";
import assert from "node:assert/strict";
import { FOLDER_MOVES, describeAttachment, isAlreadyNamed, planMoves } from "./lib/drive-move-existing.mjs";

/** "a/b/file.jpg" paths -> the node map planMoves() takes. A path ending "/" is an empty folder. The id is the path. */
function tree(...paths) {
  const nodes = new Map([["root", { id: "root", name: "", parent: null, folder: true }]]);
  for (const p of paths) {
    const parts = p.split("/").filter(Boolean);
    parts.forEach((name, i) => {
      const id = parts.slice(0, i + 1).join("/");
      const folder = i < parts.length - 1 || p.endsWith("/");
      nodes.set(id, { id, name, parent: i ? parts.slice(0, i).join("/") : "root", folder, created: "2026" });
    });
  }
  return nodes;
}
const plan = (nodes, records = [], referenced = new Set()) => planMoves({ nodes, rootId: "root", records, referenced });
const moves = (p) => p.ops.filter((o) => o.op === "move").map((o) => `${o.fromPath} -> ${o.toPath}`);
const bins = (p) => p.ops.filter((o) => o.op === "bin").map((o) => o.path);
const rec = (driveId, extra) => ({ driveId, dest: null, skip: null, precision: "day", rows: [{ table: "attachments", id: "r1", fileName: "old.jpg" }], ...extra });

test("every old folder has a destination", () => {
  assert.equal(FOLDER_MOVES.length, 12);
});

test("an old folder moves whole when nothing is at the new place", () => {
  const p = plan(tree("Memes/a.jpg"));
  assert.deepEqual(moves(p), ["Memes -> Website/Memes"]);
  assert.deepEqual(bins(p), []);
});

test("an old folder merges into one the app already made, and is binned once empty", () => {
  const p = plan(tree("Bills/2026/10/a.jpg", "Finances/Bills/2026/b.jpg"));
  assert.deepEqual(moves(p), ["Bills/2026/10 -> Finances/Bills/2026/10"]);
  assert.deepEqual(bins(p), ["Bills/2026", "Bills"]);
});

test("Receipts loses its level and the labels leave Medications", () => {
  const p = plan(tree("Admin/Donations/Receipts/2026/r.pdf", "Medications/Labels/l.jpg"));
  assert.deepEqual(moves(p), ["Admin/Donations/Receipts -> Finances/Donations", "Medications/Labels -> Admin/Labels"]);
  assert.deepEqual(bins(p).sort(), ["Admin/Donations", "Medications"]);
});

test("a photo is renamed and moved to its year in one step, and the row follows", () => {
  const f = "Residents/Dog (R-1)/Photos/Shelter/2610/IMG.JPG";
  const p = plan(tree(f), [rec(f, { type: "Shelter photo", date: "2026-10-04", dest: { kind: "photos" } })]);
  assert.deepEqual(moves(p), [`${f} -> Residents/Dog (R-1)/Photos/Shelter/2026/261004 - Shelter photo - IMG.jpg`]);
  assert.deepEqual(p.ops.find((o) => o.op === "db").set, { file_name: "261004 - Shelter photo - IMG.jpg" });
  assert.deepEqual(bins(p), ["Residents/Dog (R-1)/Photos/Shelter/2610"]);
});

test("a blood test and a procedure go to Medical/<year>/<MMDD>, also for a deceased resident", () => {
  const b = "Residents/Deceased/Dog (R-1)/Blood Tests/20261004/lab.pdf";
  const x = "Residents/Deceased/Dog (R-1)/Procedures/X-ray 20261004/x.jpg";
  const p = plan(tree(b, x), [
    rec(b, { type: "CBC", date: "2026-10-04", dest: { kind: "medical" } }),
    rec(x, { type: "X-ray", date: "2026-10-04", dest: { kind: "medical" }, rows: [{ table: "attachments", id: "r2", fileName: "x.jpg", trackSubFolder: true }] }),
  ]);
  assert.equal(moves(p)[0], `${b} -> Residents/Deceased/Dog (R-1)/Medical/2026/1004/261004 - CBC - lab.pdf`);
  assert.equal(p.ops.filter((o) => o.op === "db")[1].set.sub_folder, "Medical/2026/1004");
  assert.equal(bins(p).length, 4);
  assert.deepEqual(p.deceased, ["Residents/Deceased/Dog (R-1)"]);
});

test("a second run over the result does nothing", () => {
  const f = "Residents/Dog (R-1)/Photos/Shelter/2026/261004 - Shelter photo - IMG.jpg";
  const rows = [{ table: "attachments", id: "r1", fileName: "261004 - Shelter photo - IMG.jpg" }];
  const p = plan(tree(f, "Website/Memes/a.jpg"), [rec(f, { type: "Shelter photo", date: "2026-10-04", dest: { kind: "photos" }, rows })]);
  assert.deepEqual(p.ops, []);
});

test("a row left behind by a failed run catches up with Drive", () => {
  const f = "Projects/P/260101 - Project - a.jpg";
  const p = plan(tree(f), [rec(f, { type: "Project", date: "2026-01-01" })]);
  assert.deepEqual(p.ops.map((o) => o.op), ["db"]);
});

test("no date, or a Buddhist year, is left alone and counted", () => {
  const a = "Residents/D (R-1)/Photos/Shelter/6910/a.jpg";
  const b = "Residents/D (R-1)/Photos/Shelter/2610/b.jpg";
  const p = plan(tree(a, b, "Website/x.png"), [
    rec(a, { type: "Shelter photo", date: "2569-10-04", dest: { kind: "photos" } }),
    rec(b, { type: "Shelter photo", date: null, skip: "the record has no date" }),
  ]);
  assert.deepEqual(p.ops, []);
  assert.equal([...p.skipped.values()].reduce((x, y) => x + y, 0), 3);
});

test("two files that would take one name do not collide", () => {
  const a = "Projects/P/a/x.jpg";
  const p = plan(tree(a, "Projects/P/a/260101 - Project - x.jpg"), [rec(a, { type: "Project", date: "2026-01-01" })]);
  assert.equal(p.ops[0].name, "260101 - Project - x (2).jpg");
});

test("maintenance jobs lose the status level", () => {
  const base = "Projects/Shelter Projects/Enclosure Maintenance/Z/E";
  const p = plan(tree(`${base}/Completed/M-1 job/a.jpg`));
  assert.deepEqual(moves(p), [`${base}/Completed/M-1 job -> ${base}/M-1 job`]);
  assert.deepEqual(bins(p), [`${base}/Completed`]);
});

test("a folder a row points at is never binned", () => {
  const p = plan(tree("Bills/2026/a.jpg", "Finances/Bills/"), [], new Set(["Bills"]));
  assert.deepEqual(bins(p), []);
});

test("an already named file is recognised", () => {
  assert.ok(isAlreadyNamed("261004 - x.jpg") && isAlreadyNamed("Undated - Bill.pdf"));
  assert.ok(!isAlreadyNamed("IMG_2026.jpg"));
});

test("the default purpose does not make a file a bill", () => {
  const type = (a) => describeAttachment({ purpose: "bill", ...a }, "2026-01-02").type;
  assert.equal(type({ owner_type: "resident", sub_folder: "Shelter", date_taken: "2026-01-01" }), "Shelter photo");
  assert.equal(type({ owner_type: "blood_test", bt_type: "CBC" }), "CBC");
  assert.equal(type({ owner_type: "procedure", p_type: "X-ray" }), "X-ray");
  assert.equal(type({ owner_type: "bill" }), "Bill");
  assert.equal(type({ owner_type: "clinic_visit" }), "Bill");
  assert.equal(type({ owner_type: "clinic_visit", purpose: "report" }), "Doctor report");
  assert.equal(type({ owner_type: "bill", purpose: "payment_slip" }), "Payment slip");
});
