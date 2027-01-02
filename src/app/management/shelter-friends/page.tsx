import { noteShownFiles } from "@/lib/photos/check-once";
import Link from "@/components/Link";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { FriendsOrder, type FriendOrderRow } from "./FriendsOrder";
import { ActionLink } from "@/components/ActionLink";
import { ACTION_ICONS } from "@/components/hub-icons";
import { requirePermission } from "@/lib/permissions/require";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * Management → Shelter Friends: every profile in the order /friends shows
 * them, to reorder and to publish or take down. Each name opens that
 * Friend's profile ([id]), where it is edited or removed.
 */
export default async function ShelterFriendsPage() {
  await requirePermission("friends.manage");
  const { t } = await getT();
  const m = t.shelterFriends.manage;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shelter_friends")
    .select(
      "id, contact_id, supplier_id, published, sort_order, logo_drive_file_id, help_kind, contacts(name, archived_at), suppliers(name, archived_at)",
    )
    .order("sort_order")
    .returns<FriendOrderRow[]>();

  await noteShownFiles(supabase, (data ?? []).map((f) => f.logo_drive_file_id));
  // The order /friends uses: sort_order, then name.
  const friends = [...(data ?? [])].sort(
    (a, b) =>
      a.sort_order - b.sort_order ||
      (a.contacts?.name ?? a.suppliers?.name ?? "").localeCompare(b.contacts?.name ?? b.suppliers?.name ?? ""),
  );

  return (
    <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-foreground">{m.title}</h1>
          <p className="text-sm text-muted">
            {m.subtitle}{" "}
            <Link href="/friends" target="_blank" className="text-primary hover:underline">
              {m.viewPage}
            </Link>
          </p>
        </div>
        <ActionLink
          href="/management/shelter-friends/new"
          label={t.shelterFriends.wizard.addButton}
          icon={ACTION_ICONS.add}
          variant="primary"
          iconOnlyOnMobile={false}
        />
      </div>

      {error && (
        <p className="text-sm text-danger">
          {t.shelterFriends.couldntLoad}: {await dbErrorText("management.shelter-friends", error)}
        </p>
      )}

      {!error && friends.length === 0 ? (
        <p className="rounded border border-border px-4 py-6 text-center text-sm text-muted">
          {m.empty}
        </p>
      ) : (
        <FriendsOrder friends={friends} />
      )}
    </main>
  );
}
