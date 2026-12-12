# The release email knows who it is talking to (#rmaud, shape B)

Lutan, 2026-12-11: *"Yes do a and b"*, after asking whether a product-level release should mail a shelter at all. A shipped as #2306.

- **Note shape: `{ text, platform: true }`, a boolean.** It parallels `admin: true`, reads plainly in a note, and says the audience (the platform) rather than a person type. Untagged still reads as everyone. A platform note is never listed on `/releases`, to Admin or anyone: product administrators read it in the mail and the platform console. (`isProductAdmin` is not on `Permissions`, so listing it there would have needed a new load; not done.)
- **Two recipient classes, one email each** (`src/lib/release-mail-routing.ts`, pure, tested). Product administrators get only platform notes under `PRODUCT_NAMES`. Each shelter's admins get every other note, under that shelter's name from its `shelters` row (`namesFromRow`, which falls back to the product, never to Lanna).
- **A release whose notes are all product-level mails no shelter at all**, and a class with no note, or no person, gets no email.
- **A shelter whose only notes are card-tagged still gets the email.** Admin is outside the card system and `/releases` shows Admin every card note, so the mail agrees with it. The alternative (skip it because nobody may hold the card) would need a card-holder read at deploy time and would hide notes Admin can read on `/releases`.
- **Recipients by `roles.is_admin`, product admins from `product_admins`**, never by a role's name. The old `roles.key=eq.admin` found nothing silently the day a shelter named its Admin role otherwise.
- **The logo is unchanged (the product mark's URL).** `worker/release-mail.mjs` calls `RELEASE_MAIL.send({from,to,subject,text,html})` with no attachment field; nothing in this repo shows the live binding accepts one (only miniflare's simulator models inline attachments), and `data:` URIs are a strong prior to be stripped by Gmail. Changing the send mechanism touches deliverability and the verified-destination limit, so it is Lutan's call: a task on `#rmaud` records it. `chooseMailLogo()` is not called yet.
- **#lgcch reading, for that item:** none taken; not measurable from here. Inlining makes it moot for mail.
- **Trial notice (`worker/trial-notice.mjs`):** untouched; it already mails a product administrator about one shelter.
