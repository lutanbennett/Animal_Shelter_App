# dev-signin.mjs --product-admin (#dvpad), 2026-12-09

Lutan: "Yes, set it up" (dev and test only; the product console on UAT and production stays his).

- `node scripts/dev-signin.mjs <role|--cards a,b> --product-admin` also puts the login on `public.product_admins`, with `added_by` = the login itself and a `note` naming the script, the flag, the time and the login. No schema: the columns come from 0411.
- **Refusal is an ALLOW-LIST of project refs** (`scripts/lib/product-admin-guard.mjs`), keyed on the ref `projectRef(env)` reads from the env file the script is pointed at, never a flag. Chosen over a deny-list of UAT and production so a project added later is refused by default. Dev and test are one Supabase project (`qxkmhwybjggxvsfxsxbd`), so the list has one entry. Tested with UAT and production ref strings and an unseen one (`scripts/product-admin-guard.test.mjs`); nothing was ever pointed at them. The script's older "not the dev project" throw stays as a second lock.
- `--remove` deletes the login's `product_admins` row first on every path (role, `--cards`, `--shelter`, `all`). The table's FK already cascades on user delete, so the "orphan rows" in the item could not occur; the row is now removed explicitly and visibly.
- The three hand-made dev rows were backfilled with a note; Lutan's own row is untouched.
- Found, for the planner: nothing outside this item.
