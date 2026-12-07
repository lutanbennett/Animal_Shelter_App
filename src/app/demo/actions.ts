"use server";

// write-requests: replay-safe -- signs a visitor in before any session exists, so claim_write_request() has no auth.uid()
// to claim as; a second run makes a second session and changes nothing in the app database.

import { redirect } from "next/navigation";
import { loadSessionRole } from "@/lib/auth/app-access";
import { mintDemoToken } from "@/lib/auth/demo-guest";
import { DEFAULT_SIGNED_IN_PATH } from "@/lib/auth/next-path";
import { createClient } from "@/lib/supabase/server";

export async function enterDemo() {
  const supabase = await createClient();
  // Twice: a second visitor pressing at the same moment replaces the first one's unused token.
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await mintDemoToken();
    if (!token) break;
    const { error } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: token });
    if (error) continue;
    // The guest is only let in if its cards open something here.
    if ((await loadSessionRole(supabase))?.entersApp) redirect(DEFAULT_SIGNED_IN_PATH);
    await supabase.auth.signOut({ scope: "local" });
    break;
  }
  redirect("/demo?failed=1");
}
