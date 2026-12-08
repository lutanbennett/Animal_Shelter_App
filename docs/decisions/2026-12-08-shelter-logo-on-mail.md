# 2026-12-08 — A shelter's mail carries the shelter's own logo (#mlogo)

## Where the picture comes from
`https://<one of the shelter's own addresses>/api/photos/<site_content.logo_drive_file_id>`, with no width (a resized copy loses
transparency, `2026-11-21-logo-served-as-original.md`). The rule is `chooseMailLogo()` (`src/lib/mail-logo.ts`); the reads are
`shelterMailLogoUrl()` in `shelter-settings.ts`. No new route, no new public path, no new service-role file.

The photo route serves a logo with no session, but only on a host that resolves to that shelter (the route reads the shelter from
the host) and only while that shelter's website is open (locked or off, the proxy sends a stranger to `/login`). So the address
tried is the one the mail already links to, then the shelter's recorded hosts (primary first), and each must pass both tests.
Anything else, including a failed read, gives the product mark. The scheduled jobs run on the platform host, which serves no
shelter, which is why their origin cannot be used for the logo.

**Never another shelter's:** the file id is read by `shelter_id`, and a host is used only if `resolve_shelter_site()` gives back
that same id. Platform status mail passes no shelter and shows the product mark.

The image is now 40 px wide with automatic height, so a logo that is not square is not squashed.

## Proved, and not
- Tests (`mail-layout.test.mjs`): logo, no logo, never another's, closed website, failed read.
- Dev: an anonymous request for the dev Lanna logo answered `200 image/png`, 122,967 bytes.
- **Not seen in a delivered mail.** Dev logs mail instead of sending it; test is `off` and UAT `locked`, so neither can show a
  shelter logo. It needs a production release. `#mlogo` stays open for that.
- Whether Lanna's logo appears on production depends on its row naming a real file (`#lcalg`). Not checked here.

## Limits accepted
- A shelter whose website is closed gets the product mark. Serving its logo anyway needs a new public route that works while
  locked: a new public surface, not taken here.
- A recorded primary address that does not yet answer would give an empty image space (the mail still reads). Not probed: a
  Worker fetching its own address to check was not something that could be proved before release.
- A shelter on the environment floor `locked` also has a broken logo on its sign-in page (`loginLogo()` uses the same route);
  read from the code, not driven.
