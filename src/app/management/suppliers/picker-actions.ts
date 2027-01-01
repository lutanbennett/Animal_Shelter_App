"use server";

// write-requests: read-only -- the supplier picker's grouping (#spfav): three selects on suppliers, supplier_kinds and bill_kinds and nothing else, so a replay changes nothing

import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { treeOrder } from "@/lib/bills/kind-tree";
import { allRows } from "@/lib/bills/export";
import { dbErrorText } from "@/lib/db-error-text";
import type { PickerType } from "@/lib/suppliers/picker-groups";

export type SupplierPickerData =
  | { ok: true; suppliers: { id: string; name: string }[]; favourites: string[]; types: PickerType[]; typeIds: Record<string, string[]> }
  | { ok: false; error: string };

/**
 * What the supplier picker (#spfav) groups by: the shelter's favourites and each supplier's types. Read as the signed-in login,
 * so row security decides; a login that cannot read the kinds of bill gets none, and every supplier lists under Other.
 */
export async function loadSupplierPickerData(): Promise<SupplierPickerData> {
  const supabase = await createClient();
  const { locale } = await getT();
  try {
    const [suppliers, declared, kinds] = await Promise.all([
      allRows<{ id: string; name: string; is_favourite: boolean }>((from, to) => supabase.from("suppliers").select("id, name, is_favourite").order("name").order("id").range(from, to)),
      allRows<{ supplier_id: string; kind_id: string }>((from, to) => supabase.from("supplier_kinds").select("supplier_id, kind_id").order("supplier_id").order("kind_id").range(from, to)),
      supabase.from("bill_kinds").select("id, label, labels, parent_id").order("sort").returns<{ id: string; label: string; labels: Labels; parent_id: string | null }[]>(),
    ]);
    const rows = (kinds.data ?? []).map((k) => ({ id: k.id, parentId: k.parent_id, label: labelOr(k.labels, "label", locale, k.label) }));
    const labelById = new Map(rows.map((r) => [r.id, r.label]));
    const types = treeOrder(rows).map((k) => {
      const parent = k.parentId ? labelById.get(k.parentId) : undefined;
      return { id: k.id, label: parent ? `${parent} › ${k.label}` : k.label };
    });
    const typeIds: Record<string, string[]> = {};
    for (const d of declared) (typeIds[d.supplier_id] ??= []).push(d.kind_id);
    return { ok: true, suppliers: suppliers.map(({ id, name }) => ({ id, name })), favourites: suppliers.filter((s) => s.is_favourite).map((s) => s.id), types, typeIds };
  } catch (e) {
    return { ok: false, error: await dbErrorText("suppliers.picker", e) };
  }
}
