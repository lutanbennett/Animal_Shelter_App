import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { can, type Permissions } from "@/lib/permissions/can";
import { type BillKind } from "@/lib/bills/kinds";
import { accountLabel, type ImportCatalogue } from "@/lib/bills/import";
import { ACCOUNT_LOCATION_EMBED, accountSupplierText, type AccountLocationEmbed } from "@/lib/suppliers/locations";
import { dbErrorText } from "@/lib/db-error-text";

/** The inbox is read a page at a time: the database hands back at most 1000 rows per request. */
const PAGE = 1000;
const MAX_PAGES = 10;

/**
 * The shelter's own names and the photos waiting in the Bills inbox, read as the person importing, under their own session.
 * What their cards let them see is all they get (the catalogue policies, 0305; the attachments policy for bill_inbox, 0189), and
 * `mayFile` is the question save_bill() asks (bills.all), so a login without it has its rows refused with a reason.
 */
export async function loadImportCatalogue(supabase: SupabaseClient, perms: Permissions | null, { photos: withPhotos = true }: { photos?: boolean } = {}): Promise<ImportCatalogue | { error: string }> {
  const [kindsR, placesR, accountsR, suppliersR, supplierKindsR] = await Promise.all([
    supabase
      .from("bill_kinds")
      .select("id, key, label, parent_id, behaviour, sort, archived_at")
      .returns<{ id: string; key: string; label: string; parent_id: string | null; behaviour: BillKind["behaviour"]; sort: number; archived_at: string | null }[]>(),
    supabase.from("premises").select("id, name, archived_at").returns<{ id: string; name: string; archived_at: string | null }[]>(),
    supabase
      .from("bill_accounts")
      .select(`id, supplier, account_ref, premises_id, supplier_location_id, archived_at, ${ACCOUNT_LOCATION_EMBED}`)
      .returns<{ id: string; supplier: string; account_ref: string | null; premises_id: string | null; supplier_location_id: string | null; archived_at: string | null; supplier_location: AccountLocationEmbed }[]>(),
    supabase.from("suppliers").select("id, name").returns<{ id: string; name: string }[]>(),
    supabase.from("supplier_kinds").select("supplier_id, kind_id").returns<{ supplier_id: string; kind_id: string }[]>(),
  ]);
  const failed = kindsR.error ?? placesR.error ?? accountsR.error ?? suppliersR.error ?? supplierKindsR.error;
  if (failed) return { error: await dbErrorText("bills.import-load", failed) };

  const photos: { id: string; fileName: string }[] = [];
  for (let page = 0; withPhotos && page < MAX_PAGES; page++) {
    const { data, error } = await supabase
      .from("attachments")
      .select("id, file_name")
      .eq("owner_type", "bill_inbox") // never all attachments: a row must not be able to claim a resident's photo
      .not("file_name", "is", null)
      .order("uploaded_at", { ascending: true })
      .order("id", { ascending: true })
      .range(page * PAGE, page * PAGE + PAGE - 1)
      .returns<{ id: string; file_name: string | null }[]>();
    if (error) return { error: await dbErrorText("bills.import-load", error) };
    for (const a of data ?? []) if (a.file_name) photos.push({ id: a.id, fileName: a.file_name });
    if ((data?.length ?? 0) < PAGE) break;
  }

  const kinds: BillKind[] = (kindsR.data ?? []).map((k) => ({ id: k.id, key: k.key, label: k.label, parentId: k.parent_id, behaviour: k.behaviour, sort: k.sort, archived: k.archived_at != null }));
  return {
    kinds,
    places: (placesR.data ?? []).filter((p) => !p.archived_at).map((p) => ({ id: p.id, name: p.name })),
    accounts: (accountsR.data ?? []).filter((a) => !a.archived_at).map((a) => {
      const label = accountLabel(accountSupplierText(a.supplier, a.supplier_location), a.account_ref);
      // A matched account is named by its branch, but a file written before the match still says what was typed then: the kept
      // text answers to the same account by id. An unmatched account has no alias and reads exactly as before.
      const kept = accountLabel(a.supplier, a.account_ref);
      // A branch names its supplier; an account with none is matched to a supplier of exactly its name.
      const supplierId = a.supplier_location?.supplier_id ?? (suppliersR.data ?? []).find((s) => s.name.trim().toLowerCase() === a.supplier.trim().toLowerCase())?.id ?? null;
      const kindsOf = (supplierKindsR.data ?? []).filter((k) => k.supplier_id === supplierId);
      return {
        id: a.id,
        label,
        premisesId: a.premises_id,
        aliases: kept !== label ? [kept] : [],
        supplierId,
        supplierLocationId: a.supplier_location?.supplier_id ? a.supplier_location_id : null,
        onlyKindId: kindsOf.length === 1 ? kindsOf[0].kind_id : null,
      };
    }),
    photos,
    mayFile: () => can(perms, "bills.all"),
  };
}
