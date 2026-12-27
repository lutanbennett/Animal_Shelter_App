import Link from "@/components/Link";
import { getT } from "@/lib/i18n/get-t";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { formatDate, todayIso } from "@/lib/format";
import { refuseFor } from "@/lib/auth/require-role";
import { requirePermission } from "@/lib/permissions/require";
import { canOpen, routeFor } from "@/lib/permissions/routes";
import { shelterDate } from "@/lib/management/stock-usage";
import {
  billLinesWithoutPrescription,
  prescriptionsWithoutStock,
  MATCH_DAYS,
  LOOKBACK_DAYS,
  type MedicineLine,
  type Rx,
} from "@/lib/management/prescription-exceptions";

/**
 * Management → Prescription exceptions (#rxcap t7): prescriptions no stock arrival covers, then
 * medicine on bills no prescription covers. The rule is in
 * src/lib/management/prescription-exceptions.ts. Read only.
 *
 * It reads bills, stock deliveries, prescriptions and residents, so it asks all four: without one
 * of them a list would read empty and every line would look like an exception.
 */

const PAGE = 1000;

/** Every row, past the API's per-request cap. A failed read throws: a short list here is a wrong report. */
async function readAll<T>(
  query: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await query(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const page = (data ?? []) as T[];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

type RxRow = Rx & {
  residents: { name: string; thai_name: string | null; resident_code: string | null } | null;
};
type ReceiptRow = { id: string; medication_id: string | null; promoted_medication_id: string | null; received_at: string };
type LineRow = {
  id: string;
  bill_id: string;
  kind_id: string;
  description: string | null;
  amount: number | null;
  stock_receipt_id: string | null;
  resident_id: string | null;
  is_unallocated: boolean;
  bills: {
    bill_date: string | null;
    bill_period: string | null;
    suppliers: { name: string } | null;
  };
};

export default async function PrescriptionExceptionsPage() {
  const { supabase, perms } = await requirePermission("bills.all");
  const route = routeFor("/management/prescription-exceptions");
  if (!route || !canOpen(perms, route)) refuseFor(perms);
  const { t, locale } = await getT();
  const x = t.management.prescriptionExceptions;
  const today = todayIso();

  const [prescriptions, receipts, lines, kinds, medicines] = await Promise.all([
    readAll<RxRow>((from, to) =>
      supabase
        .from("prescriptions")
        .select("id, resident_id, medication_id, start_date, end_date, owner_supplied, residents(name, thai_name, resident_code)")
        .is("archived_at", null)
        .order("id")
        .range(from, to),
    ),
    readAll<ReceiptRow>((from, to) =>
      supabase
        .from("stock_receipts")
        .select("id, medication_id, promoted_medication_id, received_at")
        .or("medication_id.not.is.null,promoted_medication_id.not.is.null")
        .order("id")
        .range(from, to),
    ),
    readAll<LineRow>((from, to) =>
      supabase
        .from("bill_lines")
        .select(
          "id, bill_id, kind_id, description, amount, stock_receipt_id, resident_id, is_unallocated, bills!bill_lines_bill_fkey!inner(bill_date, bill_period, suppliers(name))",
        )
        .is("bills.voided_at", null)
        .order("id")
        .range(from, to),
    ),
    readAll<{ id: string; key: string | null; parent_id: string | null }>((from, to) =>
      supabase.from("bill_kinds").select("id, key, parent_id").order("id").range(from, to),
    ),
    readAll<{ id: string; name: string; labels: Labels }>((from, to) =>
      supabase.from("medication").select("id, name, labels").order("id").range(from, to),
    ),
  ]);

  const kindKey = new Map(kinds.map((k) => [k.id, k.key]));
  const medicineKinds = new Set(
    kinds.filter((k) => k.key === "medicine" || (k.parent_id && kindKey.get(k.parent_id) === "medicine")).map((k) => k.id),
  );
  const receiptMedicine = new Map(receipts.map((r) => [r.id, (r.medication_id ?? r.promoted_medication_id) as string]));
  const billDate = (l: LineRow) => l.bills.bill_date ?? l.bills.bill_period;

  const medicineLines: MedicineLine[] = lines
    .filter((l) => (l.stock_receipt_id && receiptMedicine.has(l.stock_receipt_id)) || (!l.is_unallocated && medicineKinds.has(l.kind_id)))
    .map((l) => ({
      id: l.id,
      bill_id: l.bill_id,
      medication_id: (l.stock_receipt_id && receiptMedicine.get(l.stock_receipt_id)) || null,
      resident_id: l.resident_id,
      description: l.description,
      amount: l.amount === null ? null : Number(l.amount),
      date: billDate(l),
      supplier: l.bills.suppliers?.name ?? null,
    }));

  const unstocked = prescriptionsWithoutStock(
    prescriptions,
    receipts.map((r) => ({ medication_id: (r.medication_id ?? r.promoted_medication_id) as string, date: shelterDate(r.received_at) })),
    lines.flatMap((l) => {
      const date = billDate(l);
      return l.resident_id && date ? [{ resident_id: l.resident_id, bill_id: l.bill_id, date }] : [];
    }),
    today,
  );
  const unprescribed = billLinesWithoutPrescription(medicineLines, prescriptions, today);

  const medicineName = new Map(medicines.map((m) => [m.id, labelOr(m.labels, "name", locale, m.name)]));
  const nameOf = (id: string) => medicineName.get(id) ?? x.unknownMedicine;
  const animal = (r: RxRow["residents"]) =>
    r ? [r.resident_code, (locale === "th" && r.thai_name) || r.name].filter(Boolean).join(" · ") : x.unknownAnimal;
  const list = "flex flex-col divide-y divide-border rounded border border-border";

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-foreground">{x.title}</h1>
        <p className="text-sm text-muted">{x.subtitle}</p>
        <p className="text-sm text-muted">{x.rule(MATCH_DAYS, LOOKBACK_DAYS)}</p>
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-foreground">
          {x.noStock.title} ({unstocked.length})
        </h2>
        {unstocked.length === 0 ? (
          <p className="text-sm text-muted">{x.noStock.empty}</p>
        ) : (
          <ul className={list}>
            {unstocked.map(({ rx, animalBillDates }) => (
              <li key={rx.id} className="flex flex-col gap-0.5 p-3 text-sm">
                <Link href={`/residents/${rx.resident_id}`} className="font-medium text-primary hover:underline">
                  {animal(rx.residents)}
                </Link>
                <span className="text-foreground">{nameOf(rx.medication_id)}</span>
                <span className="text-muted">
                  {x.course(formatDate(rx.start_date, locale), rx.end_date ? formatDate(rx.end_date, locale) : null)}
                </span>
                <span className="text-muted">
                  {animalBillDates.length === 0
                    ? x.noStock.noBill
                    : x.noStock.animalBill(animalBillDates.map((d) => formatDate(d, locale)).join(", "))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-foreground">
          {x.noPrescription.title} ({unprescribed.length})
        </h2>
        {unprescribed.length === 0 ? (
          <p className="text-sm text-muted">{x.noPrescription.empty}</p>
        ) : (
          <ul className={list}>
            {unprescribed.map((l) => (
              <li key={l.id} className="flex flex-col gap-0.5 p-3 text-sm">
                <span className="font-medium text-foreground">
                  {l.medication_id ? nameOf(l.medication_id) : (l.description ?? x.unknownMedicine)}
                </span>
                <span className="text-muted">
                  {[l.date ? formatDate(l.date, locale) : x.noPrescription.noDate, l.supplier, l.amount === null ? null : x.baht(l.amount)]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {!l.medication_id && <span className="text-muted">{x.noPrescription.notNamed}</span>}
              </li>
            ))}
          </ul>
        )}
        <Link href="/bills/list" className="text-sm font-medium text-primary hover:underline">
          {x.noPrescription.billsLink}
        </Link>
      </section>
    </main>
  );
}
