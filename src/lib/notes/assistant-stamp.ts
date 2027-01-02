import en from "@/lib/i18n/dictionaries/en";
import th from "@/lib/i18n/dictionaries/th";
import lo from "@/lib/i18n/dictionaries/lo";

/**
 * The assistant writes `via the assistant — "<request>"` into the notes of what it records (t.assistant.stamp), in
 * the language of whoever confirmed it, with any #tags after it (noteWithTags). #pgfx4 t6 hides that line on the
 * Weight page; a note a person typed still shows, and so do the tags. The stored note is unchanged.
 */
const PREFIXES = [en, th, lo].map((d) => d.assistant.stamp("").replace(/""$/, ""));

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
