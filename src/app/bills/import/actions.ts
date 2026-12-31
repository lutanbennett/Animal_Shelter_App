"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { loadPermissions } from "@/lib/permissions/load";
import { runWriteAction, type ActionResult } from "@/lib/action-result";
import { can } from "@/lib/permissions/can";
import { loadImportCatalogue } from "@/lib/bills/import-load";
import { billArgs } from "@/lib/bills/import-bill";
import { readingDate, readingStart } from "@/lib/bills/utility";
import { parseBillImport, type FileFault, type GoodRow, type ImportParsed, type Reject, type RejectCode } from "@/lib/bills/import";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/** What the page shows for one rejected row: the file's line, its own cells and the reason in words. */
export type RejectView = { line: number; reason: string; cells: string[] };
export type GoodView = { line: number; route: string; kind: string; place: string; account: string; amount: number; date: string; month: string; photo: string };
export type ImportPreview = { header: string[]; good: GoodView[]; rejects: RejectView[]; total: number };
export type ImportDone = { added: number; readingsSkipped: number; header: string[]; rejects: RejectView[] };

function reasonOf(t: Dictionary, r: Reject): string {
  const reasons = t.bills.import.reason as Record<RejectCode, (d: string) => string>;
  return reasons[r.code](r.detail);
}

function faultOf(t: Dictionary, f: FileFault): string {
  const m = t.bills.import.fault;
  switch (f.code) {
    case "badHeader":
      return m.badHeader(f.detail);
    case "tooManyRows":
      return m.tooManyRows(f.detail);
    default:
      return m[f.code];
  }
}

const viewOf = (t: Dictionary) => (r: Reject): RejectView => ({ line: r.line, reason: reasonOf(t, r), cells: r.cells });

/** Reads the posted file and the shelter's names, and checks every row. Nothing is written. */
type Checked = { error: string } | { error?: undefined; parsed: Extract<ImportParsed, { ok: true }>; supabase: Awaited<ReturnType<typeof createClient>> };
async function checked(formData: FormData, t: Dictionary): Promise<Checked> {
  const perms = await loadPermissions();
  // The activity canImportBills() asks, and save_bill() itself.
  if (!can(perms, "bills.all")) return { error: t.bills.import.fault.notAllowed };
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: t.bills.import.fault.noFile };
  const supabase = await createClient();
  const cat = await loadImportCatalogue(supabase, perms);
  if ("error" in cat) return { error: t.bills.import.fault.loadFailed(cat.error) };
  const parsed = parseBillImport(new Uint8Array(await file.arrayBuffer()), cat);
  if (!parsed.ok) return { error: faultOf(t, parsed.fault) };
  return { parsed, supabase };
}

/** Step 1 of 2: what would happen. The file is read again by importBills, so nothing is held between the two presses. */
export async function previewBillImport(formData: FormData): Promise<ActionResult<{ preview: ImportPreview }>> {
  const { t } = await getT();
  const r = await checked(formData, t);
  if (r.error !== undefined) return { ok: false, error: r.error };
  const { parsed } = r;
  return {
    ok: true,
    preview: {
      header: parsed.header,
      total: parsed.total,
      rejects: parsed.rejects.map(viewOf(t)),
      good: parsed.good.map((g) => ({
        line: g.line,
        route: g.route,
        kind: g.kindLabel,
        place: g.placeName,
        account: g.accountName,
        amount: g.amount,
        date: g.date,
        month: g.coversMonth ? g.coversMonth.slice(0, 7) : "",
        photo: g.photoName,
      })),
    },
  };
}

// PI FAILOVER (D): this write goes through runWriteAction(), like every write in app/bills (write-requests.ts lists the page).
async function wrapped<R extends object>(requestId: string | null, body: (t: Dictionary) => Promise<ActionResult<R>>): Promise<ActionResult<R>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<R>(
    "bills.importBills",
    { somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave },
    { id: requestId, action: "bills.importBills", db: supabase },
    () => body(t),
  );
}

/**
 * Step 2 of 2: writes the good rows, one bill at a time, as the person importing and under their own session, so a row the
 * database refuses is reported with the others rather than hiding behind a service role. A row's photo moves to the new bill
 * with its whole card, which is kept and stamped, so a row is wholly added or wholly not.
 */
export async function importBills(formData: FormData, requestId: string | null): Promise<ActionResult<{ done: ImportDone }>> {
  return wrapped<{ done: ImportDone }>(requestId, async (t) => {
    const r = await checked(formData, t);
    if (r.error !== undefined) return { ok: false, error: r.error };
    const { parsed, supabase } = r;

    const failed: Reject[] = [...parsed.rejects];
    let added = 0;
    let readingsSkipped = 0;
    for (const row of parsed.good) {
      const wrote = await writeRow(supabase, row, t.bills.import.photoGone);
      if (wrote.error !== undefined) failed.push({ line: row.line, code: "writeFailed", detail: wrote.error, cells: cellsOf(parsed.header, row) });
      else {
        added++;
        if (wrote.readingSkipped) readingsSkipped++;
      }
    }
    failed.sort((a, b) => a.line - b.line);
    revalidatePath("/bills");
    revalidatePath("/bills/list");
    revalidatePath("/home");
    return { ok: true, done: { added, readingsSkipped, header: parsed.header, rejects: failed.map(viewOf(t)) } };
  });
}

/** A written-off row's cells in the file's own column order, for the rejects file. */
function cellsOf(header: string[], row: GoodRow): string[] {
  const by: Record<string, string> = {
    destination: row.route,
    kind: row.kindLabel,
    place: row.placeName,
    account: row.accountName,
    amount: String(row.amount),
    date: row.date,
    covers_month: row.coversMonth ? row.coversMonth.slice(0, 7) : "",
    photo_filename: row.photoName,
    invoice_number: row.invoiceNumber ?? "",
    description: row.description,
  };
  return header.map((h) => by[h] ?? "");
}

type Db = Awaited<ReturnType<typeof createClient>>;

/**
 * Writes one row as one bill with one line, through save_bill(), the only writer. A row with a photo goes through
 * finalise_bill_card(), as the review screen does: bill, photos and the card's stamp land together or not at all.
 */
async function writeRow(supabase: Db, row: GoodRow, photoGone: string): Promise<{ error: string } | { error?: undefined; readingSkipped: boolean }> {
  const args = billArgs(row);
  let cardId: string | null = null;
  if (row.photoId) {
    const { data: photo } = await supabase.from("attachments").select("owner_id").eq("id", row.photoId).eq("owner_type", "bill_inbox").maybeSingle<{ owner_id: string }>();
    if (!photo) return { error: photoGone };
    cardId = photo.owner_id;
  }
  const { data: id, error } = cardId ? await supabase.rpc("finalise_bill_card", { p_card: cardId, p_bill: args.p_bill, p_lines: args.p_lines }) : await supabase.rpc("save_bill", { p_bill: args.p_bill, p_lines: args.p_lines });
  if (error || !id) return { error: (await dbErrorTextOrNull("bills.import", error)) ?? "no row came back" };

  // The reading hangs off the account (the meter), so a row that names none has nowhere to put one. The bill stands either way.
  if (!row.reading || !row.accountId || row.remainder) return { readingSkipped: !!row.reading };
  const { data: line } = await supabase.from("bill_lines").select("id").eq("bill_id", id as string).eq("is_unallocated", false).maybeSingle<{ id: string }>();
  const r = row.reading;
  const periodEnd = readingDate(row.coversMonth, r.end, row.dateColumns.bill_date);
  // An insert, never an upsert: a second bill for the meter and month is skipped and counted in the message.
  const { error: readingError } = await supabase.from("meter_readings").insert({
    account_id: row.accountId,
    bill_line_id: line?.id ?? null,
    period_start: readingStart(r.start, periodEnd),
    period_end: periodEnd,
    opening_reading: r.opening,
    closing_reading: r.closing,
    units_used: r.units,
    unit_rate: r.rate,
  });
  return { readingSkipped: !!readingError };
}
