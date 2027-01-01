import Link from "@/components/Link";
import { BookText } from "lucide-react";
import { getT } from "@/lib/i18n/get-t";
import { ActionLink } from "@/components/ActionLink";
import { ACTION_ICONS } from "@/components/hub-icons";
import { can } from "@/lib/permissions/can";
import { requirePermission } from "@/lib/permissions/require";
import { SUPPLIER_COLUMNS, type Supplier } from "@/lib/suppliers/suppliers";
import type { SearchableBranch } from "@/lib/suppliers/filter";
import { loadSupplierKindOptions } from "@/lib/suppliers/kinds";
import { kindsBySupplier } from "@/lib/bills/account-kinds";
import { SuppliersTable, type SupplierRow } from "./SuppliersTable";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * Management → Suppliers (0338): the businesses the shelter buys from, read from `suppliers`, not `contacts`. Modelled on
 * Management → Contacts. Archived suppliers are hidden unless ?archived=1, the same link toggle.
 */
export default async function SuppliersAdminPage(props: PageProps<"/management/suppliers">) {
  const { supabase, perms } = await requirePermission("suppliers.directory", "edit");
  const { t } = await getT();
  const a = t.contacts.archive;
  const s = t.management.suppliers;
  const searchParams = await props.searchParams;
  const showArchived = searchParams.archived === "1";

  let suppliersQuery = supabase.from("suppliers").select(`${SUPPLIER_COLUMNS}, delivery_method, email_domains, is_vet, is_favourite`).order("name");
  if (!showArchived) suppliersQuery = suppliersQuery.is("archived_at", null);

  const [suppliersResult, archivedResult, friendsResult, declaredResult, branchesResult] = await Promise.all([
    suppliersQuery.returns<(Supplier & { delivery_method: string; email_domains: string[]; is_vet: boolean; is_favourite: boolean })[]>(),
    // Counted in both modes: hidden, it is what the toggle would reveal.
    supabase.from("suppliers").select("id", { count: "exact", head: true }).not("archived_at", "is", null),
    // Friends reads need friends.manage or friends.view (0155); a login with neither simply sees no badge.
    supabase.from("shelter_friends").select("supplier_id, published").not("supplier_id", "is", null).returns<{ supplier_id: string; published: boolean }[]>(),
    supabase.from("supplier_kinds").select("supplier_id, kind_id").returns<{ supplier_id: string; kind_id: string }[]>(),
    // Live branches only, for the search (#sfind): a branch is found by its suburb.
    supabase.from("supplier_locations").select("supplier_id, name, branch_code, suburb, address").is("archived_at", null).order("name").returns<(SearchableBranch & { supplier_id: string })[]>(),
  ]);
  const archivedCount = archivedResult.count ?? 0;
  const friends = new Map((friendsResult.data ?? []).map((row) => [row.supplier_id, row.published]));
  // A failed read must not look like "nothing declared": saving a row would then add to what it could not see.
  if (declaredResult.error) throw new Error(declaredResult.error.message);
  const declared = kindsBySupplier(declaredResult.data ?? []);
  const kinds = await loadSupplierKindOptions(supabase, new Set((declaredResult.data ?? []).map((row) => row.kind_id)));
  // A failed read would make the search quietly miss every branch.
  if (branchesResult.error) throw new Error(branchesResult.error.message);
  const branches = new Map<string, SearchableBranch[]>();
  for (const b of branchesResult.data ?? []) branches.set(b.supplier_id, [...(branches.get(b.supplier_id) ?? []), b]);
  const suppliers: SupplierRow[] = (suppliersResult.data ?? []).map((supplier) => ({
    ...supplier,
    kind_ids: declared.get(supplier.id) ?? [],
    branches: branches.get(supplier.id) ?? [],
    friend_published: friends.get(supplier.id) ?? null,
  }));
  const canEdit = can(perms, "suppliers.directory", "edit");
  const canOpenClinics = can(perms, "clinics.list", "read");

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">{s.title}</h1>
          <p className="text-sm text-muted">{s.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ActionLink href="/management/suppliers/remembered-names" label={s.remembered.link} icon={BookText} iconOnlyOnMobile={false} />
          {canEdit && (
            <ActionLink href="/management/suppliers/new" label={s.newButton} icon={ACTION_ICONS.add} variant="primary" iconOnlyOnMobile={false} />
          )}
          {can(perms, "friends.manage") && (
            <ActionLink href="/management/shelter-friends/new?type=Supplier" label={t.shelterFriends.wizard.addButton} icon={ACTION_ICONS.add} iconOnlyOnMobile={false} />
          )}
        </div>
      </div>

      {suppliersResult.error && (
        <p className="text-sm text-danger">
          {s.couldntLoad}: {await dbErrorText("management.suppliers", suppliersResult.error)}
        </p>
      )}
      {typeof searchParams.added === "string" && searchParams.added && (
        <p role="status" className="text-sm text-success">
          {s.added(searchParams.added)}
        </p>
      )}
      {searchParams.kindsFailed === "1" && <p role="alert" className="text-sm text-danger">{s.kinds.notSaved}</p>}
      <div className="flex flex-col gap-2">
        {archivedCount > 0 && (
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
            {showArchived ? a.archivedIncluded(archivedCount) : a.archivedHidden(archivedCount)}
            {/* A link, not a checkbox: flipping it changes the list straight away. */}
            <Link
              href={showArchived ? "/management/suppliers" : "/management/suppliers?archived=1"}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                showArchived ? "border-primary bg-primary/10 text-primary" : "border-border bg-surface text-muted hover:text-foreground"
              }`}
            >
              {showArchived ? a.hideArchived : a.showArchived}
            </Link>
          </p>
        )}
        <SuppliersTable canOpenClinics={canOpenClinics} suppliers={suppliers} canEdit={canEdit} kinds={kinds} />
      </div>
    </main>
  );
}
