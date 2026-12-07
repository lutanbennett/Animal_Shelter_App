import "server-only";
import { isSiteHostname } from "@/lib/site-hosts";
import { getPublicOrigin } from "@/lib/site-origin";
import { forwardHost, servesShelter } from "./hosts";
import { servingAddresses, type ServingAddresses } from "./shelter-addresses";

/** Remembered for a minute per host, so a list of tags or a burst of scans asks once. */
const probes = new Map<string, { ok: boolean; until: number }>();

async function answers(host: string, shelterId: string): Promise<boolean> {
  const key = `${shelterId} ${host}`;
  const hit = probes.get(key);
  if (hit && hit.until > Date.now()) return hit.ok;
  const ok = await servesShelter(host, shelterId);
  probes.set(key, { ok, until: Date.now() + 60_000 });
  return ok;
}

const fallback = async () => (await getPublicOrigin())?.origin ?? null;

/**
 * FOR ANYTHING PRINTED OR PROGRAMMED: QR sheets and RFID cards. Read by a scanner, never by a person, and it
 * stays on the kennel for years, so it names the platform host (`<key>.<platform domain>`), which can always
 * be re-pointed. NOT the link to paste on social media: that is getShareOrigin().
 * docs/decisions/2026-12-07-shelter-subdomain-day-one.md. With no platform host recorded, the public address.
 */
export async function getTagOrigin(): Promise<string | null> {
  const a = await servingAddresses();
  return a?.tagHost ? `https://${a.tagHost}` : fallback();
}

/**
 * FOR LINKS PEOPLE READ AND PASS ON: the shelter's own address, its name in public, while it is serving this
 * shelter; otherwise the platform host. NEVER print or program this one: a shelter can lose its own domain.
 */
export async function getShareOrigin(): Promise<string | null> {
  const a: ServingAddresses | null = await servingAddresses();
  if (a?.ownHost && (await answers(a.ownHost, a.shelterId))) return `https://${a.ownHost}`;
  return a?.tagHost ? `https://${a.tagHost}` : fallback();
}

/**
 * For a scan of /r/ or /e/ (src/proxy.ts): the shelter's own address when the request came in on its platform host and
 * that address is serving it, else null. Asked in the proxy, BEFORE the sign-in gate: a shelter with its website closed
 * must still send staff to the address they are signed in on, not to a sign-in page on the platform host.
 */
export async function ownAddressFor(host: string | null, shelterId: string | null): Promise<string | null> {
  // No shelter or a configured address: never a platform host, so nothing is read.
  if (!host || !shelterId || isSiteHostname(host)) return null;
  const a = await servingAddresses(shelterId);
  if (!a) return null;
  return forwardHost(host, a, a.platformDomain, (own) => answers(own, a.shelterId));
}
