# Files are named on upload, and the resident branches are built (`#drtre` t6, t12)

**Names are automatic: `YYMMDD - <type> - <original name>`.** t6 says "type in the name" and the walk of 2026-12-10 says
`YYMMDD - <type>`; neither asks a person to type anything, and an automatic name works for anything that fills the form
(Document first). The original name stays in the new one, so no schema was needed to keep it findable. If Lutan wants a person
to be able to type a description as well, that is one optional box per upload form: say "add it" or leave it.

**One rule, one module:** `src/lib/google/drive-names.ts`, no imports, so the rename of existing files (t13) uses the same one.
Running it on a name it made changes nothing.

**Folders:** `Photos/<category>/<year>`; `Medical/<year>/<MMDD>` for blood tests and procedures; maintenance jobs sit directly
under the zone and enclosure. Vet visit reports stay in `Photos/Medical`: "Medical" there is a photo category the database reads,
and the walk spoke of blood tests and procedures only.

**The type** is the blood test panel or procedure type where there is one, otherwise a fixed English word ("Shelter photo", "Bill",
"Payment slip", "Doctor report").

**The deceased archive** rebuilds paths from the record. A procedure records `Medical/<year>/<MMDD>` as its sub-folder. Photos and
blood tests are told apart by the name: `YYMMDD - ` means the new folders. So t13 must rename and move a file together.

**Refiling a photo** (another folder, or another animal at approval) now renames it too, because it lands in a year folder.

**A maintenance job already in a status folder** moves up on its next upload or edit: the folder is the app's, and ids do not change.
