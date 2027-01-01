import { ResidentWebsitePanel } from "@/app/residents/[id]/edit/ResidentWebsitePanel";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { createClient } from "@/lib/supabase/server";

/**
 * The resident's own website box on a fundraiser page (#pgfx2 t6): the same box and approvals as on Edit resident, so an
 * animal a fundraiser lists can be approved from there. `heading` tells it apart from the fundraiser's own box.
 */
export async function ResidentWebsiteSection({
  residentId,
  listedByFundraiser,
  heading,
  notListedHow,
}: {
  residentId: string;
  listedByFundraiser: boolean;
  heading: string;
  notListedHow: string;
}) {
  const supabase = await createClient();
  const [perms, row, waiting] = await Promise.all([
    loadPermissions(),
    supabase.from("residents").select("is_public_visible, text_approval").eq("id", residentId).maybeSingle<{ is_public_visible: boolean; text_approval: string | null }>(),
    supabase.from("attachments").select("id").eq("owner_type", "resident").eq("owner_id", residentId).is("approved_at", null).is("private_only_at", null).returns<{ id: string }[]>(),
  ]);
  if (!row.data) return null;
  return (
    <ResidentWebsitePanel
      residentId={residentId}
      listed={row.data.is_public_visible || listedByFundraiser}
      waitingPhotoIds={(waiting.data ?? []).map((r) => r.id)}
      textState={row.data.text_approval}
      canApprovePhotos={can(perms, "photos.approve")}
      canApproveText={can(perms, "text.approve")}
      heading={heading}
      notListedHow={notListedHow}
    />
  );
}
