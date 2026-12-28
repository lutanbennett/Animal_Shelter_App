// exit-ok: stop() exits only before any request is open
// A local model reads receipt photos for the search test (#rcsim t3 step 2). Ollama on this PC only; no database, no Drive.
//   node scripts/read-receipts-local.mjs --select <n> --from <test.json> --texts <load.json> --pick <pick.json> --images <folder> --out <list.json>
//   node scripts/read-receipts-local.mjs --list <list.json> --out <queries.json> [--model qwen2.5vl:7b] [--limit <n>]
// --select takes step 1's receipts, its saved readings and the --pick list whose order numbers the photos. --list writes the queries file
// that test-receipt-search.mjs --run --queries takes, after every receipt, and <queries>.load.jsonl with the machine's load every
// 15 minutes. A re-run skips what is done. Keep every file OUTSIDE the repository. Prints counts and timings only, never what was read.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cpus, freemem, totalmem } from "node:os";
import { request } from "node:http";
import { fileURLToPath } from "node:url";
import { groupOf, pickProportional } from "./lib/receipt-test.mjs";
import { cleanNames, cleanPhones } from "./lib/receipt-text.mjs";

const argv = process.argv.slice(2);
const arg = (k, d = null) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const stop = (m) => { console.error(m); process.exit(2); };
const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outside = (k) => {
  const f = arg(k) ?? stop(`${k} <path> is required.`);
  const rel = path.relative(REPO, path.resolve(f));
  if (!rel.startsWith("..") && !path.isAbsolute(rel)) stop("That path is inside the repository, which is public.");
  return path.resolve(f);
};
const json = (f) => JSON.parse(fs.readFileSync(f, "utf8").replace(/^\uFEFF/, ""));
const HOST = { host: "localhost", port: 11434 };
const MODEL = arg("--model", "qwen2.5vl:7b");

// Names and phones come first, so a reply cut off at num_predict has lost only the end of the text.
const SCHEMA = {
  type: "object",
  properties: { shop_names: { type: "array", items: { type: "string" } }, phones: { type: "array", items: { type: "string" } }, text: { type: "string" } },
  required: ["shop_names", "phones", "text"],
};
const SYSTEM = `You read a photo of one receipt or bill and return JSON.
- shop_names: the name or names of the shop or business that issued it, exactly as printed or written. Not the customer.
- phones: that shop's phone numbers.
- text: the receipt's words: heading, address, phones, tax number, item lines and total.
Copy Thai as Thai; do not translate. Only what is on the page: never guess or infer a name or number. Use an empty list if there is none.`;

function call(route, body, timeoutMs) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const req = request({ ...HOST, path: route, method: "POST", headers: { "content-type": "application/json", "content-length": Buffer.byteLength(payload) } }, (res) => {
      let text = "";
      res.setEncoding("utf8");
      res.on("data", (c) => (text += c));
      res.on("end", () => (res.statusCode === 200 ? resolve(JSON.parse(text)) : reject(new Error(`Ollama ${res.statusCode}: ${text.slice(0, 200)}`))));
      res.on("error", reject);
    });
    const timer = setTimeout(() => req.destroy(new Error("timed out")), timeoutMs);
    req.on("close", () => clearTimeout(timer));
    req.on("error", reject);
    req.end(payload);
  });
}

// The reading is streamed, so that what arrived before Ollama aborts a reply (it does when the model starts repeating itself:
// "token repeat limit reached") is kept, as it would be in use. Resolves { content, last, why }; why is set when it ended badly.
function chat(body, timeoutMs) {
  return new Promise((resolve) => {
    const payload = JSON.stringify({ ...body, stream: true });
    let content = "";
    let last = {};
    let why = null;
    let buffer = "";
    const end = (reason) => { clearTimeout(timer); resolve({ content, last, why: why ?? reason ?? null }); };
    const req = request({ ...HOST, path: "/api/chat", method: "POST", headers: { "content-type": "application/json", "content-length": Buffer.byteLength(payload) } }, (res) => {
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        const parts = (buffer + chunk).split("\n");
        buffer = parts.pop();
        for (const part of parts.filter(Boolean)) {
          last = JSON.parse(part);
          if (last.error) why = String(last.error).slice(0, 200);
          content += last.message?.content ?? "";
        }
      });
      res.on("end", () => end(res.statusCode === 200 ? null : `Ollama ${res.statusCode}: ${buffer.slice(0, 200)}`));
      res.on("error", (e) => end(e.message));
    });
    const timer = setTimeout(() => req.destroy(new Error("timed out")), timeoutMs);
    req.on("error", (e) => end(e.message));
    req.end(payload);
  });
}

async function load() {
  const snap = () => cpus().reduce((a, c) => ({ idle: a.idle + c.times.idle, all: a.all + Object.values(c.times).reduce((x, y) => x + y, 0) }), { idle: 0, all: 0 });
  const before = snap();
  await new Promise((r) => setTimeout(r, 2000));
  const after = snap();
  const node = execFileSync("powershell", ["-NoProfile", "-Command", "Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' } | ForEach-Object { $_.CommandLine }"], { encoding: "utf8" });
  return {
    at: new Date().toISOString(),
    cpuPct: Math.round(100 * (1 - (after.idle - before.idle) / (after.all - before.all))),
    freeGB: +(freemem() / 2 ** 30).toFixed(1),
    totalGB: +(totalmem() / 2 ** 30).toFixed(1),
    building: /next(\.js)?["']?\s+(build|dev)|opennextjs|gates\.mjs/i.test(node),
  };
}

function parse(content) {
  try { return { ...JSON.parse(content), status: "ok" }; } catch {}
  // Cut off: keep whatever finished.
  const list = (k) => { const m = content.match(new RegExp(`"${k}"\\s*:\\s*(\\[[^\\]]*\\])`)); try { return m ? JSON.parse(m[1]) : []; } catch { return []; } };
  const text = content.match(/"text"\s*:\s*"((?:[^"\\]|\\.)*)/)?.[1] ?? "";
  return { shop_names: list("shop_names"), phones: list("phones"), text: text.replace(/\\n/g, "\n").replace(/\\(.)/g, "$1"), status: "cut off" };
}

async function select() {
  const items = json(outside("--from"));
  const texts = new Map(json(outside("--texts")).map((t) => [t.attachment_id.toLowerCase(), t]));
  const number = new Map(json(outside("--pick")).map((x, i) => [x.attachment_id, String(i + 1).padStart(3, "0")]));
  const images = outside("--images");
  for (const x of items) {
    const t = texts.get(x.attachment_id);
    if (!t) stop("A listed receipt has no saved reading.");
    x.group = groupOf({ phones: cleanPhones(t.phones ?? []), shop_names: cleanNames(t.shop_names ?? []) });
    x.file = path.join(images, `${number.get(x.attachment_id)}.jpg`);
    if (createHash("md5").update(fs.readFileSync(x.file)).digest("hex") !== x.md5) stop("A photo does not match the list.");
  }
  const picked = pickProportional(items, Number(arg("--select")), (id) => createHash("md5").update(id).digest("hex"));
  fs.writeFileSync(outside("--out"), JSON.stringify(picked, null, 2));
  const count = (l) => Object.fromEntries([...Map.groupBy(l, (i) => i.group)].map(([k, v]) => [k, v.length]));
  console.log(JSON.stringify({ from: items.length, all: count(items), picked: picked.length, groups: count(picked), suppliers: new Set(picked.map((i) => i.supplier_id)).size }));
}

async function read() {
  const list = json(outside("--list")).slice(0, Number(arg("--limit", Infinity)));
  const out = outside("--out");
  const done = fs.existsSync(out) ? json(out) : [];
  const note = async (event) => fs.appendFileSync(`${out}.load.jsonl`, `${JSON.stringify({ event, read: done.length, ...(await load()) })}\n`);
  const { models } = await (await fetch("http://localhost:11434/api/ps")).json();
  for (const m of models.filter((m) => m.name !== MODEL)) await call("/api/generate", { model: m.name, keep_alive: 0 }, 60_000);
  await note("start");
  const timer = setInterval(() => note("15 minutes").catch(() => {}), 15 * 60_000);
  try {
    for (const [i, item] of list.entries()) {
      if (done.some((d) => d.attachment_id === item.attachment_id && d.status !== "failed")) continue;
      const started = Date.now();
      const { content, last, why } = await chat({
        model: MODEL, think: false, format: SCHEMA, keep_alive: "10m",
        options: { temperature: 0, seed: 1, num_ctx: 8192, num_predict: 2000 },
        messages: [{ role: "system", content: SYSTEM }, { role: "user", content: "Read this receipt.", images: [fs.readFileSync(item.file).toString("base64")] }],
      }, 20 * 60_000);
      const got = { ...(content ? parse(content) : { shop_names: [], phones: [], text: "" }), outTokens: last.eval_count, promptTokens: last.prompt_eval_count };
      if (why) Object.assign(got, { why, status: !content ? "failed" : /repeat/.test(why) ? "looped" : "ended early" });
      const row = { ...got, attachment_id: item.attachment_id, phones: cleanPhones(got.phones ?? []), shop_names: cleanNames(got.shop_names ?? []), seconds: Math.round((Date.now() - started) / 1000) };
      const at = done.findIndex((d) => d.attachment_id === item.attachment_id);
      if (at >= 0) done[at] = row; else done.push(row);
      fs.writeFileSync(out, JSON.stringify(done, null, 2));
      console.log(`${new Date().toISOString()} ${i + 1}/${list.length} ${row.status} ${row.seconds}s out=${row.outTokens ?? "-"} phones=${row.phones.length} names=${row.shop_names.length} chars=${row.text.length}`);
    }
  } finally {
    clearInterval(timer);
    await note("end");
    await call("/api/generate", { model: MODEL, keep_alive: 0 }, 60_000);
    console.log("model unloaded");
  }
}

if (arg("--select")) await select();
else if (arg("--list")) await read();
else stop("--select <n> … or --list <file> --out <file>.");
