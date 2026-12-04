const PRODUCT_NAME = "CooperJaidee"; // same value as src/lib/mail-sender.ts PRODUCT_NAME; the route passes shelterSenderName in, so there is one naming rule

/*
 * Auth mail sent by OUR code instead of Supabase (#snam2, Lutan 2026-12-03: "That is real work, not a field").
 * Supabase's Send Email auth hook calls /api/auth/send-email; this file holds the pure parts so they can be tested:
 * the signature check, the choice of display name, and the two mails (password reset, emailed sign-in link).
 * The From ADDRESS is the one verified address for every shelter; only the display name varies.
 * docs/decisions/2026-12-04-auth-mail-hook.md
 */
export const AUTH_MAIL_ADDRESS = "noreply@cooperjaidee.org";

/** Which shelter a mail names: the one whose host the link points at; none (the product's own name) otherwise. */
export function authMailFrom(shelterDisplayName: string | null, shelterSenderName: (n: string) => string): string {
  const name = shelterDisplayName?.trim() && shelterDisplayName.trim() !== PRODUCT_NAME ? shelterSenderName(shelterDisplayName) : PRODUCT_NAME;
  return `"${name.replace(/["\\]/g, "")}" <${AUTH_MAIL_ADDRESS}>`;
}

/** The host of the page the person asked from (Supabase passes it as redirect_to), or null if it is not a URL. */
export function redirectHost(redirectTo: string | undefined | null): string | null {
  try {
    return redirectTo ? new URL(redirectTo).host.toLowerCase() : null;
  } catch {
    return null;
  }
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/**
 * Standard Webhooks check, which is what Supabase's hooks use: HMAC-SHA256 over `${id}.${timestamp}.${body}` keyed by the
 * base64 part of a `v1,whsec_<base64>` secret; the header holds one or more `v1,<base64>` signatures. A timestamp more than
 * five minutes out is refused. Anything unverifiable returns false: an unchecked endpoint would be an open mail relay.
 */
export async function verifyHookSignature(
  secret: string | undefined,
  headers: { id: string | null; timestamp: string | null; signature: string | null },
  body: string,
  nowMs = Date.now(),
): Promise<boolean> {
  const { id, timestamp, signature } = headers;
  if (!secret || !id || !timestamp || !signature) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(nowMs / 1000 - ts) > 300) return false;
  const raw = secret.replace(/^v1,/, "").replace(/^whsec_/, "");
  let keyBytes: Uint8Array;
  try {
    keyBytes = b64ToBytes(raw);
  } catch {
    return false;
  }
  const key = await crypto.subtle.importKey("raw", keyBytes as BufferSource, { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  for (const part of signature.split(" ")) {
    const [version, value] = part.split(",");
    if (version !== "v1" || !value) continue;
    try {
      if (await crypto.subtle.verify("HMAC", key, b64ToBytes(value) as BufferSource, new TextEncoder().encode(`${id}.${timestamp}.${body}`))) return true;
    } catch {
      /* malformed signature: try the next */
    }
  }
  return false;
}

export type HookPayload = {
  user: { email?: string };
  email_data: { token_hash?: string; redirect_to?: string; email_action_type?: string };
};

/**
 * The emailed sign-in link that works in ANY browser (#lnkbr): our own /auth/confirm on the host the person asked from (redirect_to),
 * carrying the token hash, verified with verifyOtp. Null when redirect_to is not a URL, and the caller then refuses to send.
 */
export function confirmLink(d: HookPayload["email_data"]): string | null {
  try {
    const u = new URL("/auth/confirm", d.redirect_to);
    u.searchParams.set("token_hash", d.token_hash ?? "");
    u.searchParams.set("type", "magiclink");
    return u.toString();
  } catch {
    return null;
  }
}

/** The link Supabase's own mail would have carried: its verify endpoint, which then sends the browser to redirect_to. */
export function verifyLink(supabaseUrl: string, d: HookPayload["email_data"]): string {
  const u = new URL("/auth/v1/verify", supabaseUrl);
  u.searchParams.set("token", d.token_hash ?? "");
  u.searchParams.set("type", d.email_action_type ?? "");
  if (d.redirect_to) u.searchParams.set("redirect_to", d.redirect_to);
  return u.toString();
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Null for an action this hook does not send (signup, invite, email change...): the route refuses rather than sending a half-made mail. */
export function authMail(action: string | undefined, link: string): { subject: string; html: string } | null {
  const a = esc(link);
  if (action === "magiclink") {
    // Same words as docs/email-templates/signin-link.html and the dictionaries' login.signInLink.mail*.
    return {
      subject: "Your sign-in link · ลิงก์เข้าสู่ระบบของคุณ",
      html:
        `<p>กดปุ่มด้านล่างเพื่อเข้าสู่ระบบ ลิงก์ใช้ได้ครั้งเดียว ภายในหนึ่งชั่วโมง เปิดได้ในเบราว์เซอร์หรืออุปกรณ์ใดก็ได้ หากคุณไม่ได้ขอ ไม่ต้องทำอะไรกับอีเมลนี้</p><p><a href="${a}">เข้าสู่ระบบ</a></p><hr>` +
        `<p>Press the button below to sign in. The link works once, for one hour, in any browser or on any device. If you did not ask for it, you can ignore this email.</p><p><a href="${a}">Sign in</a></p>`,
    };
  }
  if (action === "recovery") {
    return {
      subject: "Reset your password · รีเซ็ตรหัสผ่านของคุณ",
      html:
        `<p>กดปุ่มด้านล่างเพื่อตั้งรหัสผ่านใหม่ ลิงก์ใช้ได้ภายในหนึ่งชั่วโมง หากคุณไม่ได้ขอ ไม่ต้องทำอะไรกับอีเมลนี้</p><p><a href="${a}">ตั้งรหัสผ่านใหม่</a></p><hr>` +
        `<p>Press the button below to set a new password. The link works for one hour. If you did not ask for it, you can ignore this email.</p><p><a href="${a}">Reset password</a></p>`,
    };
  }
  return null;
}
