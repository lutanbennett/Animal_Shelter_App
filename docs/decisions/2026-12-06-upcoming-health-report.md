# 2026-12-06 — upcoming-health-report: stopped at the migration boundary

Stream `upcoming-health-report` (#bvsch app half). **Nothing built.** Two things need a migration, and the brief reserves this batch's only slot for `translations-one-per-field`.

## Blocker 1: the card
A card is database rows, not just `cards.ts`. `0317_expense_report_card.sql` is the model: `permission_activities` (new activity, e.g. `reports.health_schedule`, level, area management), `card_grants` (card to activity at read), `card_features`. `catalogue.ts` and `routes.ts` mirror them. No card can exist without these rows, and `has_permission()` reads the DB.

## Blocker 2: `private.immunization_compliance`
It lives in `private`, which the app client cannot select. It needs a `security_invoker` view in `public` (like `0489`) or a function, so a migration.

## Suggested single schema PR (`upcoming-health-report-schema`)
Activity + card + grant + feature rows, and `public.immunization_compliance_due` over the private view. Then the page, CSV/print (copy `/management/purchasing`), manual topic, release note, `src/lib/i18n` card text (needed for the card title/description; brief forbids that folder to others, so it is flagged here).

## Not done / open
Step zero readings not re-taken (no code reached them). Open questions 7 and 8 still stand for the page stream. `#bvsch` stays open.
