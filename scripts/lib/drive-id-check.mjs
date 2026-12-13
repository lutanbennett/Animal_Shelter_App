// The pure half of check-drive-ids.mjs (#drvid): which columns, how a Drive answer is classed, how requests are batched.
// No network and no database, so scripts/drive-id-check.test.mjs can drive it with fake answers.

/** Drive's batch endpoint takes at most 100 calls in one request. */
export const BATCH_SIZE = 100;

/**
 * Columns that hold a Drive id: *drive_file_id and *drive_folder_id, plus the two that do not follow that naming
 * (shelters.drive_root_folder_id, lab_report_reads.file_drive_id). A POSIX regex, run against information_schema.
 */
export const DRIVE_ID_COLUMN = "(drive_(file|folder|root_folder)_id|file_drive_id)$";

/**
 * One Drive answer for one id, classed into exactly one of three groups.
 * "gone" is only ever Drive saying 404, or returning the file marked trashed. Everything else that is not a clean
 * answer (no token, 401, 403, 429, 5xx, no answer at all) is "unasked": never gone, and never fine.
 */
export function classify(answer) {
  const status = answer?.status;
  if (status === 200 && typeof answer.body?.trashed === "boolean") {
    return answer.body.trashed ? { group: "gone", why: "trashed" } : { group: "resolves" };
  }
  if (status === 404) return { group: "gone", why: "404" };
  const reason = answer?.body?.error?.errors?.[0]?.reason ?? answer?.body?.error?.status ?? answer?.why;
  return { group: "unasked", why: status ? `HTTP ${status}${reason ? ` ${reason}` : ""}` : (reason ?? "no answer") };
}

/** Worth asking again: a rate limit (which Drive sends as 403 as often as 429) or a server error, or no answer. */
export function retryable(answer) {
  const s = answer?.status;
  if (!s || s === 429 || s >= 500) return true;
  return s === 403 && /rateLimitExceeded/i.test(answer.body?.error?.errors?.[0]?.reason ?? "");
}

export function chunks(list, size = BATCH_SIZE) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/**
 * Ask about every id once. `send(ids)` answers one batch with a Map of id to { status, body }; an id it leaves out
 * has had no answer. Repeats are asked once. Returns a Map of id to its classification.
 */
export async function askAll(ids, send, { attempts = 5, wait = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const out = new Map();
  let pending = [...new Set(ids)];
  for (let attempt = 1; pending.length; attempt++) {
    const again = [];
    for (const batch of chunks(pending)) {
      let answers;
      try {
        answers = await send(batch);
      } catch (e) {
        answers = new Map(batch.map((id) => [id, { why: e.message }]));
      }
      for (const id of batch) {
        const a = answers.get(id);
        if (attempt < attempts && retryable(a)) again.push(id);
        else out.set(id, classify(a));
      }
    }
    pending = again;
    if (pending.length) await wait(1000 * 2 ** attempt);
  }
  return out;
}

/** The body of one multipart/mixed request to https://www.googleapis.com/batch/drive/v3. GETs only. */
export function batchBody(ids, boundary) {
  const parts = ids.map(
    (id, i) =>
      `--${boundary}\r\nContent-Type: application/http\r\nContent-ID: <item-${i}>\r\n\r\n` +
      `GET /drive/v3/files/${encodeURIComponent(id)}?supportsAllDrives=true&fields=id,trashed\r\n\r\n`,
  );
  return `${parts.join("")}--${boundary}--`;
}

/** Drive's multipart reply, back to a Map of id to { status, body }. A part that cannot be read is left out. */
export function parseBatch(text, contentType, ids) {
  const boundary = /boundary=("?)([^";]+)\1/.exec(contentType ?? "")?.[2];
  const out = new Map();
  if (!boundary) return out;
  for (const part of text.split(`--${boundary}`)) {
    const index = /Content-ID:\s*<response-item-(\d+)>/i.exec(part)?.[1];
    const status = /HTTP\/[\d.]+\s+(\d{3})/.exec(part)?.[1];
    if (index === undefined || !status || ids[Number(index)] === undefined) continue;
    const at = part.indexOf("{");
    let body;
    try {
      body = at > -1 ? JSON.parse(part.slice(at, part.lastIndexOf("}") + 1)) : undefined;
    } catch {
      body = undefined;
    }
    out.set(ids[Number(index)], { status: Number(status), body });
  }
  return out;
}

/** Per table.column counts, and the gone and unasked rows. Each row is { table, column, rowId, shelter, group, why }. */
export function summarise(rows) {
  const columns = new Map();
  for (const r of rows) {
    const k = `${r.table}.${r.column}`;
    if (!columns.has(k)) columns.set(k, { resolves: 0, gone: 0, unasked: 0 });
    columns.get(k)[r.group]++;
  }
  return {
    columns,
    gone: rows.filter((r) => r.group === "gone"),
    unasked: rows.filter((r) => r.group === "unasked"),
    exitCode: rows.some((r) => r.group === "gone") ? 1 : 0,
  };
}
