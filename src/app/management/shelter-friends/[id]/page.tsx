import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { contactMapSource, CONTACT_COLUMNS, type Contact } from "@/lib/contacts/contacts";
import { addressMap } from "@/lib/contacts/map-preview";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { requirePermission } from "@/lib/permissions/require";
import { friendSubjectHref, SHELTER_FRIEND_COLUMNS, type ShelterFriend } from "@/lib/shelter-friends/friends";
import { SUPPLIER_COLUMNS, type Supplier } from "@/lib/suppliers/suppliers";
import { loadTranslations, translationKey } from "@/lib/translations/queries";
import { ShelterFriendCard, type FriendSubject } from "../ShelterFriendCard";

/**
 * One Shelter Friend's profile: edit, preview, publish and remove. A profile that is not there (just removed, or a bad
 * address) goes back to the list.
 */
export default async function ShelterFriendPage(props: PageProps<"/management/shelter-friends/[id]">) {
  const { id } = await props.params;
  const { supabase, perms } = await requirePermission("friends.manage");
  const { t } = await getT();
  const m = t.shelterFriends.manage;

  const friendResult = await supabase.from("shelter_friends").select(SHELTER_FRIEND_COLUMNS).eq("id", id).limit(1).returns<ShelterFriend[]>();
  if (friendResult.error) throw new Error(friendResult.error.message);
  const friend = friendResult.data?.[0];
  if (!friend) redirect("/management/shelter-friends");

  const kind = friend.supplier_id ? "supplier" : "contact";
  const subjectId = (friend.supplier_id ?? friend.contact_id)!;
  const subjectResult = friend.supplier_id
    ? await supabase.from("suppliers").select(SUPPLIER_COLUMNS).eq("id", subjectId).limit(1).returns<Supplier[]>()
    : await supabase.from("contacts").select(CONTACT_COLUMNS).eq("id", subjectId).limit(1).returns<Contact[]>();
  if (subjectResult.error) throw new Error(subjectResult.error.message);
  const subject: FriendSubject | undefined = subjectResult.data?.[0];
  if (!subject) redirect("/management/shelter-friends");

  const [map, translations] = await Promise.all([
    addressMap(contactMapSource(subject)),
    loadTranslations(supabase, "shelter_friends", [friend.id], /* #intpl: the editor panel shows Thai until it can choose a language */ "th"),
  ]);
  const translation = (column: string) => translations.get(translationKey(friend.id, column));

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div className="flex flex-col gap-1">
        <Link href="/management/shelter-friends" className="text-sm text-primary hover:underline">
          {t.shelterFriends.wizard.done.viewList}
        </Link>
        <h1 className="text-2xl font-semibold text-foreground">{subject.name}</h1>
        <Link href={friendSubjectHref({ kind, id: subjectId })} className="text-sm text-primary hover:underline">
          {m.openContact}
        </Link>
      </div>

      <ShelterFriendCard
        contact={subject}
        kind={kind}
        friend={friend}
        canManageTranslations={can(perms, "friends.manage")}
        map={map}
        translations={{
          blurb: translation("blurb"),
          help_kind: translation("help_kind"),
          discount_note: translation("discount_note"),
        }}
      />
    </main>
  );
}
