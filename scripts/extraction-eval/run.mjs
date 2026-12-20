// The measurement: a local model on Ollama reads each synthetic document, cold
// and then guided by layout notes, and every field is scored (score.mjs).
// The model only reads. Nothing is written to any database or Drive.
//
//   node scripts/extraction-eval/run.mjs --input text  --model qwen3:8b    --out results.jsonl
//   node scripts/extraction-eval/run.mjs --input image --model qwen3-vl:8b --out results.jsonl
//   [--only lab-a1,bill-a1] [--mode cold|guided]
//   node scripts/extraction-eval/run.mjs --report results.jsonl
//
// Different documents run one after another, so Ollama's reuse of an identical
// prompt prefix cannot flatter the timings (2026-12-07-fewer-tools-per-call).
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { cpus, freemem } from "node:os";
import { request } from "node:http";
import { join } from "node:path";
import { ANALYTES, FIXTURES, KNOWN, NOTES, TODAY } from "./fixtures.mjs";
import { score } from "./score.mjs";
import { parsePrintedDate, DateRefusal } from "../lib/printed-date.mjs";

const args = process.argv.slice(2);
const value = (flag, fallback) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : fallback);

const nullable = (type) => ({ type: [type, "null"] });
const object = (properties) => ({ type: "object", properties, required: Object.keys(properties) });
const SCHEMA = {
  lab: object({
    lab_name: nullable("string"),
    resident: nullable("string"),
    collection_date: nullable("string"),
    panels: { type: "array", items: { type: "string" } },
    ...Object.fromEntries(ANALYTES.map((a) => [a, nullable("number")])),
  }),
  bill: object({ supplier: nullable("string"), date: nullable("string"), invoice_number: nullable("string"), total: nullable("number") }),
};

const TASK = {
  lab: `You read one veterinary lab report and return its fields as JSON.
- lab_name: the laboratory (English name if one is printed).
- resident: the animal's name.
- collection_date: the date the sample was taken, as YYYY-MM-DD in the Common Era.
- panels: which of these are on the report: ${KNOWN.panels.join("; ")}.
- ${ANALYTES.join(", ")}: this report's result for each.`,
  bill: `You read one bill or receipt and return its fields as JSON.
- supplier: who issued it (English name if one is printed).
- date: the date of the bill, as YYYY-MM-DD in the Common Era.
- invoice_number: the invoice or receipt number.
- total: the amount of this bill, as a number.`,
};
// "copied" mode (#dtcnv): the model transcribes the date and nothing else about it;
// printed-date.mjs decides what it means. No instruction below asks for a conversion.
const COPY = "For the date field, copy the characters printed on the page exactly as they appear (same digits, same separators, same month word, same year). Do not reformat, convert or correct it. If you cannot read it for certain, return null.";
const asPrinted = (task) => task.replace(/as YYYY-MM-DD in the Common Era/, "copied exactly as printed");
// Every layout in the set prints day first; that is the lab’s known format, from its layout notes.
let ORDER = "dmy";
// --real <folder>: documents and their true answers kept OUTSIDE the repo (personal data). The folder holds
// manifest.json {order, known, docs:[{id,kind,lang,file,truth,accept?}]}. Images only; localhost only.
const realDir = value("--real");
const manifest = realDir ? JSON.parse(readFileSync(join(realDir, "manifest.json"), "utf8")) : null;
if (manifest?.order) ORDER = manifest.order;
const REFUSE = "Never guess. If the document does not show a field, or you cannot read it for certain, return null for it.";

async function load() {
  // Whole-machine CPU busy over two seconds, to sit beside each timing.
  const snap = () => cpus().reduce((a, c) => ({ idle: a.idle + c.times.idle, all: a.all + Object.values(c.times).reduce((x, y) => x + y, 0) }), { idle: 0, all: 0 });
  const before = snap();
  await new Promise((r) => setTimeout(r, 2000));
  const after = snap();
  return Math.round(100 * (1 - (after.idle - before.idle) / (after.all - before.all)));
}

// qwen3-vl ignores think:false and spends the whole reply thinking (measured
// 2026-12-08: empty content after 600 tokens). An already-closed think block,
// pre-filled as the start of its reply, is what actually switches it off.
const noThink = (model) => (model.startsWith("qwen3-vl") ? [{ role: "assistant", content: "<think>\n\n</think>\n\n" }] : []);

// Is anything else building? A timing taken beside a `next build` is not a
// reading, so each row says whether one was running (Windows only, as this is).
function building() {
  const lines = execFileSync("powershell", ["-NoProfile", "-Command", "Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' } | ForEach-Object { $_.CommandLine }"], { encoding: "utf8" });
  return /next(\.js)?["']?\s+build|opennextjs|gates\.mjs/i.test(lines);
}

// One model in memory at a time: Ollama keeps the last one warm for minutes,
// and two 8B models beside a build left this 32 GB machine swapping.
async function unloadOthers(model) {
  const { models } = await (await fetch("http://localhost:11434/api/ps")).json();
  for (const other of models.filter((m) => m.name !== model)) await fetch("http://localhost:11434/api/generate", { method: "POST", body: JSON.stringify({ model: other.name, keep_alive: 0 }) });
}

async function read(model, input, mode, fixture) {
  const file = fixture.path ?? new URL(`./fixtures/${fixture.id}.${input === "image" ? "png" : "txt"}`, import.meta.url);
  const system = [mode === "copied" ? asPrinted(TASK[fixture.kind]) : TASK[fixture.kind], REFUSE, mode === "guided" ? NOTES[fixture.kind] : "", mode === "copied" ? COPY : ""].filter(Boolean).join("\n\n");
  const user = input === "image" ? { role: "user", content: "Read this document.", images: [readFileSync(file).toString("base64")] } : { role: "user", content: `The document:\n\n${readFileSync(file, "utf8")}` };
  // Streamed, so a reply that takes many minutes does not trip fetch's
  // five-minute wait for headers.
  // node:http, not fetch: fetch gives up after five minutes without response headers, and a large photo
  // can take longer than that to read before the first byte (measured 2026-12-21, real receipts).
  const payload = JSON.stringify({ model, stream: true, think: false, format: SCHEMA[fixture.kind], options: { temperature: 0, seed: 1, num_ctx: 8192, num_predict: 600 }, messages: [{ role: "system", content: system }, user, ...noThink(model)] });
  let content = "";
  let last = {};
  await new Promise((resolve, reject) => {
    const req = request({ host: "localhost", port: 11434, path: "/api/chat", method: "POST", headers: { "content-type": "application/json", "content-length": Buffer.byteLength(payload) } }, (res) => {
      if (res.statusCode !== 200) {
        let body = "";
        res.on("data", (c) => (body += c));
        res.on("end", () => reject(new Error(`Ollama ${res.statusCode}: ${body}`)));
        return;
      }
      let buffer = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        buffer += chunk;
        const parts = buffer.split("\n");
        buffer = parts.pop();
        for (const part of parts.filter(Boolean)) {
          last = JSON.parse(part);
          if (last.error) return reject(new Error(last.error));
          content += last.message?.content ?? "";
        }
      });
      res.on("end", resolve);
      res.on("error", reject);
    });
    req.on("error", reject);
    req.end(payload);
  });
  return { content, stats: last };
}

// A document may carry other printed forms of a name (a Thai shop name beside the English one): a reading that
// contains one of them counts as the truth for that field. Only the real set uses this.
function accepted(reading, fixture) {
  if (!reading || !fixture.accept) return reading;
  const out = { ...reading };
  for (const [f, alts] of Object.entries(fixture.accept)) if (typeof out[f] === "string" && alts.some((a) => out[f].toLowerCase().includes(a.toLowerCase()))) out[f] = fixture.truth[f];
  return out;
}

function report(path) {
  const runs = readFileSync(path, "utf8").trim().split("\n").map((l) => JSON.parse(l));
  const groups = Map.groupBy(runs, (r) => `${r.model} ${r.input} ${r.mode}`);
  const OUTCOMES = ["right", "refused", "wrong-caught", "wrong-silent"];
  const count = (list) => OUTCOMES.map((o) => list.filter((x) => x === o).length);
  const median = (n) => [...n].sort((a, b) => a - b)[Math.floor(n.length / 2)];
  for (const [name, list] of groups) {
    const all = list.flatMap((r) => Object.values(r.score));
    // Timings only from rows with no build beside them and memory to spare.
    const clean = list.filter((r) => r.build === false);
    const secs = clean.map((r) => r.seconds);
    console.log(`\n## ${name}: ${list.length} documents, ${all.length} fields`);
    console.log(`right ${count(all)[0]} (${Math.round((100 * count(all)[0]) / all.length)}%), refused ${count(all)[1]}, wrong-caught ${count(all)[2]}, wrong-silent ${count(all)[3]}`);
    console.log(clean.length ? `seconds (${clean.length} runs with no build beside them): median ${median(secs)}, min ${Math.min(...secs)}, max ${Math.max(...secs)}; CPU busy before each ${Math.min(...clean.map((r) => r.cpuBefore))}-${Math.max(...clean.map((r) => r.cpuBefore))}%, free memory ${Math.min(...clean.map((r) => r.freeGbBefore))}-${Math.max(...clean.map((r) => r.freeGbBefore))} GB` : "no timing without a build beside it");
    // Real set: by language, wrong-silent first, the count beside every figure (small set: say how much it bears).
    if (list.some((r) => r.lang)) {
      console.log("by language (wrong-silent | wrong-caught | refused | right, of fields):");
      for (const lang of new Set(list.map((r) => r.lang))) {
        const f = list.filter((r) => r.lang === lang).flatMap((r) => Object.values(r.score));
        const c = count(f);
        console.log(`  ${lang}: ${c[3]} | ${c[2]} | ${c[1]} | ${c[0]} of ${f.length} fields, ${list.filter((r) => r.lang === lang).length} documents`);
      }
    }
    console.log("field | right | refused | wrong-caught | wrong-silent");
    for (const field of new Set(list.flatMap((r) => Object.keys(r.score)))) console.log(`${field} | ${count(list.flatMap((r) => (field in r.score ? [r.score[field]] : []))).join(" | ")}`);
    for (const r of list) {
      const bad = Object.entries(r.score).filter(([, o]) => o !== "right").map(([f, o]) => `${f}=${JSON.stringify(r.reading?.[f] ?? null)} (${o})`);
      if (bad.length) console.log(`  ${r.id}: ${bad.join(", ")}`);
    }
  }
}

if (args[0] === "--report") report(args[1]);
else {
  const input = value("--input", "text");
  const model = value("--model", "qwen3:8b");
  const out = value("--out", "results.jsonl");
  const only = value("--only")?.split(",");
  const modes = value("--mode") ? [value("--mode")] : ["cold", "guided"];
  // Rows already in --out are kept, so a run that was cut off carries on.
  const done = new Set(existsSync(out) ? readFileSync(out, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)).map((r) => `${r.model} ${r.input} ${r.mode} ${r.id}`) : []);
  await unloadOthers(model);
  for (const mode of modes) {
    for (const fixture of (manifest ? manifest.docs.map((d) => ({ ...d, path: join(realDir, d.file) })) : FIXTURES).filter((f) => !only || only.includes(f.id))) {
      if (done.has(`${model} ${input} ${mode} ${fixture.id}`)) continue;
      const buildBefore = building();
      const freeGbBefore = Math.round(freemem() / 1e8) / 10;
      const cpuBefore = await load();
      const started = Date.now();
      const { content, stats } = await read(model, input, mode, fixture);
      const seconds = Math.round((Date.now() - started) / 1000);
      let reading = null;
      try {
        reading = JSON.parse(content);
      } catch {
        // an unreadable reply scores as refused on every field
      }
      let printed;
      if (mode === "copied" && reading) {
        const f = "date" in reading ? "date" : "collection_date";
        printed = reading[f];
        try {
          reading[f] = printed == null ? null : parsePrintedDate(String(printed), { order: ORDER, today: TODAY }).iso;
        } catch (e) {
          if (!(e instanceof DateRefusal)) throw e;
          reading[f] = null; // refused: a person is asked
        }
      }
      const row = { lang: fixture.lang, printed, model, input, mode, id: fixture.id, seconds, cpuBefore, cpuAfter: await load(), freeGbBefore, build: buildBefore || building(), promptTokens: stats.prompt_eval_count, outputTokens: stats.eval_count, reading, raw: reading ? undefined : content, score: score(accepted(reading, fixture), fixture.truth, manifest?.known) };
      appendFileSync(out, JSON.stringify(row) + "\n");
      console.log(`${mode} ${fixture.id} ${seconds}s cpu=${cpuBefore}% ${Object.values(row.score).filter((o) => o === "right").length}/${Object.keys(row.score).length}`);
    }
  }
}
