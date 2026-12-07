import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { createAdminClient } from "@/lib/supabase/admin";
import { platformHost } from "@/lib/site-hosts";
import { DEMO_GUEST_EMAIL } from "./demo-guest-email";

/**
 * The way into the read-only demo shelter (#trial; docs/decisions/2026-12-07-demo-shelter-access.md).
 *
 * This signs a visitor IN; it decides nothing about what they may do. The guest login holds an ordinary role on the
 * demo shelter, made of view cards (scripts/demo-shelter.mjs), and every read and write is judged by those cards like
 * anyone else's. The session is only ever minted for DEMO_GUEST_EMAIL, and only on the shelter keyed `demo`.
 */
const DEMO_KEY = "demo";

/** Whether the shelter this request is being served for is the demo. False on any failure. */
export async function isDemoShelter(): Promise<boolean> {
  const id = await actingShelterId();
  if (!id) return false;
  const { data } = await createAdminClient({ shelterId: id }).from("shelters").select("key").eq("id", id).maybeSingle();
  return data?.key === DEMO_KEY;
}

/**
 * Where the product site's "look round" link goes, or null where there is no demo to offer (so there is never a dead
 * link): the demo's own address once it is registered, else /demo when this server is already serving the demo.
 */
export async function demoEntryHref(): Promise<string | null> {
  const platform = platformHost();
  if (platform) {
    const host = `demo.${platform.replace(/^www\./, "")}`;
    const { data } = await createAdminClient().rpc("resolve_shelter_site", { p_host: host });
    if ((data as { id?: string | null } | null)?.id) return `https://${host}/demo`;
  }
  return (await isDemoShelter()) ? "/demo" : null;
}

/**
 * A one-use token that signs the guest in, or null. The login is shared by every visitor, so anything one of them added
 * to it that would stand in the next one's way (an authenticator, which would send them to a second step they cannot
 * pass) is removed first. A repair of the account, not a permission.
 */
export async function mintDemoToken(): Promise<string | null> {
  if (!(await isDemoShelter())) return null;
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: DEMO_GUEST_EMAIL });
  if (error || !data.user) {
    console.error("[demo-guest] no link:", error?.message);
    return null;
  }
  // Likewise a display name typed by one visitor: the next one should not read it.
  if (data.user.user_metadata?.full_name || data.user.user_metadata?.name) {
    await admin.auth.admin.updateUserById(data.user.id, { user_metadata: { full_name: null, name: null } });
  }
  const { data: factors } = await admin.auth.admin.mfa.listFactors({ userId: data.user.id });
  for (const factor of factors?.factors ?? []) await admin.auth.admin.mfa.deleteFactor({ userId: data.user.id, id: factor.id });
  return data.properties.hashed_token;
}
