// Each shelter's picture on the release email (#mlogo). The rule is chooseMailLogo() (src/lib/mail-logo.ts); these are its reads
// for a Node script, the same queries as shelterMailLogoUrl() in src/lib/shelter-settings.ts, over PostgREST. The caller's `rest`
// holds the service-role key, so this file reads no key of its own. Every read is keyed by the shelter or by the host.
import { chooseMailLogo } from "../../src/lib/mail-logo.ts";

const TIMEOUT_MS = 10_000; // A slow read ends in the product mark, never in a mail that is not sent.

/** `rest(path, init)` answers parsed JSON from `<supabase>/rest/v1/<path>`, or throws. */
export function restMailLogoReads(rest) {
  const signal = () => AbortSignal.timeout(TIMEOUT_MS);
  return {
    async logoFileId(id) {
      const rows = await rest(`site_content?select=logo_drive_file_id&shelter_id=eq.${encodeURIComponent(id)}`, { signal: signal() });
      return rows[0]?.logo_drive_file_id ?? null;
    },
    async hosts(id) {
      const rows = await rest(`shelter_hosts?select=host&shelter_id=eq.${encodeURIComponent(id)}&order=is_primary.desc,attach_to_worker.desc,created_at`, {
        signal: signal(),
      });
      return rows.map((r) => r.host);
    },
    async resolve(host) {
      const site = await rest(`rpc/resolve_shelter_site?p_host=${encodeURIComponent(host)}`, { signal: signal() });
      return { id: site?.id ?? null };
    },
  };
}

/** The shelters with `logoUrl` set on each: its own logo, else `fallbackUrl`. Never throws for a failed read. */
export async function withShelterLogos(shelters, rest, fallbackUrl, preferredHost) {
  const reads = restMailLogoReads(rest);
  return Promise.all(shelters.map(async (s) => ({ ...s, logoUrl: await chooseMailLogo(s.id, reads, fallbackUrl, preferredHost) })));
}
