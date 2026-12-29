// Proves the public-views foreign-branch rule in a throwaway git repo: a view
// created only on another unmerged branch, or a function only another branch's
// migration grants to anon, is "foreign" (skipped); one this branch or main
// created, an unknown one, one with no remote branches at all and any git
// failure must stay "own" (FAIL). Offline, no database.
//
//   node scripts/check-public-view-owner.mjs

import { exitWith } from "./lib/exit.mjs";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { classifyUnlistedFunction, classifyUnlistedView, probableCause } from "./lib/public-view-owner.mjs";

const dir = mkdtempSync(join(tmpdir(), "pvo-"));
const git = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd: dir, stdio: "pipe" });
let bad = 0;
const expect = (label, got, want) => {
  const ok = got === want;
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"}  ${label}${ok ? "" : ` (got ${got}, want ${want})`}`);
};
const mig = (name, sql) => {
  mkdirSync(join(dir, "supabase/migrations"), { recursive: true });
  writeFileSync(join(dir, "supabase/migrations", name), sql);
  git("add", "-A");
  git("commit", "-m", name);
};

try {
  git("init", "-q", "-b", "main");
  const fn = (n) => `create or replace function ${n}(a text, b uuid) returns int language sql as $$ select 1 $$;\n`;
  mig("0001_base.sql", "create view public.public_on_main as select 1;\n" + fn("on_main"));
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  git("checkout", "-q", "-b", "foreign");
  mig("0002_appeals.sql", 'CREATE OR REPLACE VIEW "public"."public_foreign_thing" AS select 1;\n');
  mig(
    "0004_fns.sql",
    fn("foreign_fn") + fn("foreign_second") + fn("foreign_internal") + fn("foreign_commented") +
      "grant execute on function\n  public.foreign_fn(text, uuid),\n  \"public\".\"foreign_second\"(text, uuid)\n  to anon, authenticated;\n" +
      "grant execute on function foreign_internal(text, uuid) to authenticated;\n" +
      "-- grant execute on function foreign_commented(text, uuid) to anon;\n" +
      "grant execute on function on_main(text, uuid) to anon;\n" +
      "grant execute on function no_creator(text) to public;\n",
  );
  git("update-ref", "refs/remotes/origin/claude/foreign-schema", "HEAD");
  git("checkout", "-q", "main");
  git("checkout", "-q", "-b", "mine");
  mig("0003_mine.sql", "create view public_my_own as select 1;\n" + fn("my_own_fn"));

  const c = (n) => classifyUnlistedView(n, dir).kind;
  expect("view from an unmerged foreign branch is skipped", c("public_foreign_thing"), "foreign");
  expect("view this branch adds without listing it fails", c("public_my_own"), "own");
  expect("view already on main fails", c("public_on_main"), "own");
  expect("view nobody's migration creates fails", c("public_mystery"), "own");
  expect("a name that only prefixes a foreign view fails", c("public_foreign"), "own");
  expect("odd characters fail", c("public_x; drop"), "own");
  const f = (n) => classifyUnlistedFunction(n, dir).kind;
  expect("function only an unmerged foreign branch grants is skipped", f("foreign_fn"), "foreign");
  expect("second name in a multi-line, quoted grant is skipped", f("foreign_second"), "foreign");
  expect("grant to public on a foreign branch counts", f("no_creator"), "foreign");
  expect("function this branch creates fails", f("my_own_fn"), "own");
  expect("main's function fails even if a foreign branch grants it", f("on_main"), "own");
  expect("function granted by no migration fails", f("mystery_fn"), "own");
  expect("a foreign grant to authenticated only fails", f("foreign_internal"), "own");
  expect("a commented-out grant fails", f("foreign_commented"), "own");
  expect("a name that only prefixes a foreign function fails", f("foreign"), "own");
  expect("odd function characters fail", f("x(); drop"), "own");
  git("update-ref", "-d", "refs/remotes/origin/main");
  expect("git cannot read origin/main: function fails", f("foreign_fn"), "own");
  expect("git cannot read origin/main: view fails", c("public_foreign_thing"), "own");
  expect("git cannot read origin/main: the failure wording is empty, not a crash", probableCause("public_foreign_thing", dir), "");
  expect("not a git repository: fails", classifyUnlistedFunction("foreign_fn", tmpdir()).kind, "own");
  git("update-ref", "refs/remotes/origin/main", "main");
  git("update-ref", "-d", "refs/remotes/origin/claude/foreign-schema");
  expect("no remote branches fetched: function fails", f("foreign_fn"), "own");
  expect("no remote branches fetched: fails, never skips", c("public_foreign_thing"), "own");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
await exitWith(bad ? 1 : 0);
