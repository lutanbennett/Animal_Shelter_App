/**
 * Where a held photo with no resident is filed (#hldrs t3, 0587), as a pure rule so each awkward case is tested (held-pending-photo.test.mjs).
 * The live route /api/photos/pending files it in Unsorted/<enclosure name>, or Unsorted/<NO_PLACE_FOLDER> for no place. The drain asks the same,
 * and when the enclosure has been renamed or removed since the photo was taken:
 *  - renamed: it is filed under the enclosure's name NOW, and the row names the same enclosure;
 *  - removed (or never named): it is filed under the no-place folder and the row has no enclosure, so someone can still identify it. Never lost, never refused.
 */
export type HeldPendingTarget = { folderName: string; enclosureId: string | null; reason: "place" | "no_place" | "place_gone" };

export function heldPendingTarget(
  heldEnclosureId: string | null,
  enclosure: { id: string; name: string } | null,
  noPlaceFolder: string,
): HeldPendingTarget {
  if (heldEnclosureId === null) return { folderName: noPlaceFolder, enclosureId: null, reason: "no_place" };
  if (!enclosure || !enclosure.name.trim()) return { folderName: noPlaceFolder, enclosureId: null, reason: "place_gone" };
  return { folderName: enclosure.name.trim().replace(/\//g, "-"), enclosureId: enclosure.id, reason: "place" };
}
