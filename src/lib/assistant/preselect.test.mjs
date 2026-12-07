import test from "node:test";
import assert from "node:assert/strict";
import { interpretSentence, interpretTools, narrowTools, WIDEN_NOTE } from "./interpret.ts";
import { DRAFT_KINDS } from "./llm-tools.ts";
import { likelyActions } from "./preselect.ts";

const rows = {
  residents: [{ id: "r1", name: "Panda", thaiName: null, code: "D-001", enclosureId: "e1", enclosureName: "A3", enclosureNameTh: null, status: "Resident" }],
  enclosures: [{ id: "e1", name: "A3", nameTh: null }, { id: "e2", name: "B1", nameTh: null }],
  zones: [{ id: "z1", name: "Dog zone", nameTh: null }],
  clinics: [{ id: "c1", name: "Dr Somchai" }],
  carers: [{ id: "k1", name: "Noi" }],
  immunizationTypes: [{ id: "v1", name: "Rabies", nameTh: null }],
  medications: [{ id: "m1", name: "Amoxicillin", nameTh: null, doseUnit: "tablet" }],
};
const holdsAll = () => true;
const all = () => interpretTools(true, holdsAll);
const sent = (sentence) => narrowTools(all(), likelyActions(sentence, rows)).map((t) => t.name);

const SENTENCES = {
  move: ["move Panda to B1", "put Panda in B1 today", "ย้าย Panda ไป B1"],
  clinic: ["book a vet visit for Panda on Friday at 10am", "นัดหมอให้ Panda พรุ่งนี้"],
  hospital: ["send Panda to hospital", "Panda ต้องไปโรงพยาบาล"],
  "hospital-return": ["Panda is back from hospital", "Panda got discharged"],
  weight: ["Panda weighs 12.4 kg", "Panda 12.4kg", "Panda หนัก 12 กิโล"],
  death: ["Panda died last night", "we had to put Panda to sleep", "Panda ตายเมื่อคืน"],
  rehome: ["Panda has been adopted by Khun Noi", "Panda goes to foster with Noi", "มีคนรับเลี้ยง Panda"],
  "carer-return": ["Panda came back from foster", "Noi returned Panda"],
  immunization: ["Panda had rabies today", "vaccinate Panda", "ฉีดวัคซีนให้ Panda"],
  prescription: ["start Panda on amoxicillin 1 tablet twice a day", "give Panda 5mg of something", "ให้ยา Panda วันละ 2 เม็ด"],
  where: ["where is Panda?", "Panda อยู่ที่ไหน"],
  who: ["who is in B1?", "ใครอยู่ใน B1"],
  due: ["what is due this week?", "มีอะไรครบกำหนดบ้าง"],
  "find-enclosure": ["which enclosure has space?", "is there room for 2 dogs?", "มีที่ว่างไหม"],
  summary: ["tell me about Panda", "how is Panda doing?", "สรุป Panda"],
};

test("every action kind has a sentence that sends it, in a short list", () => {
  assert.deepEqual(Object.keys(SENTENCES).sort(), [...DRAFT_KINDS].sort());
  for (const [kind, sentences] of Object.entries(SENTENCES)) {
    for (const s of sentences) {
      const names = sent(s);
      assert.ok(names.includes(kind), `"${s}" did not send ${kind}: ${names.join(",")}`);
      assert.ok(names.includes("lookup") && names.includes("request_details"), s);
      assert.ok(names.length >= 3 && names.length <= 7, `"${s}" sent ${names.length}: ${names.join(",")}`);
    }
  }
});

test("the plain sentences send three tools, and request_details offers only what was sent", () => {
  const tools = narrowTools(all(), likelyActions("Panda weighs 12.4 kg", rows));
  assert.deepEqual(tools.map((t) => t.name), ["lookup", "weight", "request_details"]);
  assert.deepEqual(tools.at(-1).inputSchema.properties.action.enum, ["weight"]);
});

test("a sentence nothing recognises is sent everything", () => {
  assert.equal(likelyActions("Panda seems quiet", rows), null);
  assert.equal(sent("Panda seems quiet").length, all().length);
});

test("'the same for' brings the earlier sentence's action", () => {
  assert.ok(likelyActions("Panda 3 kilos, same for him", rows, ["clinic"]).has("clinic"));
  assert.equal(likelyActions("Panda weighs 3 kg", rows, ["clinic"]).has("clinic"), false);
});

// ---------------------------------------------------------------- permission

test("narrowing never adds: no card, no tool, whatever the sentence says", () => {
  // No card at all: no write, and nothing that needs an activity of its own.
  const none = interpretTools(false);
  for (const s of Object.values(SENTENCES).flat()) {
    const names = narrowTools(none, likelyActions(s, rows)).map((t) => t.name);
    for (const n of names) assert.ok(none.some((t) => t.name === n), `${n} from "${s}"`);
    for (const n of ["move", "death", "weight", "prescription"]) assert.equal(names.includes(n), false, s);
  }
  const noRx = narrowTools(interpretTools(true), likelyActions("give Panda amoxicillin twice a day", rows));
  assert.equal(noRx.some((t) => t.name === "prescription"), false);
});

function script(replies) {
  const calls = [];
  return {
    provider: "fake",
    model: "fake-1",
    calls,
    async complete(req) {
      calls.push(structuredClone(req));
      return { text: "", toolCalls: [], stop: "end", usage: { inputTokens: 1, outputTokens: 1 }, model: "fake-1", ...replies.shift() };
    },
  };
}
const use = (name, input) => ({ toolCalls: [{ id: name, name, input }], stop: "tool_calls" });
const run = (llm, request, extra = {}) =>
  interpretSentence({ llm, rows, request, today: "2026-12-07", canWrite: true, ...extra });
const names = (req) => req.tools.map((t) => t.name);
const death = { residentId: "r1", date: null, causeOfDeath: null };
// "weighed" is the only word recognised; the sentence is really about a death.
const MISSED = "weighed nothing at the end, Panda is gone";

test("a login without the card cannot reach a write by naming it", async () => {
  const llm = script([use("death", death), use("death", death)]);
  const r = await run(llm, "Panda died", { canWrite: false });
  assert.equal(r.ok, false);
  assert.equal(llm.calls.some((c) => names(c).includes("death")), false);
});

test("missed tool, model declines in words: it is shown the rest and gets there", async () => {
  const llm = script([{ text: "I can't do that." }, use("death", death)]);
  const r = await run(llm, MISSED);
  assert.deepEqual(names(llm.calls[0]), ["lookup", "weight", "request_details"]);
  assert.equal(llm.calls[1].tools.length, all().length - 1); // no prescription: no `holds`
  assert.equal(llm.calls[1].messages.at(-1).content[0].text, WIDEN_NOTE);
  assert.equal(r.draft.kind, "death");
});

test("missed tool, model names it anyway: a permitted action is honoured", async () => {
  const r = await run(script([use("death", death)]), MISSED);
  assert.equal(r.draft.kind, "death");
});

test("missed tool, model asks for it by request_details: refused once, then widened", async () => {
  const llm = script([use("request_details", { action: "nonsense", fields: ["date"], question: "?" }), use("death", death)]);
  const r = await run(llm, MISSED);
  assert.ok(names(llm.calls[1]).includes("death"));
  assert.equal(r.draft.kind, "death");
});

test("words twice is still no_draft, and a lookup leg keeps the same short list", async () => {
  const llm = script([use("lookup", { kind: "resident", query: "panda" }), { text: "no" }, { text: "no" }]);
  const r = await run(llm, MISSED);
  assert.deepEqual(names(llm.calls[1]), names(llm.calls[0]));
  assert.equal(r.reason, "no_draft");
  assert.equal(llm.calls.length, 3);
});

test("a resumed question keeps the action it was about on the list", async () => {
  const ask = use("request_details", { action: "weight", fields: ["weightKg"], question: "How heavy?" });
  const first = await run(script([ask]), "weigh Panda");
  const llm = script([use("weight", { residentId: "r1", weightKg: 5, date: null })]);
  const r = await run(llm, "weigh Panda", { resume: { state: first.resume, answer: { weightKg: 5 } } });
  assert.ok(names(llm.calls[0]).includes("weight"));
  assert.equal(r.draft.weightKg, 5);
});
