// The product-admin Setup tab lists five steps. Each step's control must appear when ITS OWN
// prerequisite is met, never because the step happens to be the first undone one.
//
// Why this is a guard and not a style note: "Has a web address" has NO control on that tab (the
// address is set on the Website tab). Gating the rest on position therefore left a real shelter —
// proof-b on production, 2026-12-01, with its Admin role, Admin login and starting content all
// done — showing "Receipt numbers set up" with nothing to press and no way to reach it.
//
// It reads the source, so it asserts each gate is PRESENT and fails loudly if a pattern is missing;
// it can never pass by matching nothing. Rendering per shelter is checked by hand in the test plan.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const panel = read("./ProductAdminPanel.tsx");

test("no step's control is gated on being the next step in the list", () => {
  assert.doesNotMatch(panel, /x\.key === next && \(/, "a control is still drawn only when its step is next");
});

test("the arrow still marks the next step, which is what the list is for", () => {
  assert.match(panel, /x\.key === next \? `→ \$\{p\.nextStep\}: ` : "○ "/, "the next-step arrow must stay");
});

test("each control asks its own prerequisite", () => {
  // Nothing has to happen before an Admin role or a receipt series can be set.
  assert.match(panel, /\{x\.key === "role" && !x\.done && canWrite && \(/);
  assert.match(panel, /\{x\.key === "receipts" && !x\.done && canWrite && \(/);
  // The login is linked to the shelter's Admin role, so that role is a real prerequisite.
  assert.match(panel, /\{x\.key === "login" && !x\.done && canWrite && s\.has_admin_role && \(/);
  assert.match(panel, /\{x\.key === "defaults" && !x\.done && canWrite && \(/);
});

test("every control on this list is checked against write access", () => {
  // Receipts was the one that was not, so a read-only product admin was offered a form the
  // database then refuses (CLAUDE.md: a button is shown only if the login may do the action).
  for (const key of ["role", "login", "receipts", "defaults"]) {
    const line = panel.split("\n").find((l) => l.includes(`{x.key === "${key}" && !x.done`));
    assert.ok(line, `no control found for the ${key} step`);
    assert.ok(line.includes("canWrite"), `the ${key} step's control is not checked against write access`);
  }
});

test("the step with no control on this tab says where to set it", () => {
  assert.match(panel, /\{x\.key === "host" && !x\.done && <span[^>]*>\{p\.stepHostHelp\}<\/span>\}/);
  for (const d of ["en", "th"]) {
    assert.match(read(`../../lib/i18n/dictionaries/${d}.ts`), /stepHostHelp: "/, `${d} has no stepHostHelp`);
  }
});
