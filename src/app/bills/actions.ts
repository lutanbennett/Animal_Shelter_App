"use server";

import { formDateColumns, type DatePrecision } from "@/lib/bills/date-precision";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { parseBahtAmount, todayIso } from "@/lib/format";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { canUseBills } from "@/lib/bills/access";
import { runWriteAction, type ActionResult } from "@/lib/action-result";
import { filedAs, kindsFor, tailoringOf, type BillKind } from "@/lib/bills/kinds";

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

/**
 * Files a card as a general bill (0305 general_bills): any kind with no table of its own, materials, cleaning products and
 * Other. Needs bills.general, the activity the table's policy asks, and a kind this login may choose that is filed here.
 * Only the kind and the cost are required; the place and account are kept when the kind implies them and are optional.
 * The bill is made first and removed again if the photos then fail to move, so the card is never lost.
 */
export async function recordGeneralBill(cardId: string, input: CardDetails, requestId: string | null): Promise<ActionResult> {
  return wrapped<object>("bills.recordGeneralBill", requestId, async (t) => {
    const e = t.bills.errors;
    const perms = await loadPermissions();
    if (!can(perms, "bills.general")) return { ok: false, error: e.notAuthorized };
    const amount = parseBahtAmount(input.amount);
    if (!amount.ok) return { ok: false, error: e.costInvalid };
    if (amount.value == null) return { ok: false, error: e.amountNeeded };
    if (!input.kindId) return { ok: false, error: e.kindNeeded };
    const vat = parseBahtAmount(input.vat);
    if (!vat.ok) return { ok: false, error: e.costInvalid };
    // Only "VAT more than the whole bill" is refused; 7/107 is a hint on the form and never decides what is saved (0519).
    if (vat.value != null && vat.value > amount.value) return { ok: false, error: e.vatTooBig };
    const kinds = await loadKinds();
    const kind = kinds.find((k) => k.id === input.kindId);
    if (!kind || !kindsFor(perms, kinds).some((k) => k.id === kind.id) || filedAs(tailoringOf(kind, kinds).route) !== "general") {
      return { ok: false, error: e.kindNotAllowed };
    }
    const form = tailoringOf(kind, kinds);
    // The three date columns are sent explicitly: the column defaults say "day" and must never decide this.
    const dateCols = formDateColumns(input.datePrecision, input.date, todayIso());
    if (!dateCols) return { ok: false, error: e.dateInvalid };

    const supabase = await createClient();
    const { data: bill, error } = await supabase
      .from("general_bills")
      .insert({
        kind_id: kind.id,
        premises_id: form.premises && input.premisesId ? input.premisesId : null,
        account_id: form.account && input.accountId ? input.accountId : null,
        // Naming a supplier resets the flag, so the account-and-flag contradiction cannot be written from here.
        no_name_on_receipt: !(form.account && input.accountId) && !!input.noNameOnReceipt,
        amount: amount.value,
        vat_amount: vat.value,
        ...dateCols,
        note: input.note.trim() || null,
      })
      .select("id")
      .single<{ id: string }>();
    if (error || !bill) return { ok: false, error: `${e.failed}: ${error?.message ?? ""}` };

    const { error: moveError } = await supabase
      .from("attachments")
      .update({ owner_type: "general_bill", owner_id: bill.id })
      .eq("owner_type", "bill_inbox")
      .eq("owner_id", cardId);
    if (moveError) {
      await supabase.from("general_bills").delete().eq("id", bill.id);
      return { ok: false, error: `${e.failed}: ${moveError.message}` };
    }
    const { error: deleteError } = await supabase.from("bills_inbox").delete().eq("id", cardId);
    if (deleteError) return { ok: false, error: `${e.failed}: ${deleteError.message}` };
    revalidateBills();
    return { ok: true };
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

export type Lookalike = { id: string; date: string; amount: number; note: string };
export type LookalikeInput = { kindId: string; accountId: string; amount: string; date: string; datePrecision?: DatePrecision };

const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/**
 * Bills already recorded that look like the one being entered: same supplier (or, with none named, the same kind with none named),
 * same amount, same day. It ASKS and never refuses: 117 date-and-supplier groups in the shelter's own file repeat and almost all are
 * real (three dogs at one clinic, two water meters), so the caller shows these and takes yes for an answer. A bill with no usable day
 * (a hand-written cash receipt, a month, a year) widens to the same supplier and amount within three days of the period, or of today
 * when there is no date at all. Voided bills never match. Asks the activity the filing action asks (bills.general / bills.utilities).
 */
export async function findLookalikeBills(route: "general" | "utility", input: LookalikeInput): Promise<Lookalike[]> {
  const perms = await loadPermissions();
  if (!can(perms, route === "general" ? "bills.general" : "bills.utilities")) return [];
  const amount = parseBahtAmount(input.amount);
  if (!amount.ok || amount.value == null) return [];
  const cols = formDateColumns(input.datePrecision, input.date, todayIso());
  if (!cols) return [];
  const supabase = await createClient();
  let q = supabase
    .from(route === "general" ? "general_bills" : "utility_bills")
    .select("id, bill_date, bill_period, date_precision, amount, note")
    .eq("amount", amount.value)
    .is("voided_at", null);
  q = input.accountId ? q.eq("account_id", input.accountId) : q.is("account_id", null).eq("kind_id", input.kindId || "00000000-0000-0000-0000-000000000000");
  if (cols.date_precision === "day" && cols.bill_date) {
    q = q.eq("bill_date", cols.bill_date);
  } else {
    const from = cols.bill_period ?? todayIso();
    const to = cols.date_precision === "month" ? addDays(from, 31) : cols.date_precision === "year" ? addDays(from, 366) : from;
    q = q.or(`and(bill_date.gte.${addDays(from, -3)},bill_date.lte.${addDays(to, 3)}),date_precision.eq.none`);
  }
  const { data } = await q.limit(5).returns<{ id: string; bill_date: string | null; bill_period: string | null; date_precision: string; amount: number | string; note: string | null }[]>();
  return (data ?? []).map((b) => ({ id: b.id, date: b.bill_date ?? b.bill_period ?? "", amount: Number(b.amount), note: b.note ?? "" }));
}
