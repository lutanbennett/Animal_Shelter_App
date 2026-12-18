// Turns the logo <img src="https://..."> in a release mail into an inline image (cid:) so the recipient's client does not
// fetch it from our origin (#rmaud t7, #lgcch). Never throws: any failure leaves the mail exactly as it was, with the URL.
const LOGO_IMG = /(<img src=")(https?:\/\/[^"]+)(" width="40")/;
const MAX_BYTES = 500_000;
const EXT = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp" };

export async function inlineLogo(mail, fetchImpl = fetch) {
  const m = LOGO_IMG.exec(mail.html ?? "");
  if (!m) return mail;
  try {
    const url = m[2].replace(/&amp;/g, "&");
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(10_000) });
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim();
    if (!res.ok || !EXT[type]) return mail;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (!bytes.length || bytes.length > MAX_BYTES) return mail;
    // No at-sign: Cloudflare Email Sending delivers a contentId containing one as a part Gmail will not show inline (#rmaud t11).
    const contentId = "logo1";
    return {
      ...mail,
      html: mail.html.replace(LOGO_IMG, `$1cid:${contentId}$3`),
      inline: [{ contentId, filename: `logo.${EXT[type]}`, type, content: Buffer.from(bytes).toString("base64") }],
    };
  } catch {
    return mail;
  }
}
