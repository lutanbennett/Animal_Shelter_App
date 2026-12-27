/** The browser's half of #pirdo (docs/decisions/2026-12-27-read-only-when-pi-lost.md). Plain functions, so they can be tested. */

/** Is this fetch a Server Action, i.e. a save? Next sends the action's id in this header. */
export function isServerAction(init: RequestInit | undefined): boolean {
  return !!init?.headers && new Headers(init.headers).has("next-action");
}

/**
 * What the Worker's answer to a save says about it (worker/origin.mjs): "unsent" when it never reached the Pi,
 * "unknown" when the Pi may have acted, null for any answer the app gave.
 */
export function refusedSave(response: Response): "unsent" | "unknown" | null {
  const by = response.headers.get("x-lanna-served-by");
  return by === "pi-unavailable" ? "unsent" : by === "pi-timeout" ? "unknown" : null;
}

/** True only for the Worker saying so. A failed request, a 404 (no Worker, as under next dev) or odd JSON is not "lost". */
export async function askPiLost(fetcher: typeof fetch): Promise<boolean> {
  try {
    const response = await fetcher("/api/pi-status", { cache: "no-store" });
    if (!response.ok) return false;
    return ((await response.json()) as { up?: unknown }).up === false;
  } catch {
    return false;
  }
}
