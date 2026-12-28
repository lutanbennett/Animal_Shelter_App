// The dev database key a new worktree is given (worktree.mjs `new`).
// Test sits in the UAT organisation since 2026-12-28, so its key is the SUPABASE_ACCESS_TOKEN in
// .env.deploy.test (which beats .env.local, ACCOUNT_KEYS in env.mjs). Only that line is taken:
// the file also holds deploy and mail secrets no stream needs.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export const DEV_KEY_FILE = ".env.deploy.test";

/** The SUPABASE_ACCESS_TOKEN line with a value, or null. The last one wins, as in env.mjs. */
export function tokenLine(text) {
  let found = null;
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*SUPABASE_ACCESS_TOKEN\s*=(.*)$/.exec(line);
    if (m) found = m[1].trim().replace(/^"|"$/g, "") ? line.trim() : null;
  }
  return found;
}

/** Writes the worktree's DEV_KEY_FILE; returns the sentence to print, which never holds the key. */
export function copyDevKey(mainDir, dir) {
  const src = path.join(mainDir, DEV_KEY_FILE);
  const line = existsSync(src) ? tokenLine(readFileSync(src, "utf8")) : null;
  if (!line) {
    return `no dev database key: the main checkout's ${DEV_KEY_FILE} ${existsSync(src) ? "has no SUPABASE_ACCESS_TOKEN value" : "is missing"}. Scripts in this worktree will be refused (403) on dev until that line is added there and copied here.`;
  }
  writeFileSync(path.join(dir, DEV_KEY_FILE), `${line}\n`);
  return `copied ${DEV_KEY_FILE}: the SUPABASE_ACCESS_TOKEN line only (dev database key)`;
}
