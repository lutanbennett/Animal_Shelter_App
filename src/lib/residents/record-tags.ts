import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import type { AppliedRecord } from "@/lib/residents/record-filters";

/** #onebx t8: what a record filter in force is called on its removable tag. */
export function recordTag(words: Dictionary["residents"]["list"]["records"], r: AppliedRecord, name: string | null, date: (d: string) => string): string {
  const [mode, a = "", b = ""] = r.value.split(":");
  if (r.kind === "kg") return words.kilos(words.kg[mode as keyof typeof words.kg], mode === "bt" ? `${a}–${b}` : a);
  if (r.kind === "weighed" || r.kind === "visit") {
    return [words[r.kind][mode as "yes" | "none"], a && words.from(date(a)), b && words.to(date(b))].filter(Boolean).join(" ");
  }
  const what = r.kind === "meds" ? words.meds[mode as "on" | "none"] : words[r.kind][mode as "due" | "overdue" | "none"];
  return name ? words.named(what, name) : what;
}
