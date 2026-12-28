/**
 * The arithmetic of the nightly storage recount (#stpie t1), kept pure so it can be tested. No I/O.
 */
const FOLDER = "application/vnd.google-apps.folder";

/**
 * The files (not folders) anywhere under `root`, from one flat listing of everything the account can see. Returns null
 * when the listing does not show the folder at all (neither the root nor anything inside it), so a wrong or unshared
 * folder is never read as "empty".
 */
export function filesUnder(items, root) {
  const children = new Map();
  let rootSeen = false;
  for (const item of items) {
    if (item.id === root) rootSeen = true;
    for (const parent of item.parents ?? []) {
      if (!children.has(parent)) children.set(parent, []);
      children.get(parent).push(item);
    }
  }
  if (!rootSeen && !children.has(root)) return null;
  const files = new Map();
  const walked = new Set();
  const folders = [root];
  while (folders.length) {
    const folder = folders.pop();
    if (walked.has(folder)) continue;
    walked.add(folder);
    for (const item of children.get(folder) ?? []) {
      if (item.mimeType === FOLDER) folders.push(item.id);
      // Google Docs and shortcuts have no size and take no space.
      else if (item.size !== undefined) files.set(item.id, { id: item.id, size: Number(item.size), createdTime: item.createdTime });
    }
  }
  return [...files.values()];
}

/**
 * What to change so the ledger says what the folder holds. A row added after the listing began is left alone: the app
 * uploaded that file while we were reading, so the listing cannot speak for it.
 */
export function planLedger(files, rows, startedAt) {
  const held = new Map(rows.map((r) => [r.drive_file_id, r]));
  const found = new Set(files.map((f) => f.id));
  return {
    add: files.filter((f) => !held.has(f.id)),
    resize: files.filter((f) => held.has(f.id) && Number(held.get(f.id).size_bytes) !== f.size),
    remove: rows.filter((r) => !found.has(r.drive_file_id) && Date.parse(r.added_at) < startedAt).map((r) => r.drive_file_id),
  };
}
