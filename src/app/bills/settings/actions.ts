"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { dbRefusal } from "@/lib/db-refusal";
import { KIND_ROUTES, keyFromLabel, type KindRoute } from "@/lib/bills/kinds";
import { runWriteAction, type ActionResult } from "@/lib/action-result";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";

/**
 * Bills settings: the three catalogues (premises, bill_accounts, bill_kinds, 0305). Every write here asks bills.sites, the one
 * activity the three tables' write policies ask, and the page asks it too. Nothing is ever deleted: an entry that is no longer
 * used is archived (archived_at), because bills already filed against it must keep their place.
 */

// PI FAILOVER (D), 2026-11-01: every write here goes through runWriteAction() via wrapped(), which is what lets the
// Worker replay a save the Pi did not clearly answer (docs/decisions/2026-11-01-write-paths-tail-a.md). A new write
// added to this file goes through wrapped() too, with its own action name.
async function wrapped<R extends object>(
  action: string,
  requestId: string | null,
  body: (t: Dictionary) => Promise<ActionResult<R>>,
): Promise<ActionResult<R>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<R>(
    action,
    {
      somethingWentWrong: t.common.somethingWentWrong,
      saveUnknown: t.common.saveUnknown,
      reloadToSave: t.common.reloadToSave,
    },
    { id: requestId, action, db: supabase },
    () => body(t),
  );
}

async function allowed(): Promise<boolean> {
  return can(await loadPermissions(), "bills.sites");
}

function failed(t: Dictionary, message: string, code?: string): { ok: false; error: string } {
  const e = t.bills.settings.errors;
  if (code === "23505") return { ok: false, error: e.duplicate };
  return { ok: false, error: `${e.failed}: ${message}` };
}

export async function addPremises(name: string, note: string, requestId: string | null): Promise<ActionResult> {
  return wrapped<object>("bills.addPremises", requestId, async (t) => {
    if (!(await allowed())) return { ok: false, error: t.bills.errors.notAuthorized };
    if (!name.trim()) return { ok: false, error: t.bills.settings.errors.nameNeeded };
    const supabase = await createClient();
    const { error } = await supabase.from("premises").insert({ name: name.trim(), note: note.trim() || null });
    if (error) return failed(t, error.message, error.code);
    revalidatePath("/bills/settings");
    return { ok: true };
  });
}

export async function updatePremises(id: string, name: string, note: string, requestId: string | null): Promise<ActionResult> {
  return wrapped<object>("bills.updatePremises", requestId, async (t) => {
    if (!(await allowed())) return { ok: false, error: t.bills.errors.notAuthorized };
    if (!name.trim()) return { ok: false, error: t.bills.settings.errors.nameNeeded };
    const supabase = await createClient();
    const { error, count } = await supabase
      .from("premises")
      .update({ name: name.trim(), note: note.trim() || null }, { count: "exact" })
      .eq("id", id);
    if (error) return failed(t, error.message, error.code);
    if (!count) return { ok: false, error: t.bills.settings.errors.gone };
    revalidatePath("/bills/settings");
    return { ok: true };
  });
}

export async function setPremisesArchived(id: string, archived: boolean, requestId: string | null): Promise<ActionResult> {
  return wrapped<object>("bills.setPremisesArchived", requestId, async (t) => {
    if (!(await allowed())) return { ok: false, error: t.bills.errors.notAuthorized };
    const supabase = await createClient();
    const { error, count } = await supabase
      .from("premises")
      .update({ archived_at: archived ? new Date().toISOString() : null }, { count: "exact" })
      .eq("id", id);
    if (error) return failed(t, error.message, error.code);
    if (!count) return { ok: false, error: t.bills.settings.errors.gone };
    revalidatePath("/bills/settings");
    return { ok: true };
  });
}

export type AccountInput = { supplier: string; accountRef: string; note: string; premisesId: string; kindId: string; supplierLocationId?: string };

export async function saveAccount(id: string | null, input: AccountInput, requestId: string | null): Promise<ActionResult> {
  return wrapped<object>("bills.saveAccount", requestId, async (t) => {
    if (!(await allowed())) return { ok: false, error: t.bills.errors.notAuthorized };
    if (!input.supplier.trim()) return { ok: false, error: t.bills.settings.errors.supplierNeeded };
    const row = {
      supplier: input.supplier.trim(),
      supplier_location_id: input.supplierLocationId || null,
      account_ref: input.accountRef.trim() || null,
      note: input.note.trim() || null,
      premises_id: input.premisesId || null,
      kind_id: input.kindId || null,
    };
    const supabase = await createClient();
    if (id) {
      const { error, count } = await supabase.from("bill_accounts").update(row, { count: "exact" }).eq("id", id);
      if (error) return failed(t, error.message, error.code);
      if (!count) return { ok: false, error: t.bills.settings.errors.gone };
    } else {
      const { error } = await supabase.from("bill_accounts").insert(row);
      if (error) return failed(t, error.message, error.code);
    }
    revalidatePath("/bills/settings");
    return { ok: true };
  });
}

/**
 * Matches a group of old accounts to one supplier branch (#slocn). Asks bills.sites, as saveAccount does (the policy on bill_accounts).
 * Only accounts with no branch yet are touched, only supplier_location_id is written: the typed supplier text, the account number and the
 * premises (the shelter's own property, a different idea) are left exactly as they were.
 */
export async function matchAccountsToBranch(accountIds: string[], supplierLocationId: string, requestId: string | null): Promise<ActionResult<{ matched: number }>> {
  return wrapped<{ matched: number }>("bills.matchAccountsToBranch", requestId, async (t) => {
    if (!(await allowed())) return { ok: false, error: t.bills.errors.notAuthorized };
    if (!supplierLocationId || accountIds.length === 0) return { ok: false, error: t.bills.settings.errors.gone };
    const supabase = await createClient();
    const { data: branch } = await supabase.from("supplier_locations").select("id").eq("id", supplierLocationId).is("archived_at", null).maybeSingle<{ id: string }>();
    if (!branch) return { ok: false, error: t.bills.settings.errors.gone };
    const { error, count } = await supabase
      .from("bill_accounts")
      .update({ supplier_location_id: supplierLocationId }, { count: "exact" })
      .in("id", accountIds.slice(0, 500))
      .is("supplier_location_id", null);
    if (error) return failed(t, error.message, error.code);
    revalidatePath("/bills/settings");
    return { ok: true, matched: count ?? 0 };
  });
}

export async function setAccountArchived(id: string, archived: boolean, requestId: string | null): Promise<ActionResult> {
  return wrapped<object>("bills.setAccountArchived", requestId, async (t) => {
    if (!(await allowed())) return { ok: false, error: t.bills.errors.notAuthorized };
    const supabase = await createClient();
    const { error, count } = await supabase
      .from("bill_accounts")
      .update({ archived_at: archived ? new Date().toISOString() : null }, { count: "exact" })
      .eq("id", id);
    if (error) return failed(t, error.message, error.code);
    if (!count) return { ok: false, error: t.bills.settings.errors.gone };
    revalidatePath("/bills/settings");
    return { ok: true };
  });
}

/**
 * A new kind: top level, or under any other kind, to any depth (the database refuses a cycle, 0535). The key is made from the label.
 * `behaviour` is what its bills ask for. Left out, the database takes the parent's, else general.
 */
export async function addKind(label: string, parentId: string, vatRule: string, requestId: string | null, behaviour?: KindRoute): Promise<ActionResult> {
  return wrapped<object>("bills.addKind", requestId, async (t) => {
    if (!(await allowed())) return { ok: false, error: t.bills.errors.notAuthorized };
    if (!label.trim()) return { ok: false, error: t.bills.settings.errors.nameNeeded };
    if (!["vat", "exempt", "medication", "none"].includes(vatRule)) return { ok: false, error: t.bills.settings.errors.vatNeeded };
    if (behaviour && !KIND_ROUTES.includes(behaviour)) return { ok: false, error: t.bills.settings.errors.behaviourInvalid };
    const supabase = await createClient();
    if (parentId) {
      const { data: parent } = await supabase.from("bill_kinds").select("id").eq("id", parentId).maybeSingle<{ id: string }>();
      if (!parent) return { ok: false, error: t.bills.settings.errors.parentInvalid };
    }
    const base = keyFromLabel(label);
    const { data: taken } = await supabase.from("bill_kinds").select("key").like("key", `${base}%`).returns<{ key: string }[]>();
    const used = new Set((taken ?? []).map((k) => k.key));
    let key = base;
    for (let n = 2; used.has(key); n++) key = `${base}_${n}`;
    const { data: last } = await supabase
      .from("bill_kinds")
      .select("sort")
      .lt("sort", 900)
      .order("sort", { ascending: false })
      .limit(1)
      .returns<{ sort: number }[]>();
    // New kinds sort after the existing ones and before Other (900).
    const sort = Math.min(890, (last?.[0]?.sort ?? 0) + 10);
    const { error } = await supabase.from("bill_kinds").insert({ key, label: label.trim(), parent_id: parentId || null, sort, vat_rule: vatRule, ...(behaviour ? { behaviour } : {}) });
    if (error) return error.message.startsWith("bill.") ? dbRefusal("bills.addKind", error, t) : failed(t, error.message, error.code);
    revalidatePath("/bills/settings");
    revalidatePath("/bills");
    return { ok: true };
  });
}

/** Renaming changes the words only: the key, and so the form the kind asks for, stays. */
export async function renameKind(id: string, label: string, requestId: string | null): Promise<ActionResult> {
  return wrapped<object>("bills.renameKind", requestId, async (t) => {
    if (!(await allowed())) return { ok: false, error: t.bills.errors.notAuthorized };
    if (!label.trim()) return { ok: false, error: t.bills.settings.errors.nameNeeded };
    const supabase = await createClient();
    const { error, count } = await supabase.from("bill_kinds").update({ label: label.trim() }, { count: "exact" }).eq("id", id);
    if (error) return failed(t, error.message, error.code);
    if (!count) return { ok: false, error: t.bills.settings.errors.gone };
    revalidatePath("/bills/settings");
    revalidatePath("/bills");
    return { ok: true };
  });
}

export async function setKindArchived(id: string, archived: boolean, requestId: string | null): Promise<ActionResult> {
  return wrapped<object>("bills.setKindArchived", requestId, async (t) => {
    if (!(await allowed())) return { ok: false, error: t.bills.errors.notAuthorized };
    const supabase = await createClient();
    const { error, count } = await supabase
      .from("bill_kinds")
      .update({ archived_at: archived ? new Date().toISOString() : null }, { count: "exact" })
      .eq("id", id);
    if (error) return failed(t, error.message, error.code);
    if (!count) return { ok: false, error: t.bills.settings.errors.gone };
    revalidatePath("/bills/settings");
    revalidatePath("/bills");
    return { ok: true };
  });
}

/**
 * Moves a kind under another group, or out to the top ("" for none). Only parent_id changes: the key and behaviour stay, and no
 * bill is touched. The database refuses a loop or another shelter's parent (bill_kinds_a_tree, 0535).
 */
export async function moveKind(id: string, parentId: string, requestId: string | null): Promise<ActionResult> {
  return wrapped<object>("bills.moveKind", requestId, async (t) => {
    if (!(await allowed())) return { ok: false, error: t.bills.errors.notAuthorized };
    const supabase = await createClient();
    const { error, count } = await supabase.from("bill_kinds").update({ parent_id: parentId || null }, { count: "exact" }).eq("id", id);
    if (error) return error.message.startsWith("bill.") ? dbRefusal("bills.moveKind", error, t) : failed(t, error.message, error.code);
    if (!count) return { ok: false, error: t.bills.settings.errors.gone };
    revalidatePath("/bills/settings");
    revalidatePath("/bills");
    return { ok: true };
  });
}

/** What VAT the lines of an existing kind start with. It presets the tick only (bill_kinds.vat_rule, 0526). */
export async function setKindVatRule(id: string, vatRule: string, requestId: string | null): Promise<ActionResult> {
  return wrapped<object>("bills.setKindVatRule", requestId, async (t) => {
    if (!(await allowed())) return { ok: false, error: t.bills.errors.notAuthorized };
    if (!["vat", "exempt", "medication", "none"].includes(vatRule)) return { ok: false, error: t.bills.settings.errors.vatNeeded };
    const supabase = await createClient();
    const { error, count } = await supabase.from("bill_kinds").update({ vat_rule: vatRule }, { count: "exact" }).eq("id", id);
    if (error) return failed(t, error.message, error.code);
    if (!count) return { ok: false, error: t.bills.settings.errors.gone };
    revalidatePath("/bills/settings");
    revalidatePath("/bills/list");
    return { ok: true };
  });
}
