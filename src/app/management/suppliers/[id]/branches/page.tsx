import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { getT } from "@/lib/i18n/get-t";
import { requirePermission } from "@/lib/permissions/require";
import { LOCATION_COLUMNS, type SupplierLocation } from "@/lib/suppliers/locations";
import { BranchesManager } from "./BranchesManager";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * Management → Suppliers → Branches (0510): the shops or sites of one supplier. Opens for suppliers.directory at edit, the
 * activity the table's write policies ask, and every control asks the same one.
 */
export default async function BranchesPage(props: PageProps<"/management/suppliers/[id]/branches">) {
  const { id } = await props.params;
  const searchParams = await props.searchParams;
  const showArchived = searchParams.archived === "1";
  const { supabase } = await requirePermission("suppliers.directory", "edit");
  const { t } = await getT();
  const b = t.management.suppliers.branches;

  const [supplier, locations, suburbRows] = await Promise.all([
    supabase.from("suppliers").select("id, name, address, map_url, phone").eq("id", id).limit(1).returns<{ id: string; name: string; address: string | null; map_url: string | null; phone: string | null }[]>(),
    supabase.from("supplier_locations").select(LOCATION_COLUMNS).eq("supplier_id", id).order("name").returns<SupplierLocation[]>(),
    supabase.from("supplier_locations").select("suburb").not("suburb", "is", null).returns<{ suburb: string }[]>(),
  ]);
  const s = supplier.data?.[0];
  if (!s) notFound();
  // The suggestion list grows as suburbs are entered: the distinct values already on this shelter's branches.
  const suburbs = [...new Set((suburbRows.data ?? []).map((r) => r.suburb.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const all = locations.data ?? [];
  const rows = showArchived ? all : all.filter((l) => !l.archived_at);
  const archivedCount = all.length - all.filter((l) => !l.archived_at).length;

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{b.title(s.name)}</h1>
        <p className="max-w-3xl text-sm text-muted">{b.subtitle}</p>
        <Link href="/management/suppliers" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
          {b.back}
        </Link>
      </div>
      {locations.error && <p className="text-sm text-danger">{await dbErrorText("management.suppliers.id.branches", locations.error)}</p>}
      {archivedCount > 0 && (
        <Link
          href={showArchived ? `/management/suppliers/${id}/branches` : `/management/suppliers/${id}/branches?archived=1`}
          className="w-fit rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted hover:text-foreground"
        >
          {showArchived ? b.hideArchived : `${b.showArchived} (${archivedCount})`}
        </Link>
      )}
      <BranchesManager supplierId={id} supplier={{ address: s.address, mapUrl: s.map_url, phone: s.phone }} rows={rows} suburbs={suburbs} />
    </main>
  );
}
