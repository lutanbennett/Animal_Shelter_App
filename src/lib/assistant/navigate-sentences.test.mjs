// #gotxt t3: score the home page's no-AI reader on the kept sentences. Same order as AssistantConversation:
// a keyword request claims the sentence first, otherwise the navigator. Run alone to see the score and misses:
//   node --import ./scripts/test-support/register.mjs --test src/lib/assistant/navigate-sentences.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildNavCatalogue } from "./navigate-catalogue.ts";
import { navigateRequest } from "./navigate.ts";
import { parseRequest } from "./parse.ts";

const { sentences } = JSON.parse(readFileSync(new URL("./navigate-sentences.json", import.meta.url), "utf8"));

const residents = [
  { id: "r1", name: "Panda", thaiName: "แพนด้า", code: "D-001", enclosureId: "e1", enclosureName: "A3", enclosureNameTh: null, status: "Resident" },
  { id: "r2", name: "Mochi", thaiName: "โมจิ", code: "D-002", enclosureId: "e1", enclosureName: "A3", enclosureNameTh: null, status: "Resident" },
];
const ctx = {
  residents,
  enclosures: [{ id: "e1", name: "A3", nameTh: null }],
  zones: [{ id: "z1", name: "Cat zone", nameTh: null }],
  clinics: [],
  carers: [],
  immunizationTypes: [],
  medications: [],
  now: new Date("2026-12-31T09:00:00+07:00"),
};
const navResidents = residents.map((r) => ({ id: r.id, name: r.name, altNames: [r.thaiName] }));

function place(pages, s) {
  const claimed = parseRequest(s.say, ctx);
  if (claimed) return "intent:" + claimed.intent;
  const r = navigateRequest(s.say, pages, navResidents, s.lang);
  if (r.kind === "open") return r.option.href;
  if (r.kind === "choose") return "choose:" + r.options.map((o) => o.href).join(",");
  return "none";
}

/** The score on 2026-12-31. A change that lowers it fails; raise it when a change does better. */
const FLOOR = { en: 22, th: 18 };

test("the kept sentences: how many go to the right place", async () => {
  const pages = await buildNavCatalogue({ role: { key: "x", name: "x", labels: {}, homePath: null }, roles: ["x"], isAdmin: true, cells: {} });
  assert.equal(sentences.length, 40);
  assert.ok(sentences.filter((s) => s.lang === "th").length >= 15);
  const right = { en: 0, th: 0 };
  const total = { en: 0, th: 0 };
  const misses = [];
  for (const s of sentences) {
    const got = place(pages, s);
    total[s.lang]++;
    if (got === s.to) right[s.lang]++;
    else misses.push(`  ${s.id} [${s.lang}] "${s.say}" want ${s.to} got ${got}`);
  }
  console.log(`right place: en ${right.en}/${total.en}, th ${right.th}/${total.th}, all ${right.en + right.th}/40\n${misses.join("\n")}`);
  for (const l of ["en", "th"]) assert.ok(right[l] >= FLOOR[l], `${l} fell to ${right[l]}, was ${FLOOR[l]}`);
});
