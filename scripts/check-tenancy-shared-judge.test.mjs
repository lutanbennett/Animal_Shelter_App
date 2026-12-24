import test from "node:test";
import assert from "node:assert/strict";
import { judge, creatorsFromSql } from "./lib/tenancy-shared-judge.mjs";

const reason = "a long enough reason";
const base = { rows: [{ name: "a", scoped: false }], reg: { a: reason, countries: reason }, creators: { countries: "0607_countries.sql" } };

test("production: missing, migration not applied -> waiting, passes", () => {
  const r = judge({ ...base, judgeByMigrations: true, applied: new Set() });
  assert.deepEqual(r.bad, []);
  assert.equal(r.waiting.length, 1);
});
test("production: missing, migration applied -> fails", () => {
  const r = judge({ ...base, judgeByMigrations: true, applied: new Set(["0607_countries.sql"]) });
  assert.match(r.bad[0], /STALE  countries/);
});
test("dev: missing fails even if unapplied", () => {
  const r = judge({ ...base, judgeByMigrations: false, applied: new Set() });
  assert.match(r.bad[0], /STALE  countries/);
});
test("scoped but listed fails everywhere", () => {
  for (const j of [true, false]) {
    const r = judge({ rows: [{ name: "a", scoped: true }], reg: { a: reason }, judgeByMigrations: j, creators: { a: "x.sql" }, applied: new Set() });
    assert.match(r.bad[0], /now has shelter_id/);
  }
});
test("production: missing with no known creating migration fails", () => {
  const r = judge({ rows: [], reg: { zzz: reason }, judgeByMigrations: true, applied: new Set() });
  assert.equal(r.bad.length, 1);
});
test("creatorsFromSql finds create table", () => {
  assert.deepEqual(creatorsFromSql({ "1.sql": "create table if not exists public.countries (id int);" }), { countries: "1.sql" });
});
