"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { loadPermissions } from "@/lib/permissions/load";
import { runWriteAction, type ActionResult } from "@/lib/action-result";
import { canImportSheet } from "@/lib/onboarding/import/access";
import { bangkokToday, loadImportCatalogue } from "@/lib/onboarding/import/load";
import { isImportSheet, parseSheet, type FileFault, type GoodRow, type ImportSheet, type Parsed, type Reject } from "@/lib/onboarding/import/sheets";
import { placementStartAfter } from "@/lib/placements/dates";
import { SYSTEM_ZONE } from "@/lib/enclosures/options";
import { dbErrorText, dbErrorTextOrNull } from "@/lib/db-error-text";

// PI FAILOVER (D): the write goes through runWriteAction(), and the five import pages are listed in write-requests.ts.

/** What the page shows for one refused row: the file's line, its own cells and the reason in words. */
export type RejectView = { line: number; reason: string; cells: string[] };
export type ImportPreview = { header: string[]; good: string[][]; rejects: RejectView[]; total: number };
export type ImportDone = { added: number };

function reasonOf(t: Dictionary, r: Reject): string {
  return t.admin.setup.import.reason[r.code](r.column, r.detail);
}

function faultOf(t: Dictionary, f: FileFault): string {
  const m = t.admin.setup.import.fault;
  if (f.code === "badHeader") return m.badHeader(f.detail);
  if (f.code === "tooManyRows") return m.tooManyRows(f.detail);
  return m[f.code];
}

type Db = Awaited<ReturnType<typeof createClient>>;
type Checked = { error: string } | { error?: undefined; parsed: Extract<Parsed, { ok: true }>; supabase: Db };

/** Reads the posted file and what the shelter has loaded, and checks every row. Nothing is written. */
async function checked(sheet: string, formData: FormData, t: Dictionary): Promise<Checked & { sheet?: ImportSheet }> {
  if (!isImportSheet(sheet)) return { error: t.admin.setup.import.fault.noFile };
  const perms = await loadPermissions();
  // The same question the page and the template ask (canImportSheet).
  if (!canImportSheet(perms, sheet)) return { error: t.admin.setup.import.fault.notAllowed };
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: t.admin.setup.import.fault.noFile };
  const supabase = await createClient();
  const cat = await loadImportCatalogue(supabase, perms);
  if ("error" in cat) return { error: t.admin.setup.import.fault.loadFailed(cat.error) };
  const parsed = parseSheet(sheet, new Uint8Array(await file.arrayBuffer()), cat, bangkokToday());
  if (!parsed.ok) return { error: faultOf(t, parsed.fault) };
  return { parsed, supabase, sheet };
}

const view = (t: Dictionary) => (r: Reject): RejectView => ({ line: r.line, reason: reasonOf(t, r), cells: r.cells });

/** Step 1 of 2: what would happen. The file is read again by importSheet, so nothing is held between the two presses. */
export async function previewSheet(sheet: string, formData: FormData): Promise<ActionResult<{ preview: ImportPreview }>> {
  const { t } = await getT();
  const r = await checked(sheet, formData, t);
  if (r.error !== undefined) return { ok: false, error: r.error };
  const { parsed } = r;
  return { ok: true, preview: { header: parsed.header, total: parsed.total, rejects: parsed.rejects.map(view(t)), good: parsed.good.map((g) => g.cells) } };
}

/**
 * Step 2 of 2. NOTHING IS WRITTEN unless every row is good, so a file with one bad row changes nothing and is fixed in one go.
 * Then the whole file goes in as ONE database statement (zones, enclosures, contacts, placements) or ONE function call
 * (residents: import_residents, 0507), each a single transaction, so a failure in the write itself leaves nothing behind either.
 * Writes run under the person's own session, so each table's own policy asks its own card.
 */
export async function importSheet(sheet: string, formData: FormData, requestId: string | null): Promise<ActionResult<{ done: ImportDone }>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<{ done: ImportDone }>(
    "setup.importSheet",
    { somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave },
    { id: requestId, action: "setup.importSheet", db: supabase },
    async () => {
      const r = await checked(sheet, formData, t);
      if (r.error !== undefined) return { ok: false, error: r.error };
      const { parsed, sheet: which } = r;
      if (!which) return { ok: false, error: t.admin.setup.import.fault.noFile };
      if (parsed.rejects.length > 0) return { ok: false, error: t.admin.setup.import.fault.refusedRows(parsed.rejects.length) };
      const failure = await write(r.supabase, which, parsed.good, t);
      if (failure) return { ok: false, error: t.admin.setup.import.fault.writeFailed(failure) };
      revalidatePath("/admin/setup");
      revalidatePath("/residents");
      revalidatePath("/contacts");
      revalidatePath("/admin/zones");
      revalidatePath("/admin/enclosures");
      return { ok: true, done: { added: parsed.good.length } };
    },
  );
}

/** Writes the good rows; returns the database's message when it refused, else null. One statement or one call, so all or nothing. */
async function write(supabase: Db, sheet: ImportSheet, good: GoodRow[], t: Dictionary): Promise<string | null> {
  const rows = good.map((g) => g.payload);
  if (sheet === "zones" || sheet === "enclosures" || sheet === "contacts") {
    const { error } = await supabase.from(sheet).insert(rows);
    return await dbErrorTextOrNull("admin.setup.import", error);
  }
  if (sheet === "residents") {
    const { error } = await supabase.rpc("import_residents", { p_rows: rows });
    return await dbErrorTextOrNull("admin.setup.import", error);
  }
  return writePlacements(supabase, good, t);
}

/**
 * Placements: each row follows the resident's open placement (or the previous row for them in this file), so it records where they
 * were (previous_enclosure_id) and starts after it. Foster and Adopt go to the shelter's own Fostered / Adopted place, as the foster
 * and adopt forms do. All rows go in as one insert; the database closes each earlier placement itself.
 */
async function writePlacements(supabase: Db, good: GoodRow[], t: Dictionary): Promise<string | null> {
  const ids = [...new Set(good.map((g) => String(g.payload.resident_id)))];
  const [openRows, systemRows] = await Promise.all([
    supabase.from("placement_history").select("resident_id, enclosure_id, start_date").in("resident_id", ids).is("end_date", null).returns<{ resident_id: string; enclosure_id: string | null; start_date: string }[]>(),
    supabase.from("enclosures").select("id, name, zone_id, zones!inner(name)").in("name", ["Fostered", "Adopted"]).eq("zones.name", SYSTEM_ZONE).returns<{ id: string; name: string; zone_id: string }[]>(),
  ]);
  if (openRows.error) return await dbErrorText("admin.setup.import", openRows.error);
  if (systemRows.error) return await dbErrorText("admin.setup.import", systemRows.error);
  const open = new Map((openRows.data ?? []).map((o) => [o.resident_id, { enclosure: o.enclosure_id, start: o.start_date }]));
  const system = new Map((systemRows.data ?? []).map((e) => [e.name, e]));
  const now = new Date();
  const { data: auth } = await supabase.auth.getUser();
  const out: Record<string, string | null>[] = [];
  for (const g of good) {
    const p = g.payload;
    const rid = String(p.resident_id);
    const prev = open.get(rid);
    const start = prev ? placementStartAfter(String(p.start_date), now, prev.start) : new Date(`${p.start_date}T12:00:00.000Z`).toISOString();
    if (!start) return t.admin.setup.import.fault.dateBefore(g.line);
    const kind = String(p.kind);
    const target = kind === "Move" ? { id: String(p.enclosure_id), zone: String(p.zone_id) } : (() => {
      const e = system.get(kind === "Foster" ? "Fostered" : "Adopted");
      return e ? { id: e.id, zone: e.zone_id } : null;
    })();
    if (!target) return t.admin.setup.import.fault.noSystemPlace(kind === "Foster" ? "Fostered" : "Adopted");
    out.push({
      resident_id: rid,
      placement_type: kind === "Move" ? "ChangeEnclosure" : kind,
      start_date: start,
      zone_id: target.zone,
      enclosure_id: target.id,
      previous_enclosure_id: prev?.enclosure ?? null,
      carer_id: (p.carer_id as string | null) ?? null,
      notes: (p.notes as string | null) ?? null,
      created_by: auth.user?.id ?? null,
    });
    open.set(rid, { enclosure: target.id, start });
  }
  const { error } = await supabase.from("placement_history").insert(out);
  if (error) return await dbErrorText("admin.setup.import", error);
  // An adopted resident is no longer waiting for a home (the same follow-up the adopt form does, and as lenient about failing).
  const adopted = [...new Set(good.filter((g) => g.payload.kind === "Adopt").map((g) => String(g.payload.resident_id)))];
  if (adopted.length) await supabase.from("residents").update({ ready_for_adoption: false }).in("id", adopted);
  return null;
}
