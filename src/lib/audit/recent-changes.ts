import type { SupabaseClient } from "@supabase/supabase-js";
import { addDaysIso, shelterMidnight } from "@/lib/format";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * Reading audit_log for Settings → Recent changes (backlog DB-6, part 2).
 *
 * The table holds whole-row images of every audited table and is the most sensitive
 * one in the database, so this file is deliberately modest:
 *
 *  - It reads with the signed-in admin's own client. RLS (0121) lets only an
 *    admin through; nothing here widens that or reaches for the service role.
 *  - The list needs only *which fields changed*, so the images are reduced to
 *    field names server-side. Values leave this module only for the one row
 *    an admin opens (`loadDetail`).
 *  - It is paged by keyset on `id` (the identity primary key), a page at a
 *    time. There is no count: counting the table is what grows with it.
 */

/**
 * Every table whose changes this screen can label. scripts/check-audited-tables.mjs fails the build when this
 * list and the migrations disagree, in either direction: a table with a record_audit() trigger (or its own
 * trigger that inserts into audit_log) that is neither here nor in AUDIT_TABLES_NOT_LISTED, a table here with no
 * such trigger, and a table here with no NAME_FROM_IMAGE entry or no label in both dictionaries (recentChanges.tables).
 * A missing label renders blank, not the raw table name (page.tsx reads s.tables[table]).
 */
export const AUDITED_TABLES = [
  "residents",
  "contacts",
  // Suppliers (0335): businesses the shelter buys from; Contacts holds only people.
  "suppliers",
  // Names money is paid to (0573); the Bills inbox inserts one when a slip is confirmed and the person says remember it.
  "supplier_payees",
  // A clinic's Thai name and notes (0564).
  "supplier_clinic_details",
  "supplier_kinds",
  "prescriptions",
  "clinic_visits",
  "weight",
  "attachments",
  "immunization_records",
  "blood_tests",
  "procedures",
  "placement_history",
  "resident_diets",
  // The settings tables with a record_audit() trigger: 0132, 0156, 0165.
  "impact_baselines",
  // Ways to give on /donate (0191); the name shown is the way's label.
  "donation_channels",
  "facility_maps",
  "roles",
  "role_permissions",
  // Which roles a login holds (0195).
  "user_roles",
  // Which cards a role has (0194).
  "role_cards",
  // The areas of the system and the feature each card serves (0255): Who does what, Features panel.
  "features",
  "card_features",
  // What each card requires (0257): Who does what reads these, the database recomputes every role from them.
  "card_grants",
  // Which cards a card brings with it: audited since 0341, which also gave the table the id record_audit() needs.
  "card_includes",
  // The website settings row (0254, 0256): hiding or showing a public page, and the Stocktaking switches. Its own triggers write the audit rows.
  "site_content",
  // The four live counts on the home band, one switch each (0328): the name shown is the count's key.
  "public_stat_switches",
  "shop_links",
  // The merchandise shop (0373). merch_orders is logged without the buyer's name, email, phone, address or note.
  "merch_products",
  "merch_exchange_rates",
  "merch_orders",
  "merch_order_parts",
  // Money in and out (0168, 0195, 0308).
  "donations",
  "donation_lines",
  "donation_receipts",
  "maintenance",
  "bills_inbox",
  "bills",
  "bill_lines",
  "bill_remittances",
  "stock_receipts",
  "stock_deliveries",
  // Appeals and fundraising events (0210, 0312), desexing drives (0233).
  "appeals",
  "appeal_photos",
  "fundraising_events",
  "fundraising_event_photos",
  "desexing_drives",
  "desexing_drive_signups",
  // Community dogs (0169).
  "community_places",
  "community_dog_outings",
  "community_outing_photos",
  // Photos, memes and reels (0218, 0223, 0322).
  "pending_photos",
  "memes",
  "meme_residents",
  "reels",
  "reel_residents",
  "social_shares",
  "blood_test_values",
] as const;
export type AuditedTable = (typeof AUDITED_TABLES)[number];

/**
 * Tables with an audit trigger that are deliberately not listed, each with the reason, so the next person
 * meets it here. Empty today: every audited table is something an admin could be asked about, and a row
 * nobody can label is worse than a longer filter. The check reads this object's keys.
 */
export const AUDIT_TABLES_NOT_LISTED: Record<string, string> = {
  attachment_texts: "0649, written only by the loader script; no screen shows or edits it yet, so the screen that does lists it with en/th labels",
  supplier_locations: "0510 schema half, no screen writes it yet and the app half (#slocn) lists it with en/th labels when it adds the branches screen",
  resident_names: "0602 schema half; no screen writes it yet and the animals half (#lrnnm t4) lists it with en/th labels when it adds the animals tab",
  stock_item_names: "0602 schema half; no screen writes it yet and the stock half (#lrnnm t6) lists it with en/th labels when it lands",
  meter_readings: "0516; written by the utility bill form since #mtred (app half), but its audit listing with en/th labels is still to add",
};

/**
 * The columns that name a record in the list, those the row has, joined with `sep`.
 * An empty list means the table has no name of its own: the row shows the table, the kind of change and the
 * resident. Every audited table must be here (the type enforces it) so a new one has to be decided.
 */
type NameColumns = { cols: readonly string[]; sep?: string };
const NAME_FROM_IMAGE: Record<AuditedTable, NameColumns> = {
  residents: { cols: ["name"] },
  contacts: { cols: ["name"] },
  suppliers: { cols: ["name"] },
  supplier_payees: { cols: ["name"] },
  supplier_clinic_details: { cols: ["name"] },
  supplier_kinds: { cols: [] },
  prescriptions: { cols: [] },
  clinic_visits: { cols: [] },
  weight: { cols: [] },
  attachments: { cols: ["file_name"] },
  immunization_records: { cols: [] },
  blood_tests: { cols: ["date"] },
  blood_test_values: { cols: ["analyte"] },
  procedures: { cols: ["procedure_type"] },
  placement_history: { cols: ["placement_type"] },
  resident_diets: { cols: [] },
  impact_baselines: { cols: ["label"] },
  donation_channels: { cols: ["label"] },
  facility_maps: { cols: [] },
  roles: { cols: ["name"] },
  role_permissions: { cols: ["activity"] },
  user_roles: { cols: [] },
  role_cards: { cols: ["card"] },
  features: { cols: [] },
  card_features: { cols: [] },
  card_grants: { cols: ["card", "activity"], sep: ": " },
  // The two keys, as a fallback only: the page shows both cards by their titles in the reader's language (AuditEntry.includes).
  card_includes: { cols: ["card", "included_card"], sep: " → " },
  site_content: { cols: [] },
  public_stat_switches: { cols: ["key"] },
  shop_links: { cols: ["title"] },
  merch_products: { cols: ["name"] },
  merch_exchange_rates: { cols: ["currency"] },
  merch_orders: { cols: ["order_no"] },
  merch_order_parts: { cols: [] },
  donations: { cols: ["donor_name"] },
  donation_lines: { cols: ["description"] },
  donation_receipts: { cols: ["number"] },
  maintenance: { cols: ["title"] },
  bills_inbox: { cols: ["bill_date"] },
  bills: { cols: ["bill_date"] },
  bill_lines: { cols: ["description"] },
  bill_remittances: { cols: ["note"] },
  stock_receipts: { cols: [] },
  stock_deliveries: { cols: ["bill_date"] },
  appeals: { cols: ["title"] },
  appeal_photos: { cols: [] },
  fundraising_events: { cols: ["title"] },
  fundraising_event_photos: { cols: [] },
  desexing_drives: { cols: ["title"] },
  desexing_drive_signups: { cols: ["pet_name"] },
  community_places: { cols: ["name"] },
  community_dog_outings: { cols: ["outing_on"] },
  community_outing_photos: { cols: ["file_name"] },
  pending_photos: { cols: ["file_name"] },
  memes: { cols: ["file_name"] },
  meme_residents: { cols: [] },
  reels: { cols: ["file_name"] },
  reel_residents: { cols: [] },
  social_shares: { cols: ["platform"] },
};

/**
 * audit_log is append-only, so a row keeps the names in force when it was
 * written. 0172 renamed vet_appointments to clinic_visits, and two columns
 * with it; older rows are read here under the new names, so a visit shows,
 * filters and undoes as one table whichever side of 0172 it was logged.
 */
const LEGACY_TABLE_NAMES: Record<string, AuditedTable> = { vet_appointments: "clinic_visits" };
const LEGACY_COLUMNS: Record<string, string> = {
  vet_id: "clinic_id", // clinic_visits
  vet_appointment_id: "clinic_visit_id", // prescriptions, weight
};

/** A logged table_name under its current name. */
export function currentTableName(name: string): string {
  return LEGACY_TABLE_NAMES[name] ?? name;
}

/** Every table_name a table's rows can be logged under, for a query. */
export function loggedTableNames(table: AuditedTable): string[] {
  return [table, ...Object.keys(LEGACY_TABLE_NAMES).filter((old) => LEGACY_TABLE_NAMES[old] === table)];
}

/** A logged row image with any renamed column under its current name. */
export function currentImage(image: Image): Image {
  if (!image || !Object.keys(image).some((k) => k in LEGACY_COLUMNS)) return image;
  return Object.fromEntries(Object.entries(image).map(([k, v]) => [LEGACY_COLUMNS[k] ?? k, v]));
}

export const PAGE_SIZE = 50;

/** Actor filter value for changes with no login behind them. */
export const SYSTEM_ACTOR = "system";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export type AuditFilters = {
  table: AuditedTable | null;
  /** A user id, SYSTEM_ACTOR, or null for anyone. */
  actor: string | null;
  from: string | null;
  to: string | null;
  /** Every change to one record. */
  row: string | null;
  /** Keyset cursor: show rows older than this id. */
  before: number | null;
  /** The one row whose values are shown. */
  open: number | null;
};

function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function positiveInt(v: string | undefined): number | null {
  return v && /^\d{1,15}$/.test(v) && Number(v) > 0 ? Number(v) : null;
}

/** Untrusted query string in, a filter set out; anything malformed is dropped. */
export function parseFilters(sp: Record<string, string | string[] | undefined>): AuditFilters {
  const table = one(sp.table);
  const actor = one(sp.actor);
  const from = one(sp.from);
  const to = one(sp.to);
  const row = one(sp.row);
  return {
    table: (AUDITED_TABLES as readonly string[]).includes(table ?? "") ? (table as AuditedTable) : null,
    actor: actor === SYSTEM_ACTOR || (actor && UUID.test(actor)) ? actor! : null,
    from: from && ISO_DATE.test(from) ? from : null,
    to: to && ISO_DATE.test(to) ? to : null,
    row: row && UUID.test(row) ? row : null,
    before: positiveInt(one(sp.before)),
    open: positiveInt(one(sp.open)),
  };
}

export type Image = Record<string, unknown> | null;

export type AuditEntry = {
  id: number;
  table: AuditedTable;
  rowId: string;
  op: "INSERT" | "UPDATE" | "DELETE";
  actor: string | null;
  at: string;
  /** Archive / restore are updates that only flipped archived_at (0124). */
  kind: "added" | "edited" | "deleted" | "archived" | "restored";
  /** Made by the calendar poll, not a person: calendar_changed_at moved (0236). */
  viaCalendar: boolean;
  /** Names of the columns an edit changed; never values. */
  changed: string[];
  /** The record's own name, for the tables that have one. */
  name: string | null;
  /** The resident the record belongs to, when it is not itself a resident. */
  residentId: string | null;
  /** card_includes only: the card and the card it includes, as keys, so the page can name both by their titles. */
  includes: { card: string; included: string } | null;
  /** role_cards and card_grants only: the card as a key (and, for a grant, the activity), so the page can name the card by its title. */
  cardRef: { card: string; activity: string | null } | null;
};

/** Columns that change on every touch and mean nothing to a reader. */
export const NOISE = new Set(["updated_at", "updated_by"]);

export function changedColumns(oldRow: Image, newRow: Image): string[] {
  if (!oldRow || !newRow) return [];
  const keys = new Set([...Object.keys(oldRow), ...Object.keys(newRow)]);
  return [...keys]
    .filter((k) => !NOISE.has(k) && JSON.stringify(oldRow[k]) !== JSON.stringify(newRow[k]))
    .sort();
}

export function kindOf(op: string, oldRow: Image, newRow: Image, changed: string[]): AuditEntry["kind"] {
  if (op === "INSERT") return "added";
  if (op === "DELETE") return "deleted";
  if (changed.includes("archived_at")) {
    const was = oldRow?.archived_at ?? null;
    const now = newRow?.archived_at ?? null;
    if (was === null && now !== null) return "archived";
    if (was !== null && now === null) return "restored";
  }
  return "edited";
}

type RawRow = {
  id: number;
  table_name: string;
  row_id: string;
  op: string;
  actor: string | null;
  at: string;
  old_row: Image;
  new_row: Image;
};

function nameFromImage(table: AuditedTable, image: NonNullable<Image>): string | null {
  const spec = NAME_FROM_IMAGE[table];
  if (!spec) return null; // a logged table that is no longer (or not yet) listed
  const parts = spec.cols
    .map((c) => image[c])
    .filter((v): v is string | number => (typeof v === "string" && v !== "") || typeof v === "number")
    .map(String);
  return parts.length ? parts.join(spec.sep ?? " · ") : null;
}

function toEntry(raw: RawRow): AuditEntry {
  const r = { ...raw, old_row: currentImage(raw.old_row), new_row: currentImage(raw.new_row) };
  const image = r.new_row ?? r.old_row ?? {};
  const changed = changedColumns(r.old_row, r.new_row);
  const table = currentTableName(r.table_name) as AuditedTable;
  const str = (v: unknown) => (typeof v === "string" && v ? v : null);
  let residentId: string | null = null;
  if (table === "attachments") {
    residentId = image.owner_type === "resident" ? str(image.owner_id) : null;
  } else if (table !== "residents" && table !== "contacts") {
    residentId = str(image.resident_id);
  }
  return {
    id: r.id,
    table,
    rowId: r.row_id,
    op: r.op as AuditEntry["op"],
    actor: r.actor,
    at: r.at,
    kind: kindOf(r.op, r.old_row, r.new_row, changed),
    changed,
    viaCalendar:
      table === "clinic_visits" &&
      r.actor === null &&
      ((r.op === "UPDATE" && changed.includes("calendar_changed_at")) ||
        // a visit made from an entry typed into Google Calendar (calendar-import.ts) carries this note
        (r.op === "INSERT" && typeof image.notes === "string" && image.notes.includes("Created from Google Calendar"))),
    name: nameFromImage(table, image),
    residentId,
    includes: (() => {
      const card = table === "card_includes" ? str(image.card) : null;
      const included = card ? str(image.included_card) : null;
      return card && included ? { card, included } : null;
    })(),
    cardRef:
      (table === "role_cards" || table === "card_grants") && str(image.card)
        ? { card: str(image.card) as string, activity: table === "card_grants" ? str(image.activity) : null }
        : null,
  };
}

export type AuditPage = {
  entries: AuditEntry[];
  /** Cursor for the next (older) page, or null on the last one. */
  nextBefore: number | null;
  /** resident id → current name, for residents the entries name or belong to. */
  residentNames: Map<string, string>;
  error: string | null;
};

/** The start of a shelter day as an instant. */
function dayStart(date: string) {
  return shelterMidnight(date).toISOString();
}

export async function loadPage(supabase: SupabaseClient, f: AuditFilters): Promise<AuditPage> {
  let q = supabase
    .from("audit_log")
    .select("id, table_name, row_id, op, actor, at, old_row, new_row")
    .order("id", { ascending: false })
    // One more than a page: its presence is how we know there is another.
    .limit(PAGE_SIZE + 1);

  if (f.table) q = q.in("table_name", loggedTableNames(f.table));
  if (f.row) q = q.eq("row_id", f.row);
  if (f.actor === SYSTEM_ACTOR) q = q.is("actor", null);
  else if (f.actor) q = q.eq("actor", f.actor);
  if (f.from) q = q.gte("at", dayStart(f.from));
  if (f.to) q = q.lt("at", dayStart(addDaysIso(f.to, 1)));
  if (f.before) q = q.lt("id", f.before);

  const { data, error } = await q;
  if (error) {
    return { entries: [], nextBefore: null, residentNames: new Map(), error: await dbErrorText("audit.recent-changes", error) };
  }

  const raw = (data ?? []) as RawRow[];
  const hasMore = raw.length > PAGE_SIZE;
  const entries = raw.slice(0, PAGE_SIZE).map(toEntry);

  const residentIds = new Set<string>();
  for (const e of entries) {
    if (e.table === "residents") residentIds.add(e.rowId);
    if (e.residentId) residentIds.add(e.residentId);
  }
  const residentNames = new Map<string, string>();
  if (residentIds.size > 0) {
    const { data: rs } = await supabase
      .from("residents")
      .select("id, name")
      .in("id", [...residentIds]);
    for (const r of rs ?? []) residentNames.set(r.id as string, r.name as string);
  }

  return {
    entries,
    nextBefore: hasMore ? entries[entries.length - 1].id : null,
    residentNames,
    error: null,
  };
}

export type AuditDetail = { id: number; before: Image; after: Image };

/** The values behind one row: the only place they are read for display. */
export async function loadDetail(supabase: SupabaseClient, id: number): Promise<AuditDetail | null> {
  const { data } = await supabase
    .from("audit_log")
    .select("id, old_row, new_row")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  return { id: data.id as number, before: currentImage(data.old_row as Image), after: currentImage(data.new_row as Image) };
}

/** A value as a short string for the detail panel. */
export function showValue(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > 300 ? `${s.slice(0, 300)}…` : s;
}

export function fieldLabel(column: string): string {
  const spaced = column.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
