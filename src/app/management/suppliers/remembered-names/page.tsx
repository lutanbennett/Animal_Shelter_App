import Link from "next/link";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { requirePermission } from "@/lib/permissions/require";
import { DeleteNameButton } from "./DeleteNameButton";

type PayeeRow = { id: string; name: string; source: string; created_at: string; is_processor: boolean; suppliers: { name: string } | null };

/**
 * Management → Suppliers → Remembered names (#lrnnm t5): what supplier_payees holds, the names a bill slip may carry for a supplier.
 * Laid out as tabs so resident and stock names can join later. Reading asks suppliers.directory at read (the select policy, 0573,
 * also admits other cards); Delete is drawn only at edit, the level the delete policy asks.
 */
export default async function RememberedNamesPage() {
  const { supabase, perms } = await requirePermission("suppliers.directory", "read");
  const { t } = await getT();
  const r = t.management.suppliers.remembered;
  const canDelete = can(perms, "suppliers.directory", "edit");
  const { data, error } = await supabase
    .from("supplier_payees")
    .select("id, name, source, created_at, is_processor, suppliers(name)")
    .order("created_at", { ascending: false })
    .returns<PayeeRow[]>();
  const rows = data ?? [];

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{r.title}</h1>
        <p className="text-sm text-muted">{r.subtitle}</p>
      </div>
      <nav aria-label={r.title} className="flex gap-2">
        <span aria-current="page" className="rounded-full border border-primary bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{r.tabSuppliers}</span>
        {canDelete && <Link href="/management/suppliers" className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted hover:text-foreground">{r.backToSuppliers}</Link>}
      </nav>
      {error && <p className="text-sm text-danger">{r.couldntLoad}: {error.message}</p>}
      {rows.length === 0 && !error ? (
        <p className="text-sm text-muted">{r.none}</p>
      ) : (
        <div className="overflow-x-auto rounded border border-border">
          <table className="w-full text-sm">
            <thead className="bg-surface text-left text-muted">
              <tr>
                <th className="p-2">{r.name}</th>
                <th className="p-2">{r.supplier}</th>
                <th className="p-2">{r.source}</th>
                <th className="p-2">{r.when}</th>
                {canDelete && <th className="p-2"><span className="sr-only">{r.delete}</span></th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-border">
                  <td className="p-2 text-foreground">{row.name}</td>
                  <td className="p-2">{row.is_processor ? r.processor : (row.suppliers?.name ?? "")}</td>
                  <td className="p-2">{row.source === "learned" ? r.sourceLearned : r.sourceTyped}</td>
                  <td className="p-2 whitespace-nowrap">{row.created_at.slice(0, 10)}</td>
                  {canDelete && <td className="p-2"><DeleteNameButton id={row.id} /></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
