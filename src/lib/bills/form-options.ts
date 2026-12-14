import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { FormOptions } from "@/app/bills/list/BillForm";
import { kindsBySupplier } from "@/lib/bills/account-kinds";
import { allRows } from "@/lib/bills/export";
import { ACCOUNT_LOCATION_EMBED, accountSupplierText, type AccountLocationEmbed } from "@/lib/suppliers/locations";
import { formatDate } from "@/lib/format";
import { visitDate } from "@/lib/clinics/linkable";
import { localLabel } from "@/lib/translations/labels";
import { can, type Permissions } from "@/lib/permissions/can";
import type { KindRoute } from "@/lib/bills/kinds";
import type { Locale } from "@/lib/i18n/locales";

/** Everything the bill form picks from. Only for a page that has asked bills.all, whose reads these are. */
export async function loadBillFormOptions(supabase: SupabaseClient, perms: Permissions | null, locale: Locale): Promise<{ options: FormOptions; error: string | null }> {
  const [kinds, suppliers, declaredResult, placesResult, accountsResult, residentsResult, jobsResult, visitRows] = await Promise.all([
    supabase.from("bill_kinds").select("id, key, label, parent_id, behaviour, vat_rule, archived_at").order("sort").returns<{ id: string; key: string; label: string; parent_id: string | null; behaviour: KindRoute; vat_rule: string; archived_at: string | null }[]>(),
    allRows<{ id: string; name: string }>((from, to) => supabase.from("suppliers").select("id, name").order("name").order("id").range(from, to)),
    supabase.from("supplier_kinds").select("supplier_id, kind_id").returns<{ supplier_id: string; kind_id: string }[]>(),
    supabase.from("premises").select("id, name").is("archived_at", null).order("name").returns<{ id: string; name: string }[]>(),
    supabase.from("bill_accounts").select(`id, supplier, account_ref, premises_id, ${ACCOUNT_LOCATION_EMBED}`).order("supplier").returns<{ id: string; supplier: string; account_ref: string | null; premises_id: string | null; supplier_location: AccountLocationEmbed }[]>(),
    supabase.rpc("bill_animal_picker"),
    can(perms, "maintenance.job_picker")
      ? supabase.from("maintenance_job_picker").select("id, job_code, title").order("updated_at", { ascending: false }).limit(100).returns<{ id: string; job_code: string; title: string }[]>()
      : Promise.resolve({ data: [] as { id: string; job_code: string; title: string }[], error: null }),
    allRows<{ id: string; resident_id: string; appointment_date: string; clinic_name: string | null; clinic_name_th: string | null }>((from, to) => supabase.rpc("bill_visit_picker").range(from, to)),
  ]);
  const declared = kindsBySupplier(declaredResult.data ?? []);
  const residents = (residentsResult.data ?? []) as { id: string; name: string; thai_name: string | null }[];
  return {
    options: {
      kinds: (kinds.data ?? []).map((k) => ({ id: k.id, key: k.key, label: k.label, parentId: k.parent_id, behaviour: k.behaviour, vatRule: k.vat_rule, archived: k.archived_at != null })),
      suppliers: suppliers.map((s) => ({ ...s, kindIds: declared.get(s.id) ?? [] })),
      places: placesResult.data ?? [],
      accounts: (accountsResult.data ?? []).map((a) => ({ id: a.id, premisesId: a.premises_id, label: [accountSupplierText(a.supplier, a.supplier_location), a.account_ref].filter(Boolean).join(" · ") })),
      residents: residents.map((r) => ({ id: r.id, name: localLabel(locale, r.name, r.thai_name) })),
      visits: visitRows.map((v) => ({
        id: v.id,
        residentId: v.resident_id,
        date: visitDate(v),
        clinicNames: [v.clinic_name, v.clinic_name_th].filter((n): n is string => !!n),
        label: [formatDate(v.appointment_date, locale), v.clinic_name && localLabel(locale, v.clinic_name, v.clinic_name_th)].filter(Boolean).join(" · "),
      })),
      jobs: (jobsResult.data ?? []).map((j) => ({ id: j.id, label: `${j.job_code} · ${j.title}` })),
    },
    error: kinds.error?.message ?? declaredResult.error?.message ?? placesResult.error?.message ?? accountsResult.error?.message ?? residentsResult.error?.message ?? jobsResult.error?.message ?? null,
  };
}
