// ONE resolver for `--shelter <key|number|uuid>`, shared by every operator script (#shnum). Not eight parsers.
//
// THE HAZARD IT EXISTS FOR: a mistyped key fails loudly (no such shelter), a mistyped NUMBER is another real shelter and the command
// would run against it. So the caller always prints `describeShelter()` before doing anything, and a WRITE reached through a number
// must be confirmed by retyping the key: `--confirm-shelter <key>` (see numberedWriteRefusal).
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;

/** What a --shelter value is: "number" (digits only), "uuid", or "key". */
export function shelterRefKind(ref) {
  const s = String(ref ?? "").trim();
  if (/^[0-9]+$/.test(s)) return "number";
  if (UUID.test(s)) return "uuid";
  return "key";
}

/** SQL `where` fragment for one ref. Numbers beyond int range are refused rather than cast. */
export function shelterRefWhere(ref) {
  const s = String(ref).trim();
  const kind = shelterRefKind(s);
  if (kind === "number") {
    if (s.length > 9) throw new Error(`"${s}" is not a shelter number.`);
    return { kind, sql: `shelter_number = ${Number(s)}` };
  }
  if (kind === "uuid") return { kind, sql: `id = ${lit(s.toLowerCase())}::uuid` };
  return { kind, sql: `key = ${lit(s)}` };
}

/** Resolve through any `q(sql) -> rows` function. Returns { shelter, via } or { error }. */
export async function resolveShelterRef(q, ref) {
  if (!ref || String(ref).startsWith("--")) return { error: "Name one shelter: --shelter <key|number>." };
  let w;
  try { w = shelterRefWhere(ref); } catch (e) { return { error: e.message }; }
  const rows = await q(`select id, key, name, shelter_number from public.shelters where ${w.sql}`);
  if (rows.length !== 1) return { error: `No shelter with ${w.kind} "${ref}" here.` };
  return { shelter: rows[0], via: w.kind };
}

export const describeShelter = (s) => `shelter ${s.shelter_number} · key "${s.key}" · "${s.name}"`;

/** null when fine. A write (apply) reached through a bare number needs `--confirm-shelter <key>` naming the resolved key. */
export function numberedWriteRefusal({ via, apply, shelter, confirm }) {
  if (via !== "number" || !apply) return null;
  if (confirm === shelter.key) return null;
  return `CONFIRM THE SHELTER: number ${shelter.shelter_number} is ${describeShelter(shelter)}. A wrong digit is another real shelter, so a write through a number needs the key retyped: add --confirm-shelter ${shelter.key}`;
}

/**
 * The step every script runs once it can ask the database: resolve, PRINT who it resolved to (number, key, name), and refuse a
 * write through a bare number that was not confirmed. Returns { shelter, via } or { error, code }.
 */
export async function settleShelterRef({ q, ref, apply, confirm, log = console.log }) {
  const r = await resolveShelterRef(q, ref);
  if (r.error) return { error: r.error, code: 1 };
  log(`Resolved --shelter ${ref} to ${describeShelter(r.shelter)} (${r.shelter.id}).`);
  const refusal = numberedWriteRefusal({ via: r.via, apply, shelter: r.shelter, confirm });
  if (refusal) return { error: refusal, code: 1 };
  return r;
}
