import { requestHost } from "../site-hosts.ts";

/**
 * A Server Action is accepted only from the address it was sent to (CR-34, #crshd t11).
 *
 * `serverActions.allowedOrigins` carries `*.<platform host>` so a new shelter's address works without a deploy, and
 * that list is global: every shelter's subdomain was a trusted origin for every other shelter's actions. A page on
 * b.<platform> could post a form to a.<platform> carrying a signed-in visitor's cookie. Next cannot narrow its list
 * per request, so the proxy narrows it: the Origin's hostname must be the host the request arrived on (`www.` and the
 * bare name are one address). Returns true when the request must be refused.
 *
 * Only a request carrying `next-action` is judged; a browser sets Origin on every such POST and a page cannot forge it.
 */
export function foreignActionOrigin(method: string, get: (name: string) => string | null): boolean {
  if (method !== "POST" || !get("next-action")) return false;
  const origin = get("origin");
  if (!origin) return false;
  if (origin === "null") return true;
  let originHost: string;
  try {
    originHost = new URL(origin).hostname.toLowerCase();
  } catch {
    return true;
  }
  const own = requestHost(get);
  if (!own) return true;
  const bare = (h: string) => h.replace(/^www\./, "");
  return bare(originHost) !== bare(own);
}
