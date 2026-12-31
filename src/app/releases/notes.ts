import type { Permissions } from "@/lib/permissions/can";
import { isNoteForReader, isNoteListed } from "@/lib/release-audience";
import { noteText } from "@/lib/release-note";
import type { ReleaseNote } from "@/lib/releases";

/** A note as the page shows it: `mine` when it is for the reader's role or for everyone. */
export type ViewNote = { text: string; mine: boolean };

/** The notes a view lists: the reader's, or all of them under Show everything. */
export const shownNotes = (notes: ReleaseNote[], perms: Permissions | null, showAll: boolean): ViewNote[] =>
  notes
    .filter((note) => isNoteListed(note, perms))
    .map((note) => ({ text: noteText(note), mine: isNoteForReader(note, perms) }))
    .filter((n) => showAll || n.mine);
