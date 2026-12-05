# 2026-12-05 — LINE, Messenger and WhatsApp on the account holder: the console half (#achid)

The schema (0464) was already on `main`; this adds the console half. No migration.

- **Three optional fields** on the account-holder form in `ProductAdminPanel.tsx`, each with help text. They are kept **out of the readiness dot** (`account_holder_name && display_name && short_name`), because adding them would turn every existing shelter red the day it shipped.
- **Raw ids stored, links built at render** (`HolderMessagingLinks`). A blank id draws nothing. LINE reuses `lineLink()` unchanged; no change to `src/lib/site/content.ts`. Messenger becomes `https://m.me/<id>` (a pasted `m.me/` link or leading `@` is stripped for display and link). WhatsApp becomes `https://wa.me/<digits>`, built from digits only.
- **WhatsApp help text says the country code is required**, since `wa.me` fails silently without it.
- **Messenger assumption (open question 2):** a username is assumed, and the help text says a numeric page id also works. `m.me/<id>` accepts both, but a personal profile id generally does not open a chat. Not established which the account holder will have.
- **Gate (rule of 2026-10-27):** the form is drawn only when `canWrite` is true. `page.tsx` sets that from the second-step check (`twoStep`), the same gate the action (`hasTwoStep()`, `isProductAdmin()`) and the RPC (`is_product_admin()` plus `aal2`) apply. The controls are the new inputs and the existing Save button. Everyone else sees the read-only summary plus the links, which are information and not an action.
- **Server action** `setShelterAccountHolder` gained `line, messenger, whatsapp` before `requestId` and sends `p_line`, `p_messenger`, `p_whatsapp` to the existing 8-argument function. The function itself trims, nulls blanks and limits length (100/100/60).
- **Found, not fixed:** the enquiry carry-over at `actions.ts` (~844) carries only the four older fields. Enquiries have no messaging ids, so nothing is lost today.
