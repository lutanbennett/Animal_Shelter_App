import { createClient } from "@/lib/supabase/server";
import { mergeSeen, parseSeen } from "@/lib/menu/new-pages";

/** Pages this login dismissed (login_nav_seen, 0632) merged with the cookie fallback. Layout only; a failed read falls back to the cookie. */
export async function loadSeen(cookieValue: string | undefined, supabase?: Awaited<ReturnType<typeof createClient>>): Promise<string[]> {
  const fromCookie = parseSeen(cookieValue);
  try {
    const db = supabase ?? (await createClient());
    const { data, error } = await db.from("login_nav_seen").select("route");
    if (error || !data) return fromCookie;
    return mergeSeen(data.map((r: { route: string }) => r.route), fromCookie);
  } catch {
    return fromCookie;
  }
}
