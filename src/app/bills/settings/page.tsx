import Link from "@/components/Link";
import { getT } from "@/lib/i18n/get-t";
import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import { branchLabel } from "@/lib/suppliers/locations";
import { BillsSettings, type BranchOption, type SuburbSpend, type AccountRow, type KindRow, type PremisesRow } from "./BillsSettings";
import { dbErrorText } from "@/lib/db-error-text";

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
      .select("id, key, vat_rule, label, parent_id, sort, archived_at")
      .neq("key", "unallocated")
      .order("sort")
      .returns<{ id: string; vat_rule: string; key: string; label: string; parent_id: string | null; sort: number; archived_at: string | null }[]>(),
    supabase
      .from("supplier_locations")
      .select("id, name, branch_code, suburb, archived_at, supplier:suppliers(name)")
      .order("name")
      .returns<{ id: string; name: string; branch_code: string | null; suburb: string | null; archived_at: string | null; supplier: { name: string } | null }[]>(),
  ]);
  const loadError = premises.error ?? accounts.error ?? kinds.error ?? branches.error;
  const branchRows: BranchOption[] = (branches.data ?? []).filter((x) => x.supplier).map((x) => ({ id: x.id, label: branchLabel(x.supplier!.name, x.name, x.branch_code, x.suburb), supplierName: x.supplier!.name, name: x.name, branchCode: x.branch_code, suburb: x.suburb?.trim() || null, archived: x.archived_at != null })).sort((p, q) => p.label.localeCompare(q.label));

  // What we buy in a suburb: bill lines on accounts matched to a branch there, voided bills left out. Read only with
  // bills.all, the activity the bills policies ask, so a login without it is told rather than shown a zero.
  const readsBills = can(perms, "bills.all");
  const accountBranch = new Map((accounts.data ?? []).filter((a) => a.supplier_location_id).map((a) => [a.id, a.supplier_location_id!]));
  const ids = [...accountBranch.keys()];
  const lines = readsBills && ids.length
    ? await supabase.from("bill_lines").select("account_id, amount, bills!bill_lines_bill_fkey!inner(voided_at)").in("account_id", ids).is("bills.voided_at", null).returns<{ account_id: string; amount: number | null }[]>()
    : null;
  const spendByBranch = new Map<string, { count: number; total: number }>();
  for (const l of lines?.data ?? []) {
    const loc = accountBranch.get(l.account_id);
    if (!loc) continue;
    const cur = spendByBranch.get(loc) ?? { count: 0, total: 0 };
    spendByBranch.set(loc, { count: cur.count + 1, total: cur.total + Number(l.amount ?? 0) });
  }
  const suburbSpend: SuburbSpend[] = branchRows.filter((b) => b.suburb).map((b) => ({ id: b.id, suburb: b.suburb!, label: b.label, count: spendByBranch.get(b.id)?.count ?? 0, total: spendByBranch.get(b.id)?.total ?? 0 }));
  const spendSources = readsBills;

  const premisesRows: PremisesRow[] = (premises.data ?? []).map((p) => ({ id: p.id, name: p.name, note: p.note ?? "", archived: p.archived_at != null }));
  const kindRows: KindRow[] = (kinds.data ?? []).map((k) => ({ id: k.id, key: k.key, label: k.label, parentId: k.parent_id, sort: k.sort, vatRule: k.vat_rule, archived: k.archived_at != null }));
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
      {loadError && <p className="text-sm text-danger">{await dbErrorText("bills.settings", loadError)}</p>}
      <BillsSettings premises={premisesRows} accounts={accountRows} kinds={kindRows} branches={branchRows} suburbSpend={suburbSpend} spendSources={spendSources} />
    </main>
  );
}
