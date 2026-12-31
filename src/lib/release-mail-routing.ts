import type { Release, ReleaseNote } from "./releases";
import { buildReleaseMail, type ReleaseMail } from "./release-mail.ts";

/**
 * Who a release email is for, and what it says to each (#rmaud). Pure, and imports only types and release-mail.ts, so
 * scripts/deploy.mjs can load it by type stripping and node tests can read it.
 *
 * Two recipient classes, one email each:
 *  - the PRODUCT administrators: only `platform: true` notes, under the product's name;
 *  - each SHELTER's admins: every note except the product ones (untagged, card-tagged and `admin: true`: Admin sits outside
 *    the card system and sees every card note, as /releases does), under THAT shelter's name.
 * A class with no note to read gets no email, so a release whose notes are all product-level mails no shelter at all.
 * No role is named here; who counts as an admin is decided by the caller from `roles.is_admin`.
 */
const isPlatform = (n: ReleaseNote) => typeof n !== "string" && "platform" in n && n.platform === true;

export type MailClass = "platform" | "shelter";

export function releasesForClass(list: Release[], cls: MailClass): Release[] {
  return list
    .map((rel) => ({ ...rel, notes: rel.notes.filter((n) => isPlatform(n) === (cls === "platform")) }))
    .filter((rel) => rel.notes.length > 0);
}

export type MailShelter = { id: string; names: { displayName: string; shortName: string }; admins: string[]; logoUrl?: string };
export type RoutedMail = { audience: "platform" | string; to: string[]; mail: ReleaseMail; senderName?: string };

export function routeReleaseMails(
  list: Release[],
  siteOrigin: string,
  productNames: { displayName: string; shortName: string },
  productAdmins: string[],
  shelters: MailShelter[],
  /** The product mark: the product administrators' picture, and any shelter's that brings none of its own. */
  logoUrl?: string,
): RoutedMail[] {
  const out: RoutedMail[] = [];
  const platformReleases = releasesForClass(list, "platform");
  const platformTo = [...new Set(productAdmins)];
  if (platformReleases.length && platformTo.length) {
    out.push({ audience: "platform", to: platformTo, mail: buildReleaseMail(platformReleases, siteOrigin, productNames, logoUrl) });
  }
  const shelterReleases = releasesForClass(list, "shelter");
  if (shelterReleases.length) {
    for (const s of shelters) {
      const to = [...new Set(s.admins)];
      if (to.length) out.push({ audience: s.id, to, senderName: s.names.displayName, mail: buildReleaseMail(shelterReleases, siteOrigin, s.names, s.logoUrl ?? logoUrl) });
    }
  }
  return out;
}
