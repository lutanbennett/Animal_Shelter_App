"use server";

import { revalidatePath } from "next/cache";
import { readCurrentLabels, withLabelValues, type LabelValues, type Labels } from "@/lib/i18n/labels";
import { databaseFailure, runWriteAction, type ActionRefusal, type ActionResult, type WriteMessages } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { MIN_SHAPE_AREA, parseShape, shapeArea, type Point } from "@/lib/facility-map/geometry";
import { ROOM_DESCRIPTION_MAX, ROOM_NAME_MAX, cleanRoomDescription, cleanRoomName } from "@/lib/facility-map/rooms";
import { planImageProblem, type PlanImageProblem } from "@/lib/facility-map/plan-image";
import {
  appendHistory,
  readHistory,
  storePlanImage,
  undoableReplace,
  type HistoryEntry,
  type ShapeSnapshot,
} from "@/lib/facility-map/plan-store";
import { userNameOf } from "@/lib/auth/user-name";
import { dbErrorText } from "@/lib/db-error-text";

const refuse = (error: string): ActionRefusal => ({ ok: false, error });

/** The words runWriteAction() needs; the same three for every write here. */
const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

function refreshMapViews() {
  revalidatePath("/admin/facility-map");
  revalidatePath("/enclosures");
}

/**
 * Stores (or, with `null`, clears) where one enclosure or one zone sits on its plan. The shape is
 * re-parsed here with the same `parseShape` the map reads with, so a buggy client cannot store what the
 * map cannot draw; the database's check constraint is the second line, the Lifecycle trigger the third.
 */
export async function saveShape(
  target: "zone" | "enclosure",
  requestId: string,
  id: string,
  shape: Point[] | null,
): Promise<ActionResult<{ shape: Point[] | null }>> {
  const { t } = await getT();
  const supabase = await createClient();
  const e = t.admin.facilityMap.errors;
  return runWriteAction("facilityMap.saveShape", write(t), { id: requestId, action: "facilityMap.saveShape", db: supabase }, async () => {
    if (!can(await loadPermissions(), "facility.enclosures")) return refuse(t.admin.security.errors.adminAccessRequired);

    let value: Point[] | null = null;
    if (shape !== null) {
      value = parseShape(shape);
      if (!value) return refuse(e.badShape);
      if (shapeArea(value) < MIN_SHAPE_AREA) return refuse(e.tooSmall);
    }
    const { data, error } = await supabase
      .from(target === "zone" ? "zones" : "enclosures")
      .update({ map_shape: value })
      .eq("id", id)
      .select("id");
    if (error) return databaseFailure("facilityMap.saveShape", error, t.common);
    if (!data?.length) return refuse(e.notFound);

    refreshMapViews();
    return { ok: true, shape: value };
  });
}

type RoomErrors = { badShape: string; tooSmall: string; roomNameRequired: string; roomNameTooLong: string; roomDescriptionTooLong: string };

/** A drawn room outline, re-parsed as `saveShape` does; a refusal's text when it cannot be stored. */
function roomShape(shape: Point[], e: RoomErrors): Point[] | string {
  const value = parseShape(shape);
  if (!value) return e.badShape;
  if (shapeArea(value) < MIN_SHAPE_AREA) return e.tooSmall;
  return value;
}

/** A room's two names: English required, Thai optional (a label, so typed here, not queued). */
function roomNames(name: string, nameLabels: LabelValues, e: RoomErrors): { name: string; nameLabels: LabelValues } | string {
  const en = cleanRoomName(name);
  if (!en) return e.roomNameRequired;
  const cleaned: LabelValues = {};
  for (const [l, text] of Object.entries(nameLabels)) {
    const v = cleanRoomName(text);
    if ((v?.length ?? 0) > ROOM_NAME_MAX) return e.roomNameTooLong;
    cleaned[l] = v ?? "";
  }
  if (en.length > ROOM_NAME_MAX) return e.roomNameTooLong;
  return { name: en, nameLabels: cleaned };
}

/**
 * Adds a room: a name, and its outline on the plan it was drawn on. A room exists only on the map, so it
 * is created by being drawn; its description is written afterwards beside it. A new room has no `kind`
 * (that column is the three original rooms' legacy, 0175), so the one-per-kind rule never limits it.
 */
export async function addRoom(
  mapId: string,
  requestId: string,
  name: string,
  nameLabels: LabelValues,
  shape: Point[],
): Promise<ActionResult<{ id: string; name: string; labels: Labels; shape: Point[] }>> {
  const { t } = await getT();
  const supabase = await createClient();
  const e = t.admin.facilityMap.errors;
  return runWriteAction("facilityMap.addRoom", write(t), { id: requestId, action: "facilityMap.addRoom", db: supabase }, async () => {
    if (!can(await loadPermissions(), "facility.enclosures")) return refuse(t.admin.security.errors.adminAccessRequired);
    const names = roomNames(name, nameLabels, e);
    if (typeof names === "string") return refuse(names);
    const value = roomShape(shape, e);
    if (typeof value === "string") return refuse(value);
    const labels = withLabelValues(null, "name", names.nameLabels);
    // The room is what it is (names); where it is drawn is its placement on this plan (0198).
    const { data, error } = await supabase.from("map_rooms").insert({ name: names.name, labels }).select("id").single<{ id: string }>();
    if (error) return databaseFailure("facilityMap.addRoom", error, t.common);
    const placed = await supabase.from("map_room_placements").insert({ room_id: data.id, map_id: mapId, shape: value });
    if (placed.error) {
      // A room is never left without a place: take the row back so a refused add stores nothing.
      await supabase.from("map_rooms").delete().eq("id", data.id);
      // 23503: the plan was removed while the editor was open.
      if (placed.error.code === "23503") return refuse(e.notFound);
      return databaseFailure("facilityMap.addRoom", placed.error, t.common);
    }

    refreshMapViews();
    return { ok: true, id: data.id, name: names.name, labels, shape: value };
  });
}

/**
 * Draws a room on the plan that is open: a plan it is already on is reshaped, one it is not on gains a
 * placement. Other plans keep their own outline of it. One row per (room, plan), so this is an upsert.
 */
export async function saveRoomShape(id: string, mapId: string, shape: Point[], requestId: string): Promise<ActionResult<{ shape: Point[] }>> {
  const { t } = await getT();
  const supabase = await createClient();
  const e = t.admin.facilityMap.errors;
  return runWriteAction("facilityMap.saveRoomShape", write(t), { id: requestId, action: "facilityMap.saveRoomShape", db: supabase }, async () => {
    if (!can(await loadPermissions(), "facility.enclosures")) return refuse(t.admin.security.errors.adminAccessRequired);
    const value = roomShape(shape, e);
    if (typeof value === "string") return refuse(value);
    const { error } = await supabase
      .from("map_room_placements")
      .upsert({ room_id: id, map_id: mapId, shape: value }, { onConflict: "room_id,map_id" });
    if (error) {
      // 23503: the room or the plan was removed while the editor was open.
      if (error.code === "23503") return refuse(e.notFound);
      return databaseFailure("facilityMap.saveRoomShape", error, t.common);
    }

    refreshMapViews();
    return { ok: true, shape: value };
  });
}

/**
 * Renames a room and sets what it is for. The names are a label (both typed here); the description is
 * prose, so its Thai is written by the translation queue's triggers (0175) and shown beside the box.
 */
export async function saveRoomDetails(
  id: string,
  requestId: string,
  fields: { name: string; nameLabels: LabelValues; description: string },
): Promise<ActionResult<{ name: string; labels: Labels; description: string | null }>> {
  const { t } = await getT();
  const supabase = await createClient();
  const e = t.admin.facilityMap.errors;
  return runWriteAction("facilityMap.saveRoomDetails", write(t), { id: requestId, action: "facilityMap.saveRoomDetails", db: supabase }, async () => {
    if (!can(await loadPermissions(), "facility.enclosures")) return refuse(t.admin.security.errors.adminAccessRequired);
    const names = roomNames(fields.name, fields.nameLabels, e);
    if (typeof names === "string") return refuse(names);
    const description = cleanRoomDescription(fields.description);
    if ((description?.length ?? 0) > ROOM_DESCRIPTION_MAX) return refuse(e.roomDescriptionTooLong);
    // Merge the listed languages into labels so other languages' keys survive (0506's trigger copies it to _th).
    const cur = await readCurrentLabels(supabase.from("map_rooms").select("labels").eq("id", id).maybeSingle<{ labels: Labels }>());

    if (cur.error) return refuse(await dbErrorText("admin.facility-map", cur.error));
    const labels = withLabelValues(cur?.labels, "name", names.nameLabels);
    const { data, error } = await supabase.from("map_rooms").update({ name: names.name, labels, description }).eq("id", id).select("id");
    if (error) return databaseFailure("facilityMap.saveRoomDetails", error, t.common);
    if (!data?.length) return refuse(e.notFound);

    refreshMapViews();
    revalidatePath("/management/translations");
    return { ok: true, name: names.name, labels, description };
  });
}

/** Takes a room off one plan. Only the placement goes: the room, its text and its other plans stay. */
export async function removeRoomPlacement(roomId: string, mapId: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  const e = t.admin.facilityMap.errors;
  return runWriteAction("facilityMap.removeRoomPlacement", write(t), { id: requestId, action: "facilityMap.removeRoomPlacement", db: supabase }, async () => {
    if (!can(await loadPermissions(), "facility.enclosures")) return refuse(t.admin.security.errors.adminAccessRequired);
    const { data, error } = await supabase.from("map_room_placements").delete().eq("room_id", roomId).eq("map_id", mapId).select("id");
    if (error) return databaseFailure("facilityMap.removeRoomPlacement", error, t.common);
    if (!data?.length) return refuse(e.notFound);

    refreshMapViews();
    return { ok: true };
  });
}

/** Deletes a room from every plan it is on: its outlines (they cascade), names and description. */
export async function deleteRoom(id: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("facilityMap.deleteRoom", write(t), { id: requestId, action: "facilityMap.deleteRoom", db: supabase }, async () => {
    if (!can(await loadPermissions(), "facility.enclosures")) return refuse(t.admin.security.errors.adminAccessRequired);
    const { error } = await supabase.from("map_rooms").delete().eq("id", id);
    if (error) return databaseFailure("facilityMap.deleteRoom", error, t.common);

    refreshMapViews();
    revalidatePath("/management/translations");
    return { ok: true };
  });
}

type Supabase = Awaited<ReturnType<typeof createClient>>;
type PlanRow = { id: string; kind: "overview" | "zone"; zone_id: string | null; image_path: string; width: number; height: number };

/** The shapes drawn on one plan: the zones on the overview, a zone's enclosures on its own, and any room on it. */
async function shapesOn(supabase: Supabase, plan: PlanRow): Promise<ShapeSnapshot> {
  type ShapeRow = { id: string; map_shape: unknown };
  const [places, rooms] = await Promise.all([
    plan.kind === "overview"
      ? supabase.from("zones").select("id, map_shape").not("map_shape", "is", null).returns<ShapeRow[]>()
      : supabase.from("enclosures").select("id, map_shape").eq("zone_id", plan.zone_id!).not("map_shape", "is", null).returns<ShapeRow[]>(),
    supabase
      .from("map_room_placements")
      .select("shape, map_rooms!inner(id, kind, name, labels, description)")
      .eq("map_id", plan.id)
      .returns<{ shape: unknown; map_rooms: { id: string; kind: string | null; name: string; labels: { name?: { th?: string } } | null; description: string | null } }[]>(),
  ]);
  if (places.error) throw places.error;
  if (rooms.error) throw rooms.error;
  const list = (places.data ?? []).flatMap((r) => {
    const shape = parseShape(r.map_shape);
    return shape ? [{ id: r.id, shape }] : [];
  });
  return {
    zones: plan.kind === "overview" ? list : [],
    enclosures: plan.kind === "zone" ? list : [],
    rooms: (rooms.data ?? []).flatMap(({ shape: raw, map_rooms: r }) => {
      const shape = parseShape(raw);
      return shape ? [{ id: r.id, kind: r.kind, name: r.name, name_th: r.labels?.name?.th ?? null, description: r.description, shape }] : [];
    }),
  };
}

/** Takes every shape off one plan (a replace that is a new layout, or an undo of one). Rooms stay; their placements here go. */
async function clearShapesOn(supabase: Supabase, plan: PlanRow) {
  const places =
    plan.kind === "overview"
      ? await supabase.from("zones").update({ map_shape: null }).not("map_shape", "is", null)
      : await supabase.from("enclosures").update({ map_shape: null }).eq("zone_id", plan.zone_id!).not("map_shape", "is", null);
  if (places.error) throw places.error;
  const rooms = await supabase.from("map_room_placements").delete().eq("map_id", plan.id);
  if (rooms.error) throw rooms.error;
}

/**
 * The three original rooms' names, for a history entry written before rooms had stored names (it holds
 * only `kind`). Used for nothing else: every room in the table has its own name since 0175.
 */
const LEGACY_ROOM_NAMES: Record<string, { name: string; labels: { name: { th: string } } }> = {
  medical: { name: "Medical room", labels: { name: { th: "ห้องพยาบาล" } } },
  kitchen: { name: "Kitchen", labels: { name: { th: "ครัว" } } },
  storage: { name: "Storage", labels: { name: { th: "ห้องเก็บของ" } } },
};

/**
 * Puts a snapshot's shapes back, one row each (a plan holds a few dozen at most). A room comes back as
 * the row it was, by its id (the primary key), with its names and description; a description's approved
 * Thai went with the row and is queued again. An entry from before stored names is put back as a new room
 * named from its kind, with no kind, so nothing here depends on the one-per-kind rule.
 */
async function restoreShapes(supabase: Supabase, planId: string, snap: ShapeSnapshot) {
  const writes = [
    ...snap.zones.map((z) => supabase.from("zones").update({ map_shape: z.shape }).eq("id", z.id)),
    ...snap.enclosures.map((x) => supabase.from("enclosures").update({ map_shape: x.shape }).eq("id", x.id)),
  ];
  for (const { error } of await Promise.all(writes)) if (error) throw error;
  // A room comes back as a placement on this plan. A room row that still exists keeps its current names
  // (it may have been renamed since); one that was deleted is put back from the snapshot, by its id.
  for (const r of snap.rooms) {
    let roomId = r.id;
    if (roomId && r.name) {
      const id = roomId;
      const row = { id, name: r.name, labels: r.name_th ? { name: { th: r.name_th } } : {}, description: r.description ?? null };
      const back = await supabase.from("map_rooms").upsert(row, { onConflict: "id", ignoreDuplicates: true });
      if (back.error) throw back.error;
    } else {
      const legacy = r.kind ? LEGACY_ROOM_NAMES[r.kind] : undefined;
      if (!legacy) continue;
      const made = await supabase.from("map_rooms").insert(legacy).select("id").single<{ id: string }>();
      if (made.error) throw made.error;
      roomId = made.data.id;
    }
    if (!roomId) continue;
    const placed = await supabase.from("map_room_placements").upsert({ room_id: roomId, map_id: planId, shape: r.shape }, { onConflict: "room_id,map_id" });
    if (placed.error) throw placed.error;
  }
}

async function who(supabase: Supabase): Promise<HistoryEntry["by"]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { id: user?.id ?? "", name: userNameOf(user) ?? user?.email ?? "" };
}

async function readPlan(supabase: Supabase, planId: string) {
  return supabase.from("facility_maps").select("id, kind, zone_id, image_path, width, height").eq("id", planId).maybeSingle<PlanRow>();
}

/**
 * Adds a plan, or replaces the picture of one, from a file the editor uploads
 * (docs/decisions/2026-10-08-facility-map-plans-uploaded.md).
 *
 *   mode=add      zoneId ("" for the overview)
 *   mode=replace  planId, shapes=keep|clear
 *
 * The file's type and size come from its own bytes (WebP, PNG or JPEG, at most about 5 MB). The new
 * image is stored under a name of its own before the row is touched, and the old one is never deleted,
 * so a failure part-way leaves the plan as it was and a replace can be undone. With shapes=clear, the
 * shapes on the plan are recorded in the plan's history first, then taken off.
 */
export async function uploadPlan(form: FormData, requestId: string): Promise<ActionResult<{ id: string }>> {
  const { t } = await getT();
  const supabase = await createClient();
  const e = t.admin.facilityMap.errors;
  return runWriteAction("facilityMap.uploadPlan", write(t), { id: requestId, action: "facilityMap.uploadPlan", db: supabase }, async () => {
    if (!can(await loadPermissions(), "facility.enclosures")) return refuse(t.admin.security.errors.adminAccessRequired);

    const file = form.get("file");
    if (!(file instanceof Blob) || file.size === 0) return refuse(e.noFile);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const checked = planImageProblem(bytes);
    if ("problem" in checked) return refuse(problemText(e, checked.problem));
    const { type, width, height } = checked.info;
    const by = await who(supabase);
    const mode = form.get("mode");

    if (mode === "add") {
      const zoneId = String(form.get("zoneId") ?? "") || null;
      // Asked first so a refused add stores nothing; the unique index (23505 below) still decides a race.
      const existing = zoneId
        ? await supabase.from("facility_maps").select("id").eq("zone_id", zoneId).limit(1)
        : await supabase.from("facility_maps").select("id").eq("kind", "overview").limit(1);
      if (existing.error) return databaseFailure("facilityMap.uploadPlan", existing.error, t.common);
      if (existing.data.length) return refuse(e.alreadyHasPlan);
      const id = crypto.randomUUID();
      const imagePath = await storePlanImage(id, bytes, type, { newPlan: true });
      const { error } = await supabase
        .from("facility_maps")
        .insert({ id, kind: zoneId ? "zone" : "overview", zone_id: zoneId, image_path: imagePath, width, height });
      if (error) {
        // 23505: that zone (or the overview) already has a plan.
        if (error.code === "23505") return refuse(e.alreadyHasPlan);
        return databaseFailure("facilityMap.uploadPlan", error, t.common);
      }
      await appendHistory(id, { at: new Date().toISOString(), by, action: "add", from: null, to: { image_path: imagePath, width, height }, shapes: "kept" });
      refreshMapViews();
      return { ok: true, id };
    }

    if (mode !== "replace") return refuse(e.notFound);
    const clear = form.get("shapes") === "clear";
    const { data: plan, error: readError } = await readPlan(supabase, String(form.get("planId") ?? ""));
    if (readError) return databaseFailure("facilityMap.uploadPlan", readError, t.common);
    if (!plan) return refuse(e.notFound);

    const imagePath = await storePlanImage(plan.id, bytes, type);
    const cleared = clear ? await shapesOn(supabase, plan) : undefined;
    const { data: updated, error } = await supabase
      .from("facility_maps")
      .update({ image_path: imagePath, width, height })
      .eq("id", plan.id)
      .select("id");
    if (error) return databaseFailure("facilityMap.uploadPlan", error, t.common);
    if (!updated?.length) return refuse(e.notFound);
    // Recorded before the shapes go, so what was taken off can always be put back.
    await appendHistory(plan.id, {
      at: new Date().toISOString(),
      by,
      action: "replace",
      from: { image_path: plan.image_path, width: plan.width, height: plan.height },
      to: { image_path: imagePath, width, height },
      shapes: clear ? "cleared" : "kept",
      cleared,
    });
    if (clear) await clearShapesOn(supabase, plan);

    refreshMapViews();
    return { ok: true, id: plan.id };
  });
}

/**
 * Puts back the picture a replace took away, and, if that replace cleared the shapes, the shapes too
 * (anything placed on the new picture since is taken off, because it was placed on a layout that is
 * no longer shown). Only the latest replace, and only while the plan still shows its picture.
 */
export async function undoReplace(planId: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  const e = t.admin.facilityMap.errors;
  return runWriteAction("facilityMap.undoReplace", write(t), { id: requestId, action: "facilityMap.undoReplace", db: supabase }, async () => {
    if (!can(await loadPermissions(), "facility.enclosures")) return refuse(t.admin.security.errors.adminAccessRequired);
    const { data: plan, error: readError } = await readPlan(supabase, planId);
    if (readError) return databaseFailure("facilityMap.undoReplace", readError, t.common);
    if (!plan) return refuse(e.notFound);

    const last = undoableReplace(await readHistory(plan.id), plan.image_path);
    if (!last?.from) return refuse(e.nothingToUndo);

    const { error } = await supabase.from("facility_maps").update(last.from).eq("id", plan.id);
    if (error) return databaseFailure("facilityMap.undoReplace", error, t.common);
    await appendHistory(plan.id, {
      at: new Date().toISOString(),
      by: await who(supabase),
      action: "undo",
      from: last.to,
      to: last.from,
      shapes: last.shapes,
      cleared: last.shapes === "cleared" ? await shapesOn(supabase, plan) : undefined,
    });
    if (last.shapes === "cleared" && last.cleared) {
      await clearShapesOn(supabase, plan);
      await restoreShapes(supabase, plan.id, last.cleared);
    }

    refreshMapViews();
    return { ok: true };
  });
}

function problemText(e: { wrongType: string; tooLarge: string; pictureTooSmall: string; pictureTooBig: string }, problem: PlanImageProblem) {
  return { type: e.wrongType, tooLarge: e.tooLarge, tooSmall: e.pictureTooSmall, tooBig: e.pictureTooBig }[problem];
}

/** Drops a plan. The shapes drawn on it stay on their enclosures and come back if a plan is added again. */
export async function removePlan(planId: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("facilityMap.removePlan", write(t), { id: requestId, action: "facilityMap.removePlan", db: supabase }, async () => {
    if (!can(await loadPermissions(), "facility.enclosures")) return refuse(t.admin.security.errors.adminAccessRequired);
    const { error } = await supabase.from("facility_maps").delete().eq("id", planId);
    if (error) return databaseFailure("facilityMap.removePlan", error, t.common);

    refreshMapViews();
    return { ok: true };
  });
}
