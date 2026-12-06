import test from "node:test";
import assert from "node:assert/strict";
import { adopterInviteMail } from "./invite-mail.ts";

test("the invitation names the address to sign in with, in both languages, and carries the link", () => {
  const m = adopterInviteMail("a@example.com", "https://x.test/auth/confirm?token_hash=h&type=magiclink", false);
  const all = m.blocks.map((b) => b.text).join("\n");
  assert.match(all, /a@example\.com/);
  assert.match(all, /เฉพาะสัตว์ของคุณ/);
  assert.match(all, /only your own animals/);
  assert.equal(m.button.url, "https://x.test/auth/confirm?token_hash=h&type=magiclink");
});

test("a foster carer is told fostering, not adopting", () => {
  assert.match(adopterInviteMail("a@example.com", "https://x.test", true).blocks[1].text, /fostering/);
  assert.match(adopterInviteMail("a@example.com", "https://x.test", false).blocks[1].text, /adopted/);
});
