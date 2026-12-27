// #hmexm: Home shows the assistant's typing box and answers, not the "try something like" list.
// The panel and /assistant keep the list.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n");

test("Home turns the examples off", () => {
  assert.match(read("../../app/home/AdminHome.tsx"), /<AssistantConversation context=\{context\} showExamples=\{false\} \/>/);
});

test("the list is drawn only when showExamples, which defaults to on", () => {
  const view = read("./AssistantConversation.tsx");
  assert.match(view, /showExamples = true,/);
  assert.match(view, /\{showExamples && turns\.length === 0 && \(/);
  assert.equal(view.match(/a\.tryTitle/g)?.length, 1);
});

test("the header panel and the assistant page keep the examples", () => {
  assert.doesNotMatch(read("./AssistantPanel.tsx"), /showExamples/);
  assert.doesNotMatch(read("../../app/assistant/page.tsx"), /showExamples/);
});
