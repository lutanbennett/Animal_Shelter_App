import { analyteKey, CHEMISTRY_ANALYTES as CHEMISTRY, STANDARD_ANALYTES } from "@/lib/blood-values/analytes";

/**
 * CBC values as typed on the blood test form (#cbcch t3), stored in blood_test_values (0657). Pure, so the form's
 * marking, the save and the list read the same rules. Nothing here supplies a normal range or a unit: both are the
 * ones printed on that report, and a blank stays null.
 */

/** The 15 standard lines in report order: the loader's list, so a typed and a read value share one chart line. */
export const CBC_ANALYTES = STANDARD_ANALYTES.map(([key]) => key) as BloodAnalyte[];
/** The chemistry panel's lines (#cbcch t7). */
export const CHEMISTRY_ANALYTES = CHEMISTRY.map(([key]) => key) as BloodAnalyte[];
/** Table order: the CBC first, then chemistry. */
export const PANEL_ANALYTES: BloodAnalyte[] = [...CBC_ANALYTES, ...CHEMISTRY_ANALYTES];
export type BloodAnalyte =
  | "wbc" | "neutrophils" | "band_neutrophils" | "lymphocytes" | "monocytes" | "eosinophils" | "basophils"
  | "rbc" | "haemoglobin" | "haematocrit" | "mcv" | "mch" | "mchc" | "rdw" | "platelets"
  | "bun" | "creatinine" | "bun_creatinine_ratio" | "alt" | "ast" | "alkaline_phosphatase" | "total_protein"
  | "albumin" | "globulin" | "albumin_globulin_ratio" | "glucose" | "sodium" | "potassium" | "chloride" | "calcium"
  | "bicarbonate" | "total_co2";

/** Offered in the unit box; any other text is accepted. */
export const CBC_UNITS = ["%", "10^3/µL", "10^6/µL", "/µL", "g/dL", "fL", "pg"];
export const CHEMISTRY_UNITS = ["mg/dL", "U/L", "g/dL", "mmol/L"];

/** Lines a person can add beyond the standard ones (also how a second unit of one cell type is kept). */
export const EXTRA_ROW_LIMIT = 30;

export function isCbcType(name: string): boolean {
  return /^CBC\b/i.test(name);
}

export function isChemistryType(name: string): boolean {
  return /chemistry/i.test(name);
}

export type Panel = "cbc" | "chemistry";

/** Which boxes a blood test type asks for, or none. */
export function panelOf(typeName: string): Panel | null {
  return isCbcType(typeName) ? "cbc" : isChemistryType(typeName) ? "chemistry" : null;
}

export const panelAnalytes = (panel: Panel) => (panel === "cbc" ? CBC_ANALYTES : CHEMISTRY_ANALYTES);

export type ParsedValue = { value: number | null; qualifier: "<" | ">" | null; valueText: string | null };

const THOUSANDS = /^\d{1,3}(,\d{3})+(\.\d+)?$/;

/** A plain number, or null for anything else. "250,000" is read as 250000. */
export function parseNumber(raw: string): number | null {
  let s = raw.trim();
  if (THOUSANDS.test(s)) s = s.replace(/,/g, "");
  return /^-?(\d+(\.\d*)?|\.\d+)$/.test(s) ? Number(s) : null;
}

/** "7.2" is a value, "<0.1" a limit, "negative" text. An empty box is nothing at all. */
export function parseValue(raw: string): ParsedValue | null {
  const s = raw.trim();
  if (!s) return null;
  const qualifier = s.startsWith("<") ? "<" : s.startsWith(">") ? ">" : null;
  const value = parseNumber(qualifier ? s.slice(1) : s);
  if (value === null) return { value: null, qualifier: null, valueText: s };
  return { value, qualifier, valueText: null };
}

/** Outside the range typed beside it. Null when it is inside, or cannot be told. */
export function rangeFlag(
  v: { value: number | null; qualifier: "<" | ">" | null } | null,
  low: number | null,
  high: number | null,
): "low" | "high" | null {
  if (!v || v.value === null) return null;
  // "<x" is surely below when x is at or under the bottom; ">x" surely above when x is at or over the top.
  if (v.qualifier === "<") return low !== null && v.value <= low ? "low" : null;
  if (v.qualifier === ">") return high !== null && v.value >= high ? "high" : null;
  if (low !== null && v.value < low) return "low";
  if (high !== null && v.value > high) return "high";
  return null;
}

export type CbcRow = {
  analyte: string;
  printed_name: string | null;
  value: number | null;
  qualifier: "<" | ">" | null;
  value_text: string | null;
  unit: string | null;
  range_low: number | null;
  range_high: number | null;
};

export type CbcError = "badRange" | "duplicateValue" | "extraNeedsName";

/**
 * The form's fields: cbc.<analyte>.{value,unit,low,high} and extra.<n>.{name,value,unit,low,high}. A line with no value
 * is not a result and is skipped, whatever else was typed on it.
 */
export function readCbcRows(
  get: (name: string) => unknown,
  panel: Panel = "cbc",
): { ok: true; rows: CbcRow[] } | { ok: false; key: CbcError; line: string } {
  const text = (name: string) => {
    const v = get(name);
    return typeof v === "string" ? v.trim() : "";
  };
  const lines: { prefix: string; analyte: string; printed: string | null }[] = panelAnalytes(panel).map((a) => ({
    prefix: `cbc.${a}`,
    analyte: a,
    printed: null,
  }));
  for (let i = 0; i < EXTRA_ROW_LIMIT; i++) {
    const name = text(`extra.${i}.name`);
    // A printed name of a standard line ("HCT", "Neu %") joins that line's chart.
    const key = name ? analyteKey(name) : "";
    lines.push({ prefix: `extra.${i}`, analyte: key, printed: name || null });
  }

  const rows: CbcRow[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const parsed = parseValue(text(`${line.prefix}.value`));
    if (!parsed) continue;
    const label = line.printed ?? line.analyte;
    if (!line.analyte) {
      return { ok: false, key: "extraNeedsName", line: label };
    }
    const bounds = ["low", "high"].map((side) => {
      const raw = text(`${line.prefix}.${side}`);
      return raw ? parseNumber(raw) : undefined;
    });
    if (bounds.includes(null)) return { ok: false, key: "badRange", line: label };
    const unit = text(`${line.prefix}.unit`) || null;
    const once = `${line.analyte} ${unit ?? ""}`;
    if (seen.has(once)) return { ok: false, key: "duplicateValue", line: label };
    seen.add(once);
    rows.push({
      analyte: line.analyte,
      printed_name: line.printed,
      value: parsed.value,
      qualifier: parsed.qualifier,
      value_text: parsed.valueText,
      unit,
      range_low: bounds[0] ?? null,
      range_high: bounds[1] ?? null,
    });
  }
  return { ok: true, rows };
}
