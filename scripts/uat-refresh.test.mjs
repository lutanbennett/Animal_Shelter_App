// The PC refresh's target refusal (#uatrf t9). No network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveTarget, parseArgs } from "./lib/uat-refresh-target.mjs";

const A = "https://aaaaaaaaaaaaaaaaaaaa.supabase.co";
const B = "https://bbbbbbbbbbbbbbbbbbbb.supabase.co";
const prod = { NEXT_PUBLIC_SUPABASE_URL: A, SUPABASE_SERVICE_ROLE_KEY: "k", UAT_REFRESH_ACCESS_TOKEN: "t" };

test("writes only to the project UAT's own file names", () => {
  const r = resolveTarget(prod, { NEXT_PUBLIC_SUPABASE_URL: B });
  assert.equal(r.ok, true);
  assert.equal(r.uatRef, "bbbbbbbbbbbbbbbbbbbb");
  assert.equal(r.workerEnv.UAT_REFRESH_PROJECT_REF, "bbbbbbbbbbbbbbbbbbbb");
});
test("refuses when UAT is production's own project", () => {
  const r = resolveTarget(prod, { NEXT_PUBLIC_SUPABASE_URL: A });
  assert.equal(r.ok, false);
  assert.match(r.problems.join(), /same project/);
});
test("refuses with no UAT file, no token, or no production key", () => {
  assert.equal(resolveTarget(prod, undefined).ok, false);
  assert.equal(resolveTarget({ ...prod, UAT_REFRESH_ACCESS_TOKEN: "" }, { NEXT_PUBLIC_SUPABASE_URL: B }).ok, false);
  assert.equal(resolveTarget({ ...prod, SUPABASE_SERVICE_ROLE_KEY: "" }, { NEXT_PUBLIC_SUPABASE_URL: B }).ok, false);
});
test("no argument can name a target", () => {
  assert.ok(parseArgs(["--apply", "--env", "production"]).problems.length);
  assert.ok(parseArgs(["--ref", "x", "--dry-run"]).problems.length);
  assert.ok(parseArgs([]).problems.length);
  assert.ok(parseArgs(["--dry-run", "--apply"]).problems.length);
  assert.deepEqual(parseArgs(["--dry-run"]).problems, []);
});
