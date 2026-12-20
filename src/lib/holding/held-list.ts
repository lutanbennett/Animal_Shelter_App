import { createClient } from "@/lib/supabase/server";
import { loadAppUsersById, appUserLabel } from "@/lib/auth/app-users";
import { heldKind, type HeldListRow, type HeldKind } from "./held-list-rows";

/**
 * The Admin's list of what waits for Google Drive (0587 held_files_list()). The function asks is_admin() itself, so a login that is not an Admin gets
 * no rows whatever this page does; the page also asks requireAdminUser(). No file contents and no platform file id ever reach here.
 */
export type HeldListItem = { id: string; kind: HeldKind; forName: string | null; fileName: string | null; sizeBytes: number; addedBy: string; receivedAt: string; closesAt: string | null; lastError: string | null };

export async function loadHeldList(): Promise<HeldListItem[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("held_files_list");
  const rows = (data ?? []) as HeldListRow[];
  const users = await loadAppUsersById(supabase, rows.map((r) => r.uploaded_by).filter((x): x is string => !!x));
  return rows.map((r) => ({
    id: r.id,
    kind: heldKind(r.inbox, r.owner_type),
    forName: r.owner_name,
    fileName: r.file_name,
    sizeBytes: Number(r.size_bytes),
    addedBy: r.uploaded_by ? appUserLabel(users.get(r.uploaded_by)) : "—",
    receivedAt: r.received_at,
    closesAt: r.expires_at,
    lastError: r.last_error,
  }));
}
