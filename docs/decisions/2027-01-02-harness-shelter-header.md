# Harnesses send the dev shelter (#phtst t1, 2027-01-02)

Since `shelter_id` became not-null, any harness inserting without it failed. Two helpers in `scripts/lib/shelter-env.mjs`, both from `DEV_SHELTER_ID`: `scriptShelterSql` (SQL over the Management API, which carries no request headers, so the column default sees one) and `sendShelterHeader` (supabase-js scripts). No id is hard-coded and no assertion was changed.

## What still fails, each for another reason (found, not fixed; for the planner to file)

The largest group is one cause: dev now has more than one shelter, and harnesses look a role up by `key` alone, so they get several rows (`user_roles_one_main`, "multiple rows returned"). Others assert against a schema or rule that has since changed.

| Script | Exit | First error |
|---|---|---|
| `check-admin-by-flag` | 1 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-adoption-updates` | 1 | P0001: attachment.add_not_allowed |
| `check-appeal-medical-photos` | 1 | P0001: A photo that is waiting for approval cannot be shown on an appeal |
| `check-appeals-schema` | 1 | FAIL shelter photo accepted as cover: got -2 want 1 |
| `check-audit-log` | 1 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-audit-undo` | 1 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-bills-delivery-lines` | 1 | 42703: column "amount" of relation "stock_deliveries" does not exist |
| `check-community-dogs-schema` | 1 | FAIL community_dogs row empty: got null want true |
| `check-diets-app` | 1 | FAIL  there is a kibble need to compare |
| `check-diets-servings-app` | 127 | 23502: null value in column "resident_id" of relation "resident_diets" violates not-null constraint |
| `check-diets-sheet` | 127 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-director-answers-schema` | 127 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-features-schema` | 1 | FAIL 13 features expected, found 14 |
| `check-fixed-outgoings` | 1 | P0001: FAIL F a policy is not gated on reports.cashflow |
| `check-fundraising-events-schema` | 1 | FAIL the card holder cannot approve the photo: got -2 want 0 |
| `check-impact-baselines` | 127 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-intake-date-deceased` | 1 | P0001: FAIL D2 flag= case 1 was accepted |
| `check-lifecycle-guards` | 1 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-map-rooms` | 1 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-medical-folder-activity` | 1 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-medical-jobs-app` | 1 |   FAIL A DECEASED RESIDENT'S WEIGHT IS REFUSED under her JWT (NO ERROR) |
| `check-medical-jobs` | 127 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-medical-photos` | 1 | P0001: FAIL A h0101shelter missing from the gallery |
| `check-medical-soft-delete` | 1 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-pack-sizes` | 1 | 42703: column "cost" of relation "stock_receipts" does not exist |
| `check-pending-photos` | 1 | 23505: duplicate key value violates unique constraint "placement_history_one_active_per_resident" |
| `check-perm-convert-admin` | 1 | P0001: FAILED |
| `check-perm-convert-medical` | 127 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-perm-convert-stock-and-lists` | 127 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-placement-guards` | 1 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-price-free-pickers` | 127 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-public-drive-file` | 1 | P0001: FAIL A anon: h0084resPublicPhoto should be public |
| `check-public-stories-schema` | 1 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-public-story-drive-file` | 1 | P0001: FAIL 2 ticked story photo is not public |
| `check-record-attachment-guards` | 1 | P0001: B2 photo did not become profile |
| `check-recurring-jobs` | 1 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-resident-microchip` | 1 | P0001: FAIL F chip number changed on a deceased resident |
| `check-resident-record-guards` | 1 | 22023: photo.profile_not_approved |
| `check-residents-export` | 2 | Error: seeding clinics: Could not find the table 'public.clinics' in the schema cache |
| `check-residents-select-all` | 2 | Error: giving the admin login its role: JSON object requested, multiple (or no) rows returned |
| `check-retire-add-while-recording` | 1 | 42703: column m.name_th does not exist |
| `check-shop-links` | 1 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-social-shares-schema` | 1 | 42501: Archiving or restoring a meme needs the permission to manage the social library |
| `check-stock-corrections` | 1 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-stock-receipts` | 1 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-stocktake` | 1 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-unit-conversions` | 1 | P0001: FAIL G mismatched entered accepted: stock.units_do_not_add_up |
| `check-user-roles-aal2` | 1 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-website-content-grant` | 1 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-weigh-first` | 127 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |
| `check-who-does-what-page` | 1 |   const { error: e2 } = await service.from("user_roles").insert({ user_id: data.user.id, role_id: role.id }); |
| `check-who-does-what` | 1 | 23505: duplicate key value violates unique constraint "user_roles_one_main" |

Also seen, not changed because the shelter is not the cause: `check-clinics-readonly`, `check-doctor-multi-clinic` and `check-doctors` (the `clinics` table no longer exists), `check-multi-role-schema` (subquery returns several rows), `check-restated-columns` (a view has dependants), `check-donate-buttons` (roles by key), and `check-chip-scan`, `check-facility-map-editor` (page assertions).
