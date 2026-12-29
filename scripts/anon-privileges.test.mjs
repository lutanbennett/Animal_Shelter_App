// The catalogue answer check-public-views.mjs skips a request on. Only `false` may skip one (#sblog).
import assert from "node:assert/strict";
import { test } from "node:test";
import { anonGrants, readAnonGrants } from "./lib/anon-privileges.mjs";

const grants = anonGrants({
  relations: { t: { select: false, insert: true, update: false, delete: false, columns: { a: false, b: true } } },
  functions: { f: false, g: true },
});

test("answers from the grants", () => {
  assert.equal(grants.method("t", "GET"), false);
  assert.equal(grants.method("t", "POST"), true);
  assert.equal(grants.column("t", "a"), false);
  assert.equal(grants.column("t", "b"), true);
  assert.equal(grants.column("t", "no_such_column"), false);
  assert.equal(grants.fn("f"), false);
  assert.equal(grants.fn("g"), true);
});

test("never says 'not granted' about something it does not know", () => {
  for (const g of [grants, anonGrants(null)]) {
    assert.equal(g.method("unknown", "GET"), undefined);
    assert.equal(g.column("unknown", "a"), undefined);
    assert.equal(g.fn("unknown"), undefined);
    assert.equal(g.method("toString", "GET"), undefined);
  }
});

test("no token, a refused query or a non-Supabase URL gives no catalogue", async () => {
  const log = console.log;
  console.log = () => {};
  try {
    const refused = async () => ({ ok: false, status: 403 });
    assert.equal(await readAnonGrants("https://x.supabase.co", undefined), null);
    assert.equal(await readAnonGrants("http://127.0.0.1:1", "token"), null);
    assert.equal(await readAnonGrants("https://x.supabase.co", "token", refused), null);
    assert.equal(await readAnonGrants("https://x.supabase.co", "token", async () => ({ ok: true, json: async () => [] })), null);
  } finally {
    console.log = log;
  }
});
