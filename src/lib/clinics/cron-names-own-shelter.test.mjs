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
  // The two cron-reached callers fixed by #g5z6q. src/lib/status/alerts.ts send() is cron-reached too and still calls it:
  // recorded in the decision file as found, not fixed, so it is deliberately not on this list yet.
  for (const f of ["./calendar-poll.ts", "../merch/supplier-email.ts"]) {
    assert.doesNotMatch(src(f), /\bshelterNames\(\)/, f);
    assert.match(src(f), /shelterNamesOf\(/, f);
  }
});
