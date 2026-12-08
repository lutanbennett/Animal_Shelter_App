import { test } from "node:test";
import assert from "node:assert/strict";
import { classify, compare, thaiColumns } from "./check-two-languages.mjs";

const kinds = (src, path = "src/a.tsx") => classify(path, src).map((h) => h.kind);

test("a binary choice is code, a Thai input is a form, a comment or test is incidental", () => {
  assert.deepEqual(kinds('const n = locale === "th" ? a : b;'), ["code"]);
  assert.deepEqual(kinds('<input name="nameTh" lang="th" />'), ["form"]);
  assert.deepEqual(kinds('<input\n  id="x"\n  lang="th"\n/>'), ["form"]);
  assert.deepEqual(kinds('<span lang="th">{x}</span>'), ["code"]);
  assert.deepEqual(kinds("// reads name_th"), ["incidental"]);
  assert.deepEqual(kinds('x("th")', "src/a.test.mjs"), ["incidental"]);
});

test("only a rise or a new column fails", () => {
  const base = { columns: ["a.name_th"], files: { "src/a.ts": 2 } };
  assert.deepEqual(compare(base, { columns: ["a.name_th"], files: { "src/a.ts": 1 } }), []);
  assert.equal(compare(base, { columns: ["a.name_th", "b.name_th"], files: { "src/a.ts": 3, "src/b.ts": 1 } }).length, 3);
});

test("every column of a multi-add is seen, and a table rename carries them", () => {
  const sql = `create table vets (id int, name_th text);
alter table s add column if not exists a_th text,
 add column b_th text;
alter table vets rename to clinics;`;
  assert.deepEqual(thaiColumns([{ sql }]).sort(), ["clinics.name_th", "s.a_th", "s.b_th"]);
});
