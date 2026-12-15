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

/** Does a check expression name this column as a whole word? */
export const mentions = (expr, col) => new RegExp(String.raw`(?<![\w.])${col}(?![\w])`, "i").test(expr);

/** A fresh catalogue: Map table -> { columns: Map name -> { notNull }, fks: [{ columns, parent, onDelete }], pk: [cols], checks: [{ name, expr }] }. */
export function emptyCatalog() {
  return new Map();
}

/** Every `check ( ... )` in a column or constraint definition, with the parentheses balanced. name is the `constraint <name>` before it, if any. */
function checksIn(def) {
  const out = [];
  const re = new RegExp(String.raw`(?:\bconstraint\s+(${NAME})\s+)?\bcheck\s*\(`, "gi");
  for (let m; (m = re.exec(def)); ) {
    let depth = 1, i = re.lastIndex;
    while (i < def.length && depth > 0) { if (def[i] === "(") depth++; else if (def[i] === ")") depth--; i++; }
    out.push({ name: m[1] ? unq(m[1]) : null, expr: def.slice(re.lastIndex, i - 1).trim().toLowerCase() });
    re.lastIndex = i;
  }
  return out;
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
  t.checks.push(...checksIn(rest));
}

function addConstraint(t, def) {
  t.checks.push(...checksIn(def));
  const pk = def.match(/\bprimary key\s*\(([^)]*)\)/i);
  if (pk) t.pk = pk[1].split(",").map(unq);
  const fk = def.match(/\bforeign key\s*\(([^)]*)\)/i);
  if (fk) {
    const ref = fkFrom(def);
    if (ref) t.fks.push({ columns: fk[1].split(",").map(unq), ...ref });
  }
}

// The file as statements, in order, with the bodies of DO blocks unwrapped in place (DDL in a DO block runs; DDL in a function
// body does not until called, so function bodies stay blanked), and each `foreach t in array array['a', ...] loop ...
// execute format('alter table public.%I <action>', t)` loop written out as one plain alter per table (the tenancy migrations,
// 0383-0403, added shelter_id that way). A statement is cut to its first create/alter/drop table, so `if not exists (...) then
// alter table ...` inside a DO block is read as the alter.
function statementsOf(sql) {
  const kept = sqlCodeOnly(sql, { dollarBodies: "keep", strings: "keep" });
  const blanked = sqlCodeOnly(sql, { dollarBodies: "keep" });
  let out = "";
  let i = 0;
  const DOLLAR = /\$([A-Za-z_]\w*)?\$/g;
  while (i < blanked.length) {
    DOLLAR.lastIndex = i;
    const open = DOLLAR.exec(blanked);
    if (!open) { out += blanked.slice(i); break; }
    const close = blanked.indexOf(open[0], open.index + open[0].length);
    if (close < 0) { out += blanked.slice(i); break; }
    const before = blanked.slice(i, open.index);
    const isDo = /\bdo\s*$/i.test(before);
    const bodyKept = kept.slice(open.index + open[0].length, close);
    const body = blanked.slice(open.index + open[0].length, close);
    out += before + (isDo ? ";" + body + loopsWrittenOut(bodyKept) + ";" : "");
    i = close + open[0].length;
  }
  return out.split(";").map((raw) => raw.replace(/\s+/g, " ").trim().replace(/^.*?\b(?=(?:create (?:unlogged )?table|alter table|drop table)\b)/i, "")).filter(Boolean);
}

function loopsWrittenOut(body) {
  const out = [];
  for (const m of body.matchAll(/foreach\s+(\w+)\s+in\s+array\s+array\s*\[([^\]]*)\]\s*loop([\s\S]*?)end\s+loop/gi)) {
    const names = [...m[2].matchAll(/'([a-z_][a-z0-9_]*)'/g)].map((x) => x[1]);
    for (const e of m[3].matchAll(new RegExp(String.raw`execute\s+format\(\s*'alter table (?:public\.)?%I ((?:add|drop) column [^']*)'\s*,\s*${m[1]}\s*\)`, "gi")))
      for (const n of names) out.push(`;alter table public.${n} ${e[1]}`);
  }
  return out.join("");
}

/** Apply one migration file's statements to the catalogue, in order. Mutates and returns it. */
export function applyMigration(catalog, sql) {
  for (const s of statementsOf(sql)) {
    let m;
    if ((m = s.match(new RegExp(String.raw`^create (?:unlogged )?table (?:if not exists )?${QNAME}\s*\((.*)\)`, "i")))) {
      const name = qualify(m[1]);
      if (!/^(public|private)\./.test(name)) continue;
      if (catalog.has(name)) continue; // `if not exists` on a table that already exists does nothing
      const t = { columns: new Map(), fks: [], pk: [], checks: [] };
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
          t.checks = t.checks.filter((c) => !mentions(c.expr, col)); // Postgres drops a check that names a dropped column
        } else if ((a = action.match(new RegExp(String.raw`^alter (?:column )?(${NAME}) (set|drop) not null$`, "i")))) {
          const c = t.columns.get(unq(a[1]));
          if (c) c.notNull = a[2].toLowerCase() === "set";
        } else if ((a = action.match(new RegExp(String.raw`^drop constraint (?:if exists )?(${NAME})`, "i")))) {
          t.checks = t.checks.filter((c) => c.name !== unq(a[1]));
          // A dropped foreign key is not tracked by constraint name; a later `add constraint ... foreign key` re-adds it. The order
          // check only needs to know a reference CAN exist, so keeping a stale one errs towards a stricter order, never a looser one.
        }
      }
    }
  }
  return catalog;
}

// DDL a migration ran through `execute format(...)` in a loop, which no text reader can follow. Written out by hand, keyed by the
// migration's number, and applied right after that file. Only legacy files do this; a new migration writing DDL dynamically will
// show up as a table the coverage test cannot find, which is the right failure.
export const DYNAMIC_DDL = {
  // 0063_maintenance_teams_archived_users.sql: the single assignee column, dropped inside a DO block once teams replaced it.
  63: { dropColumns: [["maintenance", "assigned_user_id"]] },
  // 0172_clinics_and_doctors.sql, section 2: the vet -> clinic renames.
  172: {
    tables: [["vets", "clinics"], ["vet_doctors", "doctors"], ["vet_doctor_clinics", "doctor_clinics"], ["vet_appointments", "clinic_visits"]],
    columns: [
      ["clinic_visits", "vet_id", "clinic_id"], ["doctor_clinics", "vet_id", "clinic_id"], ["bulk_appointments", "vet_id", "clinic_id"],
      ["prescriptions", "vet_appointment_id", "clinic_visit_id"], ["procedures", "vet_appointment_id", "clinic_visit_id"],
      ["blood_tests", "vet_appointment_id", "clinic_visit_id"], ["weight", "vet_appointment_id", "clinic_visit_id"],
      ["site_content", "vet_visit_estimate", "clinic_visit_estimate"],
    ],
  },
};

function applyDynamic(catalog, d) {
  for (const [from, to] of d.tables ?? []) {
    const t = catalog.get(`public.${from}`);
    if (!t || catalog.has(`public.${to}`)) continue;
    catalog.delete(`public.${from}`);
    catalog.set(`public.${to}`, t);
    for (const other of catalog.values()) for (const fk of other.fks) if (fk.parent === `public.${from}`) fk.parent = `public.${to}`;
  }
  for (const [table, from, to] of d.columns ?? []) {
    const t = catalog.get(`public.${table}`);
    if (!t?.columns.has(from)) continue;
    t.columns.set(to, t.columns.get(from));
    t.columns.delete(from);
    for (const fk of t.fks) fk.columns = fk.columns.map((c) => (c === from ? to : c));
  }
  for (const [table, col] of d.dropColumns ?? []) {
    const t = catalog.get(`public.${table}`);
    if (!t) continue;
    t.columns.delete(col);
    t.fks = t.fks.filter((fk) => !fk.columns.includes(col));
  }
}

/** Every migration in order -> catalogue. `files` is [{ name, sql }], sorted by name here. */
export function catalogFromMigrations(files) {
  const catalog = emptyCatalog();
  for (const f of [...files].sort((a, b) => a.name.localeCompare(b.name))) {
    applyMigration(catalog, f.sql);
    const d = DYNAMIC_DDL[Number(f.name.slice(0, 4))];
    if (d) applyDynamic(catalog, d);
  }
  // Foreign keys that point at a table no longer present (dropped later) are dropped from the answer.
  for (const t of catalog.values()) t.fks = t.fks.filter((fk) => fk.parent.startsWith("auth.") || catalog.has(fk.parent));
  return catalog;
}
