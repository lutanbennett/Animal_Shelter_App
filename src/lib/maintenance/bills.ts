import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { driveImageUrl } from "@/lib/google/drive-client";
import type { BillPhoto } from "@/components/BillPhotosSection";

export type JobBill = {
  id: string;
  /** "old" is a maintenance_bills row from before the one bill path; "bill" is a bill with a line on this job. */
  source: "old" | "bill";
  /** This job's share: for a bill, the lines naming the job, not the bill's whole total. Null when none is priced. */
  amount: number | null;
  date: string | null;
  period: string | null;
  precision: string | null;
  note: string | null;
  photos: BillPhoto[];
};

/** What maintenance_job_cost (0532) says: old job bills plus bill lines once there are any, else the typed number. */
export type JobCost = {
  billCount: number;
  billsTotal: number;
  typedActual: number | null;
  actual: number | null;
  fromBills: boolean;
};

/** A receipt recorded on this job and not yet reviewed. Counted in no cost. */
export type JobCard = { id: string; amount: number | null; note: string | null };

/** The job's waiting cards: a recorder sees their own, a Bills card holder all of them (bills_inbox policy). */
export async function loadJobCards(supabase: SupabaseClient, jobId: string): Promise<JobCard[]> {
  const { data, error } = await supabase
    .from("bills_inbox")
    .select("id, amount, note")
    .eq("maintenance_id", jobId)
    .is("bill_id", null)
    .is("rejected_at", null)
    .order("created_at", { ascending: true })
    .returns<{ id: string; amount: number | string | null; note: string | null }[]>();
  if (error) throw new Error(`Could not load waiting bills: ${error.message}`);
  return (data ?? []).map((c) => ({ id: c.id, amount: c.amount == null ? null : Number(c.amount), note: c.note }));
}

type BillRow = {
  id: string;
  bill_date: string | null;
  bill_period: string | null;
  date_precision: string;
  note: string | null;
  bill_lines: { amount: number | string | null }[];
};

/**
 * A job's bills and its cost. Called only for a login holding bills.all or maintenance.bills: for anyone else
 * no amount is read (the database would return none either).
 */
export async function loadJobBills(supabase: SupabaseClient, jobId: string): Promise<{ bills: JobBill[]; cost: JobCost | null }> {
  const [oldResult, billsResult, costResult] = await Promise.all([
    supabase
      .from("maintenance_bills")
      .select("id, amount, bill_date, note")
      .eq("maintenance_id", jobId)
      .is("voided_at", null)
      .order("bill_date", { ascending: true })
      .order("created_at", { ascending: true })
      .returns<{ id: string; amount: number | string; bill_date: string; note: string | null }[]>(),
    supabase
      .from("bills")
      .select("id, bill_date, bill_period, date_precision, note, bill_lines!bill_lines_bill_fkey!inner(amount)")
      .eq("bill_lines.maintenance_id", jobId)
      .is("voided_at", null)
      .order("bill_date", { ascending: true })
      .order("created_at", { ascending: true })
      .returns<BillRow[]>(),
    supabase
      .from("maintenance_job_cost")
      .select("bill_count, bills_total, typed_actual_cost, actual_cost, from_bills")
      .eq("maintenance_id", jobId)
      .maybeSingle<{ bill_count: number; bills_total: number | string; typed_actual_cost: number | string | null; actual_cost: number | string | null; from_bills: boolean }>(),
  ]);
  const failed = oldResult.error ?? billsResult.error ?? costResult.error;
  if (failed) throw new Error(`Could not load the job's bills: ${failed.message}`);

  const num = (v: number | string | null) => (v == null ? null : Number(v));
  const bills: JobBill[] = [
    ...(oldResult.data ?? []).map((r) => ({ id: r.id, source: "old" as const, amount: Number(r.amount), date: r.bill_date, period: null, precision: null, note: r.note, photos: [] as BillPhoto[] })),
    ...(billsResult.data ?? []).map((b) => {
      const priced = b.bill_lines.filter((l) => l.amount != null);
      const amount = priced.length ? priced.reduce((a, l) => a + Math.round(Number(l.amount) * 100), 0) / 100 : null;
      return { id: b.id, source: "bill" as const, amount, date: b.bill_date, period: b.bill_period, precision: b.date_precision, note: b.note, photos: [] as BillPhoto[] };
    }),
  ];

  if (bills.length > 0) {
    const { data, error } = await supabase
      .from("attachments")
      .select("id, owner_id, drive_file_id, file_name")
      .in("owner_type", ["maintenance_bill", "bill"])
      .in("owner_id", bills.map((b) => b.id))
      .order("uploaded_at", { ascending: true })
      .returns<{ id: string; owner_id: string; drive_file_id: string; file_name: string | null }[]>();
    if (error) throw new Error(`Could not load bill photos: ${error.message}`);
    for (const a of data ?? []) {
      bills.find((b) => b.id === a.owner_id)?.photos.push({ id: a.id, url: driveImageUrl(a.drive_file_id), name: a.file_name ?? "", isPdf: /\.pdf$/i.test(a.file_name ?? "") });
    }
  }

  const c = costResult.data;
  return {
    bills,
    cost: c ? { billCount: c.bill_count, billsTotal: Number(c.bills_total), typedActual: num(c.typed_actual_cost), actual: num(c.actual_cost), fromBills: c.from_bills } : null,
  };
}
