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
  // The receipts form itself lives in its own tab (#rcptn); the step only offers a way there.
  assert.match(panel, /const receiptsForm = canWrite \? \(\(\) => \{/);
  assert.match(panel, /\{x\.key === "receipts" && \(\s*<div>[\s\S]*?setTab\("receipts"\)/, "the receipts step no longer leads to the Receipts tab");
  assert.match(panel, /\{tab === "receipts" && \(/, "there is no Receipts tab");
  // The login is linked to the shelter's Admin role, so that role is a real prerequisite.
  assert.match(panel, /\{x\.key === "login" && !x\.done && canWrite && s\.has_admin_role && \(/);
  assert.match(panel, /\{x\.key === "defaults" && !x\.done && canWrite && \(/);
});

test("every control on this list is checked against write access", () => {
  // Receipts was the one that was not, so a read-only product admin was offered a form the
  // database then refuses (CLAUDE.md: a button is shown only if the login may do the action).
  for (const key of ["role", "login", "defaults"]) {
    // The control's opening line, not e.g. the "(email)" label that also starts {x.key === "login" &&.
    const line = panel.split("\n").find((l) => l.includes(`{x.key === "${key}" && `) && /&& \((\(\) => \{)?\s*$/.test(l));
    assert.ok(line, `no control found for the ${key} step`);
    assert.ok(line.includes("canWrite"), `the ${key} step's control is not checked against write access`);
  }
  assert.ok(panel.includes("const receiptsForm = canWrite ? "), "the receipts form is not checked against write access");
});

test("the step with no control on this tab says where to set it", () => {
  assert.match(panel, /\{x\.key === "host" && !x\.done && <span[^>]*>\{p\.stepHostHelp\}<\/span>\}/);
  for (const d of ["en", "th"]) {
    assert.match(read(`../../lib/i18n/dictionaries/${d}.ts`), /stepHostHelp: "/, `${d} has no stepHostHelp`);
  }
});

test("the receipts control is drawn even after the step is done", () => {
  // #rcptn, Lutan 2026-12-01: the form is available at all times. Once a series was set, `!x.done` hid the
  // form, so the name and address printed on receipts could not be corrected from anywhere in the console.
  assert.doesNotMatch(panel, /x\.key === "receipts" && !x\.done/, "the receipts control is hidden once the step is done again");
  assert.match(panel, /function storedReceipts\(s: ShelterRow\)/, "the receipts form is no longer prefilled from what is stored");
});

test("the receipt series cannot be edited once one is stored, and is still sent", () => {
  // A receipt series is printed on tax documents already issued, and the database refuses to change it
  // (0419). Lutan, 2026-12-01: "a read only state for the starting number after it's been set". The box is
  // readOnly (not disabled, not removed) and the value saved is forced to the stored series, because
  // setShelterReceipts requires the series on every save.
  assert.match(panel, /<input value=\{rd\.series\} readOnly=\{seriesFixed\}/, "the series box is editable over a stored series");
  // 0462 (#rcpsx) narrows this to a series under which a receipt has been issued; a database that does not
  // say so (anything but true) still reads as fixed.
  assert.match(panel, /const seriesFixed = stored\.series !== "" && s\.receipt_series_correctable !== true;/);
  assert.match(panel, /\.\.\.\(seriesFixed \? \{ series: stored\.series \} : \{\}\)/, "a draft can override the stored series");
  assert.match(panel, /setShelterReceipts\(s\.id, rd\.series,/, "the save no longer sends the series shown");
});

test("the receipt series can be corrected while nothing has been issued under it (#rcpsx)", () => {
  // 0462: the database refuses a changed series only once a receipt carries it, and says which through
  // product_admin_shelters().receipt_series_correctable. The box unlocks on exactly that, and says why.
  assert.match(panel, /receipt_series_correctable\?: boolean \| null;/, "the row does not carry the database's answer");
  assert.match(panel, /const seriesCorrectable = stored\.series !== "" && !seriesFixed;/);
  assert.match(panel, /\{seriesCorrectable && <span[^>]*>\{p\.receiptsSeriesCorrectable\}<\/span>\}/, "the box unlocks without saying why");
  assert.doesNotMatch(panel, /receipt_series_correctable\s*(===|!==)\s*false/, "a missing answer must read as locked, not unlocked");
});

test("the website check does not ask for the authenticator code, and still asks for a product administrator", () => {
  // Lutan, 2026-12-28: without the code the check was refused in silence and a finished shelter read "Still being set up".
  const actions = read("./actions.ts");
  for (const fn of ["checkShelterHost(host: string)", "checkShelterHosts(hosts: string[])"]) {
    const start = actions.indexOf(`export async function ${fn}`);
    assert.ok(start >= 0, `${fn} is gone`);
    const body = actions.slice(start, actions.indexOf("\n}\n", start));
    assert.match(body, /isProductAdmin\(\)/, `${fn} no longer asks for a product administrator`);
    assert.doesNotMatch(body, /hasTwoStep/, `${fn} asks for the authenticator code again`);
  }
});

test("a website nobody could check never reads as a shelter still being set up", () => {
  assert.match(panel, /if \(!otherStepsDone\(s\)\) return "setup";\s*return websiteLive\(s, site\) \? "ready" : websiteUnchecked\(s, site\) \? "unchecked" : "setup";/);
  assert.match(panel, /!\(x\.key === "host" && websiteUnchecked\(s, siteOf\(s\)\)\)/, "an unchecked address is offered as the next step again");
});
