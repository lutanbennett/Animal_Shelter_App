// Download a dump from Cloudflare R2, still encrypted, for a restore or a rehearsal. Read-only on R2.
//
//   node scripts/fetch-backup.mjs --env production --out C:\Temp\lannacare-restore            # the newest
//   node scripts/fetch-backup.mjs --env production --out <folder> --name lannacare-production-<ts>.dump.age
//
// Then: node scripts/restore-rehearsal.mjs <that file> --identity <private key file>
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ENCRYPTED_SUFFIX } from "./lib/backup-crypto.mjs";
import { loadEnv, parseEnvArg } from "./lib/env.mjs";
import { bail, runMain } from "./lib/exit.mjs";
import { insideRepoMessage } from "./lib/outside-repo.mjs";
import { r2Config, r2Get, r2List } from "./lib/r2.mjs";

await runMain(async () => {
  const { name: envName, rest: args } = parseEnvArg(process.argv.slice(2));
  const value = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null);
  const fail = (message) => {
    console.error(message);
    bail(1);
  };
  const out = value("--out");
  if (!out) fail("--out <folder> is required.");
  const refusal = insideRepoMessage("--out", out);
  if (refusal) fail(refusal);
  const config = r2Config(loadEnv(envName));
  if (!config) fail(`No BACKUP_R2_* settings for ${envName}.`);

  const prefix = `lannacare-${envName}-`;
  const dumps = (await r2List(config, prefix)).filter((o) => o.key.endsWith(ENCRYPTED_SUFFIX)).sort((a, b) => b.key.localeCompare(a.key));
  const wanted = value("--name");
  const object = wanted ? dumps.find((o) => o.key === wanted) : dumps[0];
  if (!object) fail(wanted ? `${wanted} is not in the bucket.` : `No ${envName} dump in the bucket.`);

  const body = await r2Get(config, object.key);
  if (body.length !== object.size) fail(`Downloaded ${body.length} bytes, R2 lists ${object.size}.`);
  mkdirSync(out, { recursive: true, mode: 0o700 });
  writeFileSync(join(out, object.key), body, { mode: 0o600 });
  console.log(`Wrote ${join(out, object.key)} (${object.size} bytes, still encrypted).`);
});
