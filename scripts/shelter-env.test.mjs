import test from "node:test";
import assert from "node:assert/strict";
import { resolveShelter, scriptShelterHeaders, scriptShelterId } from "./lib/shelter-env.mjs";
const A = "11111111-1111-4111-8111-111111111111";
test("test env reads DEV_SHELTER_ID; other envs never inherit it", () => {
  assert.deepEqual(scriptShelterHeaders({ DEV_SHELTER_ID: A }, "test"), { "x-shelter-id": A });
  assert.deepEqual(scriptShelterHeaders({ DEV_SHELTER_ID: A }, "production"), {});
  assert.deepEqual(scriptShelterHeaders({ SHELTER_ID: A }, "production"), { "x-shelter-id": A });
});
test("unset or junk sends nothing", () => {
  assert.deepEqual(scriptShelterHeaders({}, "test"), {});
  assert.deepEqual(scriptShelterHeaders({ DEV_SHELTER_ID: "x" }, "test"), {});
});

const B = "22222222-2222-4222-8222-222222222222";
const list = async () => [{ id: B, key: "lanna" }];
test("a key resolves to the database's id and wins over a stale id", async () => {
  const env = { SHELTER_KEY: "lanna", SHELTER_ID: A };
  assert.equal(await resolveShelter(env, "uat", list), B);
  assert.equal(scriptShelterId(env, "uat"), B);
});
test("an id or key the database lacks stops, naming it and the environment", async () => {
  await assert.rejects(resolveShelter({ SHELTER_ID: A }, "uat", list), (e) => e.message.includes(A) && e.message.includes("uat database"));
  await assert.rejects(resolveShelter({ SHELTER_KEY: "nope", SHELTER_ID: B }, "production", list), /SHELTER_KEY=nope is not in the production database/);
});
test("an id that exists is kept; nothing set asks the database nothing", async () => {
  assert.equal(await resolveShelter({ DEV_SHELTER_ID: B }, "test", list), B);
  assert.equal(await resolveShelter({}, "uat", () => assert.fail("asked")), null);
});
