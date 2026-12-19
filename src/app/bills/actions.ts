"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { parseBahtAmount } from "@/lib/format";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { canUseBills } from "@/lib/bills/access";
import { runWriteAction, type ActionResult } from "@/lib/action-result";
import { dbRefusal } from "@/lib/db-refusal";

// The waiting queue (#bdsln step 3): a card is recorded, then finalised into a bill (bills/list/actions.ts saveBill with its
// id) or rejected. A card is kept and stamped, never deleted.
// PI FAILOVER (D), 2026-11-01: every write here goes through runWriteAction() via wrapped(), which is what lets the
// Worker replay a save the Pi did not clearly answer (docs/decisions/2026-11-01-write-paths-tail-a.md).
async function wrapped(action: string, requestId: string | null, body: (t: Dictionary) => Promise<ActionResult>): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<object>(
    action,
    { somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave },
    { id: requestId, action, db: supabase },
    () => body(t),
  );
}

/** A success that also carries a plain-words note (the attach worked; here is what happened to the optional second step). */
function withNotice(notice: string): ActionResult {
  return { ok: true, notice } as ActionResult;
}

function revalidateBills() {
  revalidatePath("/bills");
  revalidatePath("/home");
  revalidatePath("/management/expenses");
}

/** The amount and short note on a card still waiting. The database lets a recorder change only their own. */
export async function saveCard(cardId: string, input: { amount: string; note: string }, requestId: string | null): Promise<ActionResult> {
  return wrapped("bills.saveCard", requestId, async (t) => {
    const e = t.bills.errors;
    if (!canUseBills(await loadPermissions())) return { ok: false, error: e.notAuthorized };
    const amount = parseBahtAmount(input.amount);
    if (!amount.ok) return { ok: false, error: e.costInvalid };

    const supabase = await createClient();
    const { error, count } = await supabase
      .from("bills_inbox")
      .update({ amount: amount.value, note: input.note.trim() || null }, { count: "exact" })
      .eq("id", cardId);
    if (error) return { ok: false, error: `${e.failed}: ${error.message}` };
    if (!count) return { ok: false, error: e.gone };
    revalidateBills();
    return { ok: true };
  });
}

/**
 * A receipt recorded from a maintenance job with no photo (#nodoc t41, Lutan 2026-12-19: both routes the same). It is a waiting card with
 * no file, which reads as "photo did not store" until a page is added. Asks what saveCard asks (canUseBills); the insert is the one the
 * photo route makes, so the database decides the same way.
 */
export async function recordPhotolessCard(jobId: string, input: { amount: string; note: string }, requestId: string | null): Promise<ActionResult> {
  return wrapped("bills.recordPhotolessCard", requestId, async (t) => {
    const e = t.bills.errors;
    if (!canUseBills(await loadPermissions())) return { ok: false, error: e.notAuthorized };
    if (!/^[0-9a-f-]{36}$/i.test(jobId)) return { ok: false, error: e.gone };
    const amount = input.amount.trim() ? parseBahtAmount(input.amount) : ({ ok: true, value: null } as const);
    if (!amount.ok) return { ok: false, error: e.costInvalid };
    const supabase = await createClient();
    const { error } = await supabase.from("bills_inbox").insert({ maintenance_id: jobId, amount: amount.value, note: input.note.trim() || null });
    if (error) return { ok: false, error: `${e.failed}: ${error.message}` };
    revalidateBills();
    return { ok: true };
  });
}

/** Mark a waiting card as a payment slip (or back). Asks what the RPC asks: a Bills card (bills.all) or the recorder card (bills.record). */
export async function markSlip(cardId: string, isSlip: boolean, payee: string, requestId: string | null): Promise<ActionResult> {
  return wrapped("bills.markSlip", requestId, async (t) => {
    if (!canUseBills(await loadPermissions())) return { ok: false, error: t.bills.errors.notAuthorized };
    const supabase = await createClient();
    const { error } = await supabase.rpc("mark_bill_card_slip", { p_card: cardId, p_is_slip: isSlip, p_payee: payee.trim() || null });
    if (error) return { ok: false, error: dbRefusal("bills.markSlip", error, t).error };
    revalidateBills();
    return { ok: true };
  });
}

/** A person confirms a waiting slip against a bill that already exists. A slip never makes a bill. Asks bills.all, as attach_slip_to_bill does (0574). */
export async function attachSlip(cardId: string, billId: string, remember: boolean, requestId: string | null): Promise<ActionResult> {
  return wrapped("bills.attachSlip", requestId, async (t) => {
    const perms = await loadPermissions();
    if (!can(perms, "bills.all")) return { ok: false, error: t.bills.errors.notAuthorized };
    if (!billId) return { ok: false, error: t.bills.page.slipPickBill };
    const supabase = await createClient();
    // Read what remembering needs BEFORE the attach, which moves the card out of the waiting list.
    let payee = "";
    let supplierId: string | null = null;
    if (remember) {
      const [card, bill] = await Promise.all([
        supabase.from("bills_inbox").select("slip_payee").eq("id", cardId).maybeSingle<{ slip_payee: string | null }>(),
        supabase.from("bills").select("supplier_id").eq("id", billId).maybeSingle<{ supplier_id: string | null }>(),
      ]);
      payee = (card.data?.slip_payee ?? "").trim();
      supplierId = bill.data?.supplier_id ?? null;
    }
    const { error } = await supabase.rpc("attach_slip_to_bill", { p_card: cardId, p_bill: billId });
    if (error) return { ok: false, error: dbRefusal("bills.attachSlip", error, t).error };
    revalidateBills();
    revalidatePath("/bills/list");
    if (!remember || !payee || !supplierId) return { ok: true };
    // Remembering is a second step that never undoes the attach. It asks what the insert policy asks (suppliers.directory,
    // 0573), and it only ever inserts: a row a person typed is never touched, and a name already held is left as it is.
    const b = t.bills.page;
    if (!can(perms, "suppliers.directory", "edit")) return withNotice(b.slipRememberNotAllowed);
    const { error: rememberError } = await supabase.from("supplier_payees").insert({ name: payee, supplier_id: supplierId, is_processor: false, source: "learned" });
    if (!rememberError) return withNotice(b.slipRemembered);
    if (rememberError.code === "23505") return withNotice(b.slipRemembered); // already held for this supplier
    if (rememberError.message?.includes("payee_name_is_processor_and_supplier")) return withNotice(b.slipRememberProcessor);
    return withNotice(b.slipRememberFailed);
  });
}

/** The reviewer refuses a card, with a reason. It stays on file with its photos. */
export async function rejectCard(cardId: string, reason: string, requestId: string | null): Promise<ActionResult> {
  return wrapped("bills.rejectCard", requestId, async (t) => {
    if (!can(await loadPermissions(), "bills.all")) return { ok: false, error: t.bills.errors.notAuthorized };
    const supabase = await createClient();
    const { error } = await supabase.rpc("reject_bill_card", { p_card: cardId, p_reason: reason });
    if (error) return { ok: false, error: dbRefusal("bills.rejectCard", error, t).error };
    revalidateBills();
    return { ok: true };
  });
}

/** A refused email has been seen and dealt with: stamp it so it stops showing. Asks bills.all, the card that reads the list (0544). */
export async function dismissEmailRefusal(id: string, requestId: string | null): Promise<ActionResult> {
  return wrapped("bills.dismissEmailRefusal", requestId, async (t) => {
    if (!can(await loadPermissions(), "bills.all")) return { ok: false, error: t.bills.errors.notAuthorized };
    const supabase = await createClient();
    const { error, count } = await supabase.from("bills_email_refusals").update({ dismissed_at: new Date().toISOString() }, { count: "exact" }).eq("id", id);
    if (error) return { ok: false, error: `${t.bills.errors.failed}: ${error.message}` };
    if (!count) return { ok: false, error: t.bills.errors.gone };
    revalidatePath("/bills");
    return { ok: true };
  });
}
