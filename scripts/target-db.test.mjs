import { test } from "node:test";
import assert from "node:assert/strict";
import { wrongDatabase, LIVE_REF } from "./lib/target-db.mjs";

const url = (ref) => `https://${ref}.supabase.co`;
const refs = { test: "qxkmhwybjggxvsfxsxbd", uat: "fsjagxmxjosauwmxwype", production: LIVE_REF };

test("each --env accepts its own project and no other", () => {
  for (const env of Object.keys(refs))
    for (const [other, ref] of Object.entries(refs)) assert.equal(wrongDatabase(env, url(ref)) === null, env === other, `${env} <- ${other}`);
});

test("an unknown project or no url is refused, including as production", () => {
  for (const env of Object.keys(refs)) {
    assert.ok(wrongDatabase(env, url("someotherproject")));
    assert.ok(wrongDatabase(env, undefined));
  }
});
