import type { createClient } from "@/lib/supabase/server";
import { treeOrder } from "../bills/kind-tree.ts";
import { dbErrorText } from "@/lib/db-error-text";

/** One kind of bill as the supplier picker lists it, indented `depth` steps under the groups above it. */
export type SupplierKindOption = { id: string; label: string; depth: number };

type KindRow = { id: string; label: string; parent_id: string | null; archived_at: string | null };
type Client = Awaited<ReturnType<typeof createClient>>;

/**
 * The kinds the picker offers: live ones, plus any archived one a supplier already declares (`held`), so saving a row cannot
 * silently drop it. Empty when the login cannot read bill_kinds (its policy does not ask suppliers.directory, 0305), and the
 * picker is then not drawn.
 */
export async function loadSupplierKindOptions(supabase: Client, held: Set<string> = new Set()): Promise<SupplierKindOption[]> {
  const { data, error } = await supabase.from("bill_kinds").select("id, label, parent_id, archived_at").order("sort").returns<KindRow[]>();
  if (error) throw new Error(`Could not load the kinds of bill: ${error.message}`);
  const rows = (data ?? []).filter((k) => !k.archived_at || held.has(k.id));
  return treeOrder(rows.map((k) => ({ id: k.id, label: k.label, parentId: k.parent_id }))).map((k) => ({ id: k.id, label: k.label, depth: k.depth }));
}

/**
 * Makes a supplier's declared kinds exactly `kindIds`, adding and removing only the difference (supplier_kinds has no update).
 * The caller has asked suppliers.directory at edit, what the table's insert and delete policies ask. Returns an error message.
 */
export async function setSupplierKinds(supabase: Client, supplierId: string, kindIds: string[]): Promise<string | null> {
  const { data, error } = await supabase.from("supplier_kinds").select("kind_id").eq("supplier_id", supplierId).returns<{ kind_id: string }[]>();
  if (error) return await dbErrorText("suppliers.kinds", error);
  const held = new Set((data ?? []).map((r) => r.kind_id));
  const wanted = new Set(kindIds);
  const add = [...wanted].filter((id) => !held.has(id));
  const remove = [...held].filter((id) => !wanted.has(id));
  if (add.length) {
    const { error: addError } = await supabase.from("supplier_kinds").insert(add.map((kind_id) => ({ supplier_id: supplierId, kind_id })));
    if (addError) return await dbErrorText("suppliers.kinds", addError);
  }
  if (remove.length) {
    const { error: removeError } = await supabase.from("supplier_kinds").delete().eq("supplier_id", supplierId).in("kind_id", remove);
    if (removeError) return await dbErrorText("suppliers.kinds", removeError);
  }
  return null;
}
