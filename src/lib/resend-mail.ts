/**
 * The one way this system sends mail (#omail; docs/decisions/2026-12-31-one-mail-sender-resend.md): Resend, from
 * cooperjaidee.org. Used by the Next app AND by the Worker's own modules (worker/*.mjs), so it takes no `@/` imports and
 * reads no environment: the caller passes the key and decides whether its environment mails at all.
 *
 * Never throws. A refusal (an over-limit day, a bad key, a network fault) comes back as `{ ok: false, reason }` in words
 * a person can read, and every caller records it somewhere a person sees.
 *
 * Incoming mail is not sent from here and is not changed (Cloudflare Email Routing).
 */

export const MAIL_DOMAIN = "cooperjaidee.org";

/** A sending address on the one verified domain. A caller may pass a whole address from wrangler.jsonc instead. */
export const mailAddress = (local: string) => `${local}@${MAIL_DOMAIN}`;

/** `"Name" <address>`, with the characters that would break out of the quoted name removed. */
export function mailFrom(name: string, address: string): string {
  return `"${name.replace(/["\\\r\n]/g, "")}" <${address}>`;
}

export type MailImage = { contentId: string; filename: string; type: string; content: string };

export type OutgoingMail = {
  from: { email: string; name: string };
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Inline images, base64. */
  inline?: MailImage[];
};

export type MailResult = { ok: true } | { ok: false; reason: string; undeliverable?: boolean };

/**
 * Reserved domains no mail can ever reach (test logins on the dev database use `.invalid`). Sending to them would spend
 * the day's allowance, 100 across every shelter and environment, and count as a bounce against the domain.
 */
const UNDELIVERABLE = /(\.(invalid|test|example|localhost)|@example\.(com|org|net))$/i;

const RETRY_WAIT_MS = 1_100;

export async function sendMail(
  apiKey: string | undefined,
  mail: OutgoingMail,
  { fetchImpl = fetch, wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)) } = {},
): Promise<MailResult> {
  if (UNDELIVERABLE.test(mail.to.trim())) return { ok: false, undeliverable: true, reason: "not sent: a test address that cannot receive mail" };
  if (!apiKey) return { ok: false, reason: "not sent: RESEND_API_KEY is not set here" };
  const body = JSON.stringify({
    from: mailFrom(mail.from.name, mail.from.email),
    to: [mail.to],
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    ...(mail.inline?.length
      ? { attachments: mail.inline.map((i) => ({ filename: i.filename, content: i.content, content_type: i.type, content_id: i.contentId })) }
      : {}),
  });
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body,
      });
      if (res.ok) return { ok: true };
      const err = (await res.json().catch(() => null)) as { name?: string; message?: string } | null;
      // Resend allows only a few requests a second; a burst to several admins is not a refusal. Once more, then give up.
      // A spent day or month (daily_quota_exceeded, monthly_quota_exceeded) is not retried: waiting a second cannot help.
      if (res.status === 429 && err?.name === "rate_limit_exceeded" && attempt === 1) {
        await wait(RETRY_WAIT_MS);
        continue;
      }
      const why = [err?.name, err?.message].filter(Boolean).join(": ");
      return { ok: false, reason: `Resend refused (${res.status}${why ? ` ${why}` : ""})`.slice(0, 200) };
    } catch (err) {
      return { ok: false, reason: `could not reach Resend: ${(err as Error)?.message ?? err}`.slice(0, 200) };
    }
  }
}
