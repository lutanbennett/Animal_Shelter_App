# Adopter signposting: built option (a) of #adsgn

**Built on the item's own recommendation.** Option (a): fix gaps (1) and (2) only, as copy.
**Lutan's one-word choice between (b) and (c) is still open** and was not put to him by this stream:
(b) is the invitation email plus address capture; (c) is leaving the portal undiscoverable and retiring it.

- **Gap (1).** The public footer link (and the phone-menu one, which reads the same string) was labelled
  "Staff login". Now "Staff & adopter login" (Thai: เข้าสู่ระบบ (เจ้าหน้าที่และผู้รับเลี้ยง)). Same link, same
  target, no second door.
- **Gap (2).** `login.errors.nothingOnPlatform` now says that someone who adopted or fosters an animal signs in
  on that shelter's own website, not on the product site; the product-administrator case is kept. Both languages.
- **Code unchanged on purpose.** `completeSignIn`, `front-door.ts` and `loadAdopterScope` are untouched. Reading them
  agrees with the brief: on the platform host no shelter resolves, so the adopter branch cannot fire and the login
  is signed out with `no_platform`. A one-line code change was not made; the sign-in chain is where a mistake locks the shelter out.
- **Ruled out by reading, confirmed:** a matching contact with no open Adopt placement is not refused (`scope.ts` returns an empty list).
- **Release note:** none. The people who see these strings are bounced adopters and visitors, not shelter users or admins.
- **Still open on #adsgn:** (3) no invitation, (4) no address capture.
