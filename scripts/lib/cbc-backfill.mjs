// The pure half of scripts/backfill-cbc-values.mjs (#cbcch t6): a transcribed plan entry checked against what it was read from.
import { toRows } from "../../src/lib/blood-values/analytes.ts";

/** True when `token` is printed in `text` as a whole number or word: "7.2" is not found inside "17.25". */
export function printedIn(token, text) {
  const flat = (s) => String(s).replace(/(\d),(?=\d{3}(\D|$))/g, "$1").toLowerCase();
  const t = flat(token).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\d.])${t}(?![\\d]|\\.\\d)`).test(flat(text));
}

/**
 * entry = { testId, source: "typed" | "report", values: [{ name, value, unit, range }] }; test = the exported record.
 * A typed value that is not in the results box is refused. A report value not found in the file's text layer is only
 * listed (scans have none), for the person checking the sample.
 */
export function checkEntry(entry, test) {
  const problems = [];
  if (!test) return { problems: [`${entry.testId}: not a CBC test waiting for values.`], rows: [], notInText: [] };
  if (entry.source !== "typed" && entry.source !== "report") problems.push('source must be "typed" or "report".');
  if (entry.source === "typed" && !test.results) problems.push("nothing is typed in the results box.");
  if (entry.source === "report" && !test.files?.length) problems.push("no report is attached.");

  // A line with a blank value stays off: an unreadable value is left blank, never guessed.
  const { rows, problems: faults } = toRows((entry.values ?? []).filter((v) => String(v?.value ?? "").trim()));
  problems.push(...faults);
  if (!rows.length) problems.push("no values.");

  const text = entry.source === "typed" ? test.results : test.text;
  const notInText = [];
  for (const line of entry.values ?? []) {
    const value = String(line?.value ?? "").trim();
    if (value && text && !printedIn(value, text)) notInText.push(`${line.name} ${value}`);
  }
  if (entry.source === "typed" && notInText.length) problems.push(`not in the results box: ${notInText.join(", ")}.`);
  return { problems: problems.map((p) => `${test.resident} ${test.date}: ${p}`), rows, notInText };
}

/** `n` entries spread evenly over the list, so a sample is not ten from one lab or one week. */
export function spread(list, n) {
  if (list.length <= n) return [...list];
  return Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)]);
}
