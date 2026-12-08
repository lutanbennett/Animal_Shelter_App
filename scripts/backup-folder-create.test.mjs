// #bkwho: a missing Backups folder is refused, never silently made.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CREATE_FOLDER_FLAG, findBackupsFolder } from "./lib/backup-folder.mjs";

const drive = (existing) => {
  const made = [];
  return {
    made,
    files: {
      list: async () => ({ data: { files: existing } }),
      create: async (r) => (made.push(r.requestBody), { data: { id: "new" } }),
    },
  };
};

test("an existing Backups folder is used and nothing is made", async () => {
  const d = drive([{ id: "old" }]);
  assert.deepEqual(await findBackupsFolder(d, "root"), { id: "old", created: false });
  assert.equal(d.made.length, 0);
});

test("a missing folder is refused, naming the setting, the consequence and the flag", async () => {
  const d = drive([]);
  const r = await findBackupsFolder(d, "root", { settingsFile: ".env.x" });
  assert.equal(d.made.length, 0);
  for (const words of ["BACKUP_DRIVE_FOLDER_ID in .env.x", "nothing monitors", CREATE_FOLDER_FLAG]) assert.ok(r.refusal.includes(words), words);
});

test("told in so many words, it makes one under the root", async () => {
  const d = drive([]);
  assert.deepEqual(await findBackupsFolder(d, "root", { mayCreate: true }), { id: "new", created: true });
  assert.deepEqual(d.made[0].parents, ["root"]);
});
