// Invented tokens only. Run: node --test scripts/lib/shelter-drive-renew.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { driveOn } from "./shelter-drive.mjs";
const acct = { clientId: "c", clientSecret: "s", refreshToken: "r" };
function fake({ rejectFirstDrive = false, expiresIn = 3600 } = {}) {
  const log = { tokens: 0, drive: [] };
  let n = 0;
  const f = async (url, init) => {
    if (String(url).includes("oauth2")) { log.tokens++; return new Response(JSON.stringify({ access_token: "t" + log.tokens, expires_in: expiresIn }), { status: 200 }); }
    log.drive.push(init.headers.Authorization);
    if (rejectFirstDrive && n++ === 0) return new Response("no", { status: 401 });
    return new Response(JSON.stringify({ files: [] }), { status: 200 });
  };
  return { f, log };
}
test("one token serves many calls while it is fresh", async () => {
  const { f, log } = fake();
  const d = driveOn(acct, f);
  await d.call("/files"); await d.call("/files");
  assert.equal(log.tokens, 1);
});
test("an expired token is renewed", async () => {
  const { f, log } = fake({ expiresIn: 30 }); // inside the one-minute margin: always stale
  const d = driveOn(acct, f);
  await d.call("/files"); await d.call("/files");
  assert.equal(log.tokens, 2);
});
test("a 401 renews once and retries", async () => {
  const { f, log } = fake({ rejectFirstDrive: true });
  const d = driveOn(acct, f);
  await d.call("/files");
  assert.equal(log.tokens, 2);
  assert.deepEqual(log.drive, ["Bearer t1", "Bearer t2"]);
});
test("a download that is not 200 throws with the status", async () => {
  const d = driveOn(acct, async (u) => (String(u).includes("oauth2") ? new Response(JSON.stringify({ access_token: "t" }), { status: 200 }) : new Response("<html>", { status: 403 })));
  await assert.rejects(d.bytes("/files/x?alt=media"), /403/);
});
