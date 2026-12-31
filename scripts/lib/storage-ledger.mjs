// The scripts' half of the storage ledger (drive_file_sizes, 0496; #stkjb t5). The app's half is src/lib/storage/file-sizes.ts,
// which a script cannot call: it takes the shelter and the service client from the web request. Same rules here: a row per file
// (not folder) with its size, added on upload and removed on trash or delete, and a failure to write it is warned about, never
// thrown, because a gauge must not be why an upload fails. Written with the Management API, the way the loaders already write,
// with the shelter named in the statement (no request header to forget, so no row with a null shelter).
// Drive files that are NOT in a shelter's storage (the platform's own folder, throwaway OCR copies) do not belong here.
import { projectRef } from "./env.mjs";

const lit = (v) => `'${String(v).replace(/'/g, "''")}'`;

/** One statement recording [{ id, size }] for a shelter. Also used inside a move's go-live transaction. "" for nothing to do. */
export function ledgerUpsertSql(shelterId, files) {
  const rows = files.filter((f) => f.id && Number.isFinite(f.size) && f.size >= 0);
  if (!rows.length) return "";
  if (!shelterId) throw new Error("The storage ledger needs the shelter the file belongs to.");
  return `insert into public.drive_file_sizes (drive_file_id, shelter_id, size_bytes) values
    ${rows.map((f) => `(${lit(f.id)}, ${lit(shelterId)}, ${Math.round(f.size)})`).join(",\n    ")}
    on conflict (drive_file_id) do update set shelter_id = excluded.shelter_id, size_bytes = excluded.size_bytes;`;
}

/** { record(id, bytes), forget(idOrIds) } for one environment (and, to record, one shelter). */
export function ledgerFor(env, shelterId, fetchImpl = fetch) {
  async function run(sql) {
    const r = await fetchImpl(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: sql }),
    });
    if (!r.ok) throw new Error(`database write failed (HTTP ${r.status})`);
  }
  const warn = (what, err) => console.warn(`storage ledger: ${what}: ${err instanceof Error ? err.message : err}`);
  return {
    async record(id, size) {
      try {
        const sql = ledgerUpsertSql(shelterId, [{ id, size }]);
        if (sql) await run(sql);
      } catch (err) {
        warn("size not recorded", err);
      }
    },
    async forget(idOrIds) {
      const ids = [idOrIds].flat().filter(Boolean);
      try {
        for (let i = 0; i < ids.length; i += 500)
          await run(`delete from public.drive_file_sizes where drive_file_id in (${ids.slice(i, i + 500).map(lit).join(",")});`);
      } catch (err) {
        warn("size not removed", err);
      }
    },
  };
}
