# 2026-12-13: Lanna's sign-in logo (`#mlogo`)

**Reported 2026-12-11:** the Lanna sign-in showed the CooperJaidee mark. Two suspects: no logo id stored, or the route failing.

**Measured on production 2026-12-13 (version 0.56.0), signed out:** `GET /api/shelter-logo` answered `200 image/png` (4.1 s on that uncached read), and 8 of 8 loads of `/login` drew `/api/shelter-logo`. So the id is set and the route serves. Neither suspect holds today.

**What happened on the 11th is not established.** Candidates, none proved:
- the `site_content` read failed at render, and `loginLogo()` drew the product mark without logging;
- the Worker's shelter lookup failed, so the request named no shelter (that logs `shelter-host:` in the Worker's log, not the Pi's);
- it was Google's own consent screen, which carries the platform's mark for every shelter. His words were "on the google sign in".

The Pi's journal since 2026-12-09 showed nothing that identifies it.

**Change:** a failed or thrown logo read now writes `login-logo: shelter <id>: <reason>` to the server log. The fallback itself is unchanged. An empty read (no row) is not logged.
