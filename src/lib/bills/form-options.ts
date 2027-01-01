import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { FormOptions } from "@/app/bills/list/BillForm";
import { kindsBySupplier } from "@/lib/bills/account-kinds";
import { allRows } from "@/lib/bills/export";
import { ACCOUNT_LOCATION_EMBED, accountSupplierText, type AccountLocationEmbed } from "@/lib/suppliers/locations";
import { formatDate } from "@/lib/format";
import { loadPayees } from "@/lib/bills/pay-settings";
import { visitDate } from "@/lib/clinics/linkable";
import { localLabel } from "@/lib/translations/labels";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { can, type Permissions } from "@/lib/permissions/can";
import type { KindRoute } from "@/lib/bills/kinds";
import type { Locale } from "@/lib/i18n/locales";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/**
 * This shelter's open deposits (#bdpst): a bill holding a positive Deposit line, whose Deposit lines plus every line naming it
 * do not add to zero. Any supplier. Same reading as the open-deposit query in the 0543 decision file.
 */
async function loadOpenDeposits(supabase: SupabaseClient): Promise<{ id: string; supplierId: string; date: string; balance: number }[]> {
  const { data: kind } = await supabase.from("bill_kinds").select("id").eq("key", "deposit").returns<{ id: string }[]>();
  const kindIds = (kind ?? []).map((k) => k.id);
  if (!kindIds.length) return [];
  const lines = await allRows<{ bill_id: string; deposit_bill_id: string | null; amount: number | string | null }>((from, to) =>
    supabase.from("bill_lines").select("id, bill_id, deposit_bill_id, amount, bills!bill_lines_bill_fkey!inner(voided_at)").is("bills.voided_at", null).in("kind_id", kindIds).order("id").range(from, to),
  );
  const balance = new Map<string, number>();
  const holders = new Set<string>();
  for (const l of lines) {
    const amount = Number(l.amount ?? 0);
    balance.set(l.bill_id, (balance.get(l.bill_id) ?? 0) + amount);
    if (l.deposit_bill_id) balance.set(l.deposit_bill_id, (balance.get(l.deposit_bill_id) ?? 0) + amount);
    if (!l.deposit_bill_id && amount > 0) holders.add(l.bill_id);
  }
  const open = [...holders].filter((id) => Math.round((balance.get(id) ?? 0) * 100) !== 0);
  if (!open.length) return [];
  const { data: bills } = await supabase.from("bills").select("id, supplier_id, bill_date, bill_period").in("id", open).is("voided_at", null).returns<{ id: string; supplier_id: string | null; bill_date: string | null; bill_period: string | null }[]>();
  return (bills ?? []).map((b) => ({ id: b.id, supplierId: b.supplier_id ?? "", date: b.bill_date ?? b.bill_period ?? "", balance: Math.round((balance.get(b.id) ?? 0) * 100) / 100 }));
}

type VisitRow = { id: string; resident_id: string; appointment_date: string; clinic_name: string | null; clinic_labels: Labels };
async function loadVisitRows(supabase: SupabaseClient, includeIds: string[]): Promise<VisitRow[]> {
  const ids = [...new Set(includeIds.filter(Boolean))];
  const [recent, named] = await Promise.all([
    supabase.rpc("bill_visit_picker").range(0, VISIT_LIMIT - 1),
    ids.length ? supabase.rpc("bill_visit_picker").in("id", ids) : Promise.resolve({ data: [] as unknown[], error: null }),
  ]);
  if (recent.error) throw new Error(recent.error.message);
  const rows = (recent.data ?? []) as VisitRow[];
  const seen = new Set(rows.map((v) => v.id));
  return [...rows, ...((named.data ?? []) as VisitRow[]).filter((v) => !seen.has(v.id))];
}

/** Everything the bill form picks from. Only for a page that has asked bills.all, whose reads these are. */
/** The animals a bill line may name, labelled for this language. The bill forms and the list's filter both offer them. */
export async function loadBillAnimals(supabase: SupabaseClient, locale: Locale): Promise<{ residents: { id: string; name: string }[]; error: string | null }> {
  const { data, error } = await supabase.rpc("bill_animal_picker");
  const rows = (data ?? []) as { id: string; name: string; thai_name: string | null }[];
  return { residents: rows.map((r) => ({ id: r.id, name: localLabel(locale, r.name, r.thai_name) })), error: await dbErrorTextOrNull("bills.form-options", error) };
}

/** Visits offered: the newest VISIT_LIMIT, plus any named in `includeVisitIds` (a bill's own visits, a visit arrived from). Reading every visit made every bills page slow (#bslow t9). */
export const VISIT_LIMIT = 300;

export async function loadBillFormOptions(supabase: SupabaseClient, perms: Permissions | null, locale: Locale, includeVisitIds: string[] = []): Promise<{ options: FormOptions; error: string | null }> {
  const [kinds, suppliers, declaredResult, placesResult, accountsResult, residentsResult, jobsResult, visitRows, payeesResult, me] = await Promise.all([
    supabase.from("bill_kinds").select("id, key, label, labels, parent_id, behaviour, vat_rule, archived_at").order("sort").returns<{ id: string; key: string; label: string; labels: Labels; parent_id: string | null; behaviour: KindRoute; vat_rule: string; archived_at: string | null }[]>(),
    allRows<{ id: string; name: string; is_vet: boolean }>((from, to) => supabase.from("suppliers").select("id, name, is_vet").order("name").order("id").range(from, to)),
    supabase.from("supplier_kinds").select("supplier_id, kind_id").returns<{ supplier_id: string; kind_id: string }[]>(),
    supabase.from("premises").select("id, name").is("archived_at", null).order("name").returns<{ id: string; name: string }[]>(),
    supabase.from("bill_accounts").select(`id, supplier, account_ref, premises_id, ${ACCOUNT_LOCATION_EMBED}`).order("supplier").returns<{ id: string; supplier: string; account_ref: string | null; premises_id: string | null; supplier_location: AccountLocationEmbed }[]>(),
    loadBillAnimals(supabase, locale),
    can(perms, "maintenance.job_picker")
      ? supabase.from("maintenance_job_picker").select("id, job_code, title").order("updated_at", { ascending: false }).limit(100).returns<{ id: string; job_code: string; title: string }[]>()
      : Promise.resolve({ data: [] as { id: string; job_code: string; title: string }[], error: null }),
    loadVisitRows(supabase, includeVisitIds),
    loadPayees(supabase),
    supabase.auth.getUser(),
  ]);
  const deposits = await loadOpenDeposits(supabase);
  // #bagcs t3: the items an accepted quantity may be delivered to; the same read the Deliveries screen's action asks (stock.delivery).
  const stockItems = can(perms, "stock.delivery")
    ? ((await supabase.from("stock_diet_types").select("id, name, unit").order("name").returns<{ id: string; name: string; unit: string }[]>()).data ?? [])
    : [];
  const declared = kindsBySupplier(declaredResult.data ?? []);
  return {
    options: {
      canStarSupplier: can(perms, "suppliers.directory", "edit"),
      kinds: (kinds.data ?? []).map((k) => ({ id: k.id, key: k.key, label: labelOr(k.labels, "label", locale, k.label), parentId: k.parent_id, behaviour: k.behaviour, vatRule: k.vat_rule, archived: k.archived_at != null })),
      suppliers: suppliers.map((s) => ({ id: s.id, name: s.name, isVet: s.is_vet, kindIds: declared.get(s.id) ?? [] })),
      places: placesResult.data ?? [],
      accounts: (accountsResult.data ?? []).map((a) => ({ id: a.id, premisesId: a.premises_id, label: [accountSupplierText(a.supplier, a.supplier_location), a.account_ref].filter(Boolean).join(" · ") })),
      residents: residentsResult.residents,
      visits: visitRows.map((v) => ({
        id: v.id,
        residentId: v.resident_id,
        date: visitDate(v),
        clinicName: v.clinic_name ?? "",
        label: [formatDate(v.appointment_date, locale), v.clinic_name && labelOr(v.clinic_labels, "name", locale, v.clinic_name)].filter(Boolean).join(" · "),
      })),
      deposits,
      stockItems,
      payees: payeesResult.payees,
      me: me.data.user?.id ?? "",
      jobs: (jobsResult.data ?? []).map((j) => ({ id: j.id, label: `${j.job_code} · ${j.title}` })),
    },
    error: await dbErrorTextOrNull("bills.form-options", kinds.error ?? declaredResult.error ?? placesResult.error ?? accountsResult.error ?? residentsResult.error ?? jobsResult.error ?? payeesResult.error),
  };
}
