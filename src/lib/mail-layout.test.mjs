import test from "node:test";
import assert from "node:assert/strict";
import { renderMail, GMAIL_CLIP_BYTES } from "./mail-layout.ts";

const base = {
  shelterName: "Hillside <Rescue>",
  title: "Orders",
  blocks: [
    { kind: "p", text: "Hello & welcome" },
    { kind: "list", items: [{ title: "Thing", rows: [{ label: "Why", value: "because" }, { label: "Detail", value: "x", small: true }] }] },
  ],
  button: { label: "Open it", url: "https://example.org/a?b=1&c=2" },
};

test("the shelter name leads both versions and is escaped in html", () => {
  const { html, text } = renderMail(base);
  assert.ok(text.startsWith("Hillside <Rescue>\nOrders"));
  assert.ok(html.includes("Hillside &lt;Rescue&gt;"));
  assert.ok(!html.includes("<Rescue>"));
});

test("the plain text carries the same content, button address included", () => {
  const { text } = renderMail(base);
  for (const s of ["Hello & welcome", "  - Thing", "    Why: because", "Open it: https://example.org/a?b=1&c=2", "through CooperJaidee"]) assert.ok(text.includes(s), s);
});

test("with no logo no image is drawn, and the button address is still printed", () => {
  const { html } = renderMail(base);
  assert.ok(!html.includes("<img"));
  assert.ok(html.includes("copy this address"));
});

test("a logo is one img with empty alt so a blocked image leaves nothing broken", () => {
  const { html } = renderMail({ ...base, logoUrl: "https://x.example/icon-192.png" });
  assert.equal(html.split("<img").length - 1, 1);
  assert.ok(html.includes('alt=""'));
});

test("a table renders every row in both versions", () => {
  const { html, text } = renderMail({
    ...base,
    blocks: [{ kind: "table", head: ["A", "B"], rows: [["1", "2"], ["3", "4"]], textRow: (r) => r.join(" | ") }],
  });
  assert.ok(text.includes("1 | 2") && text.includes("3 | 4"));
  assert.equal(html.split("<td style=\"padding:6px").length - 1, 4);
});

test("a large mail stays well under the Gmail clip", () => {
  const rows = Array.from({ length: 100 }, (_, i) => [`R-${i}`, "2", "A product name", "M", "Blue", "Someone, a long address, Thailand"]);
  const { html } = renderMail({ ...base, blocks: [{ kind: "table", head: ["a", "b", "c", "d", "e", "f"], rows, textRow: (r) => r.join(" | ") }] });
  assert.ok(Buffer.byteLength(html) < GMAIL_CLIP_BYTES, `${Buffer.byteLength(html)} bytes`);
  const small = renderMail(base).html;
  console.log(`rendered size, small mail: ${Buffer.byteLength(small)} bytes; 100-row table: ${Buffer.byteLength(html)} bytes`);
  assert.ok(Buffer.byteLength(small) < 5000);
});
