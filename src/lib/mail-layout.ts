/**
 * The one designed layout for the app's own mail (#mhtml). Tables and inline styles only (mail clients are not
 * browsers), no web fonts, no base64, one hosted PNG that needs no sign-in, and a plain-text alternative built from
 * the SAME blocks so the two cannot disagree. Every image can be missing and the mail still reads: the shelter's name
 * is text in the first line, and the button's address is printed in the plain text and under the button.
 * The sender-name rule lives in mail-sender.ts and is not touched here.
 */
export type MailRow = { label: string; value: string; small?: boolean };
export type MailBlock =
  | { kind: "heading"; text: string }
  | { kind: "p"; text: string; bold?: boolean; small?: boolean }
  | { kind: "list"; items: { title: string; rows?: MailRow[] }[]; /** Items are plain sentences, not bold headings. */ plain?: boolean }
  | { kind: "table"; head: string[]; rows: string[][]; textRow: (row: string[]) => string };

export type MailContent = {
  /** The shelter's own name: the first line the reader sees. */
  shelterName: string;
  title: string;
  blocks: MailBlock[];
  button?: { label: string; url: string };
  /** Small print under the button. */
  footer?: string;
  /** Absolute address of a raster image that loads with no cookies. Omitted: no image is drawn. */
  logoUrl?: string;
};

/** The fallback picture (a shelter's own logo is chosen in mail-logo.ts): the product mark as a PNG (SVG is stripped by Gmail); listed in public-paths.ts so it needs no session. */
export const MAIL_LOGO_PATH = "/icon-192.png";
/** Gmail clips a message over about 102 KB; the layout is tested to stay far under it. */
export const GMAIL_CLIP_BYTES = 102 * 1024;

export const escapeMailHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const FONT = "font-family:Arial,Helvetica,sans-serif";
const e = escapeMailHtml;

function blockHtml(b: MailBlock): string {
  switch (b.kind) {
    case "heading":
      return `<h3 style="${FONT};font-size:16px;margin:20px 0 8px;color:#1f1a14">${e(b.text)}</h3>`;
    case "p":
      return `<p style="${FONT};margin:0 0 12px;font-size:${b.small ? 12 : 15}px;line-height:1.5;color:${b.small ? "#666666" : "#1f1a14"}">${b.bold ? `<strong>${e(b.text)}</strong>` : e(b.text)}</p>`;
    case "list":
      return `<ul style="${FONT};margin:0 0 12px;padding-left:20px;font-size:15px;line-height:1.5;color:#1f1a14">${b.items
        .map(
          (i) =>
            `<li style="margin-bottom:8px">${b.plain ? e(i.title) : `<strong>${e(i.title)}</strong>`}${(i.rows ?? [])
              .map((r) => (r.small ? `<br><span style="color:#666666;font-size:12px">${e(r.label)}: ${e(r.value)}</span>` : `<br><strong>${e(r.label)}:</strong> ${e(r.value)}`))
              .join("")}</li>`,
        )
        .join("")}</ul>`;
    case "table": {
      const cell = "padding:6px;border:1px solid #ddd;text-align:left";
      return `<table role="presentation" cellpadding="0" cellspacing="0" style="${FONT};border-collapse:collapse;font-size:13px;margin:0 0 12px"><tr>${b.head
        .map((h) => `<th style="${cell};background:#f3eee6">${e(h)}</th>`)
        .join("")}</tr>${b.rows.map((r) => `<tr>${r.map((c) => `<td style="${cell}">${e(c)}</td>`).join("")}</tr>`).join("")}</table>`;
    }
  }
}

function blockText(b: MailBlock): string[] {
  switch (b.kind) {
    case "heading":
      return ["", `===== ${b.text} =====`];
    case "p":
      return [b.text];
    case "list":
      return b.items.flatMap((i) => [`  - ${i.title}`, ...(i.rows ?? []).map((r) => `    ${r.label}: ${r.value}`)]);
    case "table":
      return b.rows.map(b.textRow);
  }
}

export function renderMail(c: MailContent): { html: string; text: string } {
  const text = [c.shelterName, c.title, "", ...c.blocks.flatMap(blockText)];
  if (c.button) text.push("", `${c.button.label}: ${c.button.url}`);
  if (c.footer) text.push("", c.footer);
  text.push("", `Sent by ${c.shelterName} through CooperJaidee.`);

  const logo = c.logoUrl
    ? `<img src="${e(c.logoUrl)}" width="40" alt="" style="display:block;border:0;width:40px;height:auto">`
    : "";
  const button = c.button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:16px 0 8px"><tr><td style="background:#d97706;border-radius:6px"><a href="${e(c.button.url)}" style="${FONT};display:inline-block;padding:12px 22px;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none">${e(c.button.label)}</a></td></tr></table><p style="${FONT};margin:0 0 12px;font-size:12px;color:#666666">If the button does not work, copy this address into your browser:<br>${e(c.button.url)}</p>`
    : "";
  const footer = c.footer ? `<p style="${FONT};margin:0 0 12px;font-size:12px;line-height:1.5;color:#666666">${e(c.footer)}</p>` : "";
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(c.title)}</title></head><body style="margin:0;padding:0;background:#f7f4ee"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee"><tr><td align="center" style="padding:20px 10px"><table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:8px"><tr><td style="padding:20px 24px 4px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${logo ? `<td style="padding-right:12px">${logo}</td>` : ""}<td style="${FONT};font-size:18px;font-weight:bold;color:#1f1a14">${e(c.shelterName)}</td></tr></table></td></tr><tr><td style="padding:8px 24px 20px"><h2 style="${FONT};font-size:20px;margin:8px 0 14px;color:#1f1a14">${e(c.title)}</h2>${c.blocks.map(blockHtml).join("")}${button}${footer}</td></tr><tr><td style="padding:12px 24px;border-top:1px solid #eee7da;${FONT};font-size:11px;color:#888888">Sent by ${e(c.shelterName)} through CooperJaidee.</td></tr></table></td></tr></table></body></html>`;
  return { html, text: text.join("\n") };
}
