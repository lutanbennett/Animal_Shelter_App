#!/usr/bin/env node
/**
 * Render docs/backlog.md as the "Lanna Care Backlog" artifact page.
 *
 * The page is a view of the file: open items by section, completed ones
 * folded away under the same headings, each item a <details> holding its
 * title and its tasks. Run it, then republish the HTML to the artifact's URL.
 *
 * It deliberately does NOT render the item's prose or the tasks' notes.
 * Lutan, 2026-12-19, asked for them off the page and was offered the choice of
 * keeping them reachable on a tap; he chose gone entirely, knowing the cost
 * ("to read why an item exists you come to me or read the file"). Every word
 * stays in docs/backlog.md and docs/backlog-tasks.json, which are the record;
 * this page is only a view. Do not put them back because it seems a shame.
 */
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const REPO = process.argv[2] ?? "C:/Development/Animal_Shelter_App";
const OUT = process.argv[3] ?? "backlog.html";

const md = readFileSync(`${REPO}/docs/backlog.md`, "utf8");
// Waiting state and stable names (#bkwai). The tag is machine-readable and is STRIPPED from the
// rendered body: this page escapes HTML, so a left-in comment would print as clutter.
import { stripTag } from "./lib/backlog-waiting.mjs";
import { parseTasks, openTasks, derivedState, stateLabel, refLabel, isBlocked } from "./lib/backlog-tasks.mjs";
import { tallyHtml } from "./lib/bills-tally.mjs";
let NAMES = {};
try { NAMES = JSON.parse(readFileSync(`${REPO}/docs/backlog-names.json`, "utf8")); } catch { /* page still renders without names */ }
// Stories and tasks (2026-12-09): an item's state is the state of its first open task, never typed.
let TASKS = {};
try { TASKS = parseTasks(readFileSync(`${REPO}/docs/backlog-tasks.json`, "utf8")); } catch { /* page still renders without tasks */ }
// The bills tally (Lutan, 2026-12-26): counts written by scripts/bills-tally.mjs. No file, no panel.
let TALLY = null;
try { TALLY = JSON.parse(readFileSync(`${REPO}/.local/bills-tally.json`, "utf8")); } catch { /* not counted here, or finished */ }
const sha = execSync("git rev-parse --short HEAD", { cwd: REPO }).toString().trim();
const stamp = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Bangkok" }).slice(0, 16);

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Inline markdown → HTML. Code first, so nothing inside it is re-read. */
function inline(s) {
  const code = [];
  let t = s.replace(/`([^`]+)`/g, (_, c) => `\u0000${code.push(`<code>${esc(c)}</code>`) - 1}\u0000`);
  t = esc(t);
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
  // Lazy, and tolerant of a nested *italic* — bold runs first so the
  // italic pass below picks up what is left inside it.
  t = t.replace(/\*\*([\s\S]+?)\*\*/g, "<strong>$1</strong>");
  t = t.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => code[Number(i)]);
}

/**
 * Intro lines → HTML. Blank lines (kept as "") separate paragraphs, wrapped
 * lines join into one; a run of `|…|` lines is a markdown table.
 */
function blocks(lines) {
  const out = [];
  let buf = [];
  const flushBuf = () => {
    if (!buf.length) return;
    if (buf[0].startsWith("|")) {
      const rows = buf
        .filter((l) => !/^\|[\s:|-]+\|$/.test(l))
        .map((l) => l.replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
      const [th, ...body] = rows;
      out.push(
        `<div class="tbl"><table><thead><tr>${th.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead>` +
          `<tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
      );
    } else out.push(`<p>${inline(buf.join(" "))}</p>`);
    buf = [];
  };
  for (const l of lines) {
    if (!l) { flushBuf(); continue; }
    if (buf.length && buf[0].startsWith("|") !== l.startsWith("|")) flushBuf();
    buf.push(l);
  }
  flushBuf();
  return out.join("");
}

const slug = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

// An id is the first 60 characters of a title, and two items CAN produce the
// same one. On 2026-11-03 two Next up items were both retitled to lead with
// "SCHEMA HALF SHIPPED 2026-11-03 (0304/0305, bills-sites-schema); ..." and
// collided exactly, so a link to one reached the other. Ids must be unique per page.
// An item line is `- [ ] <!--#a7f3k--> **TITLE** body…`; the id is optional so
// an item filed before anyone ran `.local/backlog-ids.mjs` still renders.
// `[\s\S]` and not `.`: a lone CR inside a line made one item invisible to a
// dot-based pattern on 2026-11-03.
const ITEM_RE = /^- \[([ x])\] (?:<!--#([a-z0-9]{5})--> )?\*\*([\s\S]+?)\.?\*\*\s*([\s\S]*)$/;
let noId = 0;

const usedIds = new Set();
const uniqueId = (base) => {
  let id = base;
  for (let n = 2; usedIds.has(id); n++) id = base + "-" + n;
  usedIds.add(id);
  return id;
};

/**
 * An item is one `- [ ]` line plus any indented continuation lines, which
 * in this file are always a numbered sub-list (the guided-tour item).
 */
function itemHtml(item, idPrefix) {
  const tag = (() => { const m0 = item.head.match(/<!--#([a-z0-9]+)-->/); const d = m0 && TASKS[m0[1]] ? derivedState(TASKS[m0[1]]) : null; return d ? { state: d.state, by: d.by } : null; })();
  const m = stripTag(item.head).match(ITEM_RE);
  if (!m) return "";
  const [, tick, itemId, title] = m;
  const done = tick === "x";
  // The item's prose, and its continuation lines, are read off the line and then
  // dropped: see the note at the top of this file. They stay in docs/backlog.md.
  // The anchor is the item's OWN id where it has one, so it survives a retitle
  // and a move between sections. An item added before anyone ran the id script
  // falls back to the old title slug, which still works and still collides —
  // `noId` below counts them so that never passes unnoticed.
  if (!itemId) noId++;
  const stable = itemId && NAMES[itemId];
  const stateKey = tag ? tag.state : "";
  const blocked = !!(itemId && isBlocked(TASKS, openTasks(TASKS[itemId] || [])[0]));
  const badge = (tag ? `<span class="wstate w-${esc(tag.state)}">${esc(stateLabel(tag))}</span>` : "") + (blocked ? `<span class="wstate w-blocked" title="waiting on another task">blocked</span>` : "");
  // Progress: done tasks over all tasks, kept done tasks included so the denominator never shrinks.
  // No tasks (or a ticked item) shows nothing, never 0/0 or NaN%. All tasks done on a story that is
  // still open is flagged, so it cannot read as finished.
  const progress = (() => {
    const ts = !done && itemId && TASKS[itemId];
    if (!ts || !ts.length) return "";
    const d = ts.filter((t) => t.done).length;
    const pct = Math.round((100 * d) / ts.length);
    const all = d === ts.length;
    return `<span class="prog${all ? " prog-all" : ""}" title="${d} of ${ts.length} tasks done${all ? " - all tasks done but the story is still open" : ""}">${d}/${ts.length} · ${pct}%${all ? " · still open" : ""}</span>`;
  })();
  const taskList = (() => {
    const ts = itemId && TASKS[itemId];
    if (!ts || !ts.length) return "";
    // EVERY task shows its OWN id, done ones included (Lutan, 2026-12-14): an id stays with its task
    // forever, so a number read here can be quoted later. It used to be the position among open tasks,
    // which moved whenever anything was ticked, and a done task showed no number at all.
    return `<ol class="tasks">` + ts.map((t) => {
      if (t.done) return `<li class="t tdone"><span class="tn">${esc(t.id)}</span><span class="tick">✓</span><s>${inline(t.text)}</s> <em>done ${esc(t.done)}</em></li>`;
      return `<li class="t"><span class="tn">${esc(t.id)}</span><span class="wstate w-${esc(t.state)}">${esc(stateLabel(t))}</span><span class="tt">${inline(t.text)}</span>` +
        (t.blockedBy ? `<em class="blk">blocked by #${esc(refLabel(TASKS, t.blockedBy))}</em>` : "") + `</li>`;
    }).join("") + `</ol>`;
  })();
  const anchor = itemId ? `i-${itemId}` : uniqueId(idPrefix + "-" + slug(title));
  return (
    `<li class="item${done ? " done" : ""}" id="${anchor}"${stateKey ? ` data-wstate="${esc(stateKey)}"` : ""}${blocked ? ` data-blocked="1"` : ""}>\n` +
    `  <details>\n` +
    `    <summary><span class="box" aria-hidden="true"></span>` +
    // The permanent id, on the row rather than only in the anchor: it is how
    // every session and every chat names an item, so a reader who cannot see it
    // cannot follow a reference to it. An item with no id yet shows nothing
    // rather than a placeholder — `noId` above is what reports those.
    (itemId ? `<code class="iid">#${itemId}</code>` : "") +
    (stable ? `<span class="ttl"><b class="nm">${esc(stable)}</b></span>` : `<span class="ttl">${inline(title)}</span>`) +
    badge + progress +
    `<span class="chev" aria-hidden="true"></span></summary>\n` +
    // The full title goes HERE, not behind a second fold: the summary shows only the
    // short name, so without this an item's title would have left the page with the prose.
    // An item with no short name already has its title in the summary, so it is not repeated.
    `    <div class="body">${stable ? `<p class="tlead">${inline(title)}</p>` : ""}${taskList}</div>\n` +
    `  </details>\n</li>`
  );
}

// ---- parse -----------------------------------------------------------------
const lines = md.split("\n");
const open = [];       // [{ name, intro[], items[] }]
const done = [];       // [{ name, items[] }]
let inCompleted = false;
let completedIntro = [];
let bucket = null;
let current = null;    // item being accumulated

const flush = () => { if (current && bucket) bucket.items.push(current); current = null; };

for (const line of lines) {
  if (/^## /.test(line)) {
    flush();
    const name = line.slice(3).trim();
    if (name === "Completed") { inCompleted = true; bucket = null; continue; }
    bucket = { name, intro: [], items: [] };
    open.push(bucket);
    continue;
  }
  if (/^### /.test(line) && inCompleted) {
    flush();
    bucket = { name: line.slice(4).trim(), items: [] };
    done.push(bucket);
    continue;
  }
  if (/^# /.test(line)) continue;
  if (/^- \[[ x]\] /.test(line)) {
    flush();
    current = { head: line, sub: [] };
    continue;
  }
  const toIntro = (text) => {
    if (inCompleted && !bucket) completedIntro.push(text);
    else if (bucket && bucket.intro) bucket.intro.push(text);
  };
  // An indented line continues the open item; with no item open it is intro.
  if (/^\s+\S/.test(line)) {
    if (current) current.sub.push(line);
    else toIntro(line.trim());
    continue;
  }
  // A blank line does NOT end an item. An item's continuation paragraphs are
  // indented and separated by blanks, so flushing here handed them to the
  // section intro instead: the item then rendered with an empty body and the
  // intro ended mid-sentence. Only a heading, the next item, or an unindented
  // line ends an item.
  if (!line.trim()) {
    if (!current) toIntro("");   // keep paragraph breaks in intros
    continue;
  }
  // Unindented and not blank: the open item, if any, has ended here. Without
  // this the line was silently dropped.
  flush();
  toIntro(line.trim());
}
flush();

const openCount = open.reduce((n, s) => n + s.items.filter((i) => i.head.startsWith("- [ ]")).length, 0);
const doneCount =
  done.reduce((n, s) => n + s.items.length, 0) +
  open.reduce((n, s) => n + s.items.filter((i) => i.head.startsWith("- [x]")).length, 0);
const total = openCount + doneCount;
const pct = Math.round((doneCount / total) * 100);

// ---- render ----------------------------------------------------------------
// One epic's figures, over its OPEN items only: done tasks out of all their tasks. Counting items
// would mean little (one to seven tasks each), and counting finished items would read ~95% forever.
// The denominator is always written out, because the backlog grows and a bare percentage goes
// backwards on the day something is filed (#epcpt).
const epicStats = (s) => {
  const items = s.items.filter((i) => i.head.startsWith("- [ ]"));
  const ts = items.flatMap((i) => TASKS[i.head.match(/<!--#([a-z0-9]+)-->/)?.[1]] ?? []);
  const d = ts.filter((t) => t.done).length;
  return {
    n: items.length,
    tasks: ts.length ? `${d} of ${ts.length} tasks done - ${Math.round((100 * d) / ts.length)}%` : "",
  };
};

const nav = open
  .map((s) => {
    const n = s.items.filter((i) => i.head.startsWith("- [ ]")).length;
    return `<a href="#${slug(s.name)}"${n ? "" : ' class="empty"'}>${esc(s.name)}<b>${n}</b></a>`;
  })
  .join("");

const sections = open
  .map((s) => {
    const { n, tasks } = epicStats(s);
    const intro = s.intro.some(Boolean)
      ? `<details class="introbox"><summary>Notes for this section</summary><div class="intro">${blocks(s.intro)}</div></details>`
      : "  ";
    // Finished items are left out (Lutan, 2026-10-10): they stay in the file,
    // but every one of them made each refresh cost a full read of the page.
    const items = s.items.filter((i) => i.head.startsWith("- [ ]")).map((i) => itemHtml(i, slug(s.name))).join("");
    return (
      `<section id="${slug(s.name)}">\n  <h2>${esc(s.name)} ` +
      `<span class="count">${n} open${tasks ? ` · ${tasks}` : ""}</span></h2>\n  ${intro}\n` +
      `  <ol class="items">${items}</ol>\n</section>`
    );
  })
  .join("");

const completed = done
  .map((s) => {
    const items = s.items.map((i) => itemHtml(i, `done-${slug(s.name)}`)).join("");
    return `<h3>${esc(s.name)} <span class="count">${s.items.length}</span></h3>\n    <ol class="items">${items}</ol>`;
  })
  .join("");

const head = readFileSync(new URL("./lib/backlog-page/head.html", import.meta.url), "utf8");
// The priority list (#epcpt): the epics in file order, which IS their priority. It is what a
// customer chooses from, so it reads without opening anything. It replaced the story ranking panel
// (Lutan, 2026-12-12); that panel's stored ranking is left where it is in the artifact's db.
const epicList =
  `<section id="epics">\n  <h2>Epics, in priority order</h2>\n` +
  `  <p class="lead">Between epics, the order is <strong>priority</strong>: the top one comes first. ` +
  `Inside an epic, the order of the stories is <strong>sequence</strong> (what gets built after what), ` +
  `not importance. To change the order, ask in chat to move an epic up or down: ` +
  `it is the order of the headings in <code>docs/backlog.md</code>.</p>\n  <ol class="epics">` +
  open
    // An epic with no open stories is nothing to choose between (#epemp). Its section and nav
    // entry stay: the heading is where the next story in that subject gets filed.
    .filter((s) => epicStats(s).n > 0)
    .map((s) => {
      const { n, tasks } = epicStats(s);
      return `<li><a href="#${slug(s.name)}">${esc(s.name)}</a> <span class="count">${n} open${tasks ? ` · ${tasks}` : ""}</span></li>`;
    })
    .join("") +
  `</ol>\n</section>\n`;

const STATES = ["buildable", "stream", "lutan", "director", "decision", "purchasing", "person", "event", "parked"];
const filterBar =
  `<div class="wfilter"><button data-f="" class="on">All</button>` +
  STATES.map((s) => `<button data-f="${s}">${s}</button>`).join("") + `<button data-f="blocked">blocked</button>` +
  `</div>
<script>document.querySelectorAll(".wfilter button").forEach(function(b){b.onclick=function(){document.querySelectorAll(".wfilter button").forEach(function(x){x.classList.toggle("on",x===b)});document.querySelectorAll("li.item[data-wstate]").forEach(function(li){li.hidden=!!b.dataset.f&&(b.dataset.f==="blocked"?li.dataset.blocked!=="1":li.dataset.wstate!==b.dataset.f)})}})</script>
`;

const html =
  head +
  `<div class="wrap">\n<header>\n` +
  `  <div class="hrow"><h1>Lanna Care Backlog</h1>` +
  `<span class="stamp">main @ ${sha} · ${stamp.replace("T", " ")}</span></div>\n` +
  `  <div class="stats"><div><b>${openCount}</b> <span>open</span></div>` +
  `<div><b>${doneCount}</b> <span>done</span></div>` +
  `<div><b>${pct}%</b> <span>of ${total}</span></div></div>\n` +
  `  <div class="bar"><i style="width:${pct}%"></i></div>\n` +
  `  <nav><a href="#epics">Priorities</a>${nav}</nav>\n</header>\n` +
  tallyHtml(TALLY) +
  epicList +
  filterBar +
  sections +
  `\n<p class="foot">Rendered from <code>docs/backlog.md</code> at <code>${sha}</code>. ` +
  `This page shows open items only; the ${doneCount} finished ones stay in the file, ` +
  `<a href="https://github.com/lutanbennett/Animal_Shelter_App/blob/main/docs/backlog.md" target="_blank" rel="noreferrer">readable on GitHub</a>. ` +
  `Tap an item for its title and its tasks; the prose behind each one stays in the file.</p>\n</div>\n\n</body></html>`;

writeFileSync(OUT, html);
console.log(`${OUT}: ${openCount} open, ${doneCount} done, ${pct}% of ${total} — main @ ${sha}`);
if (noId)
  console.log(
    `NOTE: ${noId} item(s) have no id, so their anchors still come from the title and a` +
      ` retitle will break any link pointing at them. Run: node .local/backlog-ids.mjs <backlog.md>`
  );
