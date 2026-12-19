// #pubfm t2: a public form's own client must send the shelter. The forms write signed out, and the database refuses a
// row with no x-shelter-id (0390 default, 0397 NOT NULL, 0392 policies). scripts/check-public-views.mjs sends the header
// itself, so it cannot see this fault; this reads the APP's code instead.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const FORMS = ["src/app/services/report-animal/actions.ts", "src/app/services/sterilisation/actions.ts"];
const read = (p) => readFileSync(join(root, p), "utf8");

function* walk(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (/\.(ts|tsx)$/.test(n)) yield p;
  }
}

test("each public form builds its client through createPublicFormClient and refuses when there is none", () => {
  for (const f of FORMS) {
    const s = read(f);
    assert.match(s, /createPublicFormClient\(\)/, `${f} must use createPublicFormClient()`);
    assert.match(s, /if \(!anon\) return refuse\(/, `${f} must refuse plainly when there is no shelter`);
  }
});

test("nothing under src/app/services hand-builds a Supabase client", () => {
  for (const file of walk(join(root, "src/app/services"))) {
    assert.doesNotMatch(readFileSync(file, "utf8"), /from "@supabase\/supabase-js"/, `${file} builds its own client: it would send no shelter`);
  }
});

test("the shared client sends the acting shelter header and returns null without one", () => {
  const s = read("src/lib/supabase/public-client.ts");
  assert.match(s, /actingShelterId\(\)/);
  assert.match(s, /if \(!shelterId\) return null/);
  assert.match(s, /global:\s*\{\s*headers:\s*\{\s*\[SHELTER_HEADER\]: shelterId/);
});

test("the report form refuses for want of a shelter before it stores a photo", () => {
  const s = read(FORMS[0]);
  assert.ok(s.indexOf("createPublicFormClient()") < s.indexOf("storeReportPhoto("), "the shelter check must come before the photo is stored");
});
