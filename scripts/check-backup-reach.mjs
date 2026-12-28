// Can this machine REACH the backups in Cloudflare R2? (#bktok, R2 only since #wsadd t9)
// Run: node scripts/check-backup-reach.mjs [--env production|uat|test]
//
// It lists the bucket with the configured BACKUP_R2_* settings. READ-ONLY, and
// deliberately not in CI or gates.
//
// Exit 0: everything that could be checked is fine (NOT CHECKED is not a failure).
// Exit 1: the bucket cannot be listed, or production has had no new dump for STALE_HOURS.
// docs/decisions/2026-12-28-backups-r2-only.md
import { existsSync } from "node:fs";
import { dumpTime } from "./lib/backup-prune.mjs";
import { ENVIRONMENTS, envFile, loadEnv } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { r2Config, r2List } from "./lib/r2.mjs";

const STALE_HOURS = 48; // nightly job; one missed night is not an alarm

const i = process.argv.indexOf("--env");
const wanted = i < 0 ? ENVIRONMENTS : [process.argv[i + 1]];
if (wanted.some((e) => !ENVIRONMENTS.includes(e))) {
  console.error(`--env must be one of ${ENVIRONMENTS.join(", ")}.`);
  await exitWith(2);
} else {
  let failed = false;
  for (const name of wanted) {
    console.log(`\n== ${name}`);
    failed = (await checkR2(name)) || failed;
  }
  await exitWith(failed ? 1 : 0);
}

/** Returns true when this environment FAILS. */
async function checkR2(name) {
  const notChecked = (why) => (console.log(`NOT CHECKED  R2: ${why}`), false);
  if (name !== "test" && !existsSync(envFile(name))) return notChecked(`${envFile(name)} is not in this checkout.`);
  try {
    const config = r2Config(loadEnv(name));
    if (!config) return notChecked("no BACKUP_R2_* settings here.");
    const names = (await r2List(config, `lannacare-${name}-`)).map((o) => o.key).filter((k) => dumpTime(k)).sort().reverse();
    const hours = names.length ? Math.round((Date.now() - dumpTime(names[0])) / 3_600_000) : null;
    const bad = hours === null || hours > STALE_HOURS;
    const verdict = !bad ? "PASS" : name === "production" ? "FAIL" : "NOTE";
    console.log(`${verdict}  R2 bucket ${config.bucket}: ` + (names.length ? `${names.length} ${name} dump(s); newest ${names[0]} (${hours} h ago).` : `no ${name} dump.`));
    return verdict === "FAIL";
  } catch (e) {
    console.log(`FAIL  R2: ${e.message}`);
    return true;
  }
}
