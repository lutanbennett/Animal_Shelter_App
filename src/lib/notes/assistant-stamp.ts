/**
 * The assistant writes `via the assistant — "<request>"` into the notes of what it records (t.assistant.stamp), in
 * the language of whoever confirmed it, with any #tags after it (noteWithTags). #pgfx4 t6 hides that line on the
 * Weight page; a note a person typed still shows, and so do the tags. The stored note is unchanged.
 */
// Written out, not read from the dictionaries: no app file may import a language's words (dictionary-data.test.mjs).
// assistant-stamp.test.mjs proves these are still what t.assistant.stamp writes in each language.
export const STAMP_PREFIXES = ["via the assistant — ", "ผ่านผู้ช่วย — ", "ຜ່ານຜູ້ຊ່ວຍ — "];
const PREFIXES = STAMP_PREFIXES;

export function withoutAssistantStamp(notes: string | null): string | null {
  if (!notes) return notes;
  const kept = notes
    .split("\n")
    .map((line) => {
      const prefix = PREFIXES.find((p) => line.startsWith(`${p}"`));
      if (!prefix) return line;
      // The request ends at its last quote; whatever follows is the #tags.
      return line.slice(line.lastIndexOf('"') + 1).trim();
    })
    .filter((line) => line.trim().length > 0)
    .join("\n");
  return kept.length > 0 ? kept : null;
}
