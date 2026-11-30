import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cancelledVisitLine } from "./calendar-notice.ts";
import { DEFAULT_SHELTER_NAMES, namesFromRow } from "../shelter-names-default.ts";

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

test("an unpopulated shelter row still falls back per field, as before", () => {
  assert.deepEqual(namesFromRow(null), DEFAULT_SHELTER_NAMES);
  assert.deepEqual(namesFromRow({ display_name: "  ", short_name: "Own" }), { displayName: DEFAULT_SHELTER_NAMES.displayName, shortName: "Own" });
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
  assert.match(alerts, /send\(mail, to, origin, names\)/, "runStatusAlerts passes each shelter audience's names");
  assert.match(src("./calendar-poll.ts"), /to, origin, names\)/, "tellAdmins passes the calendar's shelter's names");
  const drive = src("../google/shelter-drive-tokens.ts");
  assert.equal(drive.match(/to, origin, names\)/g)?.length, 2, "both Drive token mails name their shelter");
  assert.match(drive, /const names = namesFromRow\(shelter\)/, "from the shelter row read with its credentials");
  // #gbfki: no per-shelter `shelters` read inside the loop; the names ride on the credentials select.
  assert.doesNotMatch(drive, /from\("shelters"\)/);
});
