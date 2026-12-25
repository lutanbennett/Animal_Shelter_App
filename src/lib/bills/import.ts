import { parseCsv, decodeUtf8Csv } from "@/lib/csv-read";
import { parseBahtAmount } from "@/lib/format";
import { coversMonthDate } from "@/lib/bills/utility";
import { importDate, type BillDateColumns } from "@/lib/bills/date-precision";
import { parseReading, type ReadingText } from "@/lib/bills/meter-text";
import { filedAs, tailoringOf, type BillKind, type KindRoute } from "@/lib/bills/kinds";

/**
 * Bulk bills from a strict templated CSV (docs/decisions/2026-11-12-bill-import-csv.md). Pure and client-safe: the page and the
 * server actions load the shelter's own names and photos and hand them in; this decides, row by row, what is good and why
 * the rest are not. Nothing here is fuzzy: a name is matched exactly or the row is rejected.
 */

/** The template's columns, in the order the downloaded file has them. The file may reorder them, but not add, drop or rename. */
export const BILL_IMPORT_COLUMNS = ["destination", "kind", "place", "account", "amount", "date", "covers_month", "photo_filename", "description"] as const;
/** Columns a file MAY carry and need not: an older file without one loads exactly as before (the invoice number, 2026-12-19: a handwritten receipt often has none). */
export const BILL_IMPORT_OPTIONAL_COLUMNS = ["invoice_number"] as const;
type Column = (typeof BILL_IMPORT_COLUMNS)[number] | (typeof BILL_IMPORT_OPTIONAL_COLUMNS)[number];

/**
 * Caps, raised 2026-12-10 for the ~1,133-bill backfill (#blimp). The row cap bounds ONE server action: importBills writes row by
 * row (about three round trips each), so what is limited is the write time, not the file. 2,000 holds the backfill with ~75% to
 * spare and stays a few minutes of work; 5,000 would not. The byte cap is the file's own size: a real row is 100-200 bytes, so
 * 2,000 rows is ~400 KB at most, and 512 KB sits under the 1 MB a Server Action body is allowed, with room for the framing.
 */
export const BILL_IMPORT_MAX_ROWS = 2000;
export const BILL_IMPORT_MAX_BYTES = 512_000;

/** The two destinations this import files. Maintenance, delivery and clinic bills need a parent record and are not covered. */
export type ImportRoute = Extract<KindRoute, "utility" | "general">;

export type ImportPlace = { id: string; name: string };
/** The account's name as typed in the file: the supplier, then a space and the reference when it has one. */
export type ImportAccount = {
  id: string;
  label: string;
  premisesId: string | null;
  /** Other names a file may use for this account: the free text kept beside a matched branch (bill_accounts.supplier), which a matched account's label no longer shows. */
  aliases?: readonly string[];
  /** Who the account is with, for the bill's header. Null when it names no supplier the shelter has set up. */
  supplierId?: string | null;
  supplierLocationId?: string | null;
  /** The one kind that supplier supplies, when exactly one: what save_bill calls its Unallocated line. */
  onlyKindId?: string | null;
};
/** One uploaded photo still waiting in the Bills inbox (attachments with owner_type = bill_inbox). */
export type ImportPhoto = { id: string; fileName: string };

export type ImportCatalogue = {
  kinds: readonly BillKind[];
  places: readonly ImportPlace[];
  accounts: readonly ImportAccount[];
  photos: readonly ImportPhoto[];
  /** Whether this login may file a bill of this destination: the question the destination's own action asks. */
  mayFile: (route: ImportRoute) => boolean;
  /** The loading script only: it keeps the kind on a row left unallocated, which a login's own save cannot. */
  keepsUnallocatedKind?: boolean;
  /** Whether the file's line carries a Deposit line naming the deposit it settles: the only bill that may total below zero (0543). The CSV page cannot say so, so it never does. */
  settlesDeposit?: (line: number) => boolean;
};

export function accountLabel(supplier: string, ref: string | null): string {
  return ref && ref.trim() ? supplier + " " + ref.trim() : supplier;
}

/** A row that will be written. */
export type GoodRow = {
  line: number;
  route: ImportRoute;
  kindId: string;
  kindLabel: string;
  placeId: string | null;
  placeName: string;
  accountId: string | null;
  accountName: string;
  supplierId: string | null;
  supplierLocationId: string | null;
  /** The line would need an animal or a property nobody named, so it is saved as the Unallocated remainder. */
  remainder: boolean;
  /** A utility bill's meter reading, read out of its description. */
  reading: ReadingText | null;
  amount: number;
  /** The date as the file wrote it, for the rejects file and the preview. */
  date: string;
  /** What the three date columns become: a day, a month, a year or nothing, never an invented day. */
  dateColumns: BillDateColumns;
  /** Text to keep in the bill's note when the date cannot be held (a day and month with no year), else null. */
  note: string | null;
  coversMonth: string | null;
  photoId: string | null;
  photoName: string;
  /** The number printed on the supplier's document, exactly as the file wrote it, or null. Optional: never a reason to refuse a row. */
  invoiceNumber: string | null;
  /** The description column as typed, kept for the rejects file. */
  description: string;
};

export type RejectCode =
  | "destinationUnknown"
  | "kindMissing"
  | "kindUnknown"
  | "kindArchived"
  | "kindWrongDestination"
  | "kindNoPlace"
  | "kindNoAccount"
  | "notAllowed"
  | "placeUnknown"
  | "placeMany"
  | "kindMany"
  | "accountUnknown"
  | "accountMany"
  | "accountElsewhere"
  | "vetNeedsAnimal"
  | "placeMissing"
  | "amountMissing"
  | "amountInvalid"
  | "dateInvalid"
  | "monthMissing"
  | "monthInvalid"
  | "monthNotUtility"
  | "photoNone"
  | "photoMany"
  | "photoUsedAbove"
  | "wrongCellCount"
  | "writeFailed";

export type Reject = { line: number; code: RejectCode; detail: string; cells: string[] };

export type FileFault =
  | { code: "notUtf8" | "utf16" | "empty" | "unterminatedQuote" | "tooBig" | "noFile" }
  | { code: "badHeader"; detail: string }
  | { code: "tooManyRows"; detail: string };

export type ImportParsed = { ok: true; good: GoodRow[]; rejects: Reject[]; header: string[]; total: number } | { ok: false; fault: FileFault };

/** "2026-11-11" as a real calendar date, or null. */
export function strictDate(raw: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]) ? raw : null;
}

/** Bytes of an uploaded file to checked rows. A fault here rejects the whole file; a fault in a row rejects only that row. */
export function parseBillImport(bytes: Uint8Array, cat: ImportCatalogue): ImportParsed {
  if (bytes.length > BILL_IMPORT_MAX_BYTES) return { ok: false, fault: { code: "tooBig" } };
  const decoded = decodeUtf8Csv(bytes);
  if (!decoded.ok) return { ok: false, fault: { code: decoded.reason === "not-utf8" ? "notUtf8" : decoded.reason } };
  const parsed = parseCsv(decoded.text);
  if (!parsed.ok) return { ok: false, fault: { code: "unterminatedQuote" } };
  return checkBillRows(parsed.rows, cat);
}

export function checkBillRows(rows: string[][], cat: ImportCatalogue): ImportParsed {
  if (rows.length === 0) return { ok: false, fault: { code: "empty" } };
  const header = rows[0].map((h) => h.trim());
  const wanted: readonly string[] = BILL_IMPORT_COLUMNS;
  const missing = wanted.filter((c) => !header.includes(c));
  const optional: readonly string[] = BILL_IMPORT_OPTIONAL_COLUMNS;
  const extra = header.filter((h) => !wanted.includes(h) && !optional.includes(h));
  const dupes = header.filter((h, i) => header.indexOf(h) !== i);
  if (missing.length || extra.length || dupes.length) {
    const bits = [
      missing.length ? "missing: " + missing.join(", ") : "",
      extra.length ? "not in the template: " + extra.map((e) => e || "(blank)").join(", ") : "",
      dupes.length ? "repeated: " + dupes.join(", ") : "",
    ].filter(Boolean);
    return { ok: false, fault: { code: "badHeader", detail: bits.join("; ") } };
  }
  const body = rows.slice(1);
  if (body.length > BILL_IMPORT_MAX_ROWS) return { ok: false, fault: { code: "tooManyRows", detail: String(BILL_IMPORT_MAX_ROWS) } };

  const at = (cells: string[], c: Column) => {
    const i = header.indexOf(c);
    return i < 0 ? "" : (cells[i] ?? "").trim();
  };
  // Capitals and surrounding spaces are ignored. An exact spelling wins outright; otherwise every
  // name that differs only by capitals is returned, so the caller can ask when there are two.
  const byName = <T,>(items: readonly T[], name: (t: T) => string, want: string) => {
    const exact = items.filter((i) => name(i) === want);
    if (exact.length) return exact;
    const key = want.trim().toLowerCase();
    return items.filter((i) => name(i).trim().toLowerCase() === key);
  };
  const photoUsed = new Map<string, number>(); // photo id -> the file line that claimed it

  const good: GoodRow[] = [];
  const rejects: Reject[] = [];
  body.forEach((cells, i) => {
    const line = i + 2; // the file's own line number, header being line 1
    const reject = (code: RejectCode, detail = "") => {
      rejects.push({ line, code, detail, cells });
    };
    if (cells.length !== header.length) return reject("wrongCellCount", String(cells.length));

    const dest = at(cells, "destination");
    if (dest !== "utility" && dest !== "general") return reject("destinationUnknown", dest);
    const route: ImportRoute = dest;

    const kindName = at(cells, "kind");
    if (!kindName) return reject("kindMissing");
    const kinds = byName(cat.kinds, (k) => k.label, kindName);
    if (kinds.length === 0) return reject("kindUnknown", kindName);
    const live = kinds.filter((k) => !k.archived);
    if (live.length > 1) return reject("kindMany", kindName);
    const kind = live[0];
    if (!kind) return reject("kindArchived", kindName);
    const form = tailoringOf(kind);
    // A kind usually attached to a delivery, visit or job may still be filed on its own, as a general bill.
    if (filedAs(form.route) !== route) return reject("kindWrongDestination", kindName + "|" + filedAs(form.route));
    // Per-row rights: the activity of THIS row's destination, the one its own action and the database ask.
    if (!cat.mayFile(route)) return reject("notAllowed", route);

    const placeName = at(cells, "place");
    const accountName = at(cells, "account");
    if (placeName && !form.premises) return reject("kindNoPlace", kindName);
    if (accountName && !form.account) return reject("kindNoAccount", kindName);
    let placeId: string | null = null;
    if (placeName) {
      const found = byName(cat.places, (p) => p.name, placeName);
      if (found.length === 0) return reject("placeUnknown", placeName);
      if (found.length > 1) return reject("placeMany", placeName);
      placeId = found[0].id;
    }
    let accountId: string | null = null;
    let account: ImportAccount | null = null;
    if (accountName) {
      const found = cat.accounts.filter((a) => a.label === accountName || (a.aliases ?? []).includes(accountName));
      if (found.length === 0) return reject("accountUnknown", accountName);
      if (found.length > 1) return reject("accountMany", accountName);
      if (placeId && found[0].premisesId && found[0].premisesId !== placeId) return reject("accountElsewhere", accountName);
      account = found[0];
      accountId = account.id;
    }

    // save_bill refuses a treatment line with no animal and a utility line with no property. The template names no animal.
    const needsAnimal = kind.key === "vet_appointment" && account?.onlyKindId !== kind.id;
    const needsPlace = route === "utility" && !placeId && !account?.premisesId;
    if (needsAnimal && !cat.keepsUnallocatedKind) return reject("vetNeedsAnimal", kindName);
    const remainder = kind.key === "vet_appointment" || needsPlace;

    const rawAmount = at(cells, "amount");
    if (!rawAmount) return reject("amountMissing");
    // A minus is a refund, which only a bill settling a deposit may be, and only with its lines (never a remainder row).
    const minus = rawAmount.startsWith("-") && !remainder && !!cat.settlesDeposit?.(line);
    const digits = minus ? rawAmount.slice(1) : rawAmount;
    const amount = /^\d+(\.\d{1,2})?$/.test(digits) ? parseBahtAmount(digits) : { ok: false as const };
    if (!amount.ok || amount.value == null) return reject("amountInvalid", rawAmount);
    const total = minus ? -amount.value : amount.value;

    const date = at(cells, "date");
    const imported = importDate(date);
    if (!imported) return reject("dateInvalid", date);

    const rawMonth = at(cells, "covers_month");
    let coversMonth: string | null = null;
    if (route === "utility") {
      if (!rawMonth) return reject("monthMissing");
      // Only "2026-11"; coversMonthDate also takes a full day, which the template does not.
      coversMonth = /^\d{4}-\d{2}$/.test(rawMonth) ? coversMonthDate(rawMonth) : null;
      if (!coversMonth) return reject("monthInvalid", rawMonth);
    } else if (rawMonth) return reject("monthNotUtility", rawMonth);
    if (needsPlace && !cat.keepsUnallocatedKind) return reject("placeMissing", kindName);

    const photoName = at(cells, "photo_filename");
    let photoId: string | null = null;
    if (photoName) {
      const found = cat.photos.filter((p) => p.fileName === photoName);
      if (found.length === 0) return reject("photoNone", photoName);
      if (found.length > 1) return reject("photoMany", photoName);
      const claimed = photoUsed.get(found[0].id);
      if (claimed) return reject("photoUsedAbove", photoName + "|" + claimed);
      photoId = found[0].id;
    }

    const description = at(cells, "description");
    const noteText = [description, imported.note].filter(Boolean).join(" · ") || null;
    if (photoId) photoUsed.set(photoId, line);
    good.push({ line, route, kindId: kind.id, kindLabel: kind.label, placeId, placeName, accountId, accountName, supplierId: account?.supplierId ?? null, supplierLocationId: account?.supplierLocationId ?? null, remainder, reading: route === "utility" ? parseReading(description) : null, amount: total, date, dateColumns: imported.columns, note: noteText, coversMonth, photoId, photoName, invoiceNumber: at(cells, "invoice_number") || null, description });
  });
  return { ok: true, good, rejects, header, total: body.length };
}

/** The rejected rows as CSV rows: the file's own line number, its columns, then why. */
export function rejectsAsRows(header: string[], rejects: Reject[], reason: (r: Reject) => string, reasonHeading: string, lineHeading: string): string[][] {
  return [[lineHeading, ...header, reasonHeading], ...rejects.map((r) => [String(r.line), ...header.map((_, i) => r.cells[i] ?? ""), reason(r)])];
}

/** The template: the columns and two worked examples from the shelter's own names (or blanks when it has none yet). */
export function templateRows(cat: Pick<ImportCatalogue, "kinds" | "places">): string[][] {
  const util = cat.kinds.find((k) => !k.archived && tailoringOf(k).route === "utility");
  const gen = cat.kinds.find((k) => !k.archived && filedAs(tailoringOf(k).route) === "general");
  const place = cat.places[0]?.name ?? "";
  const placeFor = (k: BillKind | undefined) => (k && tailoringOf(k).premises ? place : "");
  return [
    [...BILL_IMPORT_COLUMNS, ...BILL_IMPORT_OPTIONAL_COLUMNS],
    ["utility", util?.label ?? "", placeFor(util), "", "4820.50", "2026-11-03", "2026-10", "IMG_0412.jpg", "Meter reading 4410", "INV-10482"],
    ["general", gen?.label ?? "", placeFor(gen), "", "640.00", "2026-11-06", "", "", "Bag of rice", ""],
  ];
}
