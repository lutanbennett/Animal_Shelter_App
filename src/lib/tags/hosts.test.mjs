import test from "node:test";
import assert from "node:assert/strict";
import { forwardHost, servesShelter, shelterAddresses } from "./hosts.ts";
import { residentTagPath } from "./links.ts";

const D = "platform.example";
const row = (host, extra = {}) => ({ host, is_primary: false, attach_to_worker: false, created_at: "2026-01-01", ...extra });
const born = row(`paws.${D}`, { attach_to_worker: true });
const before = [born, row("old-site.example", { is_primary: true })];
const after = [born, row("new-site.example", { is_primary: true })];
const yes = async () => true;
const no = async () => false;
const tagUrl = (rows, key = "paws") => `https://${shelterAddresses(rows, key, D).tagHost}${residentTagPath("R-0042")}`;

test("an old /r/<code> tag is the same address after the shelter changes its public domain", async () => {
  const printed = tagUrl(before);
  assert.equal(printed, `https://paws.${D}/r/R-0042`);
  assert.equal(tagUrl(after), printed);
  const { host } = new URL(printed);
  assert.equal(await forwardHost(host, shelterAddresses(after, "paws", D), D, yes), "new-site.example");
  assert.equal(await forwardHost(host, shelterAddresses(after, "paws", D), D, no), null);
});

test("the tag host and the shelter's own host are two different values", () => {
  assert.deepEqual(shelterAddresses(before, "paws", D), { tagHost: `paws.${D}`, ownHost: "old-site.example" });
});

test("renaming the key moves no tag; mapping the new name's host does, and the old one stays", () => {
  assert.equal(shelterAddresses(before, "renamed", D).tagHost, `paws.${D}`);
  const added = row(`renamed.${D}`, { attach_to_worker: true, created_at: "2026-02-01" });
  assert.equal(shelterAddresses([...before, added], "renamed", D).tagHost, `renamed.${D}`);
});

test("a platform host not marked to attach is never printed", () => {
  assert.equal(shelterAddresses([row(`paws.${D}`)], "paws", D).tagHost, null);
  assert.equal(shelterAddresses(before, "paws", null).tagHost, null);
});

test("no forwarding from the shelter's own address, or with no own address", async () => {
  assert.equal(await forwardHost("old-site.example", shelterAddresses(before, "paws", D), D, yes), null);
  assert.equal(await forwardHost(`paws.${D}`, shelterAddresses([born], "paws", D), D, yes), null);
});

test("an address answers only when it gives back this shelter", async () => {
  const reply = (body, status = 200) => async () => new Response(JSON.stringify(body), { status });
  assert.equal(await servesShelter("a.example", "s1", reply({ shelter: "s1" })), true);
  assert.equal(await servesShelter("a.example", "s1", reply({ shelter: "s2" })), false);
  assert.equal(await servesShelter("a.example", "s1", reply({ shelter: "s1" }, 500)), false);
  assert.equal(await servesShelter("a.example", "s1", async () => new Response("<html>for sale</html>")), false);
  assert.equal(await servesShelter("a.example", "s1", async () => { throw new Error("no such host"); }), false);
});
