# A shelter that has typed no name reads as the product, never as a customer (#trlbr)

**What an unnamed shelter reads as.** `namesFromRow()` now falls back per field to `PRODUCT_NAMES` ("CooperJaidee"), not to
`DEFAULT_SHELTER_NAMES` ("Lanna Care for Animals" / "Lanna Care"). The sign-in heading is `{shelter}` filled from the same place, so
it reads "CooperJaidee" for a blank shelter and the shelter's own name once it has one. One sentence why: the product's own identity
is the only default that is nobody else's, and the sign-in page must still say something sensible.

**Consistent with #cjlgn and #g5z6q.** #cjlgn answered `PRODUCT_NAMES` for a request that names no shelter; this answers the same
for a shelter that exists but has typed no name: nothing known means the product, widen never narrow. #g5z6q put each cron job on
`shelterNamesOf(id)`; that now yields the shelter's own names or the product's, never Lanna's. `DEFAULT_SHELTER_NAMES` survives for one
case only: no request scope at all (`shelterNames()`'s catch: a cron job or script with no request). Lanna's production row carries
both names (0400 and a later correction to `short_name`, see #shnm8), so nothing moves for Lanna.

**The trial maker.** 0469 makes `trial_make_sandpit()` set `display_name` "Sample Shelter N" and `short_name` "Sample N" in its one
update. (`product_admin_create_shelter` already wrote "Trial N" since 0437; he asked for sample branding.)

**Existing `trial-1` — retrospective: only if its names are blank.** 0469 fills a trial's names from its key number where a name is
BLANK, and never overwrites a typed one. If production's `trial-1` already holds "Trial 1" (0437 backfills it from `name`) it keeps
that; to rename it, use the product console's shelter names form (`product_admin_set_shelter_names`). Nothing changes on production
until Lutan's deploy and migration apply. **Not established, and not fixable here:** the item's second cause, that `trial-1`'s
hostname resolves to `lanna` in `shelter_hosts`. Looking at whose animals appear after sign-in settles it.

**Not touched (reported):** the dictionaries' hard-coded `shortName: "LCA"` (`header.shortName`, the public site's, en/th) is a literal
customer abbreviation shown on the public header on a phone; a separate item. Other callers of `namesFromRow`/`shelterNamesOf`
(calendar alerts, poll, supplier email, shelter-drive-tokens, release mail, status alerts, layout/AppHeader/get-t, manual PDF) all
inherit the new fallback and behave. `I18nProvider`'s prop default and `supplier-email.ts:177` still use `DEFAULT_SHELTER_NAMES` for
a missing shelter/provider (no-shelter paths): left for a follow-up.
