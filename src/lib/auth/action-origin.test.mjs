import test from "node:test";
import assert from "node:assert/strict";
import { foreignActionOrigin } from "./action-origin.ts";

const refuses = (headers, method = "POST") => {
  const h = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  return foreignActionOrigin(method, (n) => h[n] ?? null);
};
const act = { "next-action": "abc" };

test("an action from another shelter's host is refused", () => {
  assert.equal(refuses({ ...act, origin: "https://b.example.org", "x-forwarded-host": "a.example.org" }), true);
  assert.equal(refuses({ ...act, origin: "https://b.example.org", host: "a.example.org" }), true);
});
test("an action from its own host passes, www or not, with a port", () => {
  assert.equal(refuses({ ...act, origin: "https://a.example.org", "x-forwarded-host": "a.example.org" }), false);
  assert.equal(refuses({ ...act, origin: "https://www.a.example.org", host: "a.example.org" }), false);
  assert.equal(refuses({ ...act, origin: "http://localhost:3008", host: "localhost:3008" }), false);
});
test("a null or unparsable Origin on an action is refused", () => {
  assert.equal(refuses({ ...act, origin: "null", host: "a.example.org" }), true);
  assert.equal(refuses({ ...act, origin: "not a url", host: "a.example.org" }), true);
});
test("requests that are not actions are not judged here", () => {
  assert.equal(refuses({ origin: "https://b.example.org", host: "a.example.org" }), false);
  assert.equal(refuses({ ...act, origin: "https://b.example.org", host: "a.example.org" }, "GET"), false);
});
