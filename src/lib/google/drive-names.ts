/**
 * The ONE rule for naming a file the app puts in a shelter's Drive (#drtre t6):
 *
 *   YYMMDD - <type> - <original name>.<ext>
 *
 * `YYMMDD` is Lutan's decision of 2026-12-10. The original name stays in the
 * new one, so the document can still be found by what the phone or the lab
 * called it. A date known only to the month is YYMM, to the year YY, and one
 * not known at all is "Undated". Nothing is invented.
 *
 * No imports, so a script (the pass over files already in Drive) can use this
 * file directly. Running it on a name it already produced changes nothing.
 */

export type NameDatePrecision = "day" | "month" | "year" | "unknown";

export type UploadName = {
  /** What the file is, in words: "Blood test", "Bill", a procedure type. */
  type: string;
  /** The name the file arrived with. */
  originalName: string | null | undefined;
  /** ISO yyyy-mm-dd of what the file records; ignored when precision is "unknown". */
  date?: string | null;
  precision?: NameDatePrecision;
};

const MAX_STEM = 100;
const PREFIX = "(?:\\d{6}|\\d{4}|\\d{2}|Undated)";

/** A `/` in data becomes `-` (the folder convention's rule); so do the other characters a download cannot hold. */
function safe(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f]/g, "").replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, " ").trim();
}

export function nameDatePrefix(date: string | null | undefined, precision: NameDatePrecision = "day"): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? "");
  if (!m || precision === "unknown") return "Undated";
  const [, year, month, day] = m;
  const yy = year.slice(2);
  return precision === "year" ? yy : precision === "month" ? `${yy}${month}` : `${yy}${month}${day}`;
}

export function uploadFileName({ type, originalName, date, precision = "day" }: UploadName): string {
  const label = safe(type) || "File";
  const original = safe(originalName ?? "");
  const dot = original.lastIndexOf(".");
  const hasExt = dot >= 0 && /^\.[A-Za-z0-9]{1,5}$/.test(original.slice(dot));
  const ext = hasExt ? original.slice(dot).toLowerCase() : "";
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const stem = (hasExt ? original.slice(0, dot) : original)
    .replace(new RegExp(`^${PREFIX} - ${escaped}(?: - |$)`), "")
    .slice(0, MAX_STEM)
    .trim();
  return `${[nameDatePrefix(date, precision), label, stem].filter(Boolean).join(" - ")}${ext}`;
}

/** Was this file named by the rule above with a full day? Says which folder layout it is in (year, not YYMM). */
export function isNamedToTheDay(fileName: string | null | undefined): boolean {
  return /^\d{6} - /.test(fileName ?? "");
}

/** "name (2).ext" when `name` is taken, for a caller that knows what the folder already holds. */
export function withoutCollision(name: string, taken: Iterable<string>): string {
  const used = new Set([...taken].map((n) => n.toLowerCase()));
  if (!used.has(name.toLowerCase())) return name;
  const dot = name.lastIndexOf(".");
  const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
  let n = 2;
  while (used.has(`${stem} (${n})${ext}`.toLowerCase())) n += 1;
  return `${stem} (${n})${ext}`;
}

/**
 * A project space's folder name (#pjdat, #pjmon), in Drive and on screen: `YYYY-MM name` when it has a date, the name
 * alone when not (the twelve categories, and folders made before the date was asked). The day is never in the name, so
 * a date known only to the month needs none invented. file_index (0663) builds the same string in SQL. The slash rule
 * is drive.ts's job.
 */
export function projectFolderDriveName(name: string, projectDate: string | null | undefined): string {
  return projectDate ? `${projectDate.slice(0, 7)} ${name.trim()}` : name;
}
