// #trnam t2: every kind of record whose prose is queued on Management -> Translations has a name, a link
// and a card rule for that link. Read from the migrations, so a new kind fails here until it has all three.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { RECORD_ACCESS, recordLink } from "./record-access.ts";

const dir = "supabase/migrations";
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
const sql = files.map((f) => readFileSync(`${dir}/${f}`, "utf8").replace(/--.*$/gm, ""));

// platform_content belongs to no shelter and has its own section, named from public_platform_content.
const kinds = new Set();
for (const s of sql) {
  for (const [, values] of s.matchAll(/insert into (?:public\.)?translatable_fields\s*\([^)]*\)\s*values([^;]*);/gi)) {
    for (const [, table] of values.matchAll(/\(\s*'(\w+)'\s*,/g)) kinds.add(table);
  }
}
kinds.delete("platform_content");

const view = sql.filter((s) => /create (or replace )?view private\.translation_queue\b/i.test(s)).at(-1);
const [labels, paths] = view.split(/end as record_label/i);

test("the migrations were read", () => {
  assert.ok(kinds.has("residents") && kinds.has("enclosures"), [...kinds].join(", "));
});

for (const kind of kinds) {
  test(`${kind} has a record name, a link and a card rule`, () => {
    assert.ok(labels.includes(`when '${kind}' then`), `no record_label for ${kind} in private.translation_queue`);
    assert.ok(paths.includes(`when '${kind}' then`), `no record_path for ${kind} in private.translation_queue`);
    assert.ok(RECORD_ACCESS[kind], `no RECORD_ACCESS entry for ${kind} (record-access.ts)`);
  });
}

test("no cards means no link", () => {
  for (const kind of kinds) assert.equal(recordLink(null, kind, "/x/1"), null, kind);
  assert.equal(recordLink({ isAdmin: true }, "enclosures", "/enclosures/1"), "/enclosures/1");
});
