/**
 * Which of a shelter's recorded hosts goes where (#hredr, 0502). Pure, no imports: node tests read it.
 *
 * `platformDomain` is the domain this database mints under (platform_shelter_domain()); a "platform host" is
 * anything under it, and it is the one kind of address that can always be re-pointed.
 */
export type HostRow = { host: string; is_primary: boolean; attach_to_worker: boolean; created_at: string };

export type ShelterAddresses = {
  /** Burned into tags. Null until the shelter has a platform host marked to attach. */
  tagHost: string | null;
  /** The shelter's own website, when it has one that is not a platform host. Recorded, not proved to answer. */
  ownHost: string | null;
};

export const isPlatformHost = (host: string, platformDomain: string | null) => !!platformDomain && host.endsWith(`.${platformDomain}`);

export function shelterAddresses(rows: HostRow[], key: string, platformDomain: string | null): ShelterAddresses {
  const platform = rows
    .filter((r) => r.attach_to_worker && isPlatformHost(r.host, platformDomain))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  // The host named for today's key if it has one, else the first it held: renaming a key moves nothing.
  const tag = platform.find((r) => r.host === `${key}.${platformDomain}`) ?? platform[0];
  const own = rows.find((r) => r.is_primary && !isPlatformHost(r.host, platformDomain));
  return { tagHost: tag?.host ?? null, ownHost: own?.host ?? null };
}

/**
 * Where a scan that arrived on `requestHost` should be sent: the shelter's own address when it came in on a
 * platform host and that address `answers`; otherwise null, and the page is served where it was asked for.
 */
export async function forwardHost(
  requestHost: string | null,
  addresses: ShelterAddresses,
  platformDomain: string | null,
  answers: (host: string) => Promise<boolean>,
): Promise<string | null> {
  const own = addresses.ownHost;
  if (!requestHost || !own || own === requestHost || !isPlatformHost(requestHost, platformDomain)) return null;
  return (await answers(own)) ? own : null;
}

/**
 * Whether `host` is serving THIS shelter, not merely answering: a lapsed domain somebody else has bought also
 * returns 200. It must give back the shelter id from /api/shelter-ping. Every failure is "no".
 */
export async function servesShelter(host: string, shelterId: string, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  try {
    const res = await fetchImpl(`https://${host}/api/shelter-ping`, { cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(1500) });
    if (!res.ok) return false;
    return ((await res.json()) as { shelter?: unknown }).shelter === shelterId;
  } catch {
    return false;
  }
}
