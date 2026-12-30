// #pgown t3: the server page reads the tab list to load only the open tab. Read from a "use client" module it is a
// client reference, not an array, and the page fails to load (`shownTabs.find is not a function`), which the typecheck
// cannot see.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("the tab list the server page reads lives in a plain module", () => {
  assert.ok(!/^\s*["']use client["']/m.test(read("./tabs.ts")), "tabs.ts is not a client module");
  assert.match(read("./page.tsx"), /import \{ WEBSITE_TABS, type WebsiteTab \} from "\.\/tabs";/);
});
