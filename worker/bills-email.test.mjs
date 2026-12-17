import test from "node:test";
import assert from "node:assert/strict";
import { handleBillsEmail, MAX_RAW_BYTES } from "./bills-email.mjs";

const ID = "11111111-2222-3333-4444-555555555555";
const env = { SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "k", STATUS_ALERT_SITE: "https://app.example" };
const msg = (over = {}) => ({ to: "bills.acme@cooperjaidee.org", from: "vet@clinic.example", rawSize: 1000, raw: "x", rejected: null, setReject(r) { this.rejected = r; }, ...over });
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
  for (const [m, rows] of [[msg({ to: "sales@cooperjaidee.org" }), [{ id: ID }]], [msg({ to: "bills@cooperjaidee.org" }), [{ shelter_id: null }]], [msg(), []], [msg({ rawSize: MAX_RAW_BYTES + 1 }), [{ id: ID }]], [msg(), [{ id: ID }]]]) {
    await handleBillsEmail(m, env, serve, lookup(rows));
    assert.ok(m.rejected, "rejected");
  }
  const m = msg();
  await handleBillsEmail(m, env, async () => { throw new Error("down"); }, lookup([{ id: ID }]));
  assert.ok(m.rejected);
});

test("medical@ and bare addresses go to the right queue and shelter", async () => {
  for (const [to, path, rows, table] of [
    ["medical.acme@cooperjaidee.org", "/api/medical/email", [{ id: ID }], "shelters"],
    ["medical@acme.example", "/api/medical/email", [{ shelter_id: ID }], "shelter_hosts"],
    ["bills@acme.example", "/api/bills/email", [{ shelter_id: ID }], "shelter_hosts"],
  ]) {
    const m = msg({ to });
    let seen, asked;
    await handleBillsEmail(m, env, async (req) => { seen = req; return new Response("{}", { status: 200 }); }, async (url) => { asked = url; return { ok: true, json: async () => rows }; });
    assert.equal(m.rejected, null);
    assert.equal(new URL(seen.url).pathname, path);
    assert.ok(asked.includes("/rest/v1/" + table + "?"));
  }
});

test("held counts as accepted: no rejection", async () => {
  const m = msg();
  await handleBillsEmail(m, env, async () => new Response(JSON.stringify({ ok: true, filed: 0, held: 1 }), { status: 200 }), lookup([{ id: ID }]));
  assert.equal(m.rejected, null);
});

test("a refusal from the holding area bounces with the app's reason; other failures keep the old words", async () => {
  const bounce = "The holding area is full.";
  const m = msg();
  await handleBillsEmail(m, env, async () => new Response(JSON.stringify({ bounce }), { status: 422 }), lookup([{ id: ID }]));
  assert.equal(m.rejected, bounce);
  for (const [status, body] of [[500, JSON.stringify({ bounce })], [422, "not json"]]) {
    const other = msg();
    await handleBillsEmail(other, env, async () => new Response(body, { status }), lookup([{ id: ID }]));
    assert.match(other.rejected, /send it again in a few minutes/);
  }
});
