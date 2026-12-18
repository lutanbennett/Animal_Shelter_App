import test from "node:test";
import assert from "node:assert/strict";
import { sweepAuthorised } from "./sweep-auth.ts";

const req = (auth) => new Request("https://x.example/api/holding/drain", { method: "POST", headers: auth ? { authorization: auth } : {} });
test("the timed drain answers only to the service-role bearer", () => {
  process.env.SUPABASE_SERVICE_ROLE_KEY = "k-123";
  assert.equal(sweepAuthorised(req("Bearer k-123")), true);
  assert.equal(sweepAuthorised(req("Bearer nope")), false);
  assert.equal(sweepAuthorised(req(null)), false);
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  assert.equal(sweepAuthorised(req("Bearer ")), false);
});
