"use server";

import { type DatePrecision } from "@/lib/bills/date-precision";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { parseBahtAmount, todayIso } from "@/lib/format";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { canUseBills } from "@/lib/bills/access";
import { runWriteAction, type ActionResult } from "@/lib/action-result";
import { writeBill } from "@/lib/bills/save";
import { supplierOfAccount } from "@/lib/bills/account-supplier";
import { kindsFor, tailoringOf, type BillKind } from "@/lib/bills/kinds";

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

/** kindId, premisesId and accountId are "" when none is chosen: every one of them is optional (an Other bill belongs to none). */
export type CardDetails = { amount: string; /** The VAT printed on the invoice (baht), blank when none. Only the general-bill filing reads it; the gross stays in `amount`. */ vat?: string; date: string; /** Only the two filing actions read it; absent means a day. */ datePrecision?: DatePrecision; note: string; kindId: string; premisesId: string; accountId: string; /** The receipt carries no supplier name: only recordGeneralBill reads it, and naming an account always clears it. */ noNameOnReceipt?: boolean };
export type MatchKind = "stock_receipt" | "clinic_visit";
export type SuggestionKind = MatchKind | "maintenance_job";

function revalidateBills() {
  revalidatePath("/bills");
  revalidatePath("/deliveries");
  revalidatePath("/home");
}

/** Whether this login may attach a bill to this kind of thing, the question the database asks too. */
async function mayMatch(kind: MatchKind): Promise<boolean> {
  const perms = await loadPermissions();
  return kind === "stock_receipt" ? can(perms, "stock.delivery") : can(perms, "medical.visits", "edit");
}

type KindRow = { id: string; key: string; label: string; parent_id: string | null; sort: number; archived_at: string | null };

async function loadKinds(): Promise<BillKind[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("bill_kinds").select("id, key, label, parent_id, sort, archived_at").returns<KindRow[]>();
  return (data ?? []).map((k) => ({ id: k.id, key: k.key, label: k.label, parentId: k.parent_id, sort: k.sort, archived: k.archived_at != null }));
}

/**
 * What a card's kind, place and account become, or null when the kind is not one this login may choose. The same list the
 * dropdown was drawn from (kindsFor), so the control and the action cannot disagree. A card keeps a kind that has since been
 * archived (it was chosen while it was offered), but cannot be given one. The place and account are kept only when the kind
 * implies them; every one is optional.
 */
async function resolveKind(
  cardId: string,
  input: CardDetails,
): Promise<{ kind_id: string | null; premises_id: string | null; account_id: string | null } | null> {
  if (!input.kindId) return { kind_id: null, premises_id: null, account_id: null };
  const kinds = await loadKinds();
  const kind = kinds.find((k) => k.id === input.kindId);
  if (!kind) return null;
  const supabase = await createClient();
  const { data: current } = await supabase.from("bills_inbox").select("kind_id").eq("id", cardId).maybeSingle<{ kind_id: string | null }>();
  const offered = kindsFor(await loadPermissions(), kinds).some((k) => k.id === kind.id);
  if (!offered && current?.kind_id !== kind.id) return null;
  const form = tailoringOf(kind, kinds);
  return {
    kind_id: kind.id,
    premises_id: form.premises && input.premisesId ? input.premisesId : null,
    account_id: form.account && input.accountId ? input.accountId : null,
  };
}

/** Saves what was typed on a card without matching it, so a half-done card keeps its figures. */
export async function saveCard(cardId: string, input: CardDetails, requestId: string | null): Promise<ActionResult> {
  return wrapped<object>("bills.saveCard", requestId, async (t) => {
    const e = t.bills.errors;
    if (!canUseBills(await loadPermissions())) return { ok: false, error: e.notAuthorized };
    const amount = parseBahtAmount(input.amount);
    if (!amount.ok) return { ok: false, error: e.costInvalid };

    const placed = await resolveKind(cardId, input);
    if (!placed) return { ok: false, error: e.kindNotAllowed };

    const supabase = await createClient();
    const { error, count } = await supabase
      .from("bills_inbox")
      .update({ amount: amount.value, bill_date: input.date || null, note: input.note.trim() || null, ...placed }, { count: "exact" })
      .eq("id", cardId);
    if (error) return { ok: false, error: `${e.failed}: ${error.message}` };
    if (!count) return { ok: false, error: e.gone };
    revalidateBills();
    return { ok: true };
  });
}

/**
 * Matches a card to a delivery or a clinic visit: the typed cost goes into that record's own cost
 * (stock_receipts.cost / clinic_visits.cost, there is no second amount column), the card's photos
 * change owner to it, and the card is deleted, so the waiting count is just the rows left.
 * The cost is written first: if the photos then fail to move, the card is still there to retry.
 */
export async function matchBill(
  cardId: string,
  kind: MatchKind,
  targetId: string,
  input: CardDetails,
  requestId: string | null,
): Promise<ActionResult> {
  return wrapped<object>("bills.matchBill", requestId, async (t) => {
    const e = t.bills.errors;
    if (!(await mayMatch(kind))) return { ok: false, error: e.notAuthorized };
    const amount = parseBahtAmount(input.amount);
    if (!amount.ok) return { ok: false, error: e.costInvalid };

    const supabase = await createClient();
    if (amount.value != null) {
      const { error, count } = await supabase
        .from(kind === "stock_receipt" ? "stock_receipts" : "clinic_visits")
        .update({ cost: amount.value }, { count: "exact" })
        .eq("id", targetId);
      if (error) return { ok: false, error: `${e.failed}: ${error.message}` };
      if (!count) return { ok: false, error: e.targetGone };
    }

    return moveCardTo(cardId, kind, targetId);
  });
}

/**
 * Matches a card to a maintenance job: the card becomes one of the job's bills (maintenance_bills,
 * which needs an amount, because the job's cost is the sum of them), and its photos move onto that
 * bill. The bill is made first and removed again if the photos then fail to move, so a retry starts
 * clean and the card is never lost. Management's and Admin's only (maintenance.bills).
 */
export async function matchBillToJob(cardId: string, jobId: string, input: CardDetails, requestId: string | null): Promise<ActionResult> {
  return wrapped<object>("bills.matchBillToJob", requestId, async (t) => {
    const e = t.bills.errors;
    const perms = await loadPermissions();
    if (!perms || !can(perms, "maintenance.bills")) {
      return { ok: false, error: e.notAuthorized };
    }
    const amount = parseBahtAmount(input.amount);
    if (!amount.ok) return { ok: false, error: e.costInvalid };
    if (amount.value == null) return { ok: false, error: e.amountNeeded };

    const supabase = await createClient();
    const { data: bill, error } = await supabase
      .from("maintenance_bills")
      .insert({
        maintenance_id: jobId,
        amount: amount.value,
        bill_date: input.date || todayIso(),
        note: input.note.trim() || null,
        premises_id: input.premisesId || null,
        account_id: input.accountId || null,
      })
      .select("id")
      .single<{ id: string }>();
    if (error || !bill) return { ok: false, error: error?.code === "23503" ? e.targetGone : `${e.failed}: ${error?.message ?? ""}` };

    const { error: moveError } = await supabase
      .from("attachments")
      .update({ owner_type: "maintenance_bill", owner_id: bill.id })
      .eq("owner_type", "bill_inbox")
      .eq("owner_id", cardId);
    if (moveError) {
      await supabase.from("maintenance_bills").delete().eq("id", bill.id);
      return { ok: false, error: `${e.failed}: ${moveError.message}` };
    }

    const { error: deleteError } = await supabase.from("bills_inbox").delete().eq("id", cardId);
    if (deleteError) return { ok: false, error: `${e.failed}: ${deleteError.message}` };

    revalidateBills();
    revalidatePath(`/maintenance/${jobId}`);
    return { ok: true };
  });
}

/** kindId, premisesId and accountId are "" when none is chosen. coversMonth is a month input value ("2026-10"). */
export type UtilityDetails = { kindId: string; premisesId: string; accountId: string; amount: string; vat?: string; date: string; datePrecision?: DatePrecision; coversMonth: string; note: string };

/**
 * Files a card as a bill of one line, then moves its photos onto the bill and deletes the card. A login cannot delete a
 * bill, so if the photos fail to move the bill stands and the card stays; filing it again meets the look-alike warning.
 */
async function fileCard(cardId: string, input: CardDetails & { coversMonth?: string }, t: Dictionary): Promise<ActionResult> {
  const e = t.bills.errors;
  const supplier = input.accountId ? await supplierOfAccount(input.accountId) : { supplierId: "", supplierLocationId: "" };
  const written = await writeBill(
    {
      id: "",
      ...supplier,
      noName: !!input.noNameOnReceipt,
      date: input.date,
      precision: input.datePrecision ?? "day",
      amount: input.amount,
      vat: input.vat ?? "",
      note: input.note,
      reason: "",
      lines: [
        {
          kindId: input.kindId,
          description: "",
          amount: "",
          vatApplicable: input.vat?.trim() ? true : null,
          vatTyped: input.vat ?? "",
          premisesId: input.premisesId,
          accountId: input.accountId,
          coversMonth: input.coversMonth ?? "",
          maintenanceId: "",
          residentId: "",
          clinicVisitId: "",
          stockReceiptId: "",
        },
      ],
    },
    t,
  );
  if (!written.ok) return written;

  const supabase = await createClient();
  const { error: moveError } = await supabase
    .from("attachments")
    .update({ owner_type: "bill", owner_id: written.id })
    .eq("owner_type", "bill_inbox")
    .eq("owner_id", cardId);
  if (moveError) return { ok: false, error: `${e.failed}: ${moveError.message}` };
  const { error: deleteError } = await supabase.from("bills_inbox").delete().eq("id", cardId);
  if (deleteError) return { ok: false, error: `${e.failed}: ${deleteError.message}` };
  revalidateBills();
  revalidatePath("/bills/list");
  return { ok: true };
}

/** Files a card under a type with no record of its own. Asks what the button asks (bills.general), then bills.all in writeBill. */
export async function recordGeneralBill(cardId: string, input: CardDetails, requestId: string | null): Promise<ActionResult> {
  return wrapped<object>("bills.recordGeneralBill", requestId, async (t) => {
    const perms = await loadPermissions();
    if (!can(perms, "bills.general")) return { ok: false, error: t.bills.errors.notAuthorized };
    if (!input.kindId) return { ok: false, error: t.bills.errors.kindNeeded };
    return fileCard(cardId, input, t);
  });
}

/** Files a card as a utility bill, for the month it covers. */
export async function fileCardAsUtilityBill(cardId: string, input: UtilityDetails, requestId: string | null): Promise<ActionResult> {
  return wrapped<object>("bills.fileCardAsUtilityBill", requestId, async (t) => {
    const perms = await loadPermissions();
    if (!can(perms, "bills.utilities")) return { ok: false, error: t.bills.errors.notAuthorized };
    if (!input.kindId) return { ok: false, error: t.bills.errors.kindNeeded };
    if (!input.coversMonth) return { ok: false, error: t.bills.errors.monthNeeded };
    return fileCard(cardId, input, t);
  });
}

/** Moves the card's photos onto the record and deletes the card. Used by matchBill and by "record a new delivery from this bill". */
async function moveCardTo(cardId: string, kind: MatchKind | "stock_delivery", targetId: string): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.bills.errors;
  const supabase = await createClient();

  const { error: moveError } = await supabase
    .from("attachments")
    .update({ owner_type: kind, owner_id: targetId })
    .eq("owner_type", "bill_inbox")
    .eq("owner_id", cardId);
  if (moveError) return { ok: false, error: `${e.failed}: ${moveError.message}` };

  const { error: deleteError } = await supabase.from("bills_inbox").delete().eq("id", cardId);
  if (deleteError) return { ok: false, error: `${e.failed}: ${deleteError.message}` };

  revalidateBills();
  return { ok: true };
}

/** A new delivery was recorded from a card (Record a delivery, opened from the card): file the card's photos on it. */
export async function attachCardToDelivery(cardId: string, receiptId: string, requestId: string | null): Promise<ActionResult> {
  return wrapped<object>("bills.attachCardToDelivery", requestId, async (t) => {
    if (!(await mayMatch("stock_receipt"))) return { ok: false, error: t.bills.errors.notAuthorized };
    return moveCardTo(cardId, "stock_receipt", receiptId);
  });
}

/** A bill photographed by mistake. The photos' rows go with the card; the files stay in Drive's Bills folder. */
export async function deleteCard(cardId: string, requestId: string | null): Promise<ActionResult> {
  return wrapped<object>("bills.deleteCard", requestId, async (t) => {
    const e = t.bills.errors;
    if (!canUseBills(await loadPermissions())) return { ok: false, error: e.notAuthorized };

    const supabase = await createClient();
    const { error: photoError } = await supabase
      .from("attachments")
      .delete()
      .eq("owner_type", "bill_inbox")
      .eq("owner_id", cardId);
    if (photoError) return { ok: false, error: `${e.failed}: ${photoError.message}` };

    const { error, count } = await supabase.from("bills_inbox").delete({ count: "exact" }).eq("id", cardId);
    if (error) return { ok: false, error: `${e.failed}: ${error.message}` };
    if (!count) return { ok: false, error: e.gone };
    revalidateBills();
    return { ok: true };
  });
}
