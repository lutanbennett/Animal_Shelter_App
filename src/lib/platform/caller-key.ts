import "server-only";
import { headers } from "next/headers";

/** The client address a public form throttles on (Cloudflare's header first), cut short so a forged one cannot grow a key. */
export async function callerKey(): Promise<string> {
  const h = await headers();
  return (h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "unknown").trim().slice(0, 64);
}
