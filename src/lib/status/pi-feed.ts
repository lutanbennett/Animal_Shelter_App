/**
 * One read of the Pi's health feed shared by every Pi check in a run (#pjmal, folded into #stspl).
 *
 * The alert run is on the Worker, which can reach neither NUT nor the Pi's disks, so the UPS, the Drive mirror and the
 * spare clone are all read from the Pi's own GET /api/status/health (the feed Home Assistant reads), with the origin
 * key and STATUS_READ_TOKEN. They run in parallel inside one runHealthChecks(), so without this each made its own
 * fetch of the same URL. This fetch-shaped wrapper answers every caller within a few seconds from the one response.
 * NO NEW PI ROUTE.
 */
const SHARE_FOR_MS = 10_000;
let memo: { url: string; at: number; answer: Promise<{ status: number; text: string }> } | null = null;

export function sharedFeedFetch(fetchImpl: typeof fetch = fetch, clock: () => number = Date.now): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    const now = clock();
    if (!memo || memo.url !== url || now - memo.at > SHARE_FOR_MS) {
      memo = { url, at: now, answer: fetchImpl(url, init).then(async (r) => ({ status: r.status, text: await r.text() })) };
      // A failed read is not cached past this run's burst: the next run asks again.
      memo.answer.catch(() => {
        memo = null;
      });
    }
    const { status, text } = await memo.answer;
    return new Response(text, { status });
  }) as typeof fetch;
}
