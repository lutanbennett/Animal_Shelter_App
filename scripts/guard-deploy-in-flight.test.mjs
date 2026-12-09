import { test } from "node:test";
import assert from "node:assert/strict";
import { deployInFlightRefusal, pickDeployRuns } from "./lib/deploy-in-flight.mjs";

const row = (ProcessId, CommandLine, Name = "node.exe") => ({ ProcessId, Name, CommandLine });

test("a deploy, the locked build and the OpenNext CLI are all seen", () => {
  const table = [
    row(1, '"C:\\Program Files\\nodejs\\node.exe" scripts/deploy.mjs --env production'),
    row(2, "node scripts/locked-opennext-build.mjs"),
    row(3, "node -r ./scripts/win-junction-symlinks.cjs node_modules/@opennextjs/cloudflare/dist/cli/index.js build"),
    row(4, 'node "C:\\x\\scripts\\deploy.mjs" --env uat'),
  ];
  assert.deepEqual(pickDeployRuns(table, 0).map((r) => r.pid), [1, 2, 3, 4]);
});

test("look-alikes are not a deploy", () => {
  const table = [
    row(1, "node --test scripts/deploy.test.mjs"),
    row(2, "node scripts/deploy.mjs --env production --plan"),
    row(3, "node node_modules/next/dist/bin/next dev --port 3003"),
    row(4, 'powershell -Command "node scripts/deploy.mjs"', "powershell.exe"),
    row(5, "node scripts/guard-deploy-in-flight.mjs"),
    row(6, null),
  ];
  assert.deepEqual(pickDeployRuns(table, 0), []);
  assert.equal(deployInFlightRefusal(table, 0), null);
});

test("the refusal names the process and never tells anyone to kill it", () => {
  const message = deployInFlightRefusal([row(42, "node scripts/deploy.mjs --env production")], 0);
  assert.match(message, /pid 42/);
  assert.doesNotMatch(message, /taskkill/i);
});

test("an unreadable process table refuses", () => {
  assert.match(deployInFlightRefusal(null), /could not read/);
});
