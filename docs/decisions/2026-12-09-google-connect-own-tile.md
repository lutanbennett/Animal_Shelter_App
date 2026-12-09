# Google connect buttons move behind their own Settings tile (#gconn)

Lutan, 2026-12-09: a navigation tile, not a card. The two buttons left `/admin`; they live on `/admin/google-connection`, a System-group tile.

- **Gate unchanged.** Tile, page and `/admin/google/start` all ask Admin (`perms.isAdmin`); no server check was touched. Registered `adminOnly` in `routes.ts`.
- **Three states.** Nothing connected: Connect. Connected and healthy: account and date (existing status lines), no control. `tokenStatus === "dead"`: Connect again, naming the stored account, with a line that it replaces the existing connection.
- **A different Drive is described, not offered** (ask us; moved by script). The wrong-account refusal (`liveReconnectAction` -> `wrong_account`) was not rebuilt; its tests (`shelter-drive-reconnect-guard`, `shelter-google-connect-decide`) pass.
- **Platform storage:** `shelters.uses_platform_storage` (0497) is read by scripts only; no app RPC exposes it to the Admin session, and `migration=none` forbids adding one. Found, not fixed: the page does not special-case it. A platform-storage shelter sees the same page (the Connect buttons are the existing behaviour for a shelter with no connection). For the planner to file if wanted.
- Redirects from the callback and start routes now return to the new page.
