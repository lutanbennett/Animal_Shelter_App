// Which dumps in a `backup.mjs --local` folder are past the retention (#bkprn).
// REPORT ONLY. The files are the operator's own: this lists names and nothing
// else, and there is deliberately no delete, move, open or stat here, nor a flag
// that would add one. docs/decisions/2026-12-08-local-dump-retention.md.

import { readdirSync } from "node:fs";
import { dumpTime } from "./backup-prune.mjs";

/** The newest dumps of one environment that are not reported: the one just made and two to fall back on. */
export const LOCAL_KEEP = 3;

/** Lines to print for the dumps past the newest LOCAL_KEEP; empty when there are none. */
export function localDumpReport(dir, envName, now = new Date()) {
  // The whole name must match, so a renamed copy or any other file is never offered for deletion.
  const shape = /^lannacare-(.+)-\d{4}-\d\d-\d\dT\d{4}Z\.dump\.age$/;
  const past = readdirSync(dir)
    .filter((n) => shape.exec(n)?.[1] === envName)
    .sort((a, b) => b.localeCompare(a)) // timestamps sort newest first
    .slice(LOCAL_KEEP);
  if (past.length === 0) return [];
  const lines = past.map((name) => {
    const days = Math.floor((now - dumpTime(name)) / 86_400_000);
    return `Prunable local dump, NOT deleted: ${name} (${days} day${days === 1 ? "" : "s"} old, beyond the newest ${LOCAL_KEEP}, in ${dir})`;
  });
  return [...lines, `Nothing was removed; delete by hand if you want the space.`];
}
