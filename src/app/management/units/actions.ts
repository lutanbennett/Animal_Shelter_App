"use server";

import { refresh, revalidatePath } from "next/cache";
import { runWriteAction, type ActionResult, type WriteMessages } from "@/lib/action-result";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { withLabelValues, type LabelValues, type Labels } from "@/lib/i18n/labels";
import { dietUnitLabel, doseUnitLabel } from "@/lib/i18n/enum-labels";
import { costPerBaseUnit, defaultUnit, parseConversion, type ItemKind } from "@/lib/units";
import { loadConversions } from "@/lib/units-server";
import { can } from "@/lib/permissions/can";
import { canEditItemSettings } from "@/lib/permissions/item-settings";
import { loadPermissions } from "@/lib/permissions/load";
import { dbErrorText } from "@/lib/db-error-text";

const refuse = (error: string) => ({ ok: false as const, error });

/**
 * Who may change an item's ways of measuring: what that item's own Settings page asks. A medicine still asks the two cells
 * canEditItemSettings reads; an ingredient asks diets.settings, the one Settings → Diets card (0340, #d3cw7), whose policies on
 * item_unit_conversions cover an ingredient's rows only.
 */
function mayEditMeasures(perms: Awaited<ReturnType<typeof loadPermissions>>, kind: ItemKind): boolean {
  return kind === "diet" ? can(perms, "diets.settings") : canEditItemSettings(perms, kind);
}

/** The words runWriteAction() needs; the same three for every write here. */
const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

export type ConversionFields = {
  unit: string;
  /** Optional (0166): empty means Thai readers see the English. */
  unitLabels: LabelValues;
  /** Base units in one of this unit, as typed. */
  factor: string;
  note: string;
  isPurchase: boolean;
  /** The one size usually bought (0199). Implies isPurchase; the database moves the flag off the others. */
  isDefaultPurchase: boolean;
  isCount: boolean;
};

function revalidateUnitPages() {
  revalidatePath("/admin/medications");
  revalidatePath("/admin/diets");
  revalidatePath("/management/medications");
  revalidatePath("/management/diets");
  revalidatePath("/deliveries");
  revalidatePath("/stocktake");
  refresh();
}

function table(kind: ItemKind) {
  return kind === "medication"
    ? ({ items: "medication", unitColumn: "dose_unit", idColumn: "medication_id", itemKind: "medication" } as const)
    : ({ items: "diet_types", unitColumn: "unit", idColumn: "diet_type_id", itemKind: "diet_type" } as const);
}

/** The item's base unit, as stored and as the reader sees it. */
async function baseUnitOf(kind: ItemKind, itemId: string) {
  const supabase = await createClient();
  const { t } = await getT();
  const tb = table(kind);
  const { data } = await supabase
    .from(tb.items)
    .select(`unit:${tb.unitColumn}`)
    .eq("id", itemId)
    .maybeSingle<{ unit: string }>();
  if (!data) return null;
  const label = kind === "medication" ? doseUnitLabel(t, data.unit) : dietUnitLabel(t, data.unit);
  return { stored: data.unit, label };
}

/**
 * Adds or edits one conversion. Editing a factor is the intended way to
 * correct one, and is safe: deliveries and counts already saved carry their
 * own copy of the factor (stock_*.entered, 0118), so nothing recorded moves.
 *
 * Count is one-per-item (partial unique index checked row by row), so the
 * flag is cleared on the others first. Bought in is many-per-item (0199);
 * the database triggers keep exactly one of them the default.
 */
export async function saveConversion(
  kind: ItemKind,
  itemId: string,
  id: string | null,
  fields: ConversionFields,
  requestId: string,
): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.units.errors;
  const supabase = await createClient();
  return runWriteAction("units.saveConversion", write(t), { id: requestId, action: "units.saveConversion", db: supabase }, async () => {
    if (kind !== "medication" && kind !== "diet") return refuse(e.failed);
    // Settings → Medications / Diets since the split of 2026-10-08: Admin only (item-settings.ts).
    if (!mayEditMeasures(await loadPermissions(), kind)) return refuse(e.notAuthorized);

    const base = await baseUnitOf(kind, itemId);
    if (!base) return refuse(e.gone);

    const existing = await loadConversions(supabase, kind, [itemId]);
    if (existing.error) return refuse(`${e.failed}: ${existing.error}`);
    const others = existing.data[itemId] ?? [];

    const parsed = parseConversion(fields, [base.stored, base.label], others, id);
    if (!parsed.ok) return refuse(parsed.reason === "sameAsBase" ? e.sameAsBase(base.label) : e[parsed.reason]);

    const tb = table(kind);
    for (const [flag, column] of [
      [fields.isCount, "is_count_unit"],
    ] as const) {
      if (!flag) continue;
      let clear = supabase.from("item_unit_conversions").update({ [column]: false }).eq(tb.idColumn, itemId).eq(column, true);
      if (id) clear = clear.neq("id", id);
      const { error } = await clear;
      if (error) return refuse(`${e.failed}: ${await dbErrorText("management.units", error)}`);
    }

    // Merge the Thai into the row's own labels so any other language already there survives.
    let currentLabels: Labels = null;
    if (id) {
      const cur = await supabase.from("item_unit_conversions").select("labels").eq("id", id).maybeSingle<{ labels: Labels }>();
      if (cur.error) return refuse(`${e.failed}: ${await dbErrorText("management.units", cur.error)}`);
      currentLabels = cur.data?.labels;
    }
    const row = {
      unit: parsed.unit,
      labels: withLabelValues(currentLabels, "unit", fields.unitLabels),
      base_units_per: parsed.basePer,
      is_purchase_unit: fields.isPurchase || fields.isDefaultPurchase,
      is_default_purchase: fields.isDefaultPurchase,
      is_count_unit: fields.isCount,
      note: parsed.note,
    };
    const { error } = id
      ? await supabase.from("item_unit_conversions").update(row).eq("id", id).eq(tb.idColumn, itemId)
      : await supabase.from("item_unit_conversions").insert({ ...row, item_kind: tb.itemKind, [tb.idColumn]: itemId });
    if (error) return refuse(`${e.failed}: ${await dbErrorText("management.units", error)}`);

    revalidateUnitPages();
    return { ok: true };
  });
}

/** Safe for history for the same reason editing is: past rows keep their own copy of the factor. */
export async function deleteConversion(kind: ItemKind, id: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.units.errors;
  const supabase = await createClient();
  return runWriteAction("units.deleteConversion", write(t), { id: requestId, action: "units.deleteConversion", db: supabase }, async () => {
    if (kind !== "medication" && kind !== "diet") return refuse(e.failed);
    if (!mayEditMeasures(await loadPermissions(), kind)) return refuse(e.notAuthorized);
    // Only a conversion of this kind: the check above was for this kind.
    const { error, count } = await supabase
      .from("item_unit_conversions")
      .delete({ count: "exact" })
      .eq("id", id)
      .eq("item_kind", table(kind).itemKind);
    if (error) return refuse(`${e.failed}: ${await dbErrorText("management.units", error)}`);
    if (!count) return refuse(e.gone);
    revalidateUnitPages();
    return { ok: true };
  });
}

/**
 * "850 baht a bag": stores price ÷ base_units_per as the item's existing
 * cost per base unit (cost_per_unit), which the forecasts and Cashflow
 * already multiply by. No new column; the purchase-unit price is derived
 * again from the cost and the current factor when shown.
 */
export async function setPricePerPurchaseUnit(
  kind: ItemKind,
  itemId: string,
  price: string,
  requestId: string,
): Promise<ActionResult<{ costPerBase: number }>> {
  const { t } = await getT();
  const e = t.units.errors;
  const supabase = await createClient();
  return runWriteAction("units.setPricePerPurchaseUnit", write(t), { id: requestId, action: "units.setPricePerPurchaseUnit", db: supabase }, async () => {
    if (kind !== "medication" && kind !== "diet") return refuse(e.failed);
    // A price is the stock half's (Management), as the cost per unit is.
    if (!can(await loadPermissions(), kind === "medication" ? "stock.medications" : "stock.diets")) {
      return refuse(t.management.errors.managementAccessRequired);
    }
    const typed = price.trim();
    const amount = Number(typed);
    if (!typed || !Number.isFinite(amount)) return refuse(e.priceInvalid);

    const conversions = await loadConversions(supabase, kind, [itemId]);
    if (conversions.error) return refuse(`${e.failed}: ${conversions.error}`);
    const purchase = defaultUnit(conversions.data[itemId] ?? [], "purchase");
    if (!purchase) return refuse(e.noPurchaseUnit);

    const cost = costPerBaseUnit(amount, purchase.basePer);
    if (!cost.ok) return refuse(e[cost.reason]);

    const tb = table(kind);
    const { error } = await supabase.from(tb.items).update({ cost_per_unit: cost.value }).eq("id", itemId);
    if (error) return refuse(`${e.failed}: ${await dbErrorText("management.units", error)}`);
    revalidateUnitPages();
    return { ok: true, costPerBase: cost.value };
  });
}
