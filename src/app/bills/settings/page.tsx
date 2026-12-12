import Link from "next/link";
import { getT } from "@/lib/i18n/get-t";
import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import { branchLabel } from "@/lib/suppliers/locations";
import { BillsSettings, type BranchOption, type SuburbSpend, type AccountRow, type KindRow, type PremisesRow } from "./BillsSettings";

/**
 * Bills settings: the places bills are paid for, the accounts at suppliers, and the kinds an invoice can be for
 * (premises, bill_accounts, bill_kinds; 0305). Opens for bills.sites, the activity the three tables' write policies ask,
 * and every control on it asks that same activity. Nothing is seeded: the shelter types its own places in.
 * docs/decisions/2026-11-03-bills-interface-half.md
 */
export default async function BillsSettingsPage() {
  const { supabase, perms } = await requirePermission("bills.sites");
  const { t } = await getT();
  const s = t.bills.settings;

  const [premises, accounts, kinds, branches] = await Promise.all([
    supabase
      .from("premises")
      .select("id, name, note, archived_at")
      .order("name")
      .returns<{ id: string; name: string; note: string | null; archived_at: string | null }[]>(),
    supabase
      .from("bill_accounts")
      .select("id, supplier, account_ref, note, premises_id, kind_id, archived_at, supplier_location_id")
      .order("supplier")
      .returns<{ id: string; supplier: string; account_ref: string | null; note: string | null; premises_id: string | null; kind_id: string | null; archived_at: string | null; supplier_location_id: string | null }[]>(),
    supabase
      .from("bill_kinds")
      .select("id, key, label, parent_id, sort, archived_at")
      .neq("key", "unallocated")
      .order("sort")
      .returns<{ id: string; key: string; label: string; parent_id: string | null; sort: number; archived_at: string | null }[]>(),
    supabase
      .from("supplier_locations")
      .select("id, name, branch_code, suburb, archived_at, supplier:suppliers(name)")
      .order("name")
      .returns<{ id: string; name: string; branch_code: string | null; suburb: string | null; archived_at: string | null; supplier: { name: string } | null }[]>(),
  ]);
  const loadError = premises.error ?? accounts.error ?? kinds.error ?? branches.error;
  const branchRows: BranchOption[] = (branches.data ?? []).filter((x) => x.supplier).map((x) => ({ id: x.id, label: branchLabel(x.supplier!.name, x.name, x.branch_code, x.suburb), supplierName: x.supplier!.name, name: x.name, branchCode: x.branch_code, suburb: x.suburb?.trim() || null, archived: x.archived_at != null })).sort((p, q) => p.label.localeCompare(q.label));

  // What we buy in a suburb: bills filed on accounts matched to a branch there. Each source is read only if the login holds the
  // activity that table's own policy asks (utility_bills: bills.utilities, general_bills: bills.general), so a login without
  // one sees the other's figures, never a silent zero. Voided bills are left out, as the expense report does.
  const readsUtilities = can(perms, "bills.utilities");
  const readsGeneral = can(perms, "bills.general");
  const accountBranch = new Map((accounts.data ?? []).filter((a) => a.supplier_location_id).map((a) => [a.id, a.supplier_location_id!]));
  const ids = [...accountBranch.keys()];
  const [utilBills, generalBills] = await Promise.all([
    readsUtilities && ids.length ? supabase.from("utility_bills").select("account_id, amount").in("account_id", ids).is("voided_at", null).returns<{ account_id: string; amount: number }[]>() : null,
    readsGeneral && ids.length ? supabase.from("general_bills").select("account_id, amount").in("account_id", ids).is("voided_at", null).returns<{ account_id: string; amount: number }[]>() : null,
  ]);
  const spendByBranch = new Map<string, { count: number; total: number }>();
  for (const b of [...(utilBills?.data ?? []), ...(generalBills?.data ?? [])]) {
    const loc = accountBranch.get(b.account_id);
    if (!loc) continue;
    const cur = spendByBranch.get(loc) ?? { count: 0, total: 0 };
    spendByBranch.set(loc, { count: cur.count + 1, total: cur.total + Number(b.amount) });
  }
  const suburbSpend: SuburbSpend[] = branchRows.filter((b) => b.suburb).map((b) => ({ id: b.id, suburb: b.suburb!, label: b.label, count: spendByBranch.get(b.id)?.count ?? 0, total: spendByBranch.get(b.id)?.total ?? 0 }));
  const spendSources = { utilities: readsUtilities, general: readsGeneral };

  const premisesRows: PremisesRow[] = (premises.data ?? []).map((p) => ({ id: p.id, name: p.name, note: p.note ?? "", archived: p.archived_at != null }));
  const kindRows: KindRow[] = (kinds.data ?? []).map((k) => ({ id: k.id, key: k.key, label: k.label, parentId: k.parent_id, sort: k.sort, archived: k.archived_at != null }));
  const accountRows: AccountRow[] = (accounts.data ?? []).map((a) => ({
    id: a.id,
    supplier: a.supplier,
    supplierLocationId: a.supplier_location_id ?? "",
    accountRef: a.account_ref ?? "",
    note: a.note ?? "",
    premisesId: a.premises_id ?? "",
    kindId: a.kind_id ?? "",
    archived: a.archived_at != null,
  }));

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{s.title}</h1>
        <p className="max-w-3xl text-sm text-muted">{s.subtitle}</p>
        <Link href="/bills" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
          {s.backToBills}
        </Link>
      </div>
      {loadError && <p className="text-sm text-danger">{loadError.message}</p>}
      <BillsSettings premises={premisesRows} accounts={accountRows} kinds={kindRows} branches={branchRows} suburbSpend={suburbSpend} spendSources={spendSources} />
    </main>
  );
}
