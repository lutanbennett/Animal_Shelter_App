# Platform cards and the platform wording queue (#y1dqu t3, t4: schema)

**Date:** 2026-12-30 · **Stream:** `claude/y1dqu-schema` · **Migrations:** 0668, 0669 · **Harness:** `supabase/harness/0668_platform_cards_harness.sql`

## Shape

- `platform_cards` (key, kind, language, label): the catalogue. Seeded: `translate_th`, `translate_lo`.
- `platform_card_holders` (user_id, card_key, granted_by): a card is held by a **person**, keyed on the login.
- `platform_wording` (language, surface `app`|`website`, place, english, proposed, translation, status `waiting`|`approved`|`corrected`,
  reviewed_by, reviewed_at). One row per language, surface and place. No `shelter_id`.

## How a person holds a card with no role, and why `can()` does not see it

The console needs **its own check**. `has_platform_card(key)` / `holds_platform_translation(language)` are asked by the policies and
functions; `my_permissions()` and `can()` are untouched and never see these cards.

`can()` answers for a role **at a shelter**: cards reach it through `role_cards`, per shelter. A platform card has no shelter and no
role, so putting it in `cards.ts` would offer it on Who does what to every shelter's Admin, and a shelter Admin (who passes every
`can()`) would hold every platform card. Keeping it separate is what stops that. `cards.ts` and the card counts are unchanged.

`public.product_admins` is unchanged.

## Who can do what

| | read a language's rows | approve / correct | give or take cards |
|---|---|---|---|
| Holder of that language's card | yes | yes, with the second step | no |
| Product administrator | all languages | only with the card | yes, with the second step |
| Anyone else, shelter Admins included | no | no | no |

- A product administrator reads every language because the console's counts are theirs to see. They do not approve without the card:
  t6's buttons are drawn for the card. To approve, they give themself the card.
- **The second step (aal2) is required to approve or correct**, as for every other console write. Relaxing it is a one-line migration.
- There is no update policy: the only writes by a login are `approve_platform_wording(ids)` (a group, all or nothing) and
  `correct_platform_wording(id, text)`, which refuses a translation that drops or invents a `{blank}`. The service role fills.
- Card removal is not logged (nor is `product_admins`). Who approved a phrase is on the row.

## Spec for t5 (fill the queue)

A script, service role, run at each release. No login writes rows.

- `surface='app'`: `place` is the dictionary key path (as `scripts/list-thai-added.mjs` names it); `english` and the translation as in
  `src/lib/i18n/dictionaries/`; function entries sampled with stand-ins written `{a} {b} {c}`, as that script does. Reuse its
  `disagree` / `new` / `reworded` logic and its `--skip-read` ranges.
- `surface='website'`: `place` is `page/key` of `platform_content` (0441).
- Upsert on (language, surface, place). **New row:** `proposed = translation`, `waiting`. **English or incoming translation changed:**
  set `english`, `proposed`, `translation`, back to `waiting`, clear `reviewed_by`/`reviewed_at`. **Unchanged:** leave the row alone,
  so a re-run never overwrites a reviewer's correction (compare with `proposed`, not `translation`).
- The console's own wording is left out. Order for reading: website visitors' first, then what staff see most (t6 needs an order; add
  a column then if `place` cannot give it).
- Lao joins when `#mulng` t13 is done.

## Spec for t6 (the console queue)

- **Getting in is the first job.** Today a login with no role and not on the administrator list cannot use the console:
  `src/lib/supabase/proxy.ts` (`frontDoorKeeps`) must keep the queue's path, `src/app/platform/page.tsx` turns non-administrators away,
  and `/admin/security/verify` (page and `confirmTwoStep`) lets only an Admin or product administrator pass the second step, so a
  translator could never approve. Widen each to a holder of any platform card (a `select` on `platform_card_holders` answers it), and
  to nothing else in the console.
- Cards: list with `product_admin_platform_card_holders()`, give with `product_admin_give_platform_card(email, card)` (false when
  no login has that email), take with a `delete` on `platform_card_holders`. All drawn for product administrators only.
- Queue: a count of `waiting` per held language; approve singly or a group; correct one. Buttons only for the held language.
- The database keeps the `{blank}`s. The screen must also refuse a correction that drops a **number** or a **name**; the database
  cannot tell what a name is.
- **Done when** someone holding only the Thai card sees the Thai queue in the console and nothing else (t3's console half).
- t8 reads rows with `status = 'corrected'`.
