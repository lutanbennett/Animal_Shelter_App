// The card-by-card sheet for marking up who should hold each card (#rlcrd, 2026-12-03). One block per card, never per role:
// Lutan's standing rule is that roles are a transient grouping and every analysis is by card. Each card shows what it grants,
// what the Director's 2026-10-05 sheet (src/lib/roles-draft/draft-2.json) already implies, and a blank "who should hold it" line.
// The sheet does not assign a card to anyone; marking it up and loading the result are his and the Director's.
//
//   node scripts/build-card-sheet.mjs                 write the HTML to .local/card-sheet.html (gitignored; open in Chrome and print)
//   node scripts/build-card-sheet.mjs --out <file>    ...or to a path of your choosing
//
// "Drafted" is read, not typed: an activity counts as drafted when a row of the 2026-10-05 sheet that names it was ticked for some
// role (or it is implied or added). The roles that ticked are printed as transient context only, clearly labelled as such.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { loadCards } from "./lib/load-cards.mjs";
import { exitWith } from "./lib/exit.mjs";

const { CARDS, CARD_KEYS, ACTIVITIES, bundleOfCards, en } = await loadCards();
const draft = JSON.parse(readFileSync("src/lib/roles-draft/draft-2.json", "utf8"));
const desc = en.admin.whoDoesWhat.cardsView.description;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

// activity -> Set of roles whose ticks (rows), implied reads, or added cells touch it
const drafted = new Map();
const note = (a, role) => { if (!drafted.has(a)) drafted.set(a, new Set()); drafted.get(a).add(role); };
for (const [role, r] of Object.entries(draft.roles)) {
  for (const n of r.ticks) for (const k of draft.rows.find((x) => x.row === n)?.keys ?? []) note(k.activity, role);
  for (const im of draft.implied ?? []) if (im.whenTicked.some((n) => r.ticks.includes(n))) note(im.activity, role);
  for (const a of draft.added ?? []) if (a.role === role) note(a.activity, role);
}

const granted = bundleOfCards(CARD_KEYS);
const unheld = ACTIVITIES.map((a) => a.key).filter((k) => !granted.has(k));

let answered = 0, partial = 0, open = 0;
const blocks = CARD_KEYS.map((k) => {
  const c = CARDS[k];
  const own = bundleOfCards([k]); // includes followed
  const acts = [...own.entries()];
  const hit = acts.filter(([a]) => drafted.has(a));
  const status = hit.length === acts.length ? "answered" : hit.length ? "partly" : "open";
  if (status === "answered") answered++; else if (status === "partly") partial++; else open++;
  const ctx = [...new Set(hit.flatMap(([a]) => [...drafted.get(a)]))];
  const rows = acts.map(([a, lvl]) => `<li><code>${esc(a)}</code> ${esc(lvl)}${drafted.has(a) ? "" : " <b>(not on the 2026-10-05 sheet)</b>"}</li>`).join("");
  const label = { answered: "Pre-marked from the 2026-10-05 sheet: check, change if wrong", partly: "Partly marked: decide the rest", open: "Not on the 2026-10-05 sheet: needs a decision" }[status];
  return `<section class="${status}"><h3>${esc(c.label(en))} <small>${esc(k)}</small></h3>
<p>${esc(desc[k] ?? "")}</p><p class="m">Opens <code>${esc(c.opens)}</code>${c.includes.length ? "; includes " + c.includes.map(esc).join(", ") : ""}</p>
<ul>${rows}</ul><p class="s">${label}.${ctx.length ? ` <i>(For context only, today's grouping: ticked for ${ctx.map(esc).join(", ")}.)</i>` : ""}</p>
<p class="w">Who should hold it: ______________________________ &nbsp; Nobody for now ☐</p></section>`;
});

const html = `<!doctype html><meta charset="utf-8"><title>Who should hold each card</title><style>
body{font:14px/1.4 system-ui,sans-serif;max-width:820px;margin:24px auto;color:#222}section{border:1px solid #bbb;border-radius:6px;padding:10px 14px;margin:10px 0;break-inside:avoid}
section.open{border-left:6px solid #c0392b}section.partly{border-left:6px solid #e0a800}section.answered{border-left:6px solid #2e8b57}
h3{margin:0 0 4px}small{color:#777;font-weight:400}.m,.s{color:#555;margin:2px 0}ul{margin:4px 0}.w{margin-top:8px}code{background:#f2f2f2;padding:0 3px}</style>
<h1>Who should hold each card</h1>
<p>${CARD_KEYS.length} cards, written card by card. <b>${answered}</b> are pre-marked from the Director's 2026-10-05 sheet, <b>${partial}</b> are partly marked, <b>${open}</b> need a decision.
Write who should hold each card on its line. Nothing here has been given to anyone.</p>
<h2>Cards nobody can hold today</h2>
<p>Cards that grant nothing wherever held: <b>none</b> (each of the ${CARD_KEYS.length} grants at least one activity).
Activities no card grants, which only Admin can do (Admin sits outside the card system and is never given cards): ${unheld.length ? unheld.map((a) => `<code>${esc(a)}</code>`).join(", ") : "<b>none</b>"}. The seven activities that used to be in this list now have cards of their own (2026-12-03). <code>maintenance.delete</code> stays Admin-only on purpose (a recorded decision). Two more are granted at read only, so their edit is Admin-only on purpose: <code>facility.enclosures</code> and <code>reports.cashflow</code>.</p>
${blocks.join("\n")}`;

const out = resolve(process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : ".local/card-sheet.html");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`wrote ${out}: ${CARD_KEYS.length} cards; ${answered} pre-marked, ${partial} partly, ${open} open; ungranted activities: ${unheld.join(", ") || "none"}`);
await exitWith(0);
