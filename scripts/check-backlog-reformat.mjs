#!/usr/bin/env node
// exit-ok: only *Sync child processes, no open socket at process.exit
/**
 * Refuse a commit/PR that rewrites most of a backlog data file or re-indents backlog-tasks.json (#bkfmt).
 * `--staged`: index vs HEAD (pre-commit).  `--base <ref>`: working tree vs <ref> (CI).  Exit 0 ok, 1 crash, 3 refusal.
 * OVERRIDE, deliberately loud: BACKLOG_BULK_REWRITE="<reason>" in the environment, or `[bulk-backlog]` in the PR title
 * (CI passes it). It prints the reason so it is on the record; it is never silent.
 * CANNOT catch: a rewrite spread across many small commits, or a wrong-but-small edit.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { judge } from "./lib/backlog-reformat.mjs";

const FILES = ["docs/backlog.md", "docs/backlog-names.json", "docs/backlog-tasks.json"];
const a = process.argv.slice(2);
const STAGED = a.includes("--staged");
const baseIdx = a.indexOf("--base");
const BASE = baseIdx >= 0 ? a[baseIdx + 1] : null;
if (!STAGED && !BASE) { console.error("usage: --staged | --base <ref>"); process.exit(1); }
const git = (...x) => execFileSync("git", x, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
const tryGit = (...x) => { try { return git(...x); } catch { return null; } };

const findings = [];
try {
  for (const f of FILES) {
    const oldText = tryGit("show", `${STAGED ? "HEAD" : BASE}:${f}`);
    let newText;
    if (STAGED) { if (!tryGit("diff", "--cached", "--name-only", "--", f)?.trim()) continue; newText = tryGit("show", `:${f}`); }
    else { try { newText = readFileSync(f, "utf8"); } catch { continue; } }
    if (newText == null) continue; // deleted
    findings.push(...judge(f, oldText, newText));
  }
} catch (e) { console.error(`check-backlog-reformat: ${e.message}`); process.exit(1); }

const why = process.env.BACKLOG_BULK_REWRITE;
if (!findings.length) { console.log("check-backlog-reformat: ok"); process.exit(0); }
if (why) { console.log(`check-backlog-reformat: OVERRIDDEN (${why})`); findings.forEach((x) => console.log("  " + x)); process.exit(0); }
console.error("check-backlog-reformat: refused");
findings.forEach((x) => console.error("  " + x));
console.error("If this really is a deliberate sweep: BACKLOG_BULK_REWRITE=\"<reason>\" git commit ... (CI: put [bulk-backlog] in the PR title). Otherwise restore the file and re-edit with the same indent/line endings.");
process.exit(3);
