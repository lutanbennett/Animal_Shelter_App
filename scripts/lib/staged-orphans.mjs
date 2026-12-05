// Pure rules for the staged-upload report (#stgor). No I/O, so they are testable and cannot touch Drive.
//
// An ORPHAN is a file in Uploads/<yyyy-mm> that NO document_uploads row points at: somebody uploaded it and never picked a
// type. It is NOT a document_uploads row with a null record (record_id is null, discarded_at is null): that row is a person
// mid-way through filing, it is the app's to finish or discard, and this report never lists it.
export const MIN_AGE_DAYS = 30;

/** @param {{id:string,name?:string,createdTime?:string,folder?:string}[]} files  what Drive lists under Uploads/
 *  @param {Iterable<string>} referenced  every document_uploads.drive_file_id (discarded rows included: a row means a person knew of it)
 *  @returns {{orphans:object[], referenced:number, young:number}} */
export function classifyStaged(files, referenced, now = Date.now(), minAgeDays = MIN_AGE_DAYS) {
  const known = new Set(referenced);
  const cutoff = now - minAgeDays * 86_400_000;
  const orphans = [];
  let young = 0;
  let ref = 0;
  for (const f of files) {
    if (known.has(f.id)) { ref++; continue; }
    const made = Date.parse(f.createdTime ?? "");
    // A file with no readable date is treated as young: when unsure, keep.
    if (!Number.isFinite(made) || made > cutoff) { young++; continue; }
    orphans.push({ id: f.id, name: f.name ?? "", folder: f.folder ?? "", ageDays: Math.floor((now - made) / 86_400_000) });
  }
  return { orphans, referenced: ref, young };
}
