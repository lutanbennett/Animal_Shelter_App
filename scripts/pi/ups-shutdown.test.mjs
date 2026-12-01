import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, parseFlags } from "./ups-shutdown.mjs";

// The limits the service ships with, written out so these tests do not move when the defaults do.
const L = { shutdownVolts: 23.5, warnVolts: 24.3, shutdownMinutes: 90, warnMinutes: 60 };
const at = (opts) => decide({ limits: L, secondsOnBattery: 0, voltage: null, ...opts });
const onBattery = (opts) => at({ flags: parseFlags("OB DISCHRG"), ...opts });

test("ups.status is read as a flag list", () => {
  assert.deepEqual([...parseFlags("OL CHRG")].sort(), ["CHRG", "OL"]);
  assert.deepEqual([...parseFlags("  OB   DISCHRG  ")].sort(), ["DISCHRG", "OB"]);
  assert.deepEqual([...parseFlags("")], []);
  assert.deepEqual([...parseFlags(null)], []);
  assert.deepEqual([...parseFlags(undefined)], []);
});

test("on mains, nothing happens however low the voltage reads", () => {
  // A low reading on mains is a battery that needs replacing, which is the tile's job, not a shutdown.
  for (const voltage of [27.4, 24.0, 20.0, null]) {
    assert.equal(at({ flags: parseFlags("OL CHRG"), voltage }).action, "none");
  }
});

test("DISCHRG on its own still counts as on battery", () => {
  const d = at({ flags: parseFlags("DISCHRG"), voltage: 23.0 });
  assert.equal(d.action, "shutdown");
});

test("the floor shuts down, and just above it does not", () => {
  assert.equal(onBattery({ voltage: 23.5 }).action, "shutdown", "at the floor");
  assert.equal(onBattery({ voltage: 23.4 }).action, "shutdown", "below the floor");
  assert.equal(onBattery({ voltage: 23.6 }).action, "warn", "just above the floor is a warning, not a shutdown");
  assert.match(onBattery({ voltage: 23.5 }).why, /23\.5 V floor/);
});

test("the voltages measured during the real cut of 2026-12-01 do NOT trigger it", () => {
  // 25.4 as the load came on, 25.0 after an hour. Neither should have shut the Pi down.
  assert.equal(onBattery({ voltage: 25.4, secondsOnBattery: 60 }).action, "none");
  assert.equal(onBattery({ voltage: 25.0, secondsOnBattery: 59 * 60 }).action, "none");
});

test("the UPS's own low-battery flag shuts down at once, whatever the voltage", () => {
  const d = onBattery({ voltage: 26.0, secondsOnBattery: 10 });
  assert.equal(d.action, "none", "26 V ten seconds in is fine...");
  const lb = at({ flags: parseFlags("OB DISCHRG LB"), voltage: 26.0, secondsOnBattery: 10 });
  assert.equal(lb.action, "shutdown", "...but LB overrides it");
  assert.match(lb.why, /low-battery flag/);
});

test("the time backstop fires even while the voltage still looks healthy", () => {
  assert.equal(onBattery({ voltage: 25.0, secondsOnBattery: 89 * 60 }).action, "warn");
  const d = onBattery({ voltage: 25.0, secondsOnBattery: 90 * 60 });
  assert.equal(d.action, "shutdown");
  assert.match(d.why, /90 min backstop/);
  assert.match(d.why, /still reads 25 V/, "it should say the voltage disagreed");
});

test("an unreadable voltage never shuts it down on its own, but the clock still can", () => {
  assert.equal(onBattery({ voltage: null, secondsOnBattery: 0 }).action, "none");
  assert.equal(onBattery({ voltage: null, secondsOnBattery: 30 * 60 }).action, "none");
  const d = onBattery({ voltage: null, secondsOnBattery: 90 * 60 });
  assert.equal(d.action, "shutdown");
  assert.match(d.why, /cannot be read/);
});

test("warnings come from either signal, and a shutdown reason always wins over a warning one", () => {
  assert.equal(onBattery({ voltage: 24.3, secondsOnBattery: 60 }).action, "warn", "voltage warning");
  assert.equal(onBattery({ voltage: 26.0, secondsOnBattery: 60 * 60 }).action, "warn", "time warning");
  // Both warnings AND a shutdown condition: the shutdown must be what comes back.
  assert.equal(onBattery({ voltage: 23.0, secondsOnBattery: 60 * 60 }).action, "shutdown");
});

test("battery.charge cannot reach the decision at all", () => {
  // The fault this script exists for: on 2026-12-01 the charge read 95 when the truth was ~58.
  // decide() takes no charge argument, so passing one must change nothing. If this test has to be
  // edited to add a charge, the thing it guards has been undone — read the script's header.
  const plain = onBattery({ voltage: 25.0, secondsOnBattery: 30 * 60 });
  for (const charge of [0, 10, 58, 95, 100]) {
    const withCharge = decide({
      limits: L,
      flags: parseFlags("OB DISCHRG"),
      voltage: 25.0,
      secondsOnBattery: 30 * 60,
      charge,
      batteryCharge: charge,
    });
    assert.deepEqual(withCharge, plain, `a charge of ${charge} must make no difference`);
  }
  assert.equal(plain.action, "none");
});

test("a shutdown at 10% charge, the trigger NUT would have used, is not this script's trigger", () => {
  // Same moment as the real cut: charge said 95 and would not have fired; voltage said 25.0 and
  // correctly did not fire either. The point is that only one of them was telling the truth.
  const d = onBattery({ voltage: 25.0, secondsOnBattery: 59 * 60 });
  assert.equal(d.action, "none");
  assert.match(d.why, /battery 25 V/);
  assert.doesNotMatch(d.why, /charge/i, "the reason must never quote a charge");
});

test("the limits are honoured rather than hard-coded", () => {
  const tight = { shutdownVolts: 26.0, warnVolts: 26.5, shutdownMinutes: 5, warnMinutes: 2 };
  assert.equal(decide({ limits: tight, flags: parseFlags("OB"), voltage: 25.0, secondsOnBattery: 0 }).action, "shutdown");
  assert.equal(decide({ limits: tight, flags: parseFlags("OB"), voltage: 27.0, secondsOnBattery: 5 * 60 }).action, "shutdown");
  assert.equal(decide({ limits: tight, flags: parseFlags("OB"), voltage: 27.0, secondsOnBattery: 2 * 60 }).action, "warn");
});
