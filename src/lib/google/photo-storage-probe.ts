/**
 * The storage probe's rule, apart from Drive so it can be tested with a stubbed slow answer (#nodoc t53).
 * A SLOW answer (over timeoutMs) is UNKNOWN, not "working": the app stays usable (a passing fault does not grey it out) but the
 * answer is flagged `unknown` and remembered for only UNKNOWN_TTL_MS, so a held page's line is not hidden for a whole minute.
 */
export const PROBE_TTL_MS = 60_000;
export const UNKNOWN_TTL_MS = 5_000;
export const PROBE_TIMEOUT_MS = 3_000;

export type ProbeAnswer = { usable: boolean; unknown: boolean; ttlMs: number };

export async function probeConnection(check: () => Promise<boolean>, timeoutMs = PROBE_TIMEOUT_MS): Promise<ProbeAnswer> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const answer = await Promise.race([
    check().then((usable): ProbeAnswer => ({ usable, unknown: false, ttlMs: PROBE_TTL_MS }), (): ProbeAnswer => ({ usable: true, unknown: true, ttlMs: UNKNOWN_TTL_MS })),
    new Promise<ProbeAnswer>((resolve) => (timer = setTimeout(() => resolve({ usable: true, unknown: true, ttlMs: UNKNOWN_TTL_MS }), timeoutMs))),
  ]);
  clearTimeout(timer);
  return answer;
}
