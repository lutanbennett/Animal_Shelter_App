/** The most of an emailed message's plain-text body that is kept (#nodoc t54, option A): about 20 KB of characters. */
export const EMAIL_BODY_CAP = 20_000;

/**
 * The text kept from an email's body, or null when there is none worth keeping. Plain text only (postal-mime's `text`), trimmed and capped.
 * The original wording is kept as written: nothing here reads it or writes it into any other field.
 */
export function capEmailBody(text: string | null | undefined): string | null {
  const t = (text ?? "").replace(/\0/g, "").trim();
  return t ? t.slice(0, EMAIL_BODY_CAP) : null;
}
