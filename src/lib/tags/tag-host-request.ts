import "server-only";
import { headers } from "next/headers";

/**
 * "/<shelter number>" when this request came in on the tag host (worker/tag-host.mjs sets x-tg-number, and drops any copy a visitor
 * sent), else "". The tag host serves only /<number>/e/<code>, /<number>/r/<code> and /<number>/api/photos/<id>, so every link on
 * those pages that stays on the host must carry it, and every link that goes anywhere else must be absolute (#tgdom).
 */
export async function tagHostPrefix(): Promise<string> {
  const n = (await headers()).get("x-tg-number");
  return n && /^\d{1,6}$/.test(n) ? `/${n}` : "";
}
