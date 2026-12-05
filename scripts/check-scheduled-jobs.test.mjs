import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { findPiProblems, findProblems, readJobs, readPiJobs } from "./lib/scheduled-jobs.mjs";

test("the real repository is clean, and the four jobs read as the decision file says", () => {
  assert.deepEqual(findProblems("."), []);
  const by = Object.fromEntries(readJobs(".").jobs.map((j) => [j.fn, j]));
  for (const f of ["runCalendarSweep", "runMerchSupplierEmails", "runLabelDrafts"]) {
    assert.ok(by[f].outside && by[f].archived, f + " acts outside and skips a closed shelter");
  }
  assert.ok(by.runReportPhotoRetention.outside && !by.runReportPhotoRetention.archived && by.runReportPhotoRetention.exempt);
});

function repo(files) {
  const root = mkdtempSync(join(tmpdir(), "schedjobs-"));
  for (const [f, t] of Object.entries(files)) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    writeFileSync(join(root, f), t);
  }
  return root;
}
const worker = (marker = "") => `const w = {
  async scheduled(c, env) {
    ${marker}
    await reportStage(env, "x", await runNewMail(env));
  },
};
async function runNewMail(env) {
  const r = new Request(env.STATUS_ALERT_SITE + "/api/new/mail", { method: "POST" });
  return openNext.fetch(r);
}`;
const route = (extra) => `import { go } from "@/lib/new/mail";\nexport async function POST() { await go(); }\n${extra}`;

test("a NEW job that sends mail and never reads archived_at goes red", () => {
  const root = repo({ "worker/index.mjs": worker(), "src/app/api/new/mail/route.ts": route(""), "src/lib/new/mail.ts": "await sendEmail(to); await db.from('shelters').select()" });
  const p = findProblems(root);
  assert.equal(p.length, 1);
  assert.match(p[0], /runNewMail \(sends mail\) never considers archived_at/);
});
test("the same job passes once it reads archived_at", () => {
  const root = repo({ "worker/index.mjs": worker(), "src/app/api/new/mail/route.ts": route(""), "src/lib/new/mail.ts": "await sendEmail(to); db.from('shelters').is('archived_at', null)" });
  assert.deepEqual(findProblems(root), []);
});
test("a recorded exemption with a reason passes; one with no reason does not", () => {
  const files = { "src/app/api/new/mail/route.ts": route(""), "src/lib/new/mail.ts": "await sendEmail(to)" };
  assert.deepEqual(findProblems(repo({ ...files, "worker/index.mjs": worker("// writer-outside-db: no-archived-skip — retention still purges") })), []);
  assert.equal(findProblems(repo({ ...files, "worker/index.mjs": worker("// writer-outside-db: no-archived-skip —") })).length, 1);
});
test("a job that stays inside the database is not flagged", () => {
  const root = repo({ "worker/index.mjs": worker(), "src/app/api/new/mail/route.ts": route(""), "src/lib/new/mail.ts": "await db.from('t').delete()" });
  assert.deepEqual(findProblems(root), []);
});
test("a reader that finds no jobs says it is blind rather than clean", () => {
  assert.match(findProblems(repo({ "worker/index.mjs": "export default {};" })).join(), /blind/);
});

// ---- The Pi arm (#abt3d), proved on scratch copies of the repo's own Pi files, never the Pi.

function scratch() {
  const dir = mkdtempSync(join(tmpdir(), "pi-jobs-"));
  cpSync("scripts/pi", join(dir, "scripts/pi"), { recursive: true });
  cpSync("scripts/backup.mjs", join(dir, "scripts/backup.mjs"));
  cpSync("src/lib/google", join(dir, "src/lib/google"), { recursive: true });
  return dir;
}
const edit = (dir, p, f) => writeFileSync(join(dir, p), f(readFileSync(join(dir, p), "utf8")));

test("the repo as it stands: four Pi jobs, no problems", () => {
  assert.deepEqual(readPiJobs(".").jobs.map((j) => j.fn), ["pi:drive-mirror", "pi:spare-clone", "pi:shelter-export-job", "pi:backup"]);
  assert.deepEqual(findPiProblems("."), []);
});

test("a mirror that never considers archived_at is named (the #offbd shape)", () => {
  const dir = scratch();
  try {
    edit(dir, "scripts/pi/drive-mirror.mjs", (s) => s.replaceAll("archived_at", "created_at"));
    const p = findPiProblems(dir);
    assert.equal(p.length, 1);
    assert.match(p[0], /^pi:drive-mirror .*never considers archived_at/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("a Pi timer nobody declared is named; declaring it again goes quiet", () => {
  const dir = scratch();
  try {
    const decl = join(dir, "scripts/pi/scheduled-jobs.json");
    const full = readFileSync(decl, "utf8");
    const j = JSON.parse(full);
    j.jobs = j.jobs.filter((x) => x.key !== "drive-mirror");
    writeFileSync(decl, JSON.stringify(j));
    assert.ok(findPiProblems(dir).some((p) => p.startsWith("scripts/pi/drive-mirror.timer: a Pi timer that is not declared")));
    writeFileSync(decl, full);
    assert.deepEqual(findPiProblems(dir), []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("a declared job whose timer is gone, or whose schedule moved, is named", () => {
  const dir = scratch();
  try {
    rmSync(join(dir, "scripts/pi/spare-clone.timer"));
    edit(dir, "scripts/pi/drive-mirror.timer", (s) => s.replace("04:00:00", "05:30:00"));
    const p = findPiProblems(dir);
    assert.ok(p.some((x) => /^pi:spare-clone: declared, but its timer/.test(x)));
    assert.ok(p.some((x) => /^pi:drive-mirror: declared schedule .* says '\*-\*-\* 05:30:00'/.test(x)));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("a cron line setup.sh installs and nobody declared is named; a declared cron line removed is named", () => {
  const dir = scratch();
  try {
    edit(dir, "scripts/pi/setup.sh", (s) => s + '\nX_CRON="15 2 * * * cd $HOME/x && node scripts/pi/drill-probe.mjs"\n');
    assert.ok(findPiProblems(dir).some((p) => /installs a cron line for scripts\/pi\/drill-probe\.mjs that is not declared/.test(p)));
    edit(dir, "scripts/pi/setup.sh", (s) => s.replace(/^BACKUP_CRON=.*$/m, ""));
    assert.ok(findPiProblems(dir).some((p) => /^pi:backup: declared as a cron job, but .* installs no cron line/.test(p)));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
