// Production only: where a loaded document goes in the resident's own Drive folder, on the account the APP uses for that shelter
// (scripts/lib/shelter-drive.mjs). "report" is Photos/Medical/<yyyy>, where the app's report route puts it; "test" is Medical/<yyyy>/<MMDD>.
import { MEDICAL_FOLDER, RESIDENTS_FOLDER, RESIDENT_PHOTOS_FOLDER } from "../../src/lib/google/drive-folders.ts";
import { driveOn, shelterDriveAccount } from "./shelter-drive.mjs";

const opened = new Map();
async function open({ env, query, shelterId }) {
  if (!opened.has(shelterId)) {
    const account = await shelterDriveAccount({ env, query, shelterId });
    opened.set(shelterId, { account, drive: driveOn(account) });
  }
  return opened.get(shelterId);
}

/** For a dry run: names the account, and fails unless it can open the resident's folder (or the root, when they have none yet). */
export async function checkResidentFolder({ env, query, resident }) {
  const { account, drive } = await open({ env, query, shelterId: resident.shelter_id });
  const meta = await drive.call(`/files/${encodeURIComponent(resident.drive_folder_id ?? account.root)}?fields=id,name,trashed`);
  if (meta.trashed) throw new Error(`${resident.name}'s Drive folder is in the trash.`);
  return { account: account.account, folder: resident.drive_folder_id ? meta.name : "none yet: one will be made" };
}

/** Uploads the bytes. Returns { id, folderUpdate, trash }: folderUpdate is the SQL recording a folder made here ("" when they had one). */
export async function driveUpload({ env, query, resident, date, fileName, mime, bytes, kind = "report" }) {
  const { account, drive } = await open({ env, query, shelterId: resident.shelter_id });
  let home = resident.drive_folder_id;
  let folderUpdate = "";
  if (!home) {
    home = await drive.folder(await drive.folder(account.root, RESIDENTS_FOLDER), `${resident.name.trim().replace(/\//g, "-")} (${resident.resident_code})`);
    folderUpdate = `update residents set drive_folder_id = '${home}' where id = '${resident.id}' and drive_folder_id is null;`;
  }
  let parent = home;
  for (const part of kind === "test" ? [MEDICAL_FOLDER, date.slice(0, 4), date.slice(5, 7) + date.slice(8, 10)] : [RESIDENT_PHOTOS_FOLDER, "Medical", date.slice(0, 4)]) parent = await drive.folder(parent, part);
  const id = await drive.upload({ parent, name: fileName, mime, bytes });
  return { id, folderUpdate, trash: () => drive.trash(id) };
}
