# The menu flag comes back with `my_permissions()` (#mpmnu t1)

**Measured first.** A temporary `fetch` logger (`src/instrumentation.ts`, never committed) on `next dev`, dev database,
signed in as a non-Admin login. Every page made `GET /rest/v1/roles?select=show_menu` once, after `my_permissions()`,
because it needed the role keys that call returned. The header and `NavPane` share it through `cache()`. Admin made none.
A count, not a timing: another batch was building on this PC.

**Changed.** `my_permissions()` returns `show_menu`: true while any live role held has `roles.show_menu`. The same rule
and the same role rows as before. `showMenuForLogin()` reads it from `loadPermissions()`, so the request and its
service-role call site are gone. Admin still always has the menu.

**Still layout, not access.** `show_menu` chooses menu or tiles. It opens and closes no page and no card. Its record in
`docs/hard-coded-security-registry.json` moved from `show-menu.ts` to the reader in `can.ts`.

**A missing key means the menu shows**, the safe state, so the app is harmless against a database without the migration.
