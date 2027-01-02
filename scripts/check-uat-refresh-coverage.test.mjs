// The UAT refresh's table plan (worker/uat-refresh-plan.mjs) against the schema the migrations build (#uatrf t7).
// docs/decisions/2026-12-14-uat-refresh-schema.md owed this: "every public base table is either in the copy list or in an
// explicit not-copied list, and every column named in a scrub rule exists". Runs in `npm test` on every pull request with no
// database, so a migration that adds a table nobody listed fails CI here, before a run on production refuses for the same reason.
//
// THE FIX WHEN THIS FAILS: add the new table to COPY_TABLES (after its parents, with its key, its login columns and, if it holds
// an email, a phone or free text about a person, its scrub) or to NOT_COPIED with the reason, in the same pull request.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { catalogFromMigrations } from "./lib/schema-from-migrations.mjs";
import { COPY_TABLES, NOT_COPIED } from "../worker/uat-refresh-plan.mjs";
import { coverageProblems } from "../worker/uat-refresh.mjs";
import { constraintProblems } from "./lib/uat-refresh-constraints.mjs";

const DIR = "supabase/migrations";
const files = readdirSync(DIR).filter((n) => /^\d{4}_.+\.sql$/.test(n)).map((name) => ({ name, sql: readFileSync(`${DIR}/${name}`, "utf8") }));
const raw = catalogFromMigrations(files);
const bare = (q) => q.replace(/^(public|private)\./, "");
const catalog = { tables: [...raw.keys()].map(bare), columns: new Map([...raw].map(([n, t]) => [bare(n), new Set(t.columns.keys())])) };
// schema_migrations is made by scripts/apply-migrations.mjs, not by a migration file.
catalog.tables.push("schema_migrations");
catalog.columns.set("schema_migrations", new Set(["filename"]));
const position = new Map(COPY_TABLES.map((e, i) => [e.table, i]));

test("the reader found the schema (a parser that read nothing would pass every check below)", () => {
  assert.ok(raw.size > 140, `only ${raw.size} tables read from the migrations`);
  assert.ok(raw.get("public.contacts")?.columns.has("email"));
  assert.ok(raw.has("public.clinic_visits"), "0172's dynamic rename was not applied");
});

test("every table is copied or not copied, and every key, login and scrub column exists", () => {
  assert.deepEqual(coverageProblems(catalog), []);
});

test("no table is both copied and not copied, and none is listed twice", () => {
  const names = COPY_TABLES.map((e) => e.table);
  assert.equal(new Set(names).size, names.length);
  for (const n of names) assert.ok(!(n in NOT_COPIED), `${n} is in both lists`);
});

test("the copy order puts every parent before its children", () => {
  const late = [];
  for (const [name, t] of raw) {
    const i = position.get(bare(name));
    if (i === undefined) continue;
    for (const fk of t.fks) {
      const p = position.get(bare(fk.parent));
      if (p !== undefined && fk.parent !== name && p > i) late.push(`${bare(name)}.${fk.columns.join("+")} -> ${bare(fk.parent)}`);
    }
  }
  assert.deepEqual(late, []);
});

test("every column of a copied table that names a production login has a rule", () => {
  const missing = [];
  for (const [name, t] of raw) {
    const e = COPY_TABLES.find((x) => x.table === bare(name));
    if (!e) continue;
    for (const fk of t.fks) if (fk.parent.startsWith("auth.") && !e.logins?.[fk.columns[0]]) missing.push(`${e.table}.${fk.columns[0]}`);
  }
  assert.deepEqual(missing, []);
});

test("a login column that cannot be empty is never emptied", () => {
  const wrong = [];
  for (const e of COPY_TABLES) {
    const t = raw.get(`public.${e.table}`);
    for (const [col, rule] of Object.entries(e.logins ?? {})) if (rule === "null" && t?.columns.get(col)?.notNull) wrong.push(`${e.table}.${col}`);
  }
  assert.deepEqual(wrong, []);
});

test("UAT's own rows that point at a shelter are re-pointed in the shelter swap, so none is left naming a deleted shelter", () => {
  const missing = [];
  for (const [t, n] of Object.entries(NOT_COPIED)) {
    for (const fk of raw.get(`public.${t}`)?.fks ?? []) if (fk.parent === "public.shelters" && !(n.repoint ?? []).includes(fk.columns[0])) missing.push(`${t}.${fk.columns[0]}`);
  }
  assert.deepEqual(missing, []);
});

test("no copied table points at a table that is not copied, except through a re-pointed swap", () => {
  const dangling = [];
  for (const e of COPY_TABLES) {
    for (const fk of raw.get(`public.${e.table}`)?.fks ?? []) if (fk.parent.startsWith("public.") && bare(fk.parent) in NOT_COPIED) dangling.push(`${e.table}.${fk.columns[0]} -> ${bare(fk.parent)}`);
  }
  assert.deepEqual(dangling, []);
});

// #uatrf t13: a CHECK constraint that names a column the copy empties. Read from the constraints themselves, not from NOT NULL.
// Each acknowledgement says why the emptied row still passes; the test fails on one that stops being true to the schema.
const SAFE_ARCHIVE = "archived_by is empty only inside `archived_at is not null or (...)`: a set archived_at satisfies the first branch, an unset one means the copied archived_by was null already";
const ACKNOWLEDGED = {
  "contacts.contacts_archive_fields_consistent": SAFE_ARCHIVE,
  "immunization_records.immunization_records_archive_fields_consistent": SAFE_ARCHIVE,
  "clinic_visits.vet_appointments_archive_fields_consistent": SAFE_ARCHIVE,
  "procedures.procedures_archive_fields_consistent": SAFE_ARCHIVE,
  "prescriptions.prescriptions_archive_fields_consistent": SAFE_ARCHIVE,
  "weight.weight_archive_fields_consistent": SAFE_ARCHIVE,
  "bills.bills_void_has_reason": "the void branch needs voided_at and void_reason and does not require voided_by; the unvoided branch needs it null, which emptying keeps",
  "bill_remittances.bill_remittances_undo_has_reason": "the undone branch needs undone_at and undo_reason and does not require undone_by; the standing branch needs it null, which emptying keeps",
};

test("no CHECK constraint is broken by a column the copy empties", () => {
  assert.deepEqual(constraintProblems(raw, COPY_TABLES, ACKNOWLEDGED), []);
});

test("the constraint check catches the two tables that broke, and passes them once fixed", () => {
  const submissions = raw.get("public.adoption_update_submissions");
  const orders = raw.get("public.merch_orders");
  assert.ok(submissions.checks.length && orders.checks.length, "the reader found no CHECK constraints");
  const broken = [
    { table: "adoption_update_submissions", logins: { reviewed_by: "null" } },
    { table: "merch_orders", logins: { paid_by: "null" } },
  ];
  assert.equal(constraintProblems(raw, broken, {}).length, 2);
  const fixed = COPY_TABLES.filter((e) => e.table === "adoption_update_submissions" || e.table === "merch_orders");
  assert.deepEqual(constraintProblems(raw, fixed, {}), []);
});

test("every column holding a Drive file or folder id on a copied table is blanked, and the not-null ones say so (#uatrf t4)", () => {
  // Left alone on purpose, each with its reason: shelters.drive_root_folder_id (the shelter swap would blank UAT's own root folder),
  // drive_file_sizes.drive_file_id (a key: blanking it collides rows), lab_report_reads.attached_drive_file_id is listed.
  const exempt = new Set(["shelters.drive_root_folder_id", "drive_file_sizes.drive_file_id", "desexing_drive_signups.drive_id", "desexing_drives.drive_date",
    "donation_receipts.drive_saved_at", "project_photos.project_folder_id", "project_folders.parent_folder_id", "fundraising_events.project_folder_id", "video_uploads.project_folder_id"]);
  const problems = [];
  for (const e of COPY_TABLES) {
    const cols = raw.get(`public.${e.table}`)?.columns;
    if (!cols) continue;
    for (const [c, info] of cols) {
      if (!/drive.*(file|folder)?_?id|^drive_file_id$|file_drive_id|folder_id/i.test(c) || exempt.has(`${e.table}.${c}`) || /_at$|_date$/.test(c)) continue;
      if (!(e.driveIds ?? []).includes(c)) problems.push(`${e.table}.${c} holds a Drive id and is not in driveIds`);
      else if (info.notNull !== (e.driveNotNull ?? []).includes(c)) problems.push(`${e.table}.${c}: driveNotNull disagrees with the column (notNull=${info.notNull})`);
    }
  }
  assert.deepEqual(problems, []);
});
