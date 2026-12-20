// Scores one reading against the known answer, field by field.
//   right          the true value (or nothing, where the document has none)
//   refused        said nothing about a value that is there: a person is asked
//   wrong-caught   a wrong value the writing script's checks would refuse
//                  (unknown resident, unknown panel, impossible or future date)
//   wrong-silent   a wrong value that would be written. The one that matters.
import { KNOWN, TODAY } from "./fixtures.mjs";

const blank = (v) => v === null || v === undefined || (typeof v === "string" && /^\s*(null|none|n\/a|unknown)?\s*$/i.test(v)) || (Array.isArray(v) && v.length === 0);
const text = (v) => String(v).toLowerCase().replace(/\.$/, "").replace(/\s+/g, " ").trim();
const number = (v) => Number(String(v).replace(/[,\s฿]|baht|thb/gi, ""));
const realDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);

function same(field, got, want) {
  if (field === "panels") return Array.isArray(got) && [...new Set(got.map(text))].sort().join("|") === want.map(text).sort().join("|");
  if (typeof want === "number") return Math.abs(number(got) - want) < 0.005;
  // A supplier or lab name may carry the Thai name beside the English one.
  if (field === "supplier" || field === "lab_name") return text(got).replace(/co\.?$/, "").includes(text(want).replace(/ co$/, ""));
  return text(got) === text(want);
}

function caught(field, got) {
  if (field === "resident") return !KNOWN.residents.some((r) => text(r) === text(got));
  if (field === "panels") return !Array.isArray(got) || got.some((p) => !KNOWN.panels.some((k) => text(k) === text(p)));
  if (field === "collection_date" || field === "date") return !realDate(got) || got > TODAY;
  return false;
}

export function scoreField(field, got, want, known = KNOWN) {
  if (blank(got)) return want === null ? "right" : "refused";
  if (want !== null && same(field, got, want)) return "right";
  return caught(field, got, known) ? "wrong-caught" : "wrong-silent";
}

export function score(reading, truth) {
  return Object.fromEntries(Object.entries(truth).map(([k, want]) => [k, scoreField(k, reading?.[k], want)]));
}
