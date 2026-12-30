import { shelterMidnight } from "@/lib/format";

/**
 * The flat files list's filters (#fbrow stage 2), read from the address and turned into where-clauses on file_index (0494).
 * Filtering only: who may see a row is the view's business, never this file's.
 */

export const OWNER_TYPES = [
  "resident", "blood_test", "procedure", "clinic_visit", "project", "maintenance", "event", "community_outing", "donation_receipt", "donation_receipt_void",
  "maintenance_bill", "utility_bill", "general_bill", "stock_delivery", "stock_receipt", "bill_inbox",
] as const;
const CATEGORIES = ["Shelter", "Medical", "Foster", "Adoption"];

/** `from`, `to`, `area`, `zone`, `animal` and `profile` are what a sentence can set (#fchat) as well as the older four. */
export type FlatFilter = { q: string; category: string; month: string; type: string; from: string; to: string; area: string; zone: string; animal: string; profile: string };

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const realDay = (v: string) => (DAY.test(v) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v) ? v : "");

export function parseFlatFilter(params: Record<string, string | string[] | undefined>): FlatFilter {
  const one = (k: string) => {
    const v = params[k];
    return ((Array.isArray(v) ? v[0] : v) ?? "").trim();
  };
  return {
    q: one("q").slice(0, 100),
    category: CATEGORIES.includes(one("category")) ? one("category") : "",
    month: /^\d{4}-(0[1-9]|1[0-2])$/.test(one("month")) ? one("month") : "",
    type: (OWNER_TYPES as readonly string[]).includes(one("type")) ? one("type") : "",
    from: realDay(one("from")),
    to: realDay(one("to")),
    area: one("area") === "bills" ? "bills" : "",
    zone: ID.test(one("zone")) ? one("zone") : "",
    animal: ID.test(one("animal")) ? one("animal") : "",
    profile: one("profile") === "1" ? "1" : "",
  };
}

/**
 * The month as a PostgREST or() body: by the date taken, and by the upload date where no date taken was recorded.
 * Upload times are compared in the shelter's zone (SHELTER_TIME_ZONE).
 */
export function monthClause(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return daysClause(`${month}-01`, new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10));
}

/** Both days included; either may be empty, not both. */
export function daysClause(from: string, to: string): string {
  const next = to && new Date(Date.parse(`${to}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
  const taken = [from && `date_taken.gte.${from}`, next && `date_taken.lt.${next}`];
  const uploaded = [from && `uploaded_at.gte.${shelterMidnight(from).toISOString()}`, next && `uploaded_at.lt.${shelterMidnight(next).toISOString()}`];
  return [`and(${taken.filter(Boolean).join(",")})`, `and(date_taken.is.null,${uploaded.filter(Boolean).join(",")})`].join(",");
}

/**
 * "Medical" means the resident's Medical photo folder AND the files on blood tests, procedures and clinic visits, which carry
 * no category of their own. The other categories exist only on resident files.
 */
export const MEDICAL_CLAUSE = "category.ilike.Medical,owner_type.in.(blood_test,procedure,clinic_visit)";

type Query = { or(f: string): Query; eq(c: string, v: string): Query; ilike(c: string, v: string): Query };

// Q is not constrained to Query: checking supabase-js's builder against it sends tsc into TS2589.
export function applyFlatFilter<Q>(query: Q, f: FlatFilter): Q {
  let q = query as unknown as Query;
  if (f.q) q = q.ilike("file_name", `%${f.q.replace(/[\\%_]/g, "\\$&")}%`);
  if (f.category === "Medical") q = q.or(MEDICAL_CLAUSE);
  else if (f.category) q = q.ilike("category", f.category);
  if (f.month) q = q.or(monthClause(f.month));
  if (f.type) q = q.eq("owner_type", f.type);
  if (f.from || f.to) q = q.or(daysClause(f.from, f.to));
  if (f.area) q = q.eq("area", f.area);
  // zone, animal and profile need the residents the asker can read: src/app/management/files/ask.ts.
  return q as unknown as Q;
}
