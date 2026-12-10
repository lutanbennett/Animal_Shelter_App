# A permanent number for each shelter, so a tag address stays short (#tgdom)

**Decided with Lutan, 2026-12-10.** Tags and playing cards will be served on one product host, `tg.cooperjaidee.org`, as
`/<shelter number>/e/<code>` and `/<shelter number>/r/<code>`.

**Why a number.** A short code is unique per shelter, not globally (0470), so the shelter must appear in the address. A number
costs two characters; a name costs ten. `https://tg.cooperjaidee.org/1/e/E12` is 35 characters, shorter than today's
`https://lanna.cooperjaidee.org/e/E12` (36), so the QR code stays at 29x29 modules (docs/decisions/2026-12-06-kennel-tag-artwork.md).

**What 0513 does.** `shelters.number`: from a sequence, unique, positive, set for every shelter (Lanna is 1, the rest by age),
never reused (a sequence does not hand a number out twice) and never changed (a trigger refuses it), because it is printed on
plates that cannot be reprinted. `resolve_shelter_by_number(int)` returns the shelter id, or null for an unknown or archived
shelter; service_role only, like 0382's resolvers.

**Decided in the same conversation, for the app PR that follows:**
- No show/hide setting. The physical tag or card being in someone's hand is the permission, so no per-shelter column for it.
- A stranger sees the same basic public views as today (`public_enclosures`, `public_resident_cards`), not one field more.
- Staff are not signed in on the `tg` host. The public page offers one tap into the app, where they sign in and get the full record.
- No tags are in the field, so nothing is redirected and the old per-shelter redirect in `src/proxy.ts` goes.

**Next steps, not done here:** the app PR (routes, tag printing), and `tg.cooperjaidee.org` in Cloudflare and the Worker, which is Lutan's.
Measured: harness `supabase/harness/0513_shelter_number.sql` passes on dev. Sequence numbers are not rolled back, so a harness run leaves a gap; gaps are fine.
