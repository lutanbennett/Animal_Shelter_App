import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { shelterSenderName } from "@/lib/mail-sender";
import { shelterMailLogoUrl, shelterNamesOf } from "@/lib/shelter-settings";
import { MAIL_LOGO_PATH, renderMail } from "@/lib/mail-layout";
import { recordMailQuota } from "@/lib/mail-quota";
import { sendMail } from "@/lib/resend-mail";
import { AUTH_MAIL_ADDRESS, authSenderName } from "@/lib/auth/auth-mail";
import { listAllUsers } from "@/lib/auth/access-requests";
import { getSiteOrigin } from "@/lib/site-origin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { adopterInviteMail } from "./invite-mail";

/**
 * The adopter invitation (#adsgn option (b); docs/decisions/2026-12-06-adopter-invitation.md). Called ONLY from the rehome action,
 * after rehomeResident() has answered through the signed-in client (card activity placement.rehome) and recorded the placement.
 * It gives an existing account class a door and nothing more: the login it makes holds no role and no card, no password and no
 * app_metadata flag (so none of the staff first-login steps), and reaches only what loadAdopterScope() lets an adopter reach.
 * Needed because production has disable_signup on, so a Google or link sign-in cannot create the login itself (measured on dev
 * 2026-12-06: createUser with email_confirm and no password works; generate_link then yields a hashed token /auth/confirm accepts).
 * Best effort: the placement is already recorded, so a failure here is reported, never thrown.
 */
export type InviteOutcome = "sent" | "no_email" | "failed";

export async function inviteAdopter(carerId: string, fostered: boolean): Promise<InviteOutcome> {
  try {
    const shelterId = await actingShelterId();
    const key = process.env.RESEND_API_KEY;
    const origin = await getSiteOrigin();
    if (!shelterId || !key || !origin) return "failed";
    const admin = createAdminClient({ shelterId });
    const { data: contact, error } = await admin
      .from("contacts")
      .select("email")
      .eq("id", carerId)
      .eq("shelter_id", shelterId)
      .is("archived_at", null)
      .maybeSingle<{ email: string | null }>();
    if (error) return "failed";
    const email = contact?.email?.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+$/.test(email)) return "no_email";

    // Make the login only if this address has none; an existing login (staff, or invited before) is left exactly as it is.
    const { users, error: listError } = await listAllUsers(admin);
    if (listError) return "failed";
    if (!users.some((u) => u.email?.toLowerCase() === email)) {
      const { error: createError } = await admin.auth.admin.createUser({ email, email_confirm: true });
      if (createError) return "failed";
    }
    const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    const hash = link?.properties?.hashed_token;
    if (linkError || !hash) return "failed";
    const url = new URL("/auth/confirm", origin);
    url.searchParams.set("token_hash", hash);
    url.searchParams.set("type", "magiclink");

    const names = await shelterNamesOf(shelterId);
    const content = adopterInviteMail(email, url.toString(), fostered);
    const logoUrl = await shelterMailLogoUrl(shelterId, `${origin.origin}${MAIL_LOGO_PATH}`, origin.host);
    const mail = renderMail({ ...content, shelterName: names.displayName, logoUrl });
    const sent = await sendMail(key, { from: { email: AUTH_MAIL_ADDRESS, name: authSenderName(names.displayName, shelterSenderName) }, to: email, subject: content.subject, html: mail.html, text: mail.text });
    await recordMailQuota(sent.dailyUsed);
    if (!sent.ok) {
      console.error(`adopter-invite: ${sent.reason}, From ${AUTH_MAIL_ADDRESS}`);
      return "failed";
    }
    return "sent";
  } catch (err) {
    console.error(`adopter-invite: ${(err as Error)?.message ?? err}`);
    return "failed";
  }
}
