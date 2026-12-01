// End to end, against a FAKE UPS: does the watcher actually order a shutdown?
//
// The unit tests next door prove the decision. They cannot prove the thing that matters on the
// night — that a shutdown decision reaches a shutdown command — because the only honest way to
// see that for real is to pull the mains and let the battery run flat, which damages the battery
// and takes the machine down with it. So this stands up a socket that speaks NUT's protocol, feeds
// it the readings of a battery that has sagged, and points the shutdown command at a file.
import { test } from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { main, readConfig } from "./ups-shutdown.mjs";

/** A NUT server that answers one LIST VAR with the readings given. */
function fakeNut(vars) {
  const server = net.createServer((socket) => {
    socket.setEncoding("utf8");
    socket.on("data", (chunk) => {
      if (!chunk.includes("LIST VAR ups")) return;
      const body = Object.entries(vars).map(([k, v]) => `VAR ups ${k} "${v}"`).join("\n");
      socket.write(`BEGIN LIST VAR ups\n${body}\nEND LIST VAR ups\nOK Goodbye\n`);
    });
    socket.on("error", () => {});
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

function scratch() {
  const dir = mkdtempSync(join(tmpdir(), "ups-shutdown-"));
  const sentinel = join(dir, "went-down");
  const writer = join(dir, "write-sentinel.mjs");
  // The stand-in for `systemctl poweroff`. Passed as an argv array, so the path may hold spaces.
  writeFileSync(writer, "import { writeFileSync } from 'node:fs';\nwriteFileSync(process.argv[2], 'ordered');\n");
  return { dir, sentinel, writer, voltLog: join(dir, "volts.csv"), statusFile: join(dir, "status.json") };
}

const configFor = (s, port, over = {}) => ({
  ...readConfig({ UPS_NUT_HOST: "127.0.0.1", UPS_NUT_PORT: String(port) }, []),
  pollMs: 1,
  maxPolls: 1,
  voltLog: s.voltLog,
  statusFile: s.statusFile,
  shutdownArgv: [process.execPath, s.writer, s.sentinel],
  ...over,
});

const settle = async (check, tries = 60) => {
  for (let i = 0; i < tries; i++) {
    if (check()) return true;
    await new Promise((r) => setTimeout(r, 25));
  }
  return check();
};

test("a sagging battery on a real socket orders the shutdown command", async () => {
  const server = await fakeNut({
    "ups.status": "OB DISCHRG",
    "battery.voltage": "22.9",
    // The reading that lied on 2026-12-01. It must not keep the Pi up.
    "battery.charge": "95",
    "battery.runtime": "3420",
  });
  const s = scratch();
  try {
    assert.equal(await main(configFor(s, server.address().port)), 0);
    assert.ok(await settle(() => existsSync(s.sentinel)), "the shutdown command should have run");
    assert.equal(readFileSync(s.sentinel, "utf8"), "ordered");

    const status = JSON.parse(readFileSync(s.statusFile, "utf8"));
    assert.equal(status.action, "shutdown");
    assert.equal(status.volts, 22.9);
    assert.match(status.why, /22\.9 V/);

    const csv = readFileSync(s.voltLog, "utf8").trim().split("\n");
    assert.match(csv[0], /^when,seconds_on_battery,volts,status/, "a header, so the file reads on its own");
    assert.equal(csv.length, 2, "one sample logged");
    assert.match(csv[1], /,22\.9,/, "the voltage is recorded");
    assert.match(csv[1], /,95,/, "the charge is recorded too, as a record");
    assert.match(csv[1], /shutdown/);
  } finally {
    server.close();
  }
});

test("the same battery with --dry-run orders nothing", async () => {
  const server = await fakeNut({ "ups.status": "OB DISCHRG", "battery.voltage": "22.9", "battery.charge": "95" });
  const s = scratch();
  try {
    await main(configFor(s, server.address().port, { dryRun: true }));
    // Give it the same grace the real test gets, so this cannot pass by being fast.
    await settle(() => existsSync(s.sentinel));
    assert.equal(existsSync(s.sentinel), false, "--dry-run must never run the shutdown command");
    assert.equal(JSON.parse(readFileSync(s.statusFile, "utf8")).action, "shutdown", "but it still says what it would do");
  } finally {
    server.close();
  }
});

test("a healthy battery on mains orders nothing and logs no sample", async () => {
  const server = await fakeNut({ "ups.status": "OL CHRG", "battery.voltage": "27.2", "battery.charge": "96" });
  const s = scratch();
  try {
    await main(configFor(s, server.address().port));
    await settle(() => existsSync(s.sentinel));
    assert.equal(existsSync(s.sentinel), false);
    assert.equal(existsSync(s.voltLog), false, "the discharge log only fills up while on battery");
    const status = JSON.parse(readFileSync(s.statusFile, "utf8"));
    assert.equal(status.action, "none");
    assert.equal(status.why, "on mains");
  } finally {
    server.close();
  }
});

test("nothing listening is reported, not acted on", async () => {
  // The fault mode that must never shut the Pi down: NUT gone while the mains are fine.
  const free = await fakeNut({});
  const port = free.address().port;
  free.close();
  await new Promise((r) => setTimeout(r, 50));
  const s = scratch();
  await main(configFor(s, port));
  await settle(() => existsSync(s.sentinel));
  assert.equal(existsSync(s.sentinel), false, "an unreadable UPS must not cause a shutdown");
  const status = JSON.parse(readFileSync(s.statusFile, "utf8"));
  assert.equal(status.readable, false);
  assert.equal(status.action, "none");
  assert.equal(status.consecutiveFailures, 1);
});

test("the UPS's own low-battery flag reaches the shutdown command", async () => {
  // Voltage comfortably healthy, so only LB can explain a shutdown.
  const server = await fakeNut({ "ups.status": "OB DISCHRG LB", "battery.voltage": "26.4", "battery.charge": "80" });
  const s = scratch();
  try {
    await main(configFor(s, server.address().port));
    assert.ok(await settle(() => existsSync(s.sentinel)), "LB should have shut it down");
    assert.match(JSON.parse(readFileSync(s.statusFile, "utf8")).why, /low-battery flag/);
  } finally {
    server.close();
  }
});

test("a garbled answer is a read failure, not a reason to shut down", async () => {
  const server = await fakeNut({});
  // Answer something that is not a VAR list at all.
  server.close();
  const noisy = net.createServer((socket) => {
    socket.on("data", () => socket.write("ERR DRIVER-NOT-CONNECTED\n"));
    socket.on("error", () => {});
  });
  await new Promise((r) => noisy.listen(0, "127.0.0.1", r));
  const s = scratch();
  try {
    await main(configFor(s, noisy.address().port));
    await settle(() => existsSync(s.sentinel));
    assert.equal(existsSync(s.sentinel), false);
    const status = JSON.parse(readFileSync(s.statusFile, "utf8"));
    assert.equal(status.readable, false);
    assert.match(status.why, /DRIVER-NOT-CONNECTED/);
  } finally {
    noisy.close();
  }
});

test("readConfig takes its numbers from the environment, and ignores nonsense", async () => {
  const c = readConfig({ UPS_SHUTDOWN_VOLTS: "22", UPS_SHUTDOWN_MINUTES: "45", UPS_POLL_SECONDS: "5" }, []);
  assert.equal(c.limits.shutdownVolts, 22);
  assert.equal(c.limits.shutdownMinutes, 45);
  assert.equal(c.pollMs, 5000);
  assert.deepEqual(c.shutdownArgv, ["/usr/bin/systemctl", "poweroff"]);

  const bad = readConfig({ UPS_SHUTDOWN_VOLTS: "soon" }, []);
  assert.equal(bad.limits.shutdownVolts, 23.5, "a nonsense threshold falls back to the default, it does not become 0");

  const cli = readConfig({}, ["--dry-run", "--max-polls", "3", "--poll-seconds", "2"]);
  assert.equal(cli.dryRun, true);
  assert.equal(cli.maxPolls, 3);
  assert.equal(cli.pollMs, 2000);
  assert.equal(readConfig({}, []).maxPolls, Infinity, "by default it runs until stopped");
});
