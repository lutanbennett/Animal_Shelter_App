# Translation follows the audience (#lngav t4)

**Rule.** A field a `public_*` view serves is website text and is translated into `shelters.website_languages`. Anything only a signed-in
person sees is translated into `shelters.app_languages`. It is recorded per column in `translatable_fields.audience`; a new field left
unclassified is `both` (either list), so forgetting it widens and never silently drops a language.

| audience | tables (translatable columns) |
|---|---|
| website | appeals, attachments (caption), donation_channels, fundraising_events, group_origins, merch_products, platform_content, project_folders, residents, shelter_friends, shop_links, site_pages |
| app | adoption_updates (note; the public page shows `public_story`, which is not translated), enclosures, maintenance, map_rooms, recurring_jobs |

It is by column, not by whether this row happens to be published: text can be published later, and staff reading a resident's story in an
app-only language see it as typed. `platform_content` belongs to no shelter and keeps the English/Thai pair.

**Switched off is dormant, not deleted.** Before this, editing a text deleted its translations into any language no longer listed. Now the
row is kept with `translations.dormant = true`: out of date if the text changed, left out of Management → Translations, the review hub's
counts and the translator. A trigger on `shelters` flips it back when the language is switched on. A column rather than a new status because
`translations_text_matches_status` ties `pending` to an empty text.

**Source language** still comes from the union (`shelters.languages`): what someone types in does not depend on where it is shown.

**Not done.** Switching a language on does not queue existing text that has no row for it (as before: it is queued on its next edit). The
machine drafts for short names (labels) still cover every language the system has, whatever the lists say.

**Deploy.** `0676` then the Worker; an older Worker would only draft a dormant row nobody can see.
