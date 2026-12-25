# Admin gets a Home page of its own (#ainav t10, t11)

Lutan, 2026-12-25: "I stil can't get to the home page as an admin, I get redirected to settings", "Yes and the settings page can revert back", "also we need the assistant dialogue box on the home page too".

- `/home` for Admin now draws `src/app/home/AdminHome.tsx` instead of redirecting to `/admin`. The gate is the line that used to redirect: `if (perms.isAdmin)` in `src/app/home/page.tsx`. No role name, no card given to Admin.
- `PinnedAndRecent` and `WaitingOnHome` moved off `src/app/admin/page.tsx` onto Home (the components stay in `src/app/admin/`). Settings is settings only.
- Drive and calendar notices show on Home only when broken (`onlyWhenBroken`); Settings is unchanged.
- The box is the same `AssistantConversation` as `/assistant` and the header, loaded with the same `loadAssistantContext`. When the login may not ask, it says `t.assistant.notAuthorized` and the rest of Home still draws.
- Six hub links come from `HUBS`, titles from `t.hubs`; no new strings, so no new Thai or Lao to write.
- Not proved: the assistant with a model switched off versus on; dev has no model, so only the box itself, its presence for Admin and its absence for a card-only login were driven.
