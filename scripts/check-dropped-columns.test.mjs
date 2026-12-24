// No query in src/ may name a column a migration has dropped.
//
// CR-47, 2026-12-23: 0600 dropped residents.colour_th while /residents/[id] and /residents/[id]/edit still named it
// in a string select list. typecheck, lint, the unit tests and the build were all green, and both pages failed on
// their first read. A column list is a string and nothing looked inside it; this test does, with no database:
// it reads every `alter table … drop column` in supabase/migrations/ (in order, minus any column a later file adds
// back) and fails when a `.from("<that table>")` chain in src/ still names one.
//
// What it cannot see: a column a VIEW stopped exposing, a column removed by drop-and-recreate of a table, and SQL
// built at run time. scripts/check-query-columns.mjs covers the first two by asking a live database.
// docs/decisions/2026-12-23-string-column-lists-are-unchecked.md
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scanQueryColumns } from "./lib/query-columns.mjs";

/** "table.column" for every column the migration files drop and never add back. */
export function droppedColumns(files) {
  const dropped = new Map(); // "table.column" -> file that dropped it
  for (const { name, sql } of files) {
    const text = sql.replace(/^\s*--.*$/gm, "");
    for (const m of text.matchAll(/alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(?:public\.)?"?(\w+)"?\s+([^;]*);/gi)) {
      const table = m[1].toLowerCase();
      // clause order matters inside one statement, so walk the clauses as written
      for (const c of m[2].matchAll(/(drop|add)\s+column\s+(?:if\s+(?:not\s+)?exists\s+)?"?(\w+)"?|rename\s+(?:column\s+)?"?(\w+)"?\s+to\s+"?(\w+)"?/gi)) {
        if (c[1]?.toLowerCase() === "drop") dropped.set(`${table}.${c[2].toLowerCase()}`, name);
        else if (c[1]) dropped.delete(`${table}.${c[2].toLowerCase()}`);
        else if (c[3] && c[3].toLowerCase() !== "to") { dropped.set(`${table}.${c[3].toLowerCase()}`, name); dropped.delete(`${table}.${c[4].toLowerCase()}`); }
      }
    }
    // a table created (again) after a drop starts clean
    for (const m of text.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?"?(\w+)"?/gi)) {
      for (const k of [...dropped.keys()]) if (k.startsWith(m[1].toLowerCase() + ".") && dropped.get(k) !== name) dropped.delete(k);
    }
  }
  return dropped;
}

test("droppedColumns: a drop is remembered, an add-back forgets it, a rename drops the old name", () => {
  const d = droppedColumns([
    { name: "1.sql", sql: "alter table public.residents drop column if exists breed_th, drop column if exists colour_th;\n-- alter table x drop column commented;" },
    { name: "2.sql", sql: "alter table residents add column if not exists breed_th text;\nalter table zones rename column old_name to new_name;" },
  ]);
  assert.deepEqual([...d.keys()].sort(), ["residents.colour_th", "zones.old_name"]);
});

test("no query in src/ names a column a migration dropped", () => {
  const root = process.cwd();
  const dir = join(root, "supabase/migrations");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().map((name) => ({ name, sql: readFileSync(join(dir, name), "utf8") }));
  const dropped = droppedColumns(files);
  assert.ok(dropped.has("residents.colour_th"), "the reader lost 0600's drop of residents.colour_th, so it is reading nothing");
  const { uses, lists } = scanQueryColumns(root);
  assert.ok(lists > 500, `only ${lists} select lists were read from src/, so the scan is broken, not clean`);
  const hits = uses.filter((u) => dropped.has(`${u.table}.${u.column}`)).map((u) => `${u.where}: ${u.table}.${u.column} (${u.kind}) was dropped by ${dropped.get(`${u.table}.${u.column}`)}`);
  assert.deepEqual(hits, [], "a query names a dropped column; the read will fail with 42703 and the page will not load");
});

// 2026-12-24: 0.59.2 shipped two lists ending in ", " (Medical, Diets and a resident's Edit page). PostgREST answers
// "failed to parse select parameter" and returns nothing, though every column named exists.
test("scanQueryColumns: a stray comma is malformed wherever it sits; blank lists and empty embeds are not", () => {
  const root = mkdtempSync(join(tmpdir(), "query-columns-"));
  try {
    mkdirSync(join(root, "src"));
    writeFileSync(join(root, "src/a.ts"), [
      'db.from("t").select("a, b, ");',
      'db.from("t").select("a,, b");',
      'db.from("t").select("a, rel(b, )");',
      'db.rpc("f").select("a, ");',
      'db.from("t").select("a, b, rel(c, d)");',
      'db.from("t").select("a, rel()");',
      'db.from("t").select("");',
    ].join("\n"));
    assert.deepEqual(scanQueryColumns(root).malformed, ["src/a.ts:1", "src/a.ts:2", "src/a.ts:3", "src/a.ts:4"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("no select list in src/ has a stray comma", () => {
  assert.deepEqual(scanQueryColumns(process.cwd()).malformed, [], "PostgREST refuses the whole read: remove the empty item");
});
