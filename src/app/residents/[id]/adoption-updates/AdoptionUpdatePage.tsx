import Link from "@/components/Link";
import { AdoptionUpdateWebsitePanel } from "./AdoptionUpdateWebsitePanel";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { todayIso } from "@/lib/format";
import { SECTION_ICONS } from "@/components/hub-icons";
import { loadSenderOptions } from "@/lib/adoption-updates/queries";
import { AdoptionUpdateForm } from "./AdoptionUpdateForm";
import { canTagNote } from "@/lib/note-tags/can";
import { loadTagsForNote } from "@/lib/note-tags/sync";

/** The add and correct pages: same checks, same form. */
export async function AdoptionUpdatePage({
  residentId,
  updateId,
}: {
  residentId: string;
  updateId: string | null;
}) {
  const { t } = await getT();
  const a = t.adoptionUpdates;
  const supabase = await createClient();

  const [residentResult, updateResult, perms, senders] = await Promise.all([
    supabase
      .from("residents")
      .select("id, name, thai_name, resident_code")
      .eq("id", residentId)
      .limit(1)
      .returns<{ id: string; name: string; thai_name: string | null; resident_code: string }[]>(),
    updateId
      ? supabase
          .from("adoption_updates")
          .select("id, received_on, sender_contact_id, note, share_publicly, public_story, public_first_name")
          .eq("id", updateId)
          .eq("resident_id", residentId)
          .limit(1)
          .returns<
            {
              id: string;
              received_on: string;
              sender_contact_id: string | null;
              note: string | null;
              share_publicly: boolean;
              public_story: string | null;
              public_first_name: string | null;
            }[]
          >()
      : null,
    loadPermissions(),
    loadPermissions().then((perms) => loadSenderOptions(supabase, residentId, perms)),
  ]);

  if (residentResult.error) throw new Error(residentResult.error.message);
  const resident = residentResult.data?.[0];
  if (!resident) notFound();
  const update = updateResult?.data?.[0] ?? null;
  if (updateId && !update) notFound();

  let waitingPhotoIds: string[] = [];
  let textState: string | null = null;
  if (update) {
    const [{ data: textRow }, { data: waiting }] = await Promise.all([
      supabase.from("adoption_updates").select("text_approval").eq("id", update.id).maybeSingle<{ text_approval: string | null }>(),
      supabase
        .from("attachments")
        .select("id")
        .eq("owner_type", "resident")
        .eq("owner_id", residentId)
        .eq("adoption_update_id", update.id)
        .is("approved_at", null)
        .is("private_only_at", null)
        .returns<{ id: string }[]>(),
    ]);
    textState = textRow?.text_approval ?? null;
    waitingPhotoIds = (waiting ?? []).map((r) => r.id);
  }

  const displayName = resident.thai_name
    ? `${resident.name} (${resident.thai_name})`
    : resident.name;
  const Icon = SECTION_ICONS["adoption-updates"];
  const blocked = !can(perms, "resident.adoption_news")
    ? a.errors.notAuthorized
    : senders.adoptionCount === 0
      ? a.errors.neverAdopted
      : null;

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link
        href={`/residents/${residentId}/adoption-updates`}
        className="text-sm text-muted hover:text-foreground"
      >
        {a.backToUpdates(displayName)}
      </Link>
      <div>
        <h1 className="text-2xl md:flex md:items-center md:gap-3 font-semibold text-foreground">
          <Icon aria-hidden="true" className="mr-3 inline-block h-6 w-6 shrink-0 align-[-0.15em] text-muted md:mr-0 md:align-baseline" />
          {/* One piece, so the code follows the name instead of becoming its own column. */}
          <span>
            {update ? a.editTitle(displayName) : a.newTitle(displayName)}{" "}
            <span className="text-lg font-normal text-muted">({resident.resident_code})</span>
          </span>
        </h1>
      </div>

      {!blocked && update && (
        <AdoptionUpdateWebsitePanel
          updateId={update.id}
          shared={update.share_publicly}
          waitingPhotoIds={waitingPhotoIds}
          textState={textState}
          canApprovePhotos={can(perms, "photos.approve")}
          canApproveText={can(perms, "text.approve")}
        />
      )}
      {blocked ? (
        <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted">
          {blocked}
        </p>
      ) : (
        <AdoptionUpdateForm
          residentId={residentId}
          update={update}
          adopters={senders.adopters}
          otherContacts={senders.otherContacts}
          defaultSenderId={senders.defaultSenderId}
          today={todayIso()}
          canTagNotes={canTagNote(perms, ["resident.adoption_news"])}
          canAttach={can(perms, "resident.adoption_news")}
          initialNoteTags={update ? await loadTagsForNote(supabase, "adoption_updates", "note", update.id) : []}
        />
      )}
    </main>
  );
}
