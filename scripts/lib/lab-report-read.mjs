// What a read of a lab report must carry, and how its fields are flattened so that "what the model read" and "what was
// saved" can be compared field by field (public.lab_report_read_changes, 0505). Pure: no database, no Drive.

const text = (v) => (v === null || v === undefined ? "" : String(v).trim());

/** { resident, date, clinic, tests: [{type, results}] } -> { resident, date, clinic, "test:<type>": results }. Blanks are left out. */
export function flattenFields({ resident, date, clinic, tests } = {}, typeNames = []) {
  const out = {};
  if (text(resident)) out.resident = text(resident).toUpperCase();
  if (text(date)) out.date = text(date);
  if (text(clinic)) out.clinic = text(clinic);
  for (const t of Array.isArray(tests) ? tests : []) {
    const given = text(t?.type);
    if (!given) continue;
    // The database's spelling when it has one, so a difference of case is not a "correction".
    const type = typeNames.find((n) => n.toLowerCase() === given.toLowerCase()) ?? given;
    out[`test:${type}`] = text(t.results);
  }
  return out;
}

/** Why a read cannot be kept, or [] when it can. */
export function readProblems(read) {
  if (!read || typeof read !== "object") return ["read is required: { model, text, fields } (what was read, before any correction)."];
  const problems = [];
  if (!text(read.model)) problems.push("read.model is required: the model that read the report.");
  if (!text(read.text)) problems.push("read.text is required: the report's words, as read.");
  if (!read.fields || typeof read.fields !== "object" || Array.isArray(read.fields)) {
    problems.push("read.fields is required: { resident, date, clinic, tests } as first read; leave out what could not be told.");
  }
  if (read.at !== undefined && Number.isNaN(Date.parse(read.at))) problems.push(`read.at "${read.at}" is not a date and time.`);
  return problems;
}
