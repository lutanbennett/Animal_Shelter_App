import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { generateIdentity, identityToRecipient } from "age-encryption";
import { decryptBackup } from "./lib/backup-crypto.mjs";
import { unzipFiles } from "./lib/shelter-export.mjs";
import { loadEnv, projectRef } from "./lib/env.mjs";
const here = resolve("."), main = "C:/Development/Animal_Shelter_App", out = process.argv[2];
process.chdir(main);
const env = loadEnv("uat"), ref = projectRef(env), H = { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}` };
const api = "https://api.supabase.com/v1/projects/" + ref;
const p = (await (await fetch(api + "/config/database/pooler", { headers: H })).json()).find((x) => x.database_type === "PRIMARY");
const url = `postgresql://${p.db_user}:${encodeURIComponent(env.SUPABASE_DB_PASSWORD)}@${p.db_host}:5432/${p.db_name}`;
const shelters = await (await fetch(api + "/database/query", { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify({ query: "select key from public.shelters order by key" }) })).json();
console.log("UAT shelters:", shelters.map((s) => s.key).join(", "));
const id = await generateIdentity(), rcpt = await identityToRecipient(id);
const run = (dbUrl, args) => {
  const e = { ...process.env }; delete e.SUPABASE_DB_URL; if (dbUrl) e.SUPABASE_DB_URL = dbUrl;
  const r = spawnSync(process.execPath, [join(here, "scripts/_export.mjs"), "--env", "uat", ...args], { encoding: "utf8", env: e, maxBuffer: 1 << 28 });
  return { status: r.status, text: r.stdout + r.stderr };
};
const norm = (s) => s.replace(/^-- shelter export: .*$/m, "-- header").replace(/\$e[a-z0-9]+\$/g, "$TAG$");
for (const { key } of shelters) {
  const got = {};
  for (const [name, dbUrl] of [["api", null], ["direct", url]]) {
    const dir = join(out, `${key}-${name}`);
    const r = run(dbUrl, ["--shelter", key, "--out", dir, "--readable", "--age-recipient", rcpt]);
    if (r.status !== 0) { console.log(key, name, "FAILED", r.text.slice(-1500)); continue; }
    console.log(key, name, r.text.match(/Database route: .*/)?.[0], "|", r.text.match(/Read \d+ rows/)?.[0]);
    const files = readdirSync(dir);
    const sqlText = Buffer.from(await decryptBackup(readFileSync(join(dir, files.find((f) => f.endsWith(".sql.age")))), id)).toString("utf8");
    const zip = unzipFiles(Buffer.from(await decryptBackup(readFileSync(join(dir, files.find((f) => f.endsWith(".zip.age")))), id)));
    got[name] = { sql: norm(sqlText), zip: new Map(zip.map((z) => [z.name, z.name === "README.txt" ? z.data.toString("utf8").replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, "AT") : z.data.toString("base64")])) };
    rmSync(dir, { recursive: true, force: true });
  }
  if (got.api && got.direct) {
    const a = got.api, d = got.direct;
    const diff = [...new Set([...a.zip.keys(), ...d.zip.keys()])].filter((n) => a.zip.get(n) !== d.zip.get(n));
    console.log(`${key}: SQL ${a.sql === d.sql ? "IDENTICAL" : "DIFFERS"} (${Buffer.byteLength(a.sql)} / ${Buffer.byteLength(d.sql)} bytes); ${a.zip.size} files in zip, differing: ${diff.join(", ") || "none"}`);
    if (a.sql !== d.sql) { const x = a.sql.split("\n"), y = d.sql.split("\n"); const i = x.findIndex((l, j) => l !== y[j]); let c = 0; while (x[i][c] === y[i]?.[c]) c++; console.log("first difference line", i, "table", x[i].slice(0, 60), "| api:", x[i].slice(c - 60, c + 60), "| direct:", y[i]?.slice(c - 60, c + 60)); }
  }
}
const pr = run(url, ["--shelter", shelters[0].key, "--prove", "--readable"]);
console.log("--prove by direct route: exit", pr.status); console.log(pr.text.split("\n").filter((l) => /route|ok |FAIL|PROOF|Stopped/.test(l)).join("\n"));
