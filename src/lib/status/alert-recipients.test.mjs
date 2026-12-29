import assert from "node:assert/strict";
import test from "node:test";
import { mailable, wouldLeaveNobody } from "./alert-recipients.ts";
import { productAdminEmails } from "../../../worker/product-admins.mjs";

const p = (userId, gets, email = userId + "@example.invalid") => ({ userId, email, name: null, gets });

test("a switched-off login is not mailed", () => {
  assert.deepEqual(mailable([p("a", true), p("b", false), p("c", true, null)]).map((x) => x.userId), ["a"]);
});

test("turning off the last mailable person is noticed", () => {
  assert.equal(wouldLeaveNobody([p("a", true), p("b", false), p("c", true, null)], "a"), true);
  assert.equal(wouldLeaveNobody([p("a", true), p("b", true)], "a"), false);
  assert.equal(wouldLeaveNobody([p("a", false)], "a"), false);
});

test("the product administrators' list asks only for those switched on, when it is for alerts", async () => {
  const asked = [];
  const fetchImpl = async (url) => { asked.push(url); return { ok: true, json: async () => [] }; };
  await productAdminEmails({ base: "http://x", serviceKey: "k", fetchImpl, alertsOnly: true });
  await productAdminEmails({ base: "http://x", serviceKey: "k", fetchImpl });
  assert.match(asked[0], /gets_alert_mail=is\.true/);
  assert.doesNotMatch(asked[1], /gets_alert_mail/);
});
