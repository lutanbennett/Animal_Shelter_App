#!/usr/bin/env node
/**
 * The translation model bake-off (#u2bo6): put two models' Thai side by side, blind, for the two
 * bilingual managers to choose between. docs/decisions/2026-12-01-translation-model-bakeoff.md.
 *
 *   node scripts/translation-bakeoff.mjs [--env test|uat|production] [--models <a>,<b>] [--count 20]
 *   node scripts/translation-bakeoff.mjs --reading [--env …]
 *
 * What it does:
 *   1. Picks up to --count adoption bios (residents.bio, the "reviewed" tier) and up to --count
 *      clinical notes (visit reasons and notes, weight notes, prescription notes, blood results —
 *      the texts the "machine" tier is for) from that environment's database. Distinct texts only,
 *      ordered by md5 of the text, so the same database always gives the same forty.
 *   2. Runs every text through BOTH models with the prompt for its tier, through the same code the
 *      cron uses (scripts/translation-bakeoff/worker.mjs under `wrangler dev`; wrangler's own login
 *      reaches Workers AI). Nothing is written to any database.
 *   3. Writes two pages to a folder on the Desktop: comparison.html for the managers, where each
 *      item shows the English and "Version 1" / "Version 2" in an order shuffled per item, and
 *      answer-key.html, which says which model each version was. THE CONTENT IS REAL SHELTER TEXT
 *      AND THE REPO IS PUBLIC: it goes to the Desktop and never into the repository.
 *
 * --reading prints counts only — translations by engine and status — and writes nothing.
 */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
import { runMain } from "./lib/exit.mjs";

const { name: envName, rest } = parseEnvArg(process.argv.slice(2));
const flag = (f, fallback) => {
  const i = rest.indexOf(f);
  return i >= 0 ? rest[i + 1] : fallback;
};
const READING = rest.includes("--reading");
const COUNT = Number(flag("--count", "20"));
const MODELS = flag("--models", "@cf/meta/llama-3.3-70b-instruct-fp8-fast,@cf/meta/llama-4-scout-17b-16e-instruct").split(",");
const PORT = Number(flag("--port", "8799"));

const env = loadEnv(envName);
const ref = projectRef(env);

async function sql(query) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: { authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const body = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`database read refused (${r.status}): ${JSON.stringify(body)}`);
  return body;
}

async function reading() {
  console.log(`Translations by engine and status — ${envName} (${ref}), ${new Date().toISOString()}`);
  for (const row of await sql(
    "select coalesce(engine,'(none)') engine, status, count(*)::int n, max(updated_at)::date latest from translations group by 1,2 order by 1,2",
  )) {
    console.log(`  ${String(row.n).padStart(5)}  ${row.status.padEnd(9)} ${row.engine}  (latest ${row.latest})`);
  }
  return 0;
}

async function bakeoff() {
  // ---------------------------------------------------------------------------
  // 1. The forty texts
  // ---------------------------------------------------------------------------
  
  const pick = (select) =>
    `select t from (select distinct trim(t) t from (${select}) s where length(trim(t)) >= 12) d order by md5(t) limit ${COUNT}`;
  const bios = (await sql(pick("select bio t from residents where length(trim(bio)) >= 40"))).map((r) => r.t);
  const clinical = (
    await sql(
      pick(
        [
          "select reason t from clinic_visits",
          "select notes from clinic_visits",
          "select notes from weight",
          "select notes from prescriptions",
          "select results from blood_tests",
        ].join(" union all "),
      ),
    )
  ).map((r) => r.t);
  const items = [
    ...bios.map((text) => ({ kind: "Adoption bio", tier: "reviewed", text })),
    ...clinical.map((text) => ({ kind: "Vet / clinical note", tier: "machine", text })),
  ];
  console.log(`${envName} (${ref}): ${bios.length} bios and ${clinical.length} clinical notes (asked for ${COUNT} of each).`);
  if (!items.length) {
    console.error("No texts to compare.");
    return 1;
  }
  
  // ---------------------------------------------------------------------------
  // 2. Both models over every text, through the cron's own code
  // ---------------------------------------------------------------------------
  
  const dir = join(tmpdir(), `translation-bakeoff-${process.pid}`);
  mkdirSync(dir, { recursive: true });
  const config = join(dir, "wrangler.json");
  writeFileSync(
    config,
    JSON.stringify({
      name: "translation-bakeoff-local",
      main: resolve("scripts/translation-bakeoff/worker.mjs"),
      compatibility_date: "2026-09-19",
      compatibility_flags: ["nodejs_compat"],
      ai: { binding: "AI" },
    }),
  );
  const wrangler = spawn("npx", ["wrangler", "dev", "--config", config, "--port", String(PORT)], { shell: true });
  let log = "";
  await new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(new Error(`wrangler dev did not start:\n${log}`)), 90_000);
    const watch = (d) => {
      log += d;
      if (/Ready on/i.test(log)) {
        clearTimeout(timer);
        ok();
      }
    };
    wrangler.stdout.on("data", watch);
    wrangler.stderr.on("data", watch);
    wrangler.on("exit", (code) => fail(new Error(`wrangler dev exited ${code}:\n${log}`)));
  });
  
  async function run(model, { text, tier }) {
    for (let attempt = 1; ; attempt++) {
      const r = await fetch(`http://localhost:${PORT}/`, {
        method: "POST",
        body: JSON.stringify({ model, text, tier }),
      });
      const body = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
      if (!body.error) return body;
      if (attempt === 3) return { text: "", failed: body.error };
    }
  }
  
  try {
    for (const [i, item] of items.entries()) {
      item.out = [];
      for (const model of MODELS) item.out.push(await run(model, item));
      console.log(`  ${i + 1}/${items.length} ${item.kind}`);
    }
  } finally {
    // shell:true on Windows: kill the whole tree, not just the shell.
    if (process.platform === "win32") spawn("taskkill", ["/pid", String(wrangler.pid), "/t", "/f"]);
    else wrangler.kill();
  }
  
  // ---------------------------------------------------------------------------
  // 3. The pages
  // ---------------------------------------------------------------------------
  
  // Which model is "Version 1" is decided per item from a hash of its text: reproducible, but with no
  // pattern a reader could learn from the first few items.
  for (const item of items) {
    item.swap = createHash("sha256").update(`bakeoff|${item.text}`).digest()[0] % 2 === 1;
  }
  const versions = (item) => (item.swap ? [1, 0] : [0, 1]);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const para = (s) => esc(s).replace(/\n/g, "<br>");
  const today = new Date().toISOString().slice(0, 10);
  
  const STYLE = `
    body{font-family:"Segoe UI","Leelawadee UI","Noto Sans Thai",sans-serif;max-width:60rem;margin:2rem auto;padding:0 1rem;color:#111;line-height:1.5}
    h1{font-size:1.5rem} .how{background:#f3f6fa;border:1px solid #cbd5e1;padding:1rem 1.25rem;border-radius:6px}
    .item{border:1px solid #bbb;border-radius:6px;padding:1rem 1.25rem;margin:1.25rem 0;page-break-inside:avoid}
    .kind{font-size:.85rem;text-transform:uppercase;letter-spacing:.04em;color:#555}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin-top:.5rem}
    .src{background:#fafafa;padding:.5rem .75rem;border-left:4px solid #888}
    .v{padding:.5rem .75rem;border:1px solid #ddd;border-radius:4px;font-size:1.05rem}
    .v h3{margin:0 0 .25rem;font-size:.95rem}
    .warn{color:#8a4b00;font-size:.85rem;margin-top:.4rem}
    .choose{margin-top:.75rem;font-size:.95rem} .choose span{margin-right:1.5rem;white-space:nowrap}
    .why{border-bottom:1px solid #999;height:1.6rem;margin-top:.4rem}
    table{border-collapse:collapse} td,th{border:1px solid #bbb;padding:.3rem .6rem;text-align:left}
    @media(max-width:40rem){.grid{grid-template-columns:1fr}}
    @media print{body{margin:0;max-width:none}.how{page-break-after:always}}`;
  
  const card = (item, n) => {
    const [a, b] = versions(item).map((k) => item.out[k]);
    const v = (o, label) =>
      `<div class="v"><h3>${label}</h3>${o.text ? para(o.text) : "<em>(nothing came back)</em>"}${
        o.failed
          ? `<div class="warn">The program could not be reached for this item: ${esc(o.failed)}</div>`
          : o.rejected
            ? `<div class="warn">The app's own check would have refused this draft: ${esc(o.rejected)}</div>`
            : ""
      }</div>`;
    return `<section class="item"><div class="kind">Item ${n} · ${item.kind}</div>
    <div class="src">${para(item.text)}</div>
    <div class="grid">${v(a, "Version 1")}${v(b, "Version 2")}</div>
    <div class="choose"><span>☐ Version 1 is better</span><span>☐ Version 2 is better</span><span>☐ Both fine</span><span>☐ Both wrong</span></div>
    <div class="why">Why (optional):</div></section>`;
  };
  
  const out = [join(homedir(), "OneDrive", "Desktop"), join(homedir(), "Desktop")].find(existsSync) ?? homedir();
  const folder = join(out, `Translation comparison ${today} (${envName}) - PRIVATE`);
  mkdirSync(folder, { recursive: true });
  
  writeFileSync(
    join(folder, "comparison.html"),
    `<!doctype html><html lang="en"><meta charset="utf-8"><title>Thai translation comparison</title><style>${STYLE}</style>
  <h1>Which Thai reads better?</h1>
  <div class="how">
  <p><strong>What this is.</strong> The app can write a first Thai draft of English text for staff to check. Two different
  translation programs have each translated the same ${items.length} pieces of real shelter text. We want to know which one
  writes better Thai, before we choose one.</p>
  <p><strong>What to do.</strong> Print this, or open it on a screen. For each item, read the English, then Version 1 and
  Version 2, and tick one box. A short reason helps but is not needed. Each of you fills in your own copy; please do not
  compare answers until you have both finished. About ${Math.max(20, Math.round(items.length * 1.5))} minutes.</p>
  <p><strong>What to look for.</strong> <em>Adoption bios</em> are read by the public: they should sound natural and warm,
  as a Thai speaker would write them, with names and breeds kept. <em>Vet notes</em> are read by staff: they should be
  plain and exact, with every drug name, dose, unit, number and date exactly as in the English.</p>
  <p>"Version 1" and "Version 2" are not the same program every time: the order changes from item to item, on purpose.</p>
  <p><strong>When you are done,</strong> give your ticked copy (or a photo of it) to Lutan.</p>
  <p>Your name: ____________________ &nbsp; Date: ______________</p>
  </div>
  ${items.map((it, i) => card(it, i + 1)).join("\n")}
  </html>`,
  );
  
  const tally = MODELS.map((m) => `<li><code>${esc(m)}</code></li>`).join("");
  writeFileSync(
    join(folder, "answer-key.html"),
    `<!doctype html><html lang="en"><meta charset="utf-8"><title>Answer key — do not show the managers</title><style>${STYLE}</style>
  <h1>Answer key — keep this from the managers until both have finished</h1>
  <p>Made ${new Date().toISOString()} from the <strong>${envName}</strong> database (${esc(ref)}), by
  <code>node scripts/translation-bakeoff.mjs</code>. Models compared:</p><ol>${tally}</ol>
  <table><tr><th>Item</th><th>Kind</th><th>Version 1 was</th><th>Version 2 was</th><th>Refused by the app's check</th></tr>
  ${items
    .map((it, i) => {
      const [a, b] = versions(it);
      const refused = it.out.map((o, k) => (o.rejected || o.failed ? `${MODELS[k].split("/").pop()}${o.failed ? " (call failed)" : ""}` : "")).filter(Boolean).join(", ");
      return `<tr><td>${i + 1}</td><td>${it.kind}</td><td>${esc(MODELS[a])}</td><td>${esc(MODELS[b])}</td><td>${refused || "—"}</td></tr>`;
    })
    .join("\n")}
  </table></html>`,
  );
  
  const refusedBy = MODELS.map((m, k) => `${m}: ${items.filter((it) => it.out[k].rejected).length} refused, ${items.filter((it) => it.out[k].failed).length} failed`);
  console.log(`Wrote ${folder}\n  comparison.html (for the managers)\n  answer-key.html (keep back)\n  ${refusedBy.join("\n  ")}`);
  return 0;
}

// Each path RETURNS its exit code and runMain exits once, after the last fetch. exitWith() returns rather than
// stopping, so an exit in the middle of a top-level script used to fall through into the next path (#7fi4y).
await runMain(() => (READING ? reading() : bakeoff()));
