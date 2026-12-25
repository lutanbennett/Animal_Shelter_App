// CR-01 (#crmst t2): "</script>" cannot survive the structured-data helper, and the JSON still parses back unchanged.
import test from "node:test";
import assert from "node:assert/strict";
import { jsonLdScript } from "./json-ld.ts";

test("script-ending text is escaped and round-trips", () => {
  const data = { name: "</script><script>alert(1)</script> & \u2028\u2029 <!--" };
  const out = jsonLdScript(data);
  for (const bad of ["<", ">", "&", "\u2028", "\u2029"]) assert.ok(!out.includes(bad), JSON.stringify(bad));
  assert.ok(!out.toLowerCase().includes("</script"));
  assert.deepEqual(JSON.parse(out), data);
});
