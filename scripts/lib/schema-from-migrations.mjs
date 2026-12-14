// The public/private TABLE shape the migrations produce, read from the SQL text with no database (#uatrf t7).
//
// What it is for: the UAT refresh copies a constant list of tables (worker/uat-refresh-plan.mjs). A constant falls behind the
// schema silently, so scripts/check-uat-refresh-coverage.test.mjs replays every migration through this reader and asserts that
// every table is either copied or explicitly not copied, that every scrub column exists, and that the copy order puts parents
// before children. It runs on every pull request with no token, so a migration that adds a table nobody listed fails CI.
//
// What it reads, in file order: create table (columns, inline and table-level foreign keys, not null), alter table (add/drop/
// rename column, set/drop not null, add constraint foreign key, rename to), drop table. Comments, string contents and dollar-quoted
// bodies are blanked first (sql-code-only.mjs), so a table created inside a DO block is NOT seen: write DDL at top level, as the
// grants check already requires. Views are not tables and are ignored.
//
// Pure: text in, catalogue out.
import { sqlCodeOnly } from "./sql-code-only.mjs";

const NAME = String.raw`(?:"[^"]+"|[A-Za-z_][\w$]*)`;
const QNAME = String.raw`(${NAME}(?:\s*\.\s*${NAME})?)`;

const unq = (s) => s.trim().replace(/^"|"$/g, "").toLowerCase();
/** "public"."x" / x / private.x -> "public.x" (unqualified is public). */
export function qualify(raw) {
  const parts = raw.split(".").map(unq);
  return parts.length === 2 ? `${parts[0]}.${parts[1]}` : `public.${parts[0]}`;
}

/** Split on commas that are not inside parentheses. */
function topLevel(body) {
  const out = [];
  let depth = 0, cur = "";
  for (const ch of body) {
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    if (ch === "," && depth === 0) { out.push(cur.trim()); cur = ""; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

const ON_DELETE = /\bon delete (cascade|set null|set default|restrict|no action)\b/i;
const TABLE_CONSTRAINT = /^(constraint\s|primary key\b|foreign key\b|unique\b|check\b|exclude\b|like\b)/i;

function fkFrom(text) {
  const m = text.match(new RegExp(String.raw`\breferences\s+${QNAME}`, "i"));
  if (!m) return null;
  return { parent: qualify(m[1]), onDelete: (text.match(ON_DELETE)?.[1] ?? "no action").toLowerCase() };
}

/** A fresh catalogue: Map table -> { columns: Map name -> { notNull }, fks: [{ columns, parent, onDelete }], pk: [cols] }. */
export function emptyCatalog() {
  return new Map();
}

function addColumn(t, def) {
  const m = def.match(new RegExp(String.raw`^(?:column\s+)?(?:if not exists\s+)?(${NAME})\s+(.*)$`, "is"));
  if (!m) return;
  const col = unq(m[1]);
  const rest = m[2];
  t.columns.set(col, { notNull: /\bnot null\b|\bprimary key\b/i.test(rest), generated: /\bgenerated always as\s*\(/i.test(rest) });
  if (/\bprimary key\b/i.test(rest)) t.pk = [col];
  const fk = fkFrom(rest);
  if (fk) t.fks.push({ columns: [col], ...fk });
}

function addConstraint(t, def) {
  const pk = def.match(/\bprimary key\s*\(([^)]*)\)/i);
  if (pk) t.pk = pk[1].split(",").map(unq);
  const fk = def.match(/\bforeign key\s*\(([^)]*)\)/i);
  if (fk) {
    const ref = fkFrom(def);
    if (ref) t.fks.push({ columns: fk[1].split(",").map(unq), ...ref });
  }
}

/** Apply one migration file's statements to the catalogue, in order. Mutates and returns it. */
export function applyMigration(catalog, sql) {
  const code = sqlCodeOnly(sql);
  for (const raw of code.split(";")) {
    const s = raw.replace(/\s+/g, " ").trim();
    if (!s) continue;
    let m;
    if ((m = s.match(new RegExp(String.raw`^create (?:unlogged )?table (?:if not exists )?${QNAME}\s*\((.*)\)`, "i")))) {
      const name = qualify(m[1]);
      if (!/^(public|private)\./.test(name)) continue;
      if (catalog.has(name)) continue; // `if not exists` on a table that already exists does nothing
      const t = { columns: new Map(), fks: [], pk: [] };
      for (const part of topLevel(m[2])) {
        if (TABLE_CONSTRAINT.test(part)) addConstraint(t, part);
        else addColumn(t, part);
      }
      catalog.set(name, t);
    } else if ((m = s.match(new RegExp(String.raw`^drop table (?:if exists )?(.+?)(?: cascade| restrict)?$`, "i")))) {
      for (const n of m[1].split(",")) catalog.delete(qualify(n));
    } else if ((m = s.match(new RegExp(String.raw`^alter table (?:if exists )?(?:only )?${QNAME} (.*)$`, "i")))) {
      const name = qualify(m[1]);
      const t = catalog.get(name);
      if (!t) continue;
      const rename = m[2].match(new RegExp(String.raw`^rename to (${NAME})$`, "i"));
      if (rename) {
        catalog.delete(name);
        catalog.set(`${name.split(".")[0]}.${unq(rename[1])}`, t);
        continue;
      }
      const rcol = m[2].match(new RegExp(String.raw`^rename (?:column )?(${NAME}) to (${NAME})$`, "i"));
      if (rcol) {
        const from = unq(rcol[1]), to = unq(rcol[2]);
        if (t.columns.has(from)) { t.columns.set(to, t.columns.get(from)); t.columns.delete(from); }
        for (const fk of t.fks) fk.columns = fk.columns.map((c) => (c === from ? to : c));
        t.pk = t.pk.map((c) => (c === from ? to : c));
        continue;
      }
      for (const action of topLevel(m[2])) {
        let a;
        if ((a = action.match(/^add (constraint .*|primary key.*|foreign key.*)$/i))) addConstraint(t, a[1]);
        else if ((a = action.match(/^add (?!constraint\b)(.*)$/i))) addColumn(t, a[1]);
        else if ((a = action.match(new RegExp(String.raw`^drop (?:column )?(?:if exists )?(${NAME})(?: cascade| restrict)?$`, "i"))) && !/^drop constraint/i.test(action)) {
          const col = unq(a[1]);
          t.columns.delete(col);
          t.fks = t.fks.filter((fk) => !fk.columns.includes(col));
        } else if ((a = action.match(new RegExp(String.raw`^alter (?:column )?(${NAME}) (set|drop) not null$`, "i")))) {
          const c = t.columns.get(unq(a[1]));
          if (c) c.notNull = a[2].toLowerCase() === "set";
        } else if ((a = action.match(new RegExp(String.raw`^drop constraint (?:if exists )?(${NAME})`, "i")))) {
          // A dropped foreign key is not tracked by constraint name; a later `add constraint ... foreign key` re-adds it. The order
          // check only needs to know a reference CAN exist, so keeping a stale one errs towards a stricter order, never a looser one.
        }
      }
    }
  }
  return catalog;
}

/** Every migration in order -> catalogue. `files` is [{ name, sql }], sorted by name here. */
export function catalogFromMigrations(files) {
  const catalog = emptyCatalog();
  for (const f of [...files].sort((a, b) => a.name.localeCompare(b.name))) applyMigration(catalog, f.sql);
  // Foreign keys that point at a table no longer present (dropped later) are dropped from the answer.
  for (const t of catalog.values()) t.fks = t.fks.filter((fk) => fk.parent.startsWith("auth.") || catalog.has(fk.parent));
  return catalog;
}
