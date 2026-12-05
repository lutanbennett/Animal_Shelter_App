/**
 * Updates from adopters (0097). Plain data, safe to import from client
 * components and from drive.ts.
 */

import { contactNameEmbed } from "@/lib/contacts/visibility";
import type { Permissions } from "@/lib/permissions/can";

/**
 * How the news came in — the codes adoption_updates_channel allows. The
 * dictionaries label them (t.adoptionUpdates.channels); the database only
 * ever holds the code. Growing the list is one migration (a CHECK, not an
 * enum) plus a line in each dictionary.
 */
export const ADOPTION_UPDATE_CHANNELS = ["line", "facebook", "email", "visit", "app", "website"] as const;
export type AdoptionUpdateChannel = (typeof ADOPTION_UPDATE_CHANNELS)[number];

export function isAdoptionUpdateChannel(value: unknown): value is AdoptionUpdateChannel {
  return (ADOPTION_UPDATE_CHANNELS as readonly unknown[]).includes(value);
}

/** Residents/<Name> (<ID>)/Adoption updates/<YYYYMMDD>/ in Drive. */
export const ADOPTION_UPDATES_FOLDER = "Adoption updates";

/**
 * Where an adopter's photo came from, read through
 * attachments.adoption_update_id in one embed wherever a resident photo is
 * listed (RESIDENT_PHOTO_SELECT). Null on a photo the shelter took.
 * `sender` is null when nobody was recorded, or for a role that cannot read
 * contacts (a doctor) — the photo still says it came from an adopter.
 */
export type PhotoProvenance = {
  id: string;
  received_on: string;
  channel: string;
  sender: { name: string } | null;
};

/**
 * The attachments columns every resident photo list reads, provenance
 * included, so a photo never loses where it came from on one page and
 * keeps it on another. The embed names the composite foreign key
 * (adoption_update_id, owner_id) → adoption_updates (id, resident_id).
 */
export function residentPhotoSelect(perms: Permissions | null | undefined): string {
  return photoSelectWith(contactNameEmbed(perms));
}

function photoSelectWith(senderEmbed: string): string {
  return `id, drive_file_id, file_name, sub_folder, date_taken, approved_at, approval, media_kind, duration_ms, adoption_update:adoption_updates!attachments_adoption_update_fk(id, received_on, channel, sender:${senderEmbed})`;
}

/**
 * The staff view of it, for the pages only staff reach: the sender's name
 * through picker_contacts, which staff, Management and Admin all read (0170).
 */
export const RESIDENT_PHOTO_SELECT = photoSelectWith("picker_contacts(name)");
