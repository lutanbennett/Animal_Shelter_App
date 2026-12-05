// The console's sample-wipe press (0485) keeps its OWN copy of the keep-and-clear line in trial_wipe_kept_tables(), because a database
// function cannot import a script. This fails the day the two differ, which would make the press delete (or spare) a table the
// script does not. #noscr; docs/decisions/2026-12-05-trial-sample-wipe-press.md.
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { KEEP_TABLES } from "./lib/keep-and-clear.mjs";
import { NEVER_WIPED } from "./lib/trial-shelter.mjs";

const dir = new URL("../supabase/migrations/", import.meta.url);
// the newest migration that defines the function wins, as it would in the database
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
let list = null;
for (const f of files) {
  const m = /function public\.trial_wipe_kept_tables\(\)[\s\S]*?select array\[([^\]]*)\]/.exec(readFileSync(new URL(f, dir), "utf8"));
  if (m) list = [...m[1].matchAll(/'([a-z_0-9]+)'/g)].map((x) => x[1]);
}

describe("trial_wipe_kept_tables() against the script's keep-and-clear line", () => {
  it("exists", () => assert.notEqual(list, null));
  it("is exactly KEEP_TABLES plus NEVER_WIPED", () => {
    assert.deepEqual([...(list ?? [])].sort(), [...new Set([...KEEP_TABLES, ...NEVER_WIPED])].sort());
  });
});
