"use server";

import { refresh, revalidatePath } from "next/cache";
import { labelValuesFromForm, readCurrentLabels, withLabelValues, type Labels, type LabelValues } from "@/lib/i18n/labels";
import { runWriteAction, type ActionResult, type WriteMessages } from "@/lib/action-result";
import { writeRequestIdFrom } from "@/lib/write-requests";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { loadPermissions } from "@/lib/permissions/load";
import { can } from "@/lib/permissions/can";
import { dbErrorText } from "@/lib/db-error-text";

// Settings → Diets, the recipe half (0239): a diet is a recipe of ingredients
// (diet_types). Ingredients, stock and prices stay in ./actions.ts and
// /management/diets. Admin only, as the rest of the page.

const refuse = (error: string) => ({ ok: false as const, error });

/** The words runWriteAction() needs; the same three for every write here. */
const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

export type RecipeFormState = ActionResult<{ success: string; id: string }> | undefined;

export type RecipeFields = { name: string; nameLabels: LabelValues; notes: string };
export type RecipeLineFields = {
  ingredientId: string;
  /** "" = the ingredient's own unit. */
  servingUnit: string;
  /** The amount in ONE serving (0250). */
  qty: string;
};

export type ServingsFields = { small: string; medium: string; large: string };

function optional(value: FormDataEntryValue | string | null | undefined) {
  const trimmed = typeof value === "string" ? value.trim() : "";
  return trimmed ? trimmed : null;
}

async function refusal() {
  if (can(await loadPermissions(), "diets.settings")) return null;
  const { t } = await getT();
  return refuse(t.admin.security.errors.adminAccessRequired);
}

function revalidateRecipePages() {
  revalidatePath("/admin/diets", "layout");
  revalidatePath("/management/diets");
  revalidatePath("/management/purchasing");
  revalidatePath("/management/cashflow");
  revalidatePath("/management/stock-usage");
  revalidatePath("/diets/new");
  revalidatePath("/residents", "layout");
  revalidatePath("/enclosures", "layout");
  refresh();
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** How many diet records name this diet, through diet_usage() (0340): this card counts them, it does not read them. */
async function residentRecordCount(supabase: Supabase, dietId: string) {
  const { data, error } = await supabase.rpc("diet_usage");
  const rows = (data ?? []) as { diet_id: string; records: number }[];
  return { count: Number(rows.find((row) => row.diet_id === dietId)?.records ?? 0), error };
}

export async function createRecipe(_state: RecipeFormState, formData: FormData): Promise<RecipeFormState> {
  const { t } = await getT();
  const supabase = await createClient();
  const e = t.admin.diets.recipes.errors;
  return runWriteAction("diets.createRecipe", write(t), { id: writeRequestIdFrom(formData), action: "diets.createRecipe", db: supabase }, async () => {
    const refused = await refusal();
    if (refused) return refused;
    const name = optional(formData.get("name"));
    if (!name) return refuse(e.nameRequired);
    const { data, error } = await supabase
      .from("diets")
      .insert({
        name,
        labels: withLabelValues(null, "name", labelValuesFromForm(formData, "name")),
        notes: optional(formData.get("notes")),
      })
      .select("id")
      .single<{ id: string }>();
    if (error) return refuse(error.code === "23505" ? e.nameTaken : await dbErrorText("admin.diets.recipe-actions", error));
    revalidateRecipePages();
    return { ok: true, success: t.admin.diets.recipes.created(name), id: data.id };
  });
}

export async function updateRecipe(id: string, fields: RecipeFields, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  const e = t.admin.diets.recipes.errors;
  return runWriteAction("diets.updateRecipe", write(t), { id: requestId, action: "diets.updateRecipe", db: supabase }, async () => {
    const refused = await refusal();
    if (refused) return refused;
    const name = optional(fields.name);
    if (!name) return refuse(e.nameRequired);
    // Merge the Thai key into labels so other languages' keys survive (0506's trigger copies it to _th).
    const cur = await readCurrentLabels(supabase.from("diets").select("labels").eq("id", id).maybeSingle<{ labels: Labels }>());

    if (cur.error) return refuse(await dbErrorText("admin.diets.recipe", cur.error));
    const { error } = await supabase
      .from("diets")
      .update({ name, labels: withLabelValues(cur?.labels, "name", fields.nameLabels), notes: optional(fields.notes) })
      .eq("id", id);
    if (error) return refuse(error.code === "23505" ? e.nameTaken : await dbErrorText("admin.diets.recipe-actions", error));
    revalidateRecipePages();
    return { ok: true };
  });
}

/**
 * Moves the Standard flag. The partial unique index is checked row by row, so
 * the old flag is cleared first; if the second statement fails the shelter is
 * left with no standard, which the page says out loud, never with two.
 */
export async function setStandardRecipe(id: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("diets.setStandardRecipe", write(t), { id: requestId, action: "diets.setStandardRecipe", db: supabase }, async () => {
    const refused = await refusal();
    if (refused) return refused;
    const cleared = await supabase.from("diets").update({ is_standard: false }).eq("is_standard", true);
    if (cleared.error) return refuse(await dbErrorText("admin.diets.recipe-actions", cleared.error));
    const { error } = await supabase.from("diets").update({ is_standard: true }).eq("id", id);
    if (error) return refuse(await dbErrorText("admin.diets.recipe-actions", error));
    revalidateRecipePages();
    return { ok: true };
  });
}

export async function deleteRecipe(id: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("diets.deleteRecipe", write(t), { id: requestId, action: "diets.deleteRecipe", db: supabase }, async () => {
    const refused = await refusal();
    if (refused) return refused;
    const { count, error: countError } = await residentRecordCount(supabase, id);
    if (countError) return refuse(await dbErrorText("admin.diets.recipe-actions", countError));
    if (count > 0) return refuse(t.admin.diets.recipes.errors.inUse(count));
    const { error } = await supabase.from("diets").delete().eq("id", id);
    if (error) return refuse(await dbErrorText("admin.diets.recipe-actions", error));
    revalidateRecipePages();
    return { ok: true };
  });
}

/** Adds the ingredient to the recipe or changes its amount per serving (one line per ingredient). */
export async function saveRecipeLine(dietId: string, fields: RecipeLineFields, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  const e = t.admin.diets.recipes.errors;
  return runWriteAction("diets.saveRecipeLine", write(t), { id: requestId, action: "diets.saveRecipeLine", db: supabase }, async () => {
    const refused = await refusal();
    if (refused) return refused;
    if (!fields.ingredientId) return refuse(e.pickIngredient);
    const qty = Number(optional(fields.qty) ?? "");
    if (!Number.isFinite(qty) || qty <= 0) return refuse(e.amountsInvalid);
    // A serving unit with no conversion is refused by a trigger (0239).
    const { error } = await supabase.from("diet_ingredients").upsert(
      {
        diet_id: dietId,
        diet_type_id: fields.ingredientId,
        serving_unit: optional(fields.servingUnit),
        qty_per_serving: qty,
      },
      { onConflict: "diet_id,diet_type_id" },
    );
    if (error) return refuse(await dbErrorText("admin.diets.recipe-actions", error));
    revalidateRecipePages();
    return { ok: true };
  });
}

/** Sets how many servings a small, medium and large dog gets in a day. */
export async function saveServings(dietId: string, fields: ServingsFields, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  const e = t.admin.diets.recipes.errors;
  return runWriteAction("diets.saveServings", write(t), { id: requestId, action: "diets.saveServings", db: supabase }, async () => {
    const refused = await refusal();
    if (refused) return refused;
    const [small, medium, large] = [fields.small, fields.medium, fields.large].map((v) => Number(optional(v) ?? ""));
    if ([small, medium, large].some((q) => !Number.isFinite(q) || q <= 0)) return refuse(e.servingsInvalid);
    // Amounts live in qty_per_serving, so changing the servings changes no ingredient line.
    const { error } = await supabase
      .from("diets")
      .update({ servings_small: small, servings_medium: medium, servings_large: large })
      .eq("id", dietId);
    if (error) return refuse(await dbErrorText("admin.diets.recipe-actions", error));
    revalidateRecipePages();
    return { ok: true };
  });
}

export async function removeRecipeLine(dietId: string, ingredientId: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("diets.removeRecipeLine", write(t), { id: requestId, action: "diets.removeRecipeLine", db: supabase }, async () => {
    const refused = await refusal();
    if (refused) return refused;
    const lines = await supabase
      .from("diet_ingredients")
      .select("diet_type_id", { count: "exact", head: true })
      .eq("diet_id", dietId);
    if (lines.error) return refuse(await dbErrorText("admin.diets.recipe-actions", lines.error));
    if ((lines.count ?? 0) <= 1) {
      const { count } = await residentRecordCount(supabase, dietId);
      if (count > 0) return refuse(t.admin.diets.recipes.errors.lastLineInUse);
    }
    const { error } = await supabase
      .from("diet_ingredients")
      .delete()
      .eq("diet_id", dietId)
      .eq("diet_type_id", ingredientId);
    if (error) return refuse(await dbErrorText("admin.diets.recipe-actions", error));
    revalidateRecipePages();
    return { ok: true };
  });
}
