// Cloudflare refuses a Worker whose source map is over 60 MiB, and Wrangler sends one unless told not to. 0.61.1's deploys stopped on it.
// Read through Wrangler itself, because whether an environment inherits a top-level key is Wrangler's rule and not ours.
import assert from "node:assert/strict";
import { test } from "node:test";
import { unstable_readConfig } from "wrangler";

for (const env of ["test", "uat", "production"]) {
  test(`the ${env} Worker does not upload source maps`, () => {
    assert.equal(unstable_readConfig({ config: "wrangler.jsonc", env }, { hideWarnings: true }).upload_source_maps, false);
  });
}
