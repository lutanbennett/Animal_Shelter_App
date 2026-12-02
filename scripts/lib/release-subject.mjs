// The release-mail subject, quoted two ways, so nobody has to guess what changing a shelter name does to it (#shnm8).
// scripts/deploy.mjs builds the subject on the deploying machine from DEFAULT_SHELTER_NAMES (a code literal), never from the
// shelters row, so a stored short_name does not reach it today. The second line is what it WOULD read if a change made deploy.mjs
// read the stored name; src/lib/release-mail.test.mjs fails if that change is made without this being seen.
import { buildReleaseMail } from "../../src/lib/release-mail.ts";
import { DEFAULT_SHELTER_NAMES } from "../../src/lib/shelter-names-default.ts";

const sample = [{ version: "9.9.9", title: "Example", date: "2026-01-01", notes: ["x"] }];
export function subjectLines(storedShortName, storedDisplayName = DEFAULT_SHELTER_NAMES.displayName) {
  const today = buildReleaseMail(sample, "https://x.example", DEFAULT_SHELTER_NAMES).subject;
  const ifStored = buildReleaseMail(sample, "https://x.example", { displayName: storedDisplayName, shortName: storedShortName }).subject;
  return [`  release-mail subject TODAY (from the code literal)      : [Production] ${today}`, `  release-mail subject IF IT READ THE STORED short_name   : [Production] ${ifStored}`];
}
