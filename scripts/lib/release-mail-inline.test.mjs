import test from "node:test";
import assert from "node:assert/strict";
import { inlineLogo } from "./release-mail-inline.mjs";

const mail = { subject: "s", text: "t", html: '<p><img src="https://x.test/logo.png?a=1&amp;b=2" width="40" alt=""></p>' };
const png = (type = "image/png", ok = true) => async (u) => {
  png.url = u;
  return new Response(new Uint8Array([1, 2, 3]), { status: ok ? 200 : 404, headers: { "content-type": type } });
};

test("a fetched logo becomes a cid image", async () => {
  const out = await inlineLogo(mail, png());
  assert.equal(png.url, "https://x.test/logo.png?a=1&b=2");
  assert.match(out.html, /src="cid:logo@release-mail" width="40"/);
  assert.deepEqual(out.inline, [{ contentId: "logo@release-mail", filename: "logo.png", type: "image/png", content: "AQID" }]);
});

test("any failure leaves the mail untouched", async () => {
  assert.equal(await inlineLogo(mail, png("image/png", false)), mail);
  assert.equal(await inlineLogo(mail, png("text/html")), mail);
  assert.equal(await inlineLogo(mail, async () => { throw new Error("down"); }), mail);
  const none = { html: "<p>no logo</p>" };
  assert.equal(await inlineLogo(none, png()), none);
});
