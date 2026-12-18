# Second-shelter request, app half built (#rqoth t3)

Built to the specification at the end of `2026-12-18-second-shelter-request-shape.md`. No migration.

- **Ask:** `/access-requested` shows "Ask to join this shelter" only to a login with a role at another shelter and none here (`my_shelters()`); the user id is the signed-in login, never from the browser. A declined request is not reopened by pressing again.
- **List / approve / dismiss:** the same gate as the existing access requests, `refuseUnlessAdmin` (admin + authenticator step), in `src/app/admin/security/actions.ts`. Approve calls `attachExistingLogin` (main role at this shelter only), then deletes the row. Dismiss sets `declined_at`/`declined_by` and never calls `deleteUser`.
- **Service role only**, recorded under `serviceRoleSites` in the registry. Nothing about the login's other shelter is shown.
- **Found, not done:** the waiting count (spec item 5: `countWaitingAccessRequests`, System status, My tasks) does not yet include join requests. For the planner to file.
- **Not owned:** what an admin may do to a shared login (`rqoth-guard`, t7).
