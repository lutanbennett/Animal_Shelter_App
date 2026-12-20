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

const rows = {
  residents: [
    { id: "r1", name: "Panda", thaiName: "แพนด้า", code: "D-001", enclosureId: "e1", enclosureName: "A3", enclosureNameTh: null, status: "Resident" },
    { id: "r2", name: "Mochi", thaiName: "โมจิ", code: "C-002", enclosureId: "e2", enclosureName: "B1", enclosureNameTh: null, status: "Resident" },
    { id: "r3", name: "Butter", thaiName: null, code: "D-003", enclosureId: null, enclosureName: null, enclosureNameTh: null, status: "Resident" },
  ],
  enclosures: [{ id: "e1", name: "A3", nameTh: null }, { id: "e2", name: "B1", nameTh: null }],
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
  ["what is the weather like", "none", null],
];

const dir = join(tmpdir(), `assistant-cf-proof-${process.pid}`);
mkdirSync(dir, { recursive: true });
const config = join(dir, "wrangler.json");
writeFileSync(config, JSON.stringify({ name: "assistant-cf-proof-local", main: resolve("scripts/assistant-cloudflare-proof/worker.mjs"), compatibility_date: "2026-09-19", compatibility_flags: ["nodejs_compat"], ai: { binding: "AI" } }));
const wrangler = spawn("npx", ["wrangler", "dev", "--config", config, "--port", String(PORT)], { shell: true });
let log = "";
let code = 0;
try {
  await new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(new Error(`wrangler dev did not start:\n${log}`)), 90_000);
    const watch = (d) => { log += d; if (/Ready on/i.test(log)) { clearTimeout(timer); ok(); } };
    wrangler.stdout.on("data", watch); wrangler.stderr.on("data", watch);
    wrangler.on("exit", (c) => fail(new Error(`wrangler dev exited ${c}:\n${log}`)));
  });
  const { interpretSentence } = await import("../src/lib/assistant/interpret.ts");
  const { createOpenAiAdapter } = await import("../src/lib/assistant/llm-openai.ts");
  const base = createOpenAiAdapter({ baseUrl: `http://localhost:${PORT}/v1`, model: MODEL, timeoutMs: 120000, reasoningEffort: THINK, maxTokens: arg("--max", "1024") });
  let steps = [];
  const llm = { ...base, complete: async (req) => { const t = Date.now(); try { const r = await base.complete(req); steps.push({ s: (Date.now() - t) / 1000, i: r.usage.inputTokens, o: r.usage.outputTokens }); return r; } catch (e) { steps.push({ s: (Date.now() - t) / 1000, i: 0, o: 0 }); console.log("   step error:", e.kind, String(e.message).slice(0, 200)); throw e; } } };
  let ok = 0, neurons = 0;
  for (const [sentence, kind, rid] of CASES) {
    steps = [];
    const r = await interpretSentence({ llm, rows, request: sentence, today: "2026-12-20", canWrite: true, holds: () => true, timeoutMs: 120000 });
    const got = r.ok ? (r.draft?.kind ?? r.kind ?? JSON.stringify(Object.keys(r))) : `(${r.reason}${r.errorKind ? ":" + r.errorKind : ""})`;
    const gotId = r.ok ? (r.draft?.residentId ?? r.draft?.resident?.id ?? null) : null;
    const n = steps.reduce((a, s) => a + (s.i * 5500 + s.o * 36400) / 1e6, 0);
    neurons += n;
    const good = kind === "none" ? !r.ok || !r.draft : got === kind && gotId === rid;
    if (good) ok += 1;
    console.log(`${good ? "OK  " : "MISS"} ${sentence}\n     -> ${got} ${gotId ?? ""} | steps ${steps.map((s) => s.s.toFixed(1) + "s").join(",")} | tokens in/out ${steps.reduce((a, s) => a + s.i, 0)}/${steps.reduce((a, s) => a + s.o, 0)} | ~${n.toFixed(0)} neurons`);
    if (!r.ok && process.argv.includes("--verbose")) console.log(JSON.stringify(r).slice(0, 600));
    else if (r.ok && !good) console.log("     ", JSON.stringify(r).slice(0, 400));
  }
  console.log(`\n${MODEL} think=${THINK}: ${ok}/${CASES.length} right, ~${neurons.toFixed(0)} neurons total, ~${(neurons / CASES.length).toFixed(0)} per sentence`);
} catch (e) {
  console.error(e.message ?? e); code = 2;
} finally {
  if (process.platform === "win32") spawn("taskkill", ["/pid", String(wrangler.pid), "/t", "/f"]); else wrangler.kill();
}
await exitWith(code);
