import type { Release, ReleaseNote } from "./releases";
import { renderMail, type MailBlock } from "./mail-layout.ts";

/**
 * The email that tells admins about a major release. Built by
 * scripts/deploy.mjs (Node, type stripping — hence no imports but a type)
 * and handed to the Worker's relay, which adds the environment to the
 * subject and the From address: worker/release-mail.mjs. Keeping the
 * `[UAT]` / `[Production]` label out of here means nothing that runs on a
 * laptop can decide which environment a mail claims to come from.
 */
export type ReleaseMail = { subject: string; text: string; html: string };

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Every line, whatever it is tagged with, `admin: true` notes included (they are for exactly this audience, so the mail
 * and /releases agree): the mail goes to admins,
 * who run the whole system, and is the release's record in their inbox, so
 * it is not filtered by role the way /releases is. (releases.ts's
 * `noteText`, repeated here because this file may only import types.)
 */
const lineOf = (note: ReleaseNote) => (typeof note === "string" ? note : note.text);

export function buildReleaseMail(list: Release[], siteOrigin: string, names: { displayName: string; shortName: string }, logoUrl?: string): ReleaseMail {
  const pageUrl = `${siteOrigin}/releases`;
  const newest = list[0];
  const subject =
    list.length === 1
      ? `${names.shortName} release ${newest.version}: ${newest.title}`
      : `${names.shortName} releases ${list.map((r) => r.version).join(", ")}`;

  const blocks: MailBlock[] = list.flatMap((rel): MailBlock[] => [
    { kind: "heading", text: `${rel.version} — ${rel.title}` },
    { kind: "p", text: rel.date, small: true },
    { kind: "list", plain: true, items: rel.notes.map((n) => ({ title: lineOf(n) })) },
  ]);
  // The shared layout (#mhtml): the shelter's name first, one button, a plain-text part built from the same blocks.
  const { html, text } = renderMail({
    shelterName: names.displayName,
    title: "Release notes",
    blocks,
    button: { label: "All release notes", url: pageUrl },
    footer: `You get this because you are an admin in ${names.displayName}.`,
    logoUrl,
  });

  return { subject, text, html };
}
