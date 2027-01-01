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

/** `dailyUsed` is Resend's own count for today (UTC), across every site on the account, when it sends one (free plan). */
export type MailResult = ({ ok: true } | { ok: false; reason: string; undeliverable?: boolean }) & { dailyUsed?: number };

/** Resend's free plan: this many a day, the day running midnight to midnight UTC (#omail). */
export const DAILY_MAIL_LIMIT = 100;

function dailyUsedOf(res: Response): { dailyUsed?: number } {
  const n = Number.parseInt(res.headers?.get("x-resend-daily-quota") ?? "", 10);
  return Number.isFinite(n) ? { dailyUsed: n } : {};
}

function payload(mail: OutgoingMail) {
  return {
    from: mailFrom(mail.from.name, mail.from.email),
    to: [mail.to],
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    ...(mail.inline?.length
      ? { attachments: mail.inline.map((i) => ({ filename: i.filename, content: i.content, content_type: i.type, content_id: i.contentId })) }
      : {}),
  };
}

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
  const body = JSON.stringify(payload(mail));
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body,
      });
      if (res.ok) return { ok: true, ...dailyUsedOf(res) };
      const err = (await res.json().catch(() => null)) as { name?: string; message?: string } | null;
      // Resend allows only a few requests a second; a burst to several admins is not a refusal. Once more, then give up.
      // A spent day or month (daily_quota_exceeded, monthly_quota_exceeded) is not retried: waiting a second cannot help.
      if (res.status === 429 && err?.name === "rate_limit_exceeded" && attempt === 1) {
        await wait(RETRY_WAIT_MS);
        continue;
      }
      const why = [err?.name, err?.message].filter(Boolean).join(": ");
      return { ok: false, reason: `Resend refused (${res.status}${why ? ` ${why}` : ""})`.slice(0, 200), ...dailyUsedOf(res) };
    } catch (err) {
      return { ok: false, reason: `could not reach Resend: ${(err as Error)?.message ?? err}`.slice(0, 200) };
    }
  }
}

const BATCH_MAX = 100;

/**
 * Several mails in ONE outside call (Resend's batch endpoint), so a run with many addresses does not spend one of the
 * Worker's 50 calls on each (#omail t4). Results line up with `mails`. The batch endpoint takes no attachments, so mail
 * with inline images goes one at a time; and Resend refuses a whole batch for one bad address, so a refusal of that kind
 * is sent again one at a time, and only the bad one fails.
 */
export async function sendMailBatch(
  apiKey: string | undefined,
  mails: OutgoingMail[],
  { fetchImpl = fetch, wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)) } = {},
): Promise<{ results: MailResult[]; dailyUsed?: number }> {
  const results: MailResult[] = new Array(mails.length);
  let dailyUsed: number | undefined;
  const note = (r: { dailyUsed?: number }) => {
    if (r.dailyUsed !== undefined) dailyUsed = Math.max(dailyUsed ?? 0, r.dailyUsed);
  };
  const single = async (i: number) => {
    results[i] = await sendMail(apiKey, mails[i], { fetchImpl, wait });
    note(results[i]);
  };
  const batchable: number[] = [];
  for (let i = 0; i < mails.length; i++) {
    if (!apiKey || mails[i].inline?.length || UNDELIVERABLE.test(mails[i].to.trim())) await single(i);
    else batchable.push(i);
  }
  for (let at = 0; at < batchable.length; at += BATCH_MAX) {
    const chunk = batchable.slice(at, at + BATCH_MAX);
    if (chunk.length === 1) {
      await single(chunk[0]);
      continue;
    }
    const body = JSON.stringify(chunk.map((i) => payload(mails[i])));
    const fail = (reason: string) => chunk.forEach((i) => (results[i] = { ok: false, reason: reason.slice(0, 200) }));
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await fetchImpl("https://api.resend.com/emails/batch", {
          method: "POST",
          headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
          body,
        });
        note(dailyUsedOf(res));
        if (res.ok) {
          chunk.forEach((i) => (results[i] = { ok: true }));
          break;
        }
        const err = (await res.json().catch(() => null)) as { name?: string; message?: string } | null;
        if (res.status === 429 && err?.name === "rate_limit_exceeded" && attempt === 1) {
          await wait(RETRY_WAIT_MS);
          continue;
        }
        if (res.status === 400 || res.status === 422) {
          for (const i of chunk) await single(i);
          break;
        }
        const why = [err?.name, err?.message].filter(Boolean).join(": ");
        fail(`Resend refused (${res.status}${why ? ` ${why}` : ""})`);
      } catch (err) {
        fail(`could not reach Resend: ${(err as Error)?.message ?? err}`);
      }
      break;
    }
  }
  return { results, dailyUsed };
}
