import test from "node:test";
import assert from "node:assert/strict";
import { handleBillsEmail, MAX_RAW_BYTES } from "./bills-email.mjs";

const ID = "11111111-2222-3333-4444-555555555555";
const env = { SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "k", STATUS_ALERT_SITE: "https://app.example" };
const msg = (over = {}) => ({ to: "bills.lanna@cooperjaidee.org", from: "vet@clinic.example", rawSize: 1000, raw: "x", rejected: null, setReject(r) { this.rejected = r; }, ...over });
const lookup = (rows, ok = true) => async () => ({ ok, json: async () => rows });

test("files: sends shelter id and bearer, no rejection", async () => {
  const m = msg();
  let seen;
  await handleBillsEmail(m, env, async (req) => { seen = req; return new Response("{}", { status: 200 }); }, lookup([{ id: ID }]));
  assert.equal(m.rejected, null);
  assert.equal(seen.headers.get("x-shelter-id"), ID);
  assert.equal(seen.headers.get("authorization"), "Bearer k");
});
test("wrong address, unknown shelter, too big, app down: all rejected, never silent", async () => {
  const serve = async () => new Response("no", { status: 500 });
  for (const [m, rows] of [[msg({ to: "bills@cooperjaidee.org" }), [{ id: ID }]], [msg(), []], [msg({ rawSize: MAX_RAW_BYTES + 1 }), [{ id: ID }]], [msg(), [{ id: ID }]]]) {
    await handleBillsEmail(m, env, serve, lookup(rows));
    assert.ok(m.rejected, "rejected");
  }
  const m = msg();
  await handleBillsEmail(m, env, async () => { throw new Error("down"); }, lookup([{ id: ID }]));
  assert.ok(m.rejected);
});
