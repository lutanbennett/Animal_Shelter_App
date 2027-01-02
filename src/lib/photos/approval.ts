import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { appUserLabel, loadAppUsersById } from "@/lib/auth/app-users";
import { can, type Permissions } from "@/lib/permissions/can";
import { queueRows } from "@/lib/photos/queue-paging";

/**
 * One resident photo waiting for Management (attachments.approved_at is null, 0217). The queue page draws a list of
 * these. A second kind of waiting row (a photo tagged to an enclosure, 0218) is its own loader and its own card
 * beside this one, not another shape in this type: docs/decisions/2026-10-17-photo-approval-queue.md.
 */
export type WaitingPhoto = {
  id: string;
  driveFileId: string;
  fileName: string | null;
  uploadedAt: string;
  dateTaken: string | null;
  residentId: string;
  residentName: string;
  residentCode: string;
  /** The animal is already shown on the public website, so approving this photo can put it there too. */
  residentPublic: boolean;
  /** Who filed it: the login's name, else email; "—" when the login is gone. */
  addedBy: string;
  /** A clip rather than a still (0229): the queue shows a player. */
  isVideo: boolean;
};

type Row = {
  id: string;
  drive_file_id: string;
  file_name: string | null;
  uploaded_at: string;
  date_taken: string | null;
  owner_id: string;
  uploaded_by: string | null;
  media_kind: string | null;
};

/** Whether this login sees the queue: the one activity that may approve (0217 refuses anyone else). */
export const canApprovePhotos = (perms: Permissions | null | undefined): boolean => can(perms, "photos.approve");

/** Oldest first, so the photo that has waited longest is the one on top. */
export async function loadWaitingPhotos(supabase: SupabaseClient, page: number): Promise<WaitingPhoto[]> {
  const { data, error: readError } = await supabase
    .from("attachments")
    .select("id, drive_file_id, file_name, uploaded_at, date_taken, owner_id, uploaded_by, media_kind")
    .eq("owner_type", "resident")
    .is("approved_at", null)
    .is("private_only_at", null)
    .order("uploaded_at", { ascending: true })
    .order("id", { ascending: true })
    .range(...queueRows(page))
    .returns<Row[]>();
  // A failed read is not an empty approval queue (CR-30).
  if (readError) throw new Error(readError.message);
  const rows = data ?? [];
  if (rows.length === 0) return [];

  const [{ data: residents }, users] = await Promise.all([
    supabase
      .from("residents")
      .select("id, name, resident_code, is_public_visible")
      .in("id", [...new Set(rows.map((r) => r.owner_id))])
      .returns<{ id: string; name: string; resident_code: string; is_public_visible: boolean }[]>(),
    loadAppUsersById(supabase, rows.flatMap((r) => (r.uploaded_by ? [r.uploaded_by] : []))),
  ]);
  const byId = new Map((residents ?? []).map((r) => [r.id, r]));

  return rows.flatMap((r) => {
    const resident = byId.get(r.owner_id);
    // A resident this login cannot read is a photo it cannot judge: leave it off rather than show a nameless one.
    if (!resident) return [];
    return [
      {
        id: r.id,
        driveFileId: r.drive_file_id,
        fileName: r.file_name,
        uploadedAt: r.uploaded_at,
        dateTaken: r.date_taken,
        residentId: resident.id,
        residentName: resident.name,
        residentCode: resident.resident_code,
        residentPublic: resident.is_public_visible === true,
        addedBy: r.uploaded_by ? appUserLabel(users.get(r.uploaded_by)) : "—",
        isVideo: r.media_kind === "video",
      },
    ];
  });
}

/**
 * One photo filed on a fundraising event, waiting (0314). Its own shape and loader beside the resident one, as the
 * enclosure-tagged photos are: it has an event, not a resident.
 */
export type WaitingEventPhoto = {
  id: string;
  driveFileId: string;
  fileName: string | null;
  uploadedAt: string;
  addedBy: string;
  /** Null only when the event has since been deleted: waiting_event_titles() (0334) names every event with a waiting photo to a login that may approve, with no other column. */
  eventTitle: string | null;
  /** The event's own date (yyyy-mm-dd), from the same waiting_event_titles() row as the title; null exactly when the title is. */
  eventDate: string | null;
};

export async function loadWaitingEventPhotos(supabase: SupabaseClient, page: number): Promise<WaitingEventPhoto[]> {
  const { data, error: readError } = await supabase
    .from("attachments")
    .select("id, drive_file_id, file_name, uploaded_at, owner_id, uploaded_by")
    .eq("owner_type", "event")
    .is("approved_at", null)
    .is("private_only_at", null)
    .order("uploaded_at", { ascending: true })
    .order("id", { ascending: true })
    .range(...queueRows(page))
    .returns<{ id: string; drive_file_id: string; file_name: string | null; uploaded_at: string; owner_id: string; uploaded_by: string | null }[]>();
  // A failed read is not an empty approval queue (CR-30).
  if (readError) throw new Error(readError.message);
  const rows = data ?? [];
  if (rows.length === 0) return [];

  const [{ data: eventRows }, users] = await Promise.all([
    supabase.rpc("waiting_event_titles"),
    loadAppUsersById(supabase, rows.flatMap((r) => (r.uploaded_by ? [r.uploaded_by] : []))),
  ]);
  const events = (eventRows ?? []) as { id: string; title: string; event_date: string }[];
  const byId = new Map(events.map((e) => [e.id, e]));

  return rows.map((r) => ({
    id: r.id,
    driveFileId: r.drive_file_id,
    fileName: r.file_name,
    uploadedAt: r.uploaded_at,
    addedBy: r.uploaded_by ? appUserLabel(users.get(r.uploaded_by)) : "—",
    eventTitle: byId.get(r.owner_id)?.title ?? null,
    eventDate: byId.get(r.owner_id)?.event_date ?? null,
  }));
}

/**
 * One photo filed in a project folder, waiting (0316). A project folder is public only when it is a published sub-folder, but
 * every waiting image is listed: an approver judges it before the folder is ever published.
 */
export type WaitingProjectPhoto = {
  id: string;
  driveFileId: string;
  isVideo: boolean;
  fileName: string | null;
  uploadedAt: string;
  addedBy: string;
  /** Null when this login may approve but not read projects: the photo is judged on its own. */
  projectName: string | null;
};

export async function loadWaitingProjectPhotos(supabase: SupabaseClient, page: number): Promise<WaitingProjectPhoto[]> {
  const { data, error: readError } = await supabase
    .from("attachments")
    .select("id, drive_file_id, file_name, uploaded_at, owner_id, uploaded_by, media_kind")
    .eq("owner_type", "project")
    .is("approved_at", null)
    .is("private_only_at", null)
    .order("uploaded_at", { ascending: true })
    .order("id", { ascending: true })
    .range(...queueRows(page))
    .returns<{ id: string; drive_file_id: string; file_name: string | null; uploaded_at: string; owner_id: string; uploaded_by: string | null; media_kind: string }[]>();
  // A failed read is not an empty approval queue (CR-30).
  if (readError) throw new Error(readError.message);
  const rows = data ?? [];
  if (rows.length === 0) return [];

  const [{ data: folders }, users] = await Promise.all([
    supabase
      .from("project_folders")
      .select("id, name")
      .in("id", [...new Set(rows.map((r) => r.owner_id))])
      .returns<{ id: string; name: string }[]>(),
    loadAppUsersById(supabase, rows.flatMap((r) => (r.uploaded_by ? [r.uploaded_by] : []))),
  ]);
  const names = new Map((folders ?? []).map((f) => [f.id, f.name]));

  return rows.map((r) => ({
    id: r.id,
    driveFileId: r.drive_file_id,
    isVideo: r.media_kind === "video",
    fileName: r.file_name,
    uploadedAt: r.uploaded_at,
    addedBy: r.uploaded_by ? appUserLabel(users.get(r.uploaded_by)) : "—",
    projectName: names.get(r.owner_id) ?? null,
  }));
}

/** One photo or video filed on an origin, waiting (0674). Approving it puts it on the website page of every listed animal from that origin. */
export type WaitingOriginMedia = {
  id: string;
  driveFileId: string;
  uploadedAt: string;
  addedBy: string;
  isVideo: boolean;
  /** Null when this login may approve but not read origins. */
  originName: string | null;
};

export async function loadWaitingOriginMedia(supabase: SupabaseClient, page: number): Promise<WaitingOriginMedia[]> {
  const { data, error: readError } = await supabase
    .from("attachments")
    .select("id, drive_file_id, uploaded_at, owner_id, uploaded_by, media_kind")
    .eq("owner_type", "group_origin")
    .is("approved_at", null)
    .is("private_only_at", null)
    .order("uploaded_at", { ascending: true })
    .order("id", { ascending: true })
    .range(...queueRows(page))
    .returns<{ id: string; drive_file_id: string; uploaded_at: string; owner_id: string; uploaded_by: string | null; media_kind: string | null }[]>();
  // A failed read is not an empty approval queue (CR-30).
  if (readError) throw new Error(readError.message);
  const rows = data ?? [];
  if (rows.length === 0) return [];

  const [{ data: origins }, users] = await Promise.all([
    supabase
      .from("group_origins")
      .select("id, name")
      .in("id", [...new Set(rows.map((r) => r.owner_id))])
      .returns<{ id: string; name: string }[]>(),
    loadAppUsersById(supabase, rows.flatMap((r) => (r.uploaded_by ? [r.uploaded_by] : []))),
  ]);
  const names = new Map((origins ?? []).map((o) => [o.id, o.name]));

  return rows.map((r) => ({
    id: r.id,
    driveFileId: r.drive_file_id,
    uploadedAt: r.uploaded_at,
    addedBy: r.uploaded_by ? appUserLabel(users.get(r.uploaded_by)) : "—",
    isVideo: r.media_kind === "video",
    originName: names.get(r.owner_id) ?? null,
  }));
}

export type WaitingCounts = { residents: number; who: number; events: number; projects: number; origins: number };

/** How many photos wait in each list, without loading any of them. Each count carries its own error. */
export async function countWaitingByKind(supabase: SupabaseClient) {
  const ofOwner = (owner: "resident" | "event" | "project" | "group_origin") =>
    supabase
      .from("attachments")
      .select("id", { count: "exact", head: true })
      .eq("owner_type", owner)
      .is("approved_at", null)
      .is("private_only_at", null);
  const [residents, who, events, projects, origins] = await Promise.all([
    ofOwner("resident"),
    // Photos tagged to an enclosure wait too (0218).
    supabase.from("pending_photos").select("id", { count: "exact", head: true }),
    // And photos filed on a fundraising event (0314).
    ofOwner("event"),
    // And photos filed in a project folder (0316).
    ofOwner("project"),
    // And photos and videos filed on an origin (0674).
    ofOwner("group_origin"),
  ]);
  return {
    error: residents.error ?? who.error ?? events.error ?? projects.error ?? origins.error,
    counts: { residents: residents.count ?? 0, who: who.count ?? 0, events: events.count ?? 0, projects: projects.count ?? 0, origins: origins.count ?? 0 } as WaitingCounts,
  };
}

/** The count on the home tile; undefined for a login that cannot approve, so no tile is drawn for it. */
export async function countPhotosWaiting(supabase: SupabaseClient, perms: Permissions | null): Promise<number | undefined> {
  if (!canApprovePhotos(perms)) return undefined;
  const { counts } = await countWaitingByKind(supabase);
  return counts.residents + counts.who + counts.events + counts.projects + counts.origins;
}
