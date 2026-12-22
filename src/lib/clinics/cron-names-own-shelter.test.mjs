import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cancelledVisitLine } from "./calendar-notice.ts";
import { DEFAULT_SHELTER_NAMES, PRODUCT_NAMES, namesFromRow } from "../shelter-names-default.ts";

// #g5z6q: a cron-composed notice names the shelter it is about, not the fallback. The cron calls the app with no
// x-shelter-id, so the request-reading shelterNames() would answer with the fallback shelter's names there.
const src = (f) => readFileSync(new URL(f, import.meta.url), "utf8");

test("two shelters' rows compose two different cancelled-visit lines, neither the fallback's", () => {
  const a = namesFromRow({ display_name: "Second Shelter Trust", short_name: "Second Shelter" });
  const b = namesFromRow({ display_name: "Third Paws Rescue", short_name: "Third Paws" });
  const la = cancelledVisitLine("Rex at City Vet", a.shortName);
  const lb = cancelledVisitLine("Rex at City Vet", b.shortName);
  assert.equal(la, "Rex at City Vet was cancelled in your calendar; it is cancelled in Second Shelter too.");
  assert.equal(lb, "Rex at City Vet was cancelled in your calendar; it is cancelled in Third Paws too.");
  for (const l of [la, lb]) assert.ok(!l.includes(DEFAULT_SHELTER_NAMES.shortName));
});

test("an unpopulated shelter row falls back per field to the PRODUCT, never to a customer", () => {
  assert.deepEqual(namesFromRow(null), PRODUCT_NAMES);
  assert.deepEqual(namesFromRow({ display_name: "  ", short_name: "Own" }), { displayName: PRODUCT_NAMES.displayName, shortName: "Own" });
  assert.notEqual(namesFromRow({}).displayName, DEFAULT_SHELTER_NAMES.displayName);
});

test("cron-reached files never call the request-reading shelterNames()", () => {
  // The cron-reached callers fixed by #g5z6q.
  for (const f of ["./calendar-poll.ts", "../merch/supplier-email.ts"]) {
    assert.doesNotMatch(src(f), /\bshelterNames\(\)/, f);
    assert.match(src(f), /shelterNamesOf\(/, f);
  }
});

test("status-alert send() takes the shelter's names, and every cron caller of it passes them", () => {
  // send() keeps the request-reading fallback ONLY for a caller that passes no names (a platform mail, a request).
  const alerts = src("../status/alerts.ts");
  assert.match(alerts, /export async function send\([^)]*names\?: ShelterNames/s);
  assert.equal(alerts.match(/\bshelterNames\(\)/g)?.length, 1, "send() reads the request's names once, only as its fallback");
  assert.match(alerts, /send\(mail, to, origin, names, g\.audience/, "runStatusAlerts passes each shelter audience's names, then its id for the logo (#mlogo)");
  assert.match(src("./calendar-poll.ts"), /to, origin, names\)/, "tellAdmins passes the calendar's shelter's names");
  const drive = src("../google/shelter-drive-tokens.ts");
  assert.equal(drive.match(/to, origin, names\)/g)?.length, 2, "both Drive token mails name their shelter");
  assert.match(drive, /const names = namesFromRow\(shelter\)/, "from the shelter row read with its credentials");
  // #gbfki: no per-shelter `shelters` read inside the loop; the names ride on the credentials select.
  assert.doesNotMatch(drive, /from\("shelters"\)/);
});

test("every caller of the request-reading shelterNames() is on the reviewed list (#g5z6q)", async () => {
  // The helper keeps its fallback (docs/decisions/2026-12-01-alert-run-after-count.md): refusing would break the root
  // layout and every page on a host with no shelter. Instead every call site carries a verdict here, so a NEW caller
  // (above all one a cron route reaches) fails this test until someone has decided it has a request in hand.
  const reviewed = new Set([
    "src/app/admin/website/pages/[slug]/page.tsx", // page
    "src/app/AppHeader.tsx", // page header
    "src/app/layout.tsx", // root layout
    "src/app/manual/pdf/route.ts", // signed-in download, a request
    "src/lib/archive/archive-deceased-resident.ts", // server action, a request
    "src/lib/i18n/get-t.ts", // pages and actions; cron files must not call getT for wording (see the decision file)
    "src/lib/shelter-settings.ts", // the helper itself
    "src/lib/status/alerts.ts", // send()'s fallback only, for a platform mail or a request; asserted above
  ]);
  const { readdirSync, statSync } = await import("node:fs");
  const { join, relative } = await import("node:path");
  const root = new URL("../../../", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
  const found = [];
  const walk = (d) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx|mjs)$/.test(n) && !/\.test\./.test(n)) {
        const body = readFileSync(p, "utf8");
        if (/(await|return)\s+shelterNames\(\)|\(await shelterNames\(\)\)|Promise\.all\(\[[^\]]*\bshelterNames\(\)/.test(body)) found.push(relative(root, p).split("\\").join("/"));
      }
    }
  };
  walk(join(root, "src"));
  walk(join(root, "worker"));
  for (const f of found) assert.ok(reviewed.has(f), `${f} calls shelterNames(): give it a verdict in this list, or use shelterNamesOf(id)`);
  assert.ok(found.length >= 6, `the scan found too few callers (${found.length}); it is not looking where it should`);
});
