// The shelter's clock, in three zones that change their clocks and in Thailand, which does not.
// Run the whole file under TZ=UTC, TZ=America/New_York and TZ=Australia/Sydney: the answers must not
// depend on the process zone, only on the instant and the shelter's zone (#regst t5).
import test from "node:test";
import assert from "node:assert/strict";
import {
  formatDate,
  formatDateTime,
  shelterClock,
  shelterDateTimeWithOffset,
  shelterDayOf,
  shelterMidnight,
  shelterNoon,
  todayIso,
  zonedMoment,
} from "./format.ts";

const NY = "America/New_York";
const SYD = "Australia/Sydney";
const BKK = "Asia/Bangkok";
const iso = (d) => d.toISOString();

test("Thailand: nothing moves", () => {
  assert.equal(iso(shelterMidnight("2026-12-21")), "2026-12-20T17:00:00.000Z");
  assert.equal(iso(shelterNoon("2026-12-20")), "2026-12-20T05:00:00.000Z");
  assert.equal(shelterDateTimeWithOffset(shelterNoon("2026-12-20")), "2026-12-20T12:00:00+07:00");
  assert.equal(shelterDateTimeWithOffset(new Date("2026-10-20T16:30:00Z")), "2026-10-20T23:30:00+07:00");
  assert.equal(todayIso(new Date("2026-12-20T18:00:00Z")), "2026-12-21");
});

test("a time is drawn on the shelter's clock, not the process's", () => {
  // 02:30 Thai on 20 Dec. Under TZ=UTC the old dateParts() said 19 Dec, 19:30.
  assert.equal(formatDateTime("2026-12-19T19:30:00Z", "en"), "20 Dec 2026, 2:30");
  assert.equal(formatDateTime("2026-12-19T19:30:00Z", "th"), "20 ธ.ค. 2569 2:30");
  assert.equal(formatDate("2026-12-19T19:30:00Z", "en"), "20 Dec 2026");
  assert.equal(shelterClock("2026-12-19T19:30:00Z"), "02:30");
});

test("a date-only value is a day, in any zone", () => {
  assert.equal(formatDate("2026-09-20", "en"), "20 Sep 2026");
  assert.equal(formatDate("2026-09-20", "th"), "20 ก.ย. 2569");
});

test("the day at the same instant, per shelter", () => {
  const at = new Date("2026-12-22T01:00:00Z");
  assert.equal(todayIso(at, BKK), "2026-12-22");
  assert.equal(todayIso(at, NY), "2026-12-21");
  assert.equal(todayIso(at, SYD), "2026-12-22");
  assert.equal(shelterDayOf("2026-12-21T13:30:00Z", SYD), "2026-12-22");
  assert.equal(shelterClock("2026-12-22T01:00:00Z", NY), "20:00");
});

test("New York: the day the clocks go forward is 23 hours", () => {
  // 8 Mar 2026: 02:00 becomes 03:00.
  assert.equal(iso(shelterMidnight("2026-03-08", NY)), "2026-03-08T05:00:00.000Z");
  assert.equal(iso(shelterMidnight("2026-03-09", NY)), "2026-03-09T04:00:00.000Z");
  const len = shelterMidnight("2026-03-09", NY) - shelterMidnight("2026-03-08", NY);
  assert.equal(len / 3_600_000, 23);
  assert.equal(iso(shelterNoon("2026-03-08", NY)), "2026-03-08T16:00:00.000Z");
  assert.equal(shelterDateTimeWithOffset(shelterNoon("2026-03-08", NY), NY), "2026-03-08T12:00:00-04:00");
  assert.equal(shelterDateTimeWithOffset(new Date("2026-03-08T06:59:00Z"), NY), "2026-03-08T01:59:00-05:00");
  assert.equal(shelterDateTimeWithOffset(new Date("2026-03-08T07:00:00Z"), NY), "2026-03-08T03:00:00-04:00");
});

test("New York: the day the clocks go back is 25 hours", () => {
  // 1 Nov 2026: 02:00 becomes 01:00.
  assert.equal(iso(shelterMidnight("2026-11-01", NY)), "2026-11-01T04:00:00.000Z");
  assert.equal(iso(shelterMidnight("2026-11-02", NY)), "2026-11-02T05:00:00.000Z");
  assert.equal((shelterMidnight("2026-11-02", NY) - shelterMidnight("2026-11-01", NY)) / 3_600_000, 25);
  assert.equal(iso(shelterNoon("2026-11-01", NY)), "2026-11-01T17:00:00.000Z");
});

test("Sydney: both change-over days", () => {
  // 4 Oct 2026 forward (23 h), 5 Apr 2026 back (25 h).
  assert.equal(iso(shelterMidnight("2026-10-04", SYD)), "2026-10-03T14:00:00.000Z");
  assert.equal(iso(shelterMidnight("2026-10-05", SYD)), "2026-10-04T13:00:00.000Z");
  assert.equal((shelterMidnight("2026-10-05", SYD) - shelterMidnight("2026-10-04", SYD)) / 3_600_000, 23);
  assert.equal(iso(shelterMidnight("2026-04-05", SYD)), "2026-04-04T13:00:00.000Z");
  assert.equal(iso(shelterMidnight("2026-04-06", SYD)), "2026-04-05T14:00:00.000Z");
  assert.equal((shelterMidnight("2026-04-06", SYD) - shelterMidnight("2026-04-05", SYD)) / 3_600_000, 25);
  assert.equal(shelterDateTimeWithOffset(new Date("2026-12-21T13:00:00Z"), SYD), "2026-12-22T00:00:00+11:00");
});

test("a moment round-trips to the same wall time on every day of a changeover week", () => {
  for (const zone of [NY, SYD, BKK]) {
    for (const day of ["2026-03-07", "2026-03-08", "2026-03-09", "2026-10-03", "2026-10-04", "2026-10-05", "2026-11-01", "2026-04-05"]) {
      for (const hour of [0, 6, 12, 23]) {
        const at = zonedMoment(day, hour, 30, zone);
        assert.equal(shelterDayOf(at, zone), day, `${zone} ${day} ${hour}`);
        assert.equal(shelterClock(at, zone), `${String(hour).padStart(2, "0")}:30`, `${zone} ${day} ${hour}`);
      }
    }
  }
});

test("what is stored does not move in Thailand: same input, same value as the old arithmetic", () => {
  // Old adopter-update: new Date(now + 7h).toISOString().slice(0, 10). Old calendar-event: now + 7h with +07:00.
  for (const t of ["2026-01-01T00:00:00Z", "2026-06-30T16:59:59Z", "2026-06-30T17:00:00Z", "2026-12-31T23:59:59Z", "2027-02-28T10:15:30Z"]) {
    const at = new Date(t);
    const shifted = new Date(at.getTime() + 7 * 3600_000);
    assert.equal(todayIso(at), shifted.toISOString().slice(0, 10), t);
    assert.equal(shelterDateTimeWithOffset(at), `${shifted.toISOString().slice(0, 19)}+07:00`, t);
    assert.equal(shelterDayOf(t), at.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }), t);
  }
  for (const day of ["2026-01-01", "2026-12-20", "2027-02-28"]) {
    assert.equal(shelterDateTimeWithOffset(shelterNoon(day)), `${day}T12:00:00+07:00`);
    assert.equal(iso(shelterMidnight(day)), iso(new Date(`${day}T00:00:00+07:00`)));
  }
});
