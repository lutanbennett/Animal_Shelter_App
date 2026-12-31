// The names a blood test value is charted under (blood_test_values.analyte, 0657)
// and how a printed line becomes a row. Pure: no database, no imports.
// docs/decisions/2026-12-29-loader-saves-every-cbc-value.md

/** The 15 shown first, in order (agreed 2026-12-28), each with the names labs print for it. */
export const STANDARD_ANALYTES: ReadonlyArray<readonly [key: string, printed: readonly string[]]> = [
  ["wbc", ["wbc", "white blood cell", "white blood cells", "wbcs", "white cell", "white cells", "total wbc", "leukocytes"]],
  ["neutrophils", ["neutrophils", "neutrophil", "neu", "neut", "segmented neutrophils", "segmented neutrophil", "seg neutrophil", "seg", "segs", "neu seg"]],
  ["band_neutrophils", ["band neutrophils", "band neutrophil", "bands", "band", "neu band"]],
  ["lymphocytes", ["lymphocytes", "lymphocyte", "lymph", "lym"]],
  ["monocytes", ["monocytes", "monocyte", "mono", "mon"]],
  ["eosinophils", ["eosinophils", "eosinophil", "eos", "eo"]],
  ["basophils", ["basophils", "basophil", "baso", "bas"]],
  ["rbc", ["rbc", "red blood cell", "red blood cells", "rbcs", "red cell", "red cells", "total rbc", "erythrocytes"]],
  ["haemoglobin", ["haemoglobin", "hemoglobin", "hb", "hgb"]],
  ["haematocrit", ["haematocrit", "hematocrit", "hct", "pcv", "packed cell volume"]],
  ["mcv", ["mcv"]],
  ["mch", ["mch"]],
  ["mchc", ["mchc"]],
  ["rdw", ["rdw", "rdw cv"]],
  ["platelets", ["platelets", "platelet", "plt", "platelets manual", "thrombocytes"]],
];

/**
 * The chemistry panel (#cbcch t7): kidney, liver, protein, sugar and salts, in that order. Only names printed on the
 * shelter's own reports (read 2026-12-31). Anything else a sheet prints keeps a key of its own, as before.
 */
export const CHEMISTRY_ANALYTES: ReadonlyArray<readonly [key: string, printed: readonly string[]]> = [
  ["bun", ["bun"]],
  ["creatinine", ["creatinine", "crea"]],
  ["bun_creatinine_ratio", ["bun/crea"]],
  ["alt", ["alt", "alt sgpt"]],
  ["ast", ["ast sgot"]],
  ["alkaline_phosphatase", ["alkaline phosphatase", "alkp"]],
  ["total_protein", ["total protein", "tp"]],
  ["albumin", ["albumin", "alb"]],
  ["globulin", ["glob"]],
  ["albumin_globulin_ratio", ["alb/glob"]],
  ["glucose", ["glucose", "glu"]],
  ["sodium", ["na"]],
  ["potassium", ["k"]],
  ["chloride", ["cl"]],
  ["calcium", ["ca++"]],
  ["bicarbonate", ["hco3"]],
  ["total_co2", ["tco2"]],
];

const BY_NAME = new Map(
  [...STANDARD_ANALYTES, ...CHEMISTRY_ANALYTES].flatMap(([key, names]) => names.map((n) => [n, key] as const)),
);

/** "NEU %", "Neutrophil (abs)", "WBC count" name the same thing as the bare word; the unit tells the rows apart. */
const bare = (printed: string) =>
  printed
    .toLowerCase()
    .replace(/[%#().:_*-]/g, " ")
    .replace(/\b(abs|absolute|count|percent)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** A key made from the printed name itself, for every line that is not one of the 15. Always matches ^[a-z0-9_]+$. */
function slug(printed: string): string {
  const s = printed
    .toLowerCase()
    .replace(/%/g, " pct ")
    .replace(/#/g, " abs ")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (s) return s;
  // A name with no Latin letters at all: its code points, so it is stable and kept apart.
  return `x_${[...printed.trim()].map((c) => c.codePointAt(0)!.toString(16)).join("")}`;
}

export const analyteKey = (printed: string): string => BY_NAME.get(bare(printed)) ?? slug(printed);

const CHEMISTRY_BY_SLUG = new Map(CHEMISTRY_ANALYTES.flatMap(([key, names]) => names.map((n) => [slug(n), key] as const)));

/**
 * The line a stored key is shown on. Chemistry lines saved before the panel had names are stored under the printed
 * name ("alt_sgpt"); they are read onto the panel's line, not rewritten. CBC keys are left exactly as stored, so a
 * PCV kept beside an HCT stays its own line.
 */
export const chartAnalyte = (stored: string): string => CHEMISTRY_BY_SLUG.get(stored) ?? stored;

export type PrintedLine = { name: string; value?: string | number | null; unit?: string | null; range?: string | null };

export type ValueRow = {
  analyte: string;
  printed_name: string;
  value: string | null; // a decimal kept as text, so no digit is lost on the way to numeric
  qualifier: "<" | ">" | null;
  value_text: string | null;
  unit: string | null;
  range_low: string | null;
  range_high: string | null;
  range_text: string | null;
};

const text = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());

// "12,500" is twelve and a half thousand; "12,5" is not guessed at.
const NUMBER = String.raw`-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?`;
const plain = (n: string) => n.replace(/,/g, "");
const VALUE = new RegExp(`^([<>])?\\s*(${NUMBER})$`);
const RANGE = new RegExp(`^(${NUMBER})\\s*(?:-|–|—|to|~)\\s*(${NUMBER})$`, "i");

/** One printed line as a row. What cannot be read as a number is kept as printed; a blank stays blank. */
export function toRow(line: PrintedLine): ValueRow {
  const printed = text(line.name);
  const shown = text(line.value);
  const num = VALUE.exec(shown);
  const range = text(line.range).replace(/^[([]\s*|\s*[)\]]$/g, "");
  const span = RANGE.exec(range);
  return {
    analyte: analyteKey(printed),
    printed_name: printed,
    value: num ? plain(num[2]) : null,
    qualifier: num?.[1] ? (num[1] as "<" | ">") : null,
    value_text: num || !shown ? null : shown,
    unit: text(line.unit) || null,
    range_low: span ? plain(span[1]) : null,
    range_high: span ? plain(span[2]) : null,
    range_text: span || !range ? null : range,
  };
}

/**
 * Every line of one test as rows, none dropped. The table holds one row per
 * analyte and unit, so a second line landing on a taken pair (HCT and PCV both
 * printed in %) is kept under its own printed name; only the very same name
 * twice is a fault in what was read.
 */
export function toRows(lines: readonly PrintedLine[]): { rows: ValueRow[]; problems: string[] } {
  const rows: ValueRow[] = [];
  const problems: string[] = [];
  const taken = new Set<string>();
  for (const line of lines) {
    if (!text(line?.name)) {
      problems.push("a value has no name (the name as printed on the report).");
      continue;
    }
    const row = toRow(line);
    const pair = (analyte: string) => `${analyte}|${row.unit ?? ""}`;
    if (taken.has(pair(row.analyte))) row.analyte = slug(row.printed_name);
    if (taken.has(pair(row.analyte))) {
      problems.push(`"${row.printed_name}"${row.unit ? ` (${row.unit})` : ""} is listed twice.`);
      continue;
    }
    taken.add(pair(row.analyte));
    rows.push(row);
  }
  return { rows, problems };
}
