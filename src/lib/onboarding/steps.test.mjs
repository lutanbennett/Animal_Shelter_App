// #onbwz. The equivalent of platform/setup-steps-offer-their-own-control.test.mjs: what a step offers depends on its own
// prerequisite and this login's cards, never on where it sits in the list.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STEPS, STEP_KEYS, nextStep, setupSteps } from "./steps.ts";
import { PROPOSED_ROLES } from "./default-roles.ts";
import { CARDS, isCardKey } from "../permissions/cards.ts";
import { parsePermissions } from "../permissions/can.ts";
import { routeFor } from "../permissions/routes.ts";

const facts = (state, over = {}) => ({ ...Object.fromEntries(STEP_KEYS.map((k) => [k, state])), ...over });
const perms = (isAdmin, permissions = {}) =>
  parsePermissions({ role: { key: "x", name: "x", name_th: null, kind: "custom", home_path: "/my" }, is_admin: isAdmin, permissions });
const admin = perms(true);

test("an undone step is held back only by its own prerequisite", () => {
  const steps = setupSteps(facts("todo"), admin);
  assert.equal(steps.length, STEP_KEYS.length);
  for (const s of steps) assert.deepEqual(s.waitingFor, [...(STEPS[s.key].needs ?? [])], s.key);
  // An earlier undone step with no tie to it never holds a later one back.
  const later = setupSteps(facts("todo", { cards: "done", zones: "done" }), admin);
  assert.ok(later.every((s) => s.waitingFor.length === 0));
});

test("the next step is a required one that can be done now", () => {
  assert.equal(nextStep(setupSteps(facts("todo"), admin)), "cards");
  assert.equal(nextStep(setupSteps(facts("done", { enclosures: "todo", map: "todo" }), admin)), "enclosures");
  assert.equal(nextStep(setupSteps(facts("done", { shop: "todo" }), admin)), null);
});

test("a login sees only the steps its cards open", () => {
  const keys = setupSteps(facts("todo"), perms(false, { "facility.enclosures": 2 })).map((s) => s.key);
  assert.deepEqual(keys, ["zones", "enclosures", "map"]);
});

test("every step that is not an Admin rule has a page in the registry", () => {
  for (const k of STEP_KEYS) if (!STEPS[k].adminRule) assert.ok(routeFor(STEPS[k].href), k);
});

test("the proposed set is real cards, and the photo approver comes before the cards that need one", () => {
  let approver = false;
  for (const role of PROPOSED_ROLES) {
    for (const card of role.cards) {
      assert.ok(isCardKey(card), `${role.id}: ${card}`);
      if (card === "approve_photos") approver = true;
      if (CARDS[card].requiresCardSomewhere?.length) assert.ok(approver, `${role.id}: ${card} comes before approve_photos`);
    }
  }
});

test("the card step writes only through Who does what's own actions", () => {
  const source = readFileSync(new URL("../../app/admin/setup/DefaultRoles.tsx", import.meta.url), "utf8");
  assert.match(source, /import \{ addCard, createRole \} from "\.\.\/who-does-what\/actions";/);
  assert.doesNotMatch(source, /\.rpc\(|\.from\(|createClient/);
});
