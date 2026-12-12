import Link from "next/link";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { formatBahtExact, formatMonth, formatNumber, todayIso } from "@/lib/format";
import { billDateText, dateInputValue, type DatePrecision } from "@/lib/bills/date-precision";
import { can } from "@/lib/permissions/can";
import { kindsFor, tailoringOf, type BillKind } from "@/lib/bills/kinds";
import { BillRowActions } from "../BillRowActions";
import { UtilityForm } from "./UtilityForm";
import { kindsBySupplier } from "@/lib/bills/account-kinds";
import { ACCOUNT_LOCATION_EMBED, accountSupplierText, type AccountLocationEmbed } from "@/lib/suppliers/locations";

type Row = {
  id: string;
  kind_id: string;
  premises_id: string | null;
  account_id: string | null;
  bill_date: string | null;
  bill_period: string | null;
  date_precision: string;
  covers_month: string;
  amount: number | string;
  note: string | null;
  vat_amount: number | string | null;
  voided_at: string | null;
  void_reason: string | null;
  duplicate_of: string | null;
  correction_reason: string | null;
};

/**
 * /bills/utilities — utility bills (water, electricity and the like) by the month they cover, so one can be compared with
 * another over time. Cost only, no units. The whole page asks bills.utilities, the activity the utility_bills policy asks.
 */
export default async function UtilitiesPage() {
  const { supabase, perms } = await requirePermission("bills.utilities");

  const { t, locale } = await getT();
  const u = t.bills.utilities;

  const [readingsResult, billsResult, kindsResult, premisesResult, accountsResult, declaredResult] = await Promise.all([
    supabase
      .from("meter_readings")
      .select("id, account_id, utility_bill_id, period_end, units_used, closing_reading, opening_reading, unit_label")
      .order("period_end", { ascending: false })
      .returns<{ id: string; account_id: string; utility_bill_id: string | null; period_end: string; units_used: number | string | null; closing_reading: number | string | null; opening_reading: number | string | null; unit_label: string | null }[]>(),
    supabase
      .from("utility_bills")
      .select("id, kind_id, premises_id, account_id, bill_date, bill_period, date_precision, covers_month, amount, note, vat_amount, voided_at, void_reason, duplicate_of, correction_reason")
      .order("covers_month", { ascending: false })
      .order("created_at", { ascending: false })
      .returns<Row[]>(),
    supabase
      .from("bill_kinds")
      .select("id, key, label, parent_id, sort, archived_at")
      .order("sort")
      .returns<{ id: string; key: string; label: string; parent_id: string | null; sort: number; archived_at: string | null }[]>(),
    supabase.from("premises").select("id, name").order("name").returns<{ id: string; name: string }[]>(),
    supabase
      .from("bill_accounts")
      .select(`id, supplier, account_ref, premises_id, kind_id, archived_at, ${ACCOUNT_LOCATION_EMBED}`)
      .order("supplier")
      .returns<{ id: string; supplier: string; account_ref: string | null; premises_id: string | null; kind_id: string | null; archived_at: string | null; supplier_location: AccountLocationEmbed }[]>(),
    supabase.from("supplier_kinds").select("supplier_id, kind_id").returns<{ supplier_id: string; kind_id: string }[]>(),
  ]);
  const declared = kindsBySupplier(declaredResult.data ?? []);

  const allBills = billsResult.data ?? [];
  // A voided bill is listed greyed out with its reason, but is left out of every total, comparison and consumption cost below.
  const bills = allBills.filter((b) => !b.voided_at);
  const canCorrect = can(perms, "bills.correct") && can(perms, "bills.utilities");
  const c = t.bills.correct;
  const allKinds: BillKind[] = (kindsResult.data ?? []).map((k) => ({
    id: k.id,
    key: k.key,
    label: k.label,
    parentId: k.parent_id,
    sort: k.sort,
    archived: k.archived_at != null,
  }));
  const kindName = new Map(allKinds.map((k) => [k.id, k.label]));
  const placeName = new Map((premisesResult.data ?? []).map((p) => [p.id, p.name]));
  const accountLabel = (a: { supplier: string; account_ref: string | null; supplier_location: AccountLocationEmbed }) => {
    const who = accountSupplierText(a.supplier, a.supplier_location);
    return a.account_ref ? who + " · " + a.account_ref : who;
  };
  const accountName = new Map((accountsResult.data ?? []).map((a) => [a.id, accountLabel(a)]));

  const choosable = kindsFor(perms, allKinds).filter((k) => tailoringOf(k, allKinds).route === "utility");
  const places = (premisesResult.data ?? []).map((p) => ({ id: p.id, name: p.name }));
  const accounts = (accountsResult.data ?? [])
    .filter((a) => a.archived_at == null)
    .map((a) => ({ id: a.id, label: accountLabel(a), premisesId: a.premises_id, kindId: a.kind_id, supplierKindIds: declared.get(a.supplier_location?.supplier_id ?? "") ?? [] }));

  // One row per month covered, newest first, with a total per kind so water and electricity read side by side.
  const months = [...new Set(allBills.map((b) => b.covers_month))];
  const kindsUsed = [...new Set(bills.map((b) => b.kind_id))];
  const labelOf = (b: Row) => [kindName.get(b.kind_id), b.premises_id ? placeName.get(b.premises_id) : null, formatBahtExact(Number(b.amount), locale), formatMonth(b.covers_month, locale, true)].filter(Boolean).join(" · ");
  const byId = new Map(allBills.map((b) => [b.id, b]));
  const total = (month: string, kindId?: string) =>
    bills.filter((b) => b.covers_month === month && (!kindId || b.kind_id === kindId)).reduce((s, b) => s + Number(b.amount), 0);

  // Consumption report: one row per meter (property · account), one column per month, units as billed. A month with no reading is a dash, never a zero.
  const readings = readingsResult.data ?? [];
  const accountRows = (accountsResult.data ?? []).map((a) => ({ id: a.id, premisesId: a.premises_id, name: accountName.get(a.id) ?? "—" }));
  const readMonths = [...new Set(readings.map((r) => r.period_end.slice(0, 7)))].sort().reverse();
  const meters = accountRows
    .filter((a) => readings.some((r) => r.account_id === a.id))
    .sort((x, y) => (placeName.get(x.premisesId ?? "") ?? "￿").localeCompare(placeName.get(y.premisesId ?? "") ?? "￿") || x.name.localeCompare(y.name));
  const billAmount = new Map(bills.map((b) => [b.id, Number(b.amount)]));
  const unitsOf = (r: (typeof readings)[number]) =>
    r.units_used != null ? Number(r.units_used) : r.closing_reading != null && r.opening_reading != null ? Number(r.closing_reading) - Number(r.opening_reading) : null;
  const nf = { format: (n: number) => formatNumber(n, locale) };

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{u.title}</h1>
        <p className="text-sm text-muted">{u.subtitle}</p>
      </div>
      {billsResult.error && <p className="text-sm text-danger">{billsResult.error.message}</p>}
      <Link href="/bills" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
        {u.backToBills}
      </Link>

      {bills.length > 0 && (
        // A file download from a route handler: a plain link, not client routing.
        <a href="/bills/export?list=utilities" className="inline-flex min-h-11 items-center self-start rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover">
          {t.management.expenses.download}
        </a>
      )}

      <UtilityForm
        kindNames={allKinds.map((k) => [k.id, k.label] as const)}
        kinds={choosable.map((k) => ({ id: k.id, label: k.label, parentId: k.parentId }))}
        places={places}
        accounts={accounts}
        today={todayIso()}
      />

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-foreground">{u.reportTitle}</h2>
        <p className="text-sm text-muted">{u.reportSubtitle}</p>
        {readingsResult.error && <p className="text-sm text-danger">{readingsResult.error.message}</p>}
        {meters.length === 0 ? (
          <p className="text-sm text-muted">{u.reportNone}</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead className="bg-surface-hover text-left text-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">{u.reportProperty}</th>
                  <th className="px-3 py-2 font-medium">{u.reportMeter}</th>
                  {readMonths.map((m) => (
                    <th key={m} className="px-3 py-2 text-right font-medium">{formatMonth(m + "-01", locale, true)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {meters.map((a) => (
                  <tr key={a.id} className="border-t border-border">
                    <td className="px-3 py-2 text-foreground">{(a.premisesId && placeName.get(a.premisesId)) || u.reportNoProperty}</td>
                    <td className="px-3 py-2 text-foreground">{a.name}</td>
                    {readMonths.map((m) => {
                      const r = readings.find((x) => x.account_id === a.id && x.period_end.startsWith(m));
                      const units = r ? unitsOf(r) : null;
                      const cost = r?.utility_bill_id ? billAmount.get(r.utility_bill_id) : undefined;
                      return (
                        <td key={m} className="px-3 py-2 text-right text-foreground">
                          {units == null ? "—" : (
                            <>
                              {nf.format(units)}{r?.unit_label ? " " + r.unit_label : ""}
                              {cost != null && units > 0 && <span className="block text-xs text-muted">{u.reportCostPerUnit}: {formatBahtExact(cost / units, locale)}</span>}
                            </>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {months.length === 0 ? (
        <p className="text-sm text-muted">{u.none}</p>
      ) : (
        <>
          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold text-foreground">{u.compare}</h2>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead className="bg-surface-hover text-left text-muted">
                  <tr>
                    <th className="px-3 py-2 font-medium">{u.month}</th>
                    {kindsUsed.map((k) => (
                      <th key={k} className="px-3 py-2 text-right font-medium">
                        {kindName.get(k) ?? "—"}
                      </th>
                    ))}
                    <th className="px-3 py-2 text-right font-medium">{u.total}</th>
                  </tr>
                </thead>
                <tbody>
                  {months.map((m) => (
                    <tr key={m} className="border-t border-border">
                      <td className="px-3 py-2 text-foreground">{formatMonth(m, locale, true)}</td>
                      {kindsUsed.map((k) => (
                        <td key={k} className="px-3 py-2 text-right text-foreground">
                          {bills.some((b) => b.covers_month === m && b.kind_id === k) ? formatBahtExact(total(m, k), locale) : "—"}
                        </td>
                      ))}
                      <td className="px-3 py-2 text-right font-medium text-foreground">{formatBahtExact(total(m), locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold text-foreground">{u.bills}</h2>
            {months.map((m) => (
              <div key={m} className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold text-foreground">{formatMonth(m, locale, true)}</h3>
                <ul className="flex flex-col gap-2">
                  {allBills
                    .filter((b) => b.covers_month === m)
                    .map((b) => (
                      <li key={b.id} className={`flex flex-col gap-1 rounded-lg border border-border bg-surface p-3 text-sm ${b.voided_at ? "opacity-60" : ""}`}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="font-medium text-foreground">
                            {[kindName.get(b.kind_id), b.premises_id ? placeName.get(b.premises_id) : null].filter(Boolean).join(" · ")}
                          </span>
                          <span className="font-medium text-foreground">{formatBahtExact(Number(b.amount), locale)}</span>
                        </div>
                        <span className="text-xs text-muted">
                          {[b.account_id ? accountName.get(b.account_id) : null, u.billDated(billDateText(b, locale, t.bills.page.dateUnreadable)), b.note]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                        {b.voided_at && (
                          <span className="text-xs font-medium text-danger">
                            {c.voidedBadge} · {c.voidedBecause(b.void_reason ?? "")}
                            {b.duplicate_of && byId.get(b.duplicate_of) ? " · " + c.repeatOf(labelOf(byId.get(b.duplicate_of)!)) : ""}
                          </span>
                        )}
                        {!b.voided_at && b.correction_reason && <span className="text-xs text-muted">{c.correctedBecause(b.correction_reason)}</span>}
                        {canCorrect && !b.voided_at && (
                          <BillRowActions
                            bill={{ table: "utility_bills", id: b.id, amount: String(b.amount), vat: b.vat_amount == null ? "" : String(b.vat_amount), note: b.note ?? "", precision: b.date_precision as DatePrecision, dateValue: dateInputValue(b) }}
                            others={bills.filter((o) => o.id !== b.id).map((o) => ({ id: o.id, label: labelOf(o) }))}
                          />
                        )}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
