import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { CONTACT_COLUMNS, type Contact } from "@/lib/contacts/contacts";
import { SUPPLIER_COLUMNS, type Supplier } from "@/lib/suppliers/suppliers";
import { canBecomeFriend, type FriendCandidate } from "@/lib/shelter-friends/friends";
import { parseStepParam } from "@/app/residents/new/steps";
import { FriendWizard } from "./FriendWizard";
import { FRIEND_STEPS } from "./steps";
import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/**
 * Management → Shelter Friends → Add a Shelter Friend: the guided way to
 * what used to take five places (see docs/decisions, 2026-10-02). It offers
 * the contacts the one gate allows and every supplier, that are not archived
 * and are not already a Friend.
 */
export default async function AddShelterFriendPage(
  props: PageProps<"/management/shelter-friends/new">,
) {
  const { perms } = await requirePermission("friends.manage");
  // A new business typed as a Supplier is made in the suppliers table, whose insert asks suppliers.directory (0338): offer
  // that type only to a login that holds it, the activity addShelterFriend asks before it inserts.
  const canAddSupplier = can(perms, "suppliers.directory", "edit");
  const { t } = await getT();
  const w = t.shelterFriends.wizard;
  const searchParams = await props.searchParams;
  // Where the button was: Contacts asks for Partner, Suppliers for Supplier.
  const initialType = searchParams.type === "Partner" || searchParams.type === "Supplier" ? searchParams.type : null;
  const initialStep = parseStepParam(searchParams.step, FRIEND_STEPS.length);

  const supabase = await createClient();
  const [contactsResult, suppliersResult, friendsResult] = await Promise.all([
    supabase
      .from("contacts")
      .select(CONTACT_COLUMNS)
      .is("archived_at", null)
      .order("name")
      .returns<Contact[]>(),
    supabase.from("suppliers").select(SUPPLIER_COLUMNS).is("archived_at", null).order("name").returns<Supplier[]>(),
    supabase.from("shelter_friends").select("contact_id, supplier_id").returns<{ contact_id: string | null; supplier_id: string | null }[]>(),
  ]);

  const taken = new Set((friendsResult.data ?? []).flatMap((row) => [row.contact_id, row.supplier_id]));
  const contacts: FriendCandidate[] = [
    ...(contactsResult.data ?? [])
      .filter((contact) => canBecomeFriend(contact) && !taken.has(contact.id))
      .map((contact): FriendCandidate => ({ ...contact, kind: "contact" })),
    ...(suppliersResult.data ?? [])
      .filter((supplier) => !taken.has(supplier.id))
      .map((supplier): FriendCandidate => ({ ...supplier, type: "Supplier", kind: "supplier" })),
  ].sort((a, b) => a.name.localeCompare(b.name));
  const loadError = await dbErrorTextOrNull("management.shelter-friends.new", contactsResult.error ?? suppliersResult.error ?? friendsResult.error);

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{w.pageTitle}</h1>
        <p className="text-sm text-muted">{w.pageSubtitle}</p>
      </div>

      {loadError && (
        <p className="text-sm text-danger">
          {t.shelterFriends.couldntLoad}: {loadError}
        </p>
      )}

      <FriendWizard contacts={contacts} initialStep={initialStep} initialType={initialType} canAddSupplier={canAddSupplier} />
    </main>
  );
}
