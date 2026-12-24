// Judges the shared-tables registry against a catalogue. Pure, so it is unit tested.
// rows: [{name, scoped}], reg: {table: reason}.
// judgeByMigrations (production): a registry table that is missing is "waiting for release" when the migration that
// creates it is not in schema_migrations yet (merged, not released). Missing with its migration applied still fails.
// creators: {table: migration filename} read from the migration files; applied: Set of applied filenames.
export function creatorsFromSql(files) {
  const out = {};
  for (const [file, sql] of Object.entries(files)) {
    for (const m of sql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?"?([a-z_][a-z0-9_]*)"?/gi)) out[m[1]] ??= file;
  }
  return out;
}

export function judge({ rows, reg, judgeByMigrations = false, creators = {}, applied = new Set() }) {
  const unscoped = rows.filter((r) => !r.scoped).map((r) => r.name);
  const bad = [];
  const waiting = [];
  for (const t of unscoped) if (!reg[t]) bad.push(`UNRECORDED  ${t}: no shelter_id and not in the registry`);
  for (const [t, why] of Object.entries(reg)) {
    const row = rows.find((r) => r.name === t);
    if (!row) {
      const file = creators[t];
      if (judgeByMigrations && file && !applied.has(file)) waiting.push(`WAITING FOR RELEASE  ${t}: ${file} is not applied here yet`);
      else bad.push(`STALE  ${t}: no such table; delete its record`);
    } else if (row.scoped) bad.push(`STALE  ${t}: now has shelter_id; delete its record`);
    if (!why || why.length < 10) bad.push(`NO REASON  ${t}`);
  }
  return { unscoped, bad, waiting };
}
