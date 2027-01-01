// #bphfl t3 (Lutan, 2026-12-14: "I don't think we should allow deletion from a receipt, the bill should be voided").
// A GUARD: fails if app code can delete a bill, a bill line, or a bill/visit receipt. Runs in `npm test` (gates + CI).
// It reads source, so it cannot see the live database's delete policy (0529 attachments_delete_perm still lets a card
// holder delete at the SQL level; that is recorded in docs/decisions/2026-12-15-receipt-void-rules.md, not closed here).
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const files = [];
(function walk(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx|mjs)$/.test(n) && !/\.test\./.test(n)) files.push(p);
  }
})("src");

// Statements: from "<table>" ... .delete( within ~400 characters.
const deleteOn = (src, table) => [...src.matchAll(new RegExp(`from\\(\\s*["'\`]${table}["'\`]\\s*\\)[\\s\\S]{0,400}?\\.delete\\(`, "g"))];

test("no code deletes a bill or a bill line", () => {
  const bad = files.filter((f) => {
    const s = readFileSync(f, "utf8");
    return deleteOn(s, "bills").length || deleteOn(s, "bill_lines").length;
  });
  assert.deepEqual(bad, [], "a wrong bill is voided (voided_at), never deleted");
});

test("attachment deletes never touch a bill or visit receipt", () => {
  // A delete on attachments must name what it removes: a non-receipt owner, or a visit's document purposes (report, prescription, procedure: 0681). One that names
  // a receipt owner, or names nothing, fails. (A receipt owner: bill, bill_inbox, stock_receipt, stock_delivery, or a visit's bill purpose.)
  const receiptOwner = /owner_type["'`]?,?\s*["'`](bill|bill_inbox|stock_receipt|stock_delivery)["'`]/;
  const named = /owner_type["'`]?,?\s*["'`](maintenance|project|event|blood_test|procedure|resident|group_origin)["'`]|purpose["'`]?,?\s*["'`]report["'`]|\.in\("purpose", \["report", "prescription", "procedure"\]\)|owner_type\s*:\s*["'`](maintenance|project|event|blood_test|procedure|resident|group_origin)/;
  // Reviewed exceptions, each with its reason. A new one needs a reason and a person's say-so.
  const known = {
    "src/app/api/events/[id]/photos/route.ts": "rolls back the upload it just made for a fundraising event photo; not a receipt",
  };
  const bad = [];
  for (const f of files) {
    if (known[f.replaceAll("\\", "/")]) continue;
    const s = readFileSync(f, "utf8");
    for (const m of deleteOn(s, "attachments")) {
      const w = s.slice(Math.max(0, m.index - 700), m.index + m[0].length + 300);
      if (receiptOwner.test(w) || !named.test(w)) bad.push(f.replaceAll("\\", "/"));
    }
  }
  assert.deepEqual(bad, [], "attachment delete not clearly a non-receipt: a receipt must never be deleted");
});

test("no RPC is named for deleting a bill or receipt", () => {
  const bad = files.filter((f) => /rpc\(\s*["'`][a-z_]*(delete|remove)[a-z_]*(bill|receipt|invoice)[a-z_]*["'`]/.test(readFileSync(f, "utf8")));
  assert.deepEqual(bad, []);
});
