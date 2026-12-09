import { createAdminClient } from "@/lib/supabase/admin";
import { shelterSenderName } from "@/lib/mail-sender";
import { shelterMailLogoUrl, shelterNamesOf } from "@/lib/shelter-settings";
import { MAIL_LOGO_PATH, renderMail } from "@/lib/mail-layout";
import { AUTH_MAIL_ADDRESS, authMail, authMailFrom, confirmLink, redirectHost, verifyHookSignature, verifyLink, type HookPayload } from "@/lib/auth/auth-mail";

/**
 * POST /api/auth/send-email: Supabase's "Send Email" auth hook (#snam2). Supabase calls it instead of mailing itself, and our code
 * sends the mail through Resend with the shelter's own name on the one verified From address. The proxy lets this path through signed
 * out; the Standard Webhooks signature (SEND_EMAIL_HOOK_SECRET) is what guards it, so an unsigned call sends nothing.
 *
 * WHICH SHELTER: the one whose host the link points at (email_data.redirect_to is the page the person asked from), looked up the
 * way the Worker looks up a request host. An address with no such host (or a host that is the product's own) is signed CooperJaidee,
 * never a guessed shelter. Not user_roles: a login with roles in two shelters would have no right answer there.
 */
export const dynamic = "force-dynamic";

const reply = (status: number, message: string) => Response.json(status === 200 ? {} : { error: { http_code: status, message } }, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request) {
  const body = await request.text();
  const ok = await verifyHookSignature(
    process.env.SEND_EMAIL_HOOK_SECRET,
    { id: request.headers.get("webhook-id"), timestamp: request.headers.get("webhook-timestamp"), signature: request.headers.get("webhook-signature") },
    body,
  );
  if (!ok) return reply(401, "Not authorised.");

  let payload: HookPayload;
  try {
    payload = JSON.parse(body);
  } catch {
    return reply(400, "Bad body.");
  }
  const to = payload.user?.email;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.RESEND_API_KEY;
  const action = payload.email_data?.email_action_type;
  // A sign-in link and a password reset both go straight to our own /auth/confirm (any browser, #lnkbr); a reset lands on "choose a new password".
  const link = action === "magiclink" || action === "recovery" ? confirmLink(payload.email_data, action) : supabaseUrl ? verifyLink(supabaseUrl, payload.email_data) : null;
  if (!to || !supabaseUrl || !key || !link || !authMail(action, link)) return reply(422, "Cannot send this mail.");

  let shelterName: string | null = null;
  const host = redirectHost(payload.email_data.redirect_to);
  const productMark = host ? `https://${host}${MAIL_LOGO_PATH}` : undefined;
  let logoUrl = productMark;
  try {
    if (host) {
      const { data } = await createAdminClient().rpc("resolve_shelter_site", { p_host: host });
      const id = (data as { id?: string } | null)?.id;
      if (typeof id === "string") {
        shelterName = (await shelterNamesOf(id)).displayName;
        logoUrl = await shelterMailLogoUrl(id, productMark, host);
      }
    }
  } catch (err) {
    console.error(`auth-mail: shelter lookup failed, signing as the product, ${(err as Error)?.message ?? err}`);
  }

  const content = authMail(action, link)!;
  const mail = { subject: content.subject, ...renderMail({ ...content, shelterName: shelterName ?? "CooperJaidee", logoUrl }) };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from: authMailFrom(shelterName, shelterSenderName), to: [to], subject: mail.subject, html: mail.html, text: mail.text }),
  });
  if (!res.ok) {
    // Resend keys are scoped per domain: a refusal here is what a key that does not cover ${AUTH_MAIL_ADDRESS} looks like.
    console.error(`auth-mail: resend ${res.status} for From ${AUTH_MAIL_ADDRESS}`);
    return reply(502, "Mail not sent.");
  }
  return reply(200, "");
}
