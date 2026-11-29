import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import { askPiAboutUps, judgeUps, notOnPi, NutError, parseNutList, readNutVars, unreadableJudgement } from "./ups.ts";

// The Pi's real answer on 2026-11-29 (driver/device lines trimmed), so the
// parser is pinned to what NUT actually says, not to a guess at it.
const REAL = [
  "BEGIN LIST VAR ups",
  'VAR ups battery.charge "100"',
  'VAR ups battery.charge.low "10"',
  'VAR ups battery.runtime "3600"',
  'VAR ups battery.voltage "27.4"',
  'VAR ups output.voltage "4.2"',
  'VAR ups ups.load "0"',
  'VAR ups ups.mfr "1 "',
  'VAR ups ups.status "OL"',
  "END LIST VAR ups",
  "OK Goodbye",
].join("\n");

const vars = (o) => new Map(Object.entries(o));

test("parses the Pi's real answer", () => {
  const v = parseNutList(REAL);
  assert.equal(v.get("ups.status"), "OL");
  assert.equal(v.get("battery.charge"), "100");
  assert.equal(v.get("ups.mfr"), "1 ");
});

test("an ERR line is NUT's code, not a parse failure", () => {
  assert.throws(() => parseNutList("ERR DRIVER-NOT-CONNECTED\n"), (e) => e instanceof NutError && e.code === "DRIVER-NOT-CONNECTED");
  assert.throws(() => parseNutList("BEGIN LIST VAR ups\nVAR ups ups.status \"OL\"\n"), (e) => e instanceof NutError && e.code === "TRUNCATED");
});

test("the real reading is green, and only the four trusted readings reach the facts", () => {
  const j = judgeUps(parseNutList(REAL));
  assert.equal(j.state, "ok");
  assert.deepEqual(j.facts, { status: "OL", charge: 100, voltage: 27.4, runtimeEstimateSeconds: 3600, unreadable: null });
});

test("a zero load is not a fault (only a ~7 W access point is on the UPS)", () => {
  assert.equal(judgeUps(vars({ "ups.status": "OL", "battery.charge": "100", "ups.load": "0" })).state, "ok");
});

test("replace-battery and low-battery are red whatever the charge says", () => {
  assert.equal(judgeUps(vars({ "ups.status": "OL RB", "battery.charge": "100" })).state, "fail");
  assert.equal(judgeUps(vars({ "ups.status": "OB LB", "battery.charge": "60" })).state, "fail");
});

test("charge thresholds: 20% or less red, under 50% amber, 50% green", () => {
  assert.equal(judgeUps(vars({ "ups.status": "OL CHRG", "battery.charge": "20" })).state, "fail");
  assert.equal(judgeUps(vars({ "ups.status": "OL CHRG", "battery.charge": "49" })).state, "warn");
  assert.equal(judgeUps(vars({ "ups.status": "OL", "battery.charge": "50" })).state, "ok");
});

test("on battery is amber with the reason; an unknown or missing status is amber", () => {
  const ob = judgeUps(vars({ "ups.status": "OB DISCHRG", "battery.charge": "90" }));
  assert.equal(ob.state, "warn");
  assert.match(ob.error, /mains is off/);
  assert.equal(judgeUps(vars({ "ups.status": "BYPASS", "battery.charge": "90" })).state, "warn");
  assert.equal(judgeUps(vars({ "battery.charge": "90" })).state, "warn");
  assert.equal(judgeUps(vars({ "ups.status": "OL" })).state, "warn");
});

test("not on the Pi is grey; an unreadable NUT is amber, never red", () => {
  assert.equal(notOnPi().state, "off");
  assert.equal(notOnPi().facts.unreadable, "notOnPi");
  for (const err of [new NutError("DRIVER-NOT-CONNECTED"), new NutError("DATA-STALE"), new NutError("UNKNOWN-UPS"), Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" })]) {
    const j = unreadableJudgement(err);
    assert.equal(j.state, "warn");
    assert.ok(j.facts.unreadable);
  }
});

/** A stand-in upsd on a free port that answers `reply` to whatever it is sent, or stays silent. */
async function fakeUpsd(reply) {
  const server = createServer((socket) => {
    socket.once("data", () => {
      if (reply !== null) socket.write(reply);
    });
    socket.on("error", () => {});
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return { port: server.address().port, close: () => new Promise((r) => server.close(r)) };
}

test("a real TCP round trip reads the variables", async () => {
  const s = await fakeUpsd(REAL + "\n");
  try {
    const v = await readNutVars({ port: s.port });
    assert.equal(v.get("ups.status"), "OL");
  } finally {
    await s.close();
  }
});

test("NUT's ERR answer comes back as its code", async () => {
  const s = await fakeUpsd("ERR DRIVER-NOT-CONNECTED\n");
  try {
    await assert.rejects(readNutVars({ port: s.port }), (e) => e instanceof NutError && e.code === "DRIVER-NOT-CONNECTED");
  } finally {
    await s.close();
  }
});

test("a silent upsd times out quickly instead of hanging the page", async () => {
  const s = await fakeUpsd(null);
  try {
    const started = Date.now();
    await assert.rejects(readNutVars({ port: s.port, timeoutMs: 300 }), /no reply/);
    assert.ok(Date.now() - started < 2_000);
  } finally {
    await s.close();
  }
});

test("nothing listening is refused, not hung", async () => {
  const s = await fakeUpsd(null);
  const port = s.port;
  await s.close();
  await assert.rejects(readNutVars({ port, timeoutMs: 2_000 }), (e) => e.code === "ECONNREFUSED");
});

/* ---- the Worker asking the Pi (#upsml) ---------------------------------- */

const feed = (state, numbers = {}) => async (url, init) => {
  feed.seen = { url, headers: init.headers };
  return Response.json({ checks: { ups: { state } }, numbers });
};

test("askPiAboutUps: sends the feed token and origin key to the Pi's own health feed", async () => {
  const r = await askPiAboutUps("pi.example", "ok-key", "tok", feed("ok", { upsBatteryChargePercent: 100, upsOnBattery: false }));
  assert.equal(feed.seen.url, "https://pi.example/api/status/health");
  assert.equal(feed.seen.headers.authorization, "Bearer tok");
  assert.equal(feed.seen.headers["x-origin-key"], "ok-key");
  assert.equal(r.state, "ok");
  assert.equal(r.facts.status, "OL");
  assert.equal(r.facts.charge, 100);
});

test("askPiAboutUps: a red UPS on the Pi is red here, with a reason built from the numbers", async () => {
  const r = await askPiAboutUps("pi.example", "", "tok", feed("fail", { upsBatteryChargePercent: 12, upsOnBattery: true, upsRuntimeEstimateMinutes: 4 }));
  assert.equal(r.state, "fail");
  assert.match(r.error, /failing: on battery \(mains off\), charge 12%, the unit estimates 4 min left/);
  assert.equal(r.facts.runtimeEstimateSeconds, 240);
});

test("askPiAboutUps: a refused or unreachable feed is amber, never red, never green", async () => {
  const refused = await askPiAboutUps("pi.example", "", "bad", async () => new Response("", { status: 401 }));
  assert.equal(refused.state, "warn");
  assert.match(refused.error, /answered 401/);
  const down = await askPiAboutUps("pi.example", "", "tok", async () => { throw new Error("ECONNREFUSED"); });
  assert.equal(down.state, "warn");
  assert.equal(down.facts.unreadable, "noAnswer");
  const garbled = await askPiAboutUps("pi.example", "", "tok", feed("purple"));
  assert.equal(garbled.state, "warn");
});
