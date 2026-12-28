import test from "node:test";
import assert from "node:assert/strict";
import { siteLockAnswer } from "./site-lock.mjs";

const ask = async (headers, env) => siteLockAnswer(new Request("https://a.example/api/site-lock", { headers }), env).json();
const known = (site) => ({ "x-shelter-id": "s1", "x-public-site": site });

test("a shelter is open only when both it and the floor say so", async () => {
  assert.equal((await ask(known("open"), { PUBLIC_SITE: "open" })).shelter, true);
  assert.equal((await ask(known("locked"), { PUBLIC_SITE: "open" })).shelter, false);
  assert.equal((await ask(known("off"), { PUBLIC_SITE: "open" })).shelter, false);
  assert.equal((await ask(known("open"), { PUBLIC_SITE: "locked" })).shelter, false);
  assert.equal((await ask(known("open"), { PUBLIC_SITE: "off" })).shelter, false);
});

test("no shelter or no state (a failed lookup) is not open", async () => {
  assert.equal((await ask({}, { PUBLIC_SITE: "open" })).shelter, false);
  assert.equal((await ask({ "x-shelter-id": "s1" }, {})).shelter, false);
});

test("the product site has its own lock: only the word open, where there is a platform host", async () => {
  const host = { PLATFORM_HOST: "p.example" };
  assert.equal((await ask({}, { ...host, PLATFORM_SITE: "open" })).platform, true);
  assert.equal((await ask({}, { ...host, PLATFORM_SITE: "locked" })).platform, false);
  assert.equal((await ask({}, host)).platform, false);
});
