import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { getShelterCalendarStatus } from "./shelter-calendar-status";
import { getShelterDriveStatus } from "./shelter-drive-status";
import { connectedAt, type ConnectKind } from "./shelter-google-connect-decide";

/**
 * When the shelter being served's current Google connection was made, for the Settings status lines (#clmod): one row per shelter,
 * so a new connection replaces the old one and nothing else says so. It guards itself: nothing is read unless shelter_drive_status()
 * or shelter_calendar_status() returns a row, which the database does for Admin only. Not a permission; it grants no access to anyone.
 */
export async function getConnectedAt(kind: ConnectKind): Promise<string | null> {
  if (!(await (kind === "drive" ? getShelterDriveStatus() : getShelterCalendarStatus()))) return null;
  const shelterId = await actingShelterId();
  if (!shelterId) return null;
  const { data } = await createAdminClient({ shelterId })
    .from(kind === "drive" ? "shelter_drive_credentials" : "shelter_calendar_credentials")
    .select("created_at, updated_at")
    .eq("shelter_id", shelterId)
    .maybeSingle<{ created_at: string; updated_at: string }>();
  return connectedAt(data?.created_at, data?.updated_at);
}
