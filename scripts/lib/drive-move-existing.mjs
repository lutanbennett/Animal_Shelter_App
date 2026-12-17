// The rules behind scripts/drive-move-existing.mjs (#drtre t11, t13), free of network and database so they can be tested.
// planMoves() works on an in-memory copy of the tree and returns the operations, in order. It moves and renames only:
// nothing is copied or deleted, so every file keeps its Drive id.
import {
  ADMIN_FOLDER, BILLS_PATH, DECEASED_ARCHIVE_FOLDER, EVENTS_PATH, FOUNDATION_PAPERS_PATH, MAINTENANCE_PATH,
  MEDICAL_FOLDER, MEDICATION_LABELS_PATH, MEMES_PATH, MERCH_PATH, OUTREACH_PATH, BLOOD_TESTS_FOLDER, PROCEDURES_FOLDER,
  RECEIPTS_PATH, REELS_PATH, RESIDENTS_FOLDER, RESIDENT_PHOTOS_FOLDER, UNSORTED_PHOTOS_PATH, UPLOADS_PATH,
  WEBSITE_UPDATES_PATH,
} from "../../src/lib/google/drive-folders.ts";
import { uploadFileName, withoutCollision } from "../../src/lib/google/drive-names.ts";

/**
 * Old path from the shelter's root -> new path. The old names are the constants drive-folders.ts held before
 * 9e86d3764 (2026-12-11). Admin/Donations/Receipts loses its Receipts level.
 */
export const FOLDER_MOVES = [
  [["Bills"], BILLS_PATH],
  [["Foundation papers"], FOUNDATION_PAPERS_PATH],
  [["Admin", "Donations", "Receipts"], RECEIPTS_PATH],
  [["Events"], EVENTS_PATH],
  [["Outreach visits"], OUTREACH_PATH],
  [["Website updates"], WEBSITE_UPDATES_PATH],
  [["Memes"], MEMES_PATH],
  [["Reels"], REELS_PATH],
  [["Merch"], MERCH_PATH],
  [["Uploads"], UPLOADS_PATH],
  [["Unsorted"], UNSORTED_PHOTOS_PATH],
  [["Medications", "Labels"], MEDICATION_LABELS_PATH],
];
/** Old folders that only held a moved one: binned if the move left them empty. */
export const EMPTIED_PARENTS = [["Medications"], [ADMIN_FOLDER, "Donations"]];
/** The four maintenance_status values: the folder level #drtre t12 removed. */
export const STATUS_FOLDERS = new Set(["Not Started", "In Progress", "Blocked", "Completed"]);

/** A name the rule already produced (day, month, year or Undated). Such a name is never rebuilt. */
export const isAlreadyNamed = (name) => /^(\d{6}|\d{4}|\d{2}|Undated) - /.test(name ?? "");

const medicalPath = (iso) => [MEDICAL_FOLDER, iso.slice(0, 4), `${iso.slice(5, 7)}${iso.slice(8, 10)}`];
const realDay = (d) => /^(19|20)\d\d-\d\d-\d\d$/.test(d ?? "");

/**
 * nodes: Map id -> { id, name, parent, folder, created } holding everything under rootId (and rootId itself).
 * records: one per Drive file id the database knows:
 *   { driveId, type, date, precision, dest: {kind:"photos"} | {kind:"medical"} | null, skip: string|null,
 *     rows: [{ table, id, fileName, subFolder, trackSubFolder }] }
 * referenced: Set of Drive ids any row holds (a referenced folder is never binned).
 */
export function planMoves({ nodes: input, rootId, records, referenced }) {
  const nodes = new Map([...input].map(([k, v]) => [k, { ...v }]));
  const kids = new Map();
  for (const n of nodes.values()) {
    if (n.id === rootId) continue;
    if (!kids.has(n.parent)) kids.set(n.parent, new Set());
    kids.get(n.parent).add(n.id);
  }
  const ops = [];
  const notes = [];
  const binCandidates = new Set();
  let made = 0;

  const children = (id) => [...(kids.get(id) ?? [])].map((c) => nodes.get(c));
  const pathOf = (id) => {
    const out = [];
    for (let n = nodes.get(id); n && n.id !== rootId; n = nodes.get(n.parent)) out.unshift(n.name);
    return out.join("/");
  };
  // The app takes the oldest of two folders with one name (findOrCreateFolder orders by createdTime), so so do we.
  const folderNamed = (parent, name) =>
    children(parent).filter((c) => c.folder && c.name === name).sort((a, b) => String(a.created).localeCompare(String(b.created)))[0];
  const find = (path) => path.reduce((id, name) => (id ? folderNamed(id, name)?.id : undefined), rootId);
  const ensure = (path) => path.reduce((parent, name) => {
    const found = folderNamed(parent, name);
    if (found) return found.id;
    const id = `new:${++made}`;
    nodes.set(id, { id, name, parent, folder: true, created: "9999" });
    if (!kids.has(parent)) kids.set(parent, new Set());
    kids.get(parent).add(id);
    ops.push({ op: "folder", id, parent, name, path: pathOf(id) });
    return id;
  }, rootId);

  const move = (id, to, name) => {
    const n = nodes.get(id);
    const from = n.parent;
    const fromPath = pathOf(id);
    const newName = name && name !== n.name ? name : undefined;
    if (from === to && !newName) return;
    kids.get(from)?.delete(id);
    if (!kids.has(to)) kids.set(to, new Set());
    kids.get(to).add(id);
    n.parent = to;
    if (newName) n.name = newName;
    ops.push({ op: "move", id, from, to, name: newName, folder: n.folder, fromPath, toPath: pathOf(id) });
  };

  /** Everything in `source` goes into `target`; a folder of the same name is merged into, not doubled. */
  const merge = (source, target) => {
    for (const child of children(source)) {
      const same = child.folder && folderNamed(target, child.name);
      if (!same) move(child.id, target);
      else if (referenced.has(child.id)) notes.push(`Left where it is (a database row holds this folder's id and "${pathOf(same.id)}" already exists): ${pathOf(child.id)}`);
      else {
        merge(child.id, same.id);
        binCandidates.add(child.id);
      }
    }
  };

  // 1. The old top-level folders (t11).
  for (const [oldPath, newPath] of FOLDER_MOVES) {
    const source = find(oldPath);
    if (!source) continue;
    const parent = ensure(newPath.slice(0, -1));
    const existing = folderNamed(parent, newPath.at(-1));
    // Nothing there yet: the folder itself moves (and takes the new name), so even its own id is unchanged.
    if (!existing) move(source, parent, newPath.at(-1));
    else {
      merge(source, existing.id);
      binCandidates.add(source);
    }
  }

  // 2. Maintenance jobs lose the status level: <Zone>/<Enclosure>/<Status>/<job>.
  const maintenance = find(MAINTENANCE_PATH);
  if (maintenance) {
    for (const zone of children(maintenance).filter((c) => c.folder)) {
      for (const place of children(zone.id).filter((c) => c.folder)) {
        for (const status of children(place.id).filter((c) => c.folder && STATUS_FOLDERS.has(c.name))) {
          merge(status.id, place.id);
          binCandidates.add(status.id);
        }
      }
    }
  }

  // 3. Files the database knows: rename, and move resident files to the year / Medical layout, in one step (t13).
  const residents = find([RESIDENTS_FOLDER]);
  const archive = find([RESIDENTS_FOLDER, DECEASED_ARCHIVE_FOLDER]);
  /** { folder, below: [names from the resident's folder to the file's parent], deceased } */
  const residentOf = (id) => {
    const below = [];
    for (let n = nodes.get(nodes.get(id).parent); n && n.id !== rootId; n = nodes.get(n.parent)) {
      if ((n.parent === residents && n.id !== archive) || n.parent === archive) return { folder: n.id, below, deceased: n.parent === archive };
      below.unshift(n.name);
    }
    return null;
  };
  const skipped = new Map();
  const skip = (why, id) => {
    const area = id && nodes.has(id) ? pathOf(id).split("/")[0] : "(not in this tree)";
    const key = `${area}: ${why}`;
    skipped.set(key, (skipped.get(key) ?? 0) + 1);
  };
  const deceasedTouched = new Set();
  const known = new Set();

  for (const r of records) {
    const node = nodes.get(r.driveId);
    if (!node) {
      skip("in the database but not found under the shelter's root", null);
      continue;
    }
    known.add(node.id);
    if (r.skip) {
      skip(r.skip, node.id);
      continue;
    }
    if (r.date && !realDay(r.date)) {
      skip("its date is not a believable year (run fix-buddhist-dates.mjs first)", node.id);
      continue;
    }
    const home = residentOf(node.id);
    let to = node.parent;
    let movedTo = null;
    if (home && r.date && r.dest?.kind === "photos" && home.below[0] === RESIDENT_PHOTOS_FOLDER && home.below.length === 3) {
      to = ensureUnder(home.folder, [RESIDENT_PHOTOS_FOLDER, home.below[1], r.date.slice(0, 4)]);
    } else if (home && r.date && r.dest?.kind === "medical" && [BLOOD_TESTS_FOLDER, PROCEDURES_FOLDER, MEDICAL_FOLDER].includes(home.below[0])) {
      movedTo = medicalPath(r.date);
      to = ensureUnder(home.folder, movedTo);
    }
    const wanted = isAlreadyNamed(node.name)
      ? node.name
      : uploadFileName({ type: r.type, originalName: node.name, date: r.date, precision: r.precision ?? "day" });
    const taken = children(to).filter((c) => c.id !== node.id).map((c) => c.name);
    const name = wanted === node.name && to === node.parent ? node.name : withoutCollision(wanted, taken);
    const from = node.parent;
    const changed = from !== to || name !== node.name;
    if (changed) {
      if (from !== to) binCandidates.add(from);
      // A Procedures/ or Blood Tests/ folder emptied this way takes its parent with it.
      if (from !== to && r.dest?.kind === "medical") binCandidates.add(nodes.get(from).parent);
      move(node.id, to, name);
      if (home?.deceased) deceasedTouched.add(home.folder);
    }
    // The database follows the name Drive now has. Re-run after a failure, this is what catches up.
    for (const row of r.rows) {
      const set = {};
      if (isAlreadyNamed(name) && row.fileName !== name) set.file_name = name;
      if (row.trackSubFolder && movedTo && row.subFolder !== movedTo.join("/")) set.sub_folder = movedTo.join("/");
      if (Object.keys(set).length) ops.push({ op: "db", table: row.table, id: row.id, set, driveId: r.driveId });
    }
  }

  function ensureUnder(folder, path) {
    return ensure([...pathOf(folder).split("/"), ...path]);
  }

  // 4. Emptied old folders go to the bin, deepest first. The script re-reads each one before binning it.
  for (const p of [...FOLDER_MOVES.map((m) => m[0]), ...EMPTIED_PARENTS]) {
    const id = find(p);
    if (id) binCandidates.add(id);
  }
  const depth = (id) => pathOf(id).split("/").length;
  const binned = new Set();
  for (let again = true; again; ) {
    again = false;
    for (const id of [...binCandidates].filter((c) => nodes.has(c) && c !== rootId && !binned.has(c)).sort((a, b) => depth(b) - depth(a))) {
      const n = nodes.get(id);
      if (!n.folder || referenced.has(id) || children(id).length) continue;
      // Never a folder of the new tree that the app keeps.
      if (id === residents || id === archive) continue;
      ops.push({ op: "bin", id, path: pathOf(id) });
      kids.get(n.parent)?.delete(id);
      binned.add(id);
      again = true;
    }
  }

  // Files with no database record are left as they are; say how many, per area.
  for (const n of nodes.values()) {
    if (!n.folder && n.id !== rootId && !known.has(n.id)) skip("no database record gives a type and date: name left as it is", n.id);
  }
  return { ops, notes, skipped, deceased: [...deceasedTouched].map(pathOf) };
}

export const noDate = (date) => (date ? null : "the record has no date");

/**
 * What one attachments row (joined to its owner's date and type) says a file is. The types are the ones the upload routes pass.
 * `purpose` is "bill" by DEFAULT on every row, so it says "bill" only for a clinic visit (where "report" is the other value).
 */
export function describeAttachment(a, uploaded) {
  const video = a.media_kind === "video";
  if (a.purpose === "payment_slip" || a.purpose === "retired_bill" || /bill|stock_/.test(a.owner_type) || (a.owner_type === "clinic_visit" && a.purpose !== "report")) {
    const precision = a.owner_type === "bill" && a.b_precision ? (a.b_precision === "none" ? "unknown" : a.b_precision) : "day";
    const date = (a.owner_type === "bill" ? (a.b_date ?? a.b_period) : a.owner_type === "bill_inbox" ? a.bi_date : null) ?? a.date_taken;
    return { type: a.purpose === "payment_slip" ? "Payment slip" : "Bill", date, precision, skip: precision === "unknown" ? null : noDate(date) };
  }
  if (a.owner_type === "resident") {
    const adoption = /^(\d{4})(\d{2})(\d{2})$/.exec(a.sub_folder ?? "");
    if (adoption) return { type: video ? "Adoption video" : "Adoption photo", date: `${adoption[1]}-${adoption[2]}-${adoption[3]}` };
    if (!a.sub_folder) return { type: "", date: null, skip: "the record has no photo folder" };
    return { type: `${a.sub_folder} ${video ? "video" : "photo"}`, date: a.date_taken, dest: { kind: "photos" }, skip: noDate(a.date_taken) };
  }
  if (a.owner_type === "blood_test") return { type: a.bt_type ?? "Blood test", date: a.bt_date, dest: { kind: "medical" }, skip: noDate(a.bt_date), blood: true };
  if (a.owner_type === "procedure") return { type: a.p_type ?? "Procedure", date: a.p_date, dest: { kind: "medical" }, skip: noDate(a.p_date) };
  if (a.owner_type === "clinic_visit") {
    const date = a.date_taken ?? a.cv_date?.slice(0, 10);
    return { type: "Doctor report", date, dest: { kind: "photos" }, skip: noDate(date) };
  }
  if (a.owner_type === "maintenance") return { type: "Maintenance", date: uploaded };
  if (a.owner_type === "project") return { type: "Project", date: uploaded };
  if (a.owner_type === "event") return { type: "Event photo", date: a.event_date, skip: noDate(a.event_date) };
  return { type: "", date: null, skip: `no naming rule for a ${a.owner_type} file` };
}
