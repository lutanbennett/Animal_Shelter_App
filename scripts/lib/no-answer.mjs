// "No answer" is not an answer (#pvfnc t2). A request the Data API never judged says nothing about what anon may do, so
// it is retried and then thrown, for the caller to record as inconclusive: never as a leak and never as a pass.
// docs/decisions/2026-12-30-public-views-functions.md

export class NoAnswer extends Error {}

/** Did this HTTP reply come from something other than a judgement on the request (gateway, rate limit, database away)? */
export function isNoAnswer(status, body) {
  if (status === 408 || status === 429) return true;
  if (status < 500) return false;
  let code;
  try {
    code = JSON.parse(body).code;
  } catch {
    return true; // a gateway's own page
  }
  // A Postgres or PostgREST error is an answer, except the ones that mean it could not run the request at all:
  // no connection (08, PGRST000-003), out of resources (53) or cancelled / shutting down (57).
  return !code || /^(08|53|57|PGRST00[0-3])/.test(String(code));
}

export function makeAsk({ tries = 3, waitMs = 1000, timeoutMs = 20000, fetchImpl = fetch } = {}) {
  return async function ask(url, options = {}) {
    let why = "";
    for (let attempt = 1; attempt <= tries; attempt += 1) {
      try {
        const res = await fetchImpl(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
        const body = await res.text(); // inside the try: a connection dropped mid-body is no answer either
        if (!isNoAnswer(res.status, body)) {
          return { ok: res.ok, status: res.status, text: async () => body, json: async () => JSON.parse(body) };
        }
        why = `HTTP ${res.status}`;
      } catch (e) {
        why = e.cause?.code ?? e.name;
      }
      if (attempt < tries) await new Promise((done) => setTimeout(done, waitMs * attempt));
    }
    throw new NoAnswer(`${why} after ${tries} tries`);
  };
}
