// What counts as a migration file, shared by apply-migrations.mjs (which
// applies them and reports --drift) and check-migration-numbers.mjs (which
// guards their numbering). One definition, so the two can never disagree
// about which files exist on origin/main or what "the highest" is.

import { createHash } from "node:crypto";

export const MIGRATIONS_DIR = "supabase/migrations";
export const MIGRATION_NAME = /^\d{4}_.+\.sql$/;

/**
 * `git ls-tree <ref> supabase/migrations/` output → Map of file name → blob id,
 * keeping only names apply-migrations would apply.
 */
export function parseLsTree(out) {
  const blobs = new Map();
  for (const line of out.split("\n").filter(Boolean)) {
    // "<mode> blob <sha>\t<path>"
    const [meta, path] = line.split("\t");
    const name = path.slice(MIGRATIONS_DIR.length + 1);
    if (MIGRATION_NAME.test(name)) blobs.set(name, meta.split(" ")[2]);
  }
  return blobs;
}

export const numberOf = (name) => Number(name.slice(0, 4));

/**
 * Numbers used by more than one migration file: Map of number -> sorted names.
 * A pure filename read, so it needs no network and no database.
 */
export function duplicateNumbers(names) {
  const by = new Map();
  for (const name of names) {
    if (!MIGRATION_NAME.test(name)) continue;
    const n = numberOf(name);
    by.set(n, [...(by.get(n) ?? []), name]);
  }
  for (const [n, list] of [...by]) if (list.length < 2) by.delete(n);
  for (const list of by.values()) list.sort();
  return by;
}

/**
 * Pairs of duplicate numbers that are already applied in more than one
 * database, so they cannot be renamed (schema_migrations records the filename).
 * Each is recorded with the reason; a duplicate NOT listed here fails the check.
 * Never add to this list for a new file: rename the new file instead.
 */
export const KNOWN_DUPLICATES = new Map([
  [191, { files: ["0191_donation_channels.sql", "0191_stock_receipts_update_policy.sql"], why: "both applied to dev and production under these names" }],
  [324, { files: ["0324_can_see_drive_file_lists_reels.sql", "0324_database_health.sql"], why: "PRs #1333 and #1334 were cut before either merged; both applied to dev and production" }],
]);

/**
 * Open PRs (`gh pr list --json number,headRefName,files`) that add a migration
 * with the same number as one of `freshNames`. `ownBranch` is skipped so a PR
 * never collides with itself. Returns [{ name, number, pr, other }].
 */
/**
 * Every migration number another open PR already adds, as number -> { pr, file }. The companion of
 * collisionsWithOpenPrs: that one answers "has somebody taken MY number", this one "which numbers are
 * taken at all", which is what "the next free number" has to mean. Without it the check was
 * unsatisfiable while another PR held the number after main's highest: the number itself failed as a
 * collision, and the next one failed as a gap (2026-11-12, PRs #1513 and #1515).
 */
export function numbersClaimedByOpenPrs(prs, ownBranch) {
  const claimed = new Map();
  for (const pr of prs ?? []) {
    if (ownBranch && pr.headRefName === ownBranch) continue;
    for (const f of pr.files ?? []) {
      const path = f.path ?? f;
      if (!path.startsWith(`${MIGRATIONS_DIR}/`)) continue;
      const file = path.slice(MIGRATIONS_DIR.length + 1);
      if (!MIGRATION_NAME.test(file)) continue;
      const n = numberOf(file);
      // Lowest PR number wins, so the answer does not depend on the order gh listed them.
      const held = claimed.get(n);
      if (!held || pr.number < held.pr) claimed.set(n, { pr: pr.number, file });
    }
  }
  return claimed;
}

export function collisionsWithOpenPrs(freshNames, prs, ownBranch) {
  const hits = [];
  for (const pr of prs) {
    if (ownBranch && pr.headRefName === ownBranch) continue;
    for (const f of pr.files ?? []) {
      const path = f.path ?? f;
      if (!path.startsWith(`${MIGRATIONS_DIR}/`)) continue;
      const other = path.slice(MIGRATIONS_DIR.length + 1);
      if (!MIGRATION_NAME.test(other)) continue;
      for (const name of freshNames)
        if (numberOf(name) === numberOf(other) && name !== other)
          hits.push({ name, number: numberOf(name), pr: pr.number, other });
    }
  }
  return hits;
}

/**
 * The checksum recorded in schema_migrations.checksum: sha256 of the file's SQL with line endings
 * normalised to LF, so a CRLF checkout and an LF one agree. Hex, 64 chars.
 */
export function migrationChecksum(sql) {
  return createHash("sha256").update(sql.replace(/\r\n/g, "\n")).digest("hex");
}

/**
 * Compare recorded checksums with the files' current SQL.
 * `rows` = [{ filename, checksum|null }], `sqlOf(name)` = current SQL or null when there is no file.
 * Returns { edited: [names whose recorded checksum differs], unrecorded: [names with a null checksum] }.
 * A null is never "edited"; a row with no file is the drift report's business, not this one's.
 */
export function checksumReport(rows, sqlOf) {
  const edited = [];
  const unrecorded = [];
  for (const { filename, checksum } of rows) {
    if (!checksum) { unrecorded.push(filename); continue; }
    const sql = sqlOf(filename);
    if (sql != null && migrationChecksum(sql) !== checksum) edited.push(filename);
  }
  return { edited, unrecorded };
}

/**
 * What --rerecord-checksum would do to ONE file. `rows` = [{ filename, checksum|null }] as applied,
 * `sql` = the file's current SQL or null. Returns { refuse: why } or { old, new }.
 */
export function planRerecord(rows, name, sql) {
  const row = rows.find((r) => r.filename === name);
  if (!row) return { refuse: "it is not recorded as applied in this database" };
  if (sql == null) return { refuse: "there is no file of that name on origin/main or in this checkout" };
  return { old: row.checksum, new: migrationChecksum(sql) };
}
