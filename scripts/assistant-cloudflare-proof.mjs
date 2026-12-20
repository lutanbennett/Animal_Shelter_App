// Proof of our own work, not a study: does a Workers AI free model turn sentences into the right draft through
// the REAL interpretSentence() and the REAL tools, over an invented shelter?
//   node scripts/assistant-cloudflare-proof.mjs [--model @cf/zai-org/glm-4.7-flash] [--think none|low|medium|high]
// Starts `wrangler dev` (sign-in already on this PC, no key), runs the sentences, stops only what it started.
// Uses the free daily allowance; a few dozen calls. It prints seconds per step and tokens (neurons are worked out
// from tokens at the published rate, since the binding does not return them).
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { register } from "node:module";
import { exitWith } from "./lib/exit.mjs";

register("./test-support/resolve-hooks.mjs", import.meta.url);
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const MODEL = arg("--model", "@cf/zai-org/glm-4.7-flash");
const THINK = arg("--think", "none");
const PORT = 8791;
const REST = process.argv.includes("--rest");
const RUNS = Number(arg("--runs", "1"));
const CAP = Number(arg("--cap", "4000")); // stop asking past this many neurons: the free day is 10,000 and the shelter shares it


const rows = {
  residents: [
    { id: "r1", name: "Panda", thaiName: "แพนด้า", code: "D-001", enclosureId: "e1", enclosureName: "A3", enclosureNameTh: null, status: "Resident" },
    { id: "r2", name: "Mochi", thaiName: "โมจิ", code: "C-002", enclosureId: "e2", enclosureName: "B1", enclosureNameTh: null, status: "Resident" },
    { id: "r3", name: "Butter", thaiName: null, code: "D-003", enclosureId: null, enclosureName: null, enclosureNameTh: null, status: "Resident" },
  ],
  enclosures: [{ id: "e1", name: "A3", nameTh: null }, { id: "e2", name: "B1", nameTh: null }, { id: "e3", name: "Quiet room", nameTh: "ห้องเงียบ" }],
  zones: [{ id: "z1", name: "Dog zone", nameTh: null }],
  clinics: [{ id: "c1", name: "Dr Somchai" }],
  carers: [],
  immunizationTypes: [{ id: "v1", name: "Rabies", nameTh: null }],
  medications: [{ id: "m1", name: "Amoxicillin", nameTh: null, doseUnit: "tablet" }],
};
// [sentence, expected draft kind (or "none"), expected resident id]
const CASES = [
  ["Panda weighs 4.2 kg today", "weight", "r1"],
  ["Mochi weighs 3 kg", "weight", "r2"],
  ["move Butter to B1", "move", "r3"],
  ["Panda had rabies today", "immunization", "r1"],
  ["Panda died this morning", "death", "r1"],
  ["put Mochi in the hospital", "hospital", "r2"],
  ["แพนด้าหนัก 4.2 กิโลกรัม", "weight", "r1"],
  ["ย้ายโมจิไปที่ A3", "move", "r2"],
  ["แพนด้าได้รับวัคซีนพิษสุนัขบ้าวันนี้", "immunization", "r1"],
  ["แพนด้าตายแล้วเมื่อเช้า", "death", "r1"],
  ["โมจิเข้าโรงพยาบาลวันนี้", "hospital", "r2"],
  ["Mochi got her rabies vaccination today", "immunization", "r2"],
  ["Butter had distemper today", "immunization", "r3"],
  ["ย้ายแพนด้าไปห้องเงียบ", "move", "r1"],
  ["what is the weather like", "none", null],
];

let REST_BASE = null, REST_KEY = null;
if (REST) {
  // The key is read from the planner's deploy file and only ever put in a request header: never printed.
  const { readFileSync } = await import("node:fs");
  const envFile = arg("--env-file", "C:/Development/Animal_Shelter_App/.env.deploy.test");
  const vals = Object.fromEntries(readFileSync(envFile, "utf8").split(/\r?\n/).map((l) => l.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2].replace(/^["']|["']$/g, "")]));
  REST_BASE = vals.ASSISTANT_LLM_BASE_URL; REST_KEY = vals.ASSISTANT_LLM_API_KEY;
  if (!REST_BASE || !REST_KEY) throw new Error("no ASSISTANT_LLM_BASE_URL / ASSISTANT_LLM_API_KEY in " + envFile);
}
const dir = join(tmpdir(), `assistant-cf-proof-${process.pid}`);
mkdirSync(dir, { recursive: true });
const config = join(dir, "wrangler.json");
writeFileSync(config, JSON.stringify({ name: "assistant-cf-proof-local", main: resolve("scripts/assistant-cloudflare-proof/worker.mjs"), compatibility_date: "2026-09-19", compatibility_flags: ["nodejs_compat"], ai: { binding: "AI" } }));
const wrangler = REST ? { stdout: { on() {} }, stderr: { on() {} }, on() {}, pid: 0 } : spawn("npx", ["wrangler", "dev", "--config", config, "--port", String(PORT)], { shell: true });
let log = "";
let code = 0;
try {
  if (!REST) await new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(new Error(`wrangler dev did not start:\n${log}`)), 90_000);
    const watch = (d) => { log += d; if (/Ready on/i.test(log)) { clearTimeout(timer); ok(); } };
    wrangler.stdout.on("data", watch); wrangler.stderr.on("data", watch);
    wrangler.on("exit", (c) => fail(new Error(`wrangler dev exited ${c}:\n${log}`)));
  });
  const { interpretSentence } = await import("../src/lib/assistant/interpret.ts");
  const { createOpenAiAdapter } = await import("../src/lib/assistant/llm-openai.ts");
  const base = createOpenAiAdapter({ baseUrl: REST ? REST_BASE : `http://localhost:${PORT}/v1`, apiKey: REST ? REST_KEY : undefined, model: MODEL, timeoutMs: 120000, reasoningEffort: THINK, maxTokens: arg("--max", "1024") });
  let steps = [];
  const llm = { ...base, complete: async (req) => { const t = Date.now(); try { const r = await base.complete(req); steps.push({ s: (Date.now() - t) / 1000, i: r.usage.inputTokens, o: r.usage.outputTokens, n: r.usage.neurons }); return r; } catch (e) { steps.push({ s: (Date.now() - t) / 1000, i: 0, o: 0 }); console.log("   step error:", e.kind, String(e.message).slice(0, 200)); throw e; } } };
  let ok = 0, total = 0, neurons = 0;
  const per = new Map();
  outer: for (let run = 1; run <= RUNS; run += 1) {
    for (const [sentence, kind, rid] of CASES) {
      if (neurons >= CAP) { console.log(`stopped at the cap of ${CAP} neurons`); break outer; }
      steps = [];
      const t0 = Date.now();
      // The step limit is the app's own (20 s): no timeout is passed, so a slow step really is lost, as in the app.
      const r = await interpretSentence({ llm, rows, request: sentence, today: "2026-12-20", canWrite: true, holds: () => true });
      const secs = (Date.now() - t0) / 1000;
      const got = r.ok ? (r.draft?.kind ?? (r.ask ? "ask" : "?")) : `(${r.reason}${r.errorKind ? ":" + r.errorKind : ""})`;
      const gotId = r.ok ? (r.draft?.residentId ?? null) : null;
      const n = steps.reduce((acc, st) => acc + (st.n ?? (st.i * 5500 + st.o * 36400) / 1e6), 0);
      neurons += n; total += 1;
      const good = kind === "none" ? !r.ok || !r.draft : got === kind && gotId === rid;
      if (good) ok += 1;
      const e = per.get(sentence) ?? { good: 0, n: 0, secs: [], out: [] }; e.good += good ? 1 : 0; e.n += 1; e.secs.push(secs); e.out.push(got); per.set(sentence, e);
      console.log(`${good ? "OK  " : "MISS"} run ${run} ${sentence} -> ${got} ${gotId ?? ""} | ${secs.toFixed(1)}s, steps ${steps.map((st) => st.s.toFixed(1)).join("/")} | out tokens ${steps.reduce((acc, st) => acc + st.o, 0)} | ${n.toFixed(0)} neurons`);
    }
  }
  console.log("\nPer sentence (right / tries, seconds, what it gave):");
  for (const [sentence, e] of per) console.log(` ${e.good}/${e.n}  ${Math.min(...e.secs).toFixed(1)}-${Math.max(...e.secs).toFixed(1)}s  ${sentence}  [${e.out.join(", ")}]`);
  console.log(`\n${MODEL} think=${THINK}${REST ? " via REST" : ""}: ${ok}/${total} right, ${neurons.toFixed(0)} neurons total, ${(neurons / Math.max(total, 1)).toFixed(0)} per sentence`);
} catch (e) {
  console.error(e.message ?? e); code = 2;
} finally {
  if (REST) {} else if (process.platform === "win32") spawn("taskkill", ["/pid", String(wrangler.pid), "/t", "/f"]); else wrangler.kill();
}
await exitWith(code);
