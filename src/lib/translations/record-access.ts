import { can } from "@/lib/permissions/can";
import type { Permissions } from "@/lib/permissions/can";

/**
 * What the page behind each kind's "open the record" link asks of a login (#trnam t2), keyed by
 * `translations.table_name`: the same activity and level as that page's own requirePermission(), so the
 * link and the page cannot disagree. record-names.test.mjs fails when a translatable kind is missing here.
 */
export const RECORD_ACCESS: Record<string, (perms: Permissions | null) => boolean> = {
  residents: (p) => can(p, "resident.record", "read"),
  adoption_updates: (p) => can(p, "resident.record", "read"),
  project_folders: (p) => can(p, "projects.folders", "read"),
  attachments: (p) => can(p, "projects.folders", "read"),
  maintenance: (p) => can(p, "maintenance.jobs", "read"),
  // The Website page asks Read, but the Pages and Donate tabs are only drawn for website.content itself.
  site_pages: (p) => can(p, "website.content"),
  donation_channels: (p) => can(p, "website.content"),
  // A friend is a contact or a supplier; recordLink() asks the one the path points at.
  shelter_friends: (p) => can(p, "contacts.browse") || can(p, "suppliers.directory", "read"),
  recurring_jobs: (p) => can(p, "recurring.manage"),
  map_rooms: (p) => can(p, "facility.enclosures", "edit"),
  enclosures: (p) => can(p, "facility.enclosures", "read"),
  appeals: (p) => can(p, "appeal.run"),
  fundraising_events: (p) => can(p, "events.run"),
  merch_products: (p) => can(p, "merch.manage", "read"),
  shop_links: (p) => can(p, "shop.manage", "read"),
  group_origins: (p) => can(p, "reference.origins", "read"),
};

/** The record's address if this login's cards open it, else null. */
export function recordLink(perms: Permissions | null, table: string, path: string | null): string | null {
  if (!path) return null;
  if (table === "shelter_friends") {
    const ok = path.startsWith("/suppliers/") ? can(perms, "suppliers.directory", "read") : can(perms, "contacts.browse");
    return ok ? path : null;
  }
  return RECORD_ACCESS[table]?.(perms) ? path : null;
}
