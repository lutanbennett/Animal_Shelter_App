// What the mirror tells the app about files gone from Drive that it still holds (#drvid t5, table drive_mirror_gone).
// The pure half of the upload in drive-mirror.mjs, so it can be tested without a disk or a database.

/**
 * One row per gone file of a shelter, from the mirror's state.json. State, not gone.log: a file restored from Drive's
 * bin keeps its id and its entry is rewritten without `gone`, so the list stays true. An entry with no base (from before
 * #mrmlt) is the fallback shelter's; the platform's own files belong to no shelter and are left out.
 */
export function goneRows(state, shelterIds, reportedAt, fallback = "lanna") {
  const rows = [];
  for (const [id, s] of Object.entries(state)) {
    const shelter_id = shelterIds.get(s.base ?? fallback);
    if (!s.gone || !shelter_id) continue;
    rows.push({ shelter_id, gone_drive_id: id, path: s.path, gone_at: s.gone, reported_at: reportedAt });
  }
  return rows;
}

/**
 * Replace the table's rows with `rows`: upsert them all, then delete whatever this run did not report. `send(method,
 * query, body)` is one PostgREST request that throws on failure, so a failed upsert never reaches the delete.
 */
export async function replaceGone(rows, reportedAt, send, size = 500) {
  for (let i = 0; i < rows.length; i += size) await send("POST", "?on_conflict=shelter_id,gone_drive_id", rows.slice(i, i + size));
  await send("DELETE", `?reported_at=lt.${encodeURIComponent(reportedAt)}`);
}
