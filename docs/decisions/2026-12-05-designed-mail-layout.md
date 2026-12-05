# 2026-12-05 — One designed layout for the app's own mail (#mhtml)

**Decision:** `src/lib/mail-layout.ts` renders every mail the app sends itself (supplier orders, status alerts) from one list of
blocks, producing the HTML and the plain text from the same blocks so they cannot disagree. Tables and inline styles only; no fonts,
no base64; the shelter's name is the first line; one button with its address printed beneath it and in the text.

**The mark is `/icon-192.png`, not the SVG.** Gmail does not draw SVG, and `/cooper-jaidee-icon.svg` was the only mark in
`PUBLIC_PATHS`. The PNG is the product mark (not another shelter's logo, `2026-12-05-shelter-own-logo.md`) and is now in both
public lists, so it loads with no sign-in. Images are optional: with none, the name and button still carry the mail.

**The shelter's own logo is not used in mail**: it lives in Drive behind a proxy and a mail client fetching it would not be signed in.

**Auth mail is Supabase's**, handed over as three HTML files in `docs/mail-templates/`. Not installed by anyone but Lutan.

**Size:** a normal mail is ~2 KB; a 100-row supplier table ~49 KB (tested under the 102 KB Gmail clip). A supplier day larger than
about 200 order lines would be clipped: not handled, because the table is the order and splitting it is a product decision.

**Alert subject and wording unchanged;** the HTML now carries the layout, and the plain text gains the shelter name and a
"Sent by … through CooperJaidee" line.
