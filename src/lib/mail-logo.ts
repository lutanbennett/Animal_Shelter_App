/**
 * Which picture a shelter's mail carries (#mlogo; docs/decisions/2026-12-08-shelter-logo-on-mail.md). Pure, no imports:
 * node tests read it; shelterMailLogoUrl() in shelter-settings.ts supplies the reads.
 *
 * The shelter's own logo, served by /api/shelter-logo on the shelter's OWN host: a mail client fetches with no session,
 * and that route reads the shelter from the host. So the host must resolve to this shelter. Whether its website is open,
 * locked or off makes no difference: the route is public either way (2026-12-10-shelter-logo-public-route.md). No logo,
 * or no host of its own, is `fallbackUrl`, the product mark; never another shelter's logo.
 */
export type MailLogoReads = {
  /** The shelter's recorded addresses, best first. */
  hosts(shelterId: string): Promise<string[]>;
  /** Which shelter an address serves. */
  resolve(host: string): Promise<{ id: string | null }>;
  /** This shelter's site_content.logo_drive_file_id. */
  logoFileId(shelterId: string): Promise<string | null>;
};

export async function chooseMailLogo(
  shelterId: string | null | undefined,
  reads: MailLogoReads,
  fallbackUrl: string | undefined,
  /** The address the mail is already linking to, tried first when it is one of this shelter's. */
  preferredHost?: string | null,
): Promise<string | undefined> {
  if (!shelterId) return fallbackUrl;
  try {
    const fileId = await reads.logoFileId(shelterId);
    if (!fileId) return fallbackUrl;
    const hosts = [...(preferredHost ? [preferredHost] : []), ...(await reads.hosts(shelterId))];
    for (const host of new Set(hosts)) {
      const site = await reads.resolve(host);
      // No width: Drive's resized copy loses a PNG's transparency (2026-11-21-logo-served-as-original.md).
      if (site.id === shelterId) return `https://${host}/api/shelter-logo?v=${encodeURIComponent(fileId)}`;
    }
  } catch (err) {
    // A picture is never worth losing the mail over.
    console.error(`mail-logo: ${(err as Error)?.message ?? err}`);
  }
  return fallbackUrl;
}
