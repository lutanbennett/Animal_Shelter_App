# Save & approve failed on every translation because the queue view was every shelter's

**2026-12-11. Backlog item `#trsav`. Migration `0522_translation_queue_scoped_by_shelter.sql`.**

Lutan reported that on production Management → Translations showed a Thai draft and
"Save & approve" failed with *"That translation no longer exists — the original may have
been cleared."* Asked whether it was one row: *"Every single one does it."*

## What was actually wrong

`public.translation_queue` is owned by `rls_definer`, so it is bound by the policies on
`translations` — that is what `0476` relies on. But it is only a wrapper; the body lives in
`private.translation_queue`, and **that view was owned by `postgres`**. On Supabase `postgres`
has `BYPASSRLS`, so `0392`'s and `0476`'s restrictive `shelter_scope_select` **never ran for a
single row the screen listed**. The page therefore listed every shelter's prose.

`approveTranslation()` re-reads the row from the **table** before it writes, and that read *is*
scoped. So for any row that was not this shelter's, the pre-read came back empty and the action
reported the row as gone. It was not gone; it was another shelter's.

The repo already had a check that names this exact fault —
`scripts/check-tenancy-migrations.mjs`, whose own words are *"on Supabase postgres has BYPASSRLS,
so an object it owns skips every tenant policy"*. It only inspects **new or replaced** objects in
a migration, and `private.translation_queue` was last written in `0364`, before that check existed.

## How it was measured, not reasoned

On dev, one login holding **only** the Translations card, with its `x-shelter-id` header, through
PostgREST (the same path the app takes):

| Asked | Before `0522` | After `0522` |
|---|---|---|
| `translation_queue?table_name=eq.site_pages` (the view the page reads) | 3 rows | 3 rows |
| `translations?id=eq.<the first of those>` (the table the action re-reads) | **`[]`** | the row, `shelter_id` = this shelter |
| `PATCH translations?id=eq.<that id>` | **`[]`, and no error** | 1 row |
| Prose editors drawn on `/management/translations?show=all` | **247** | **25** |

And end to end, driven in headless Chrome (`scripts/lib/driven-session.mjs`): filled a Thai box,
pressed **Save & approve**, no error shown, reloaded the page, the text read back and the panel
had left edit mode.

The counts behind the 247: dev holds 8 `site_pages` translations for each of a dozen trial and
proof shelters. `node scripts/check-production.mjs translations-by-shelter` answered **217 of the
open rows belonged to a shelter other than the host's** on dev. That is also the single open
question left for production: see below.

Note that `countOpenTranslations()` reads the **table**, so the count at the top of the page was
right all along while the list under it was not. Nobody would have spotted the disagreement.

## Why the fix is a filter and not `owner to rls_definer`

The tenancy check offers `alter view <name> owner to rls_definer` first, and that is normally the
right answer. Not here. `private.translation_queue` **names the record a string belongs to** — the
resident, the website page, the maintenance job — by subquery, and it is `postgres`-owned on purpose
so that `0263`'s `works_with_translations()` gate can let a translations-only login see *which*
record a string belongs to **without being able to read the record**. Handing it to `rls_definer`
would put those subqueries under the caller's own card policies and leave `record_label` null for
every resident row.

**Narrowing the rows is the fault; the naming is the design.** So the tenant filter went into the
view's own body, in `shelter_scope_select`'s own words:

```sql
where t.shelter_id = public.current_shelter_id()
   or (t.shelter_id is null and t.table_name = 'platform_content')
   or public.is_trusted_caller();
```

The `platform_content` arm keeps the Product site section working (those rows belong to no shelter);
`is_trusted_caller()` keeps the service role unfiltered, which `scripts/check-shelter-friends.mjs`
and the `translations-open` production check both depend on.

The exception is recorded by name in `ALLOWED` in `scripts/lib/tenancy-catalogue.mjs`, which reports
a stale entry if the object goes, so it cannot outlive what it excuses.

Both views are **dropped and re-created** rather than replaced: `create or replace view` cannot
change a view's shape, and re-creating makes the file land the same way whatever either view
currently holds. The runner commits per file, so it is one transaction and there is no moment when
the app sees a missing view. `check-migration-grants.mjs` caught the consequence immediately — a
re-created view takes the default privileges again, which hand every signed-in login `insert`,
`update` and `delete` on it — so both views carry their `revoke` in the same file.

## The message was wearing eight hats, and now wears four

`src/app/management/translations/actions.ts` returned `t.translations.errors.notFound` from eight
call sites. **Under RLS a refused UPDATE returns zero rows and no error**, so a permission refusal
and a deleted row were indistinguishable — to the person pressing the button and to anyone reading
the report. That is why this took a reproduction rather than a reading.

Four strings now, each at its own call site:

| Condition | Message says |
|---|---|
| the pre-read finds no row | `notFound` — can't read it any more; the English may have been cleared, or the line may not be this shelter's |
| the UPDATE matches no row, with no error | `saveRefused` — the database would not save it, **nothing was saved**, your access may have changed |
| the platform RPC returns false | `platformGone` — that product-site line is no longer there |
| the write succeeded but the read-back found nothing | `savedCantShow` — **it was saved**, this page just could not show it to you |

The last one is the one that mattered most to get right: the platform approve is a definer function,
so the write really has gone through, and telling someone "nothing was saved" invites them to press
again. A person cannot act on "no longer exists" when the truth is "you were refused".

## What is left, and it is not this PR's to do

**A worktree cannot reach production** (`worktree.mjs` does not copy `.env.deploy.production`), so
nothing here was measured against production and no production data was touched. After this merges,
from the main checkout:

```
node scripts/check-production.mjs translations-by-shelter
```

It prints shelter keys, table names and **counts only** — no source text, no translation, no row id,
no person — and exits 1 if any open row belongs to a shelter other than the one
`lannacareforanimals.org` resolves to. That is exactly the set that could not be saved, so a non-zero
figure is the confirmation that production had this fault; zero would mean production carries only
Lanna's rows and something else is also in play, which is worth knowing before the release note goes
out.

`0522` is an ordinary pending migration and applies to production with the next release, before the
deploy (the code reads the view the migration rewrites).

## One thing deliberately not chased

The backlog item's second arm — a product-site row is updatable only by `is_product_admin()`, which
is **not** a card and is **not** covered by the Admin bypass, so a non-product-admin pressing Save &
approve in the Product site section is refused by design and the old message called it deleted. That
arm is now at least honest: it reports `platformGone`, or `managementAccessRequired` from the card
check above it. Whether a shelter Admin *should* be able to approve the product site's Thai is a
separate question and is not touched here.
