import test from "node:test";
import assert from "node:assert/strict";
import { canOpen, routeFor } from "./routes.ts";
import { CARDS } from "./cards.ts";

// #xpshr: the share card said it opens the explorer, but the route did not list its activity.
test("a login holding only the share explorer views card opens the page the card opens", () => {
  const card = CARDS.share_explorer_views;
  const cells = Object.fromEntries(card.bundle.map((b) => [b.activity, 2]));
  const perms = { role: { key: "x", name: "X", labels: null, homePath: null }, isAdmin: false, scopes: { seesLoginEmails: false }, cells };
  assert.equal(canOpen(perms, routeFor(card.opens)), true);
});
