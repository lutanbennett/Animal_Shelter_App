import { test } from "node:test";
import assert from "node:assert/strict";
import { isPlatformSearchOpen, isPlatformSiteLocked } from "./public-site.ts";
import { PRODUCT_HOME, PRODUCT_PAGES_EN, isLockableProductPath } from "./platform-features.ts";

test("where the platform host is set, only the exact word open unlocks the product site", () => {
  for (const v of [undefined, "", "locked", "off", "Open", "OPEN", "true"]) assert.equal(isPlatformSiteLocked(v, true), true, String(v));
  assert.equal(isPlatformSiteLocked("open", true), false);
});

test("under next dev (no platform host) only locked closes it", () => {
  for (const v of [undefined, "", "open"]) assert.equal(isPlatformSiteLocked(v, false), false, String(v));
  assert.equal(isPlatformSiteLocked("locked", false), true);
});

test("a locked product site is closed to search engines even when search is switched on", () => {
  assert.equal(isPlatformSearchOpen("open", true), false);
  assert.equal(isPlatformSearchOpen("open", false), true);
});

test("the lock covers every product page, the enquiry form, any feature address and the site's pictures", () => {
  for (const p of [...PRODUCT_PAGES_EN, PRODUCT_HOME, "/platform/enquire", "/platform/features/not-a-page", "/platform/photo/abc"]) assert.equal(isLockableProductPath(p), true, p);
});

test("the lock leaves sign-in, the console, the shelter chooser, downloads and privacy alone", () => {
  for (const p of ["/", "/login", "/auth/callback", "/platform", "/platform/shelters", "/platform/content", "/platform/export/abc", "/platform/handoff", "/privacy", "/api/version"]) assert.equal(isLockableProductPath(p), false, p);
});
