import {
  BookOpen, CalendarClock, Camera, ClipboardList, Fence, FolderOpen, Globe, HeartPulse,
  House, ListTodo, PawPrint, Receipt, Settings, Users, Wrench,
} from "lucide-react";
import { manualFilter } from "@/lib/manual/filter";
import type { Manual, ManualSection } from "@/lib/manual/types";
import { readContentJson } from "./public-bytes";

/** A section's icon travels in the JSON as its name. scripts/build-content.mjs refuses a name missing here. */
export const MANUAL_ICONS = {
  BookOpen, CalendarClock, Camera, ClipboardList, Fence, FolderOpen, Globe, HeartPulse,
  House, ListTodo, PawPrint, Receipt, Settings, Users, Wrench,
};

type Stored = Omit<Manual, "filter" | "sections"> & {
  sections: (Omit<ManualSection, "icon"> & { icon: keyof typeof MANUAL_ICONS })[];
};

/**
 * The manual. In a build it is read from .content/ (written from
 * src/lib/manual/en.ts) so its text is not in the program (#cfsiz t5).
 * `next dev` imports the source, so an edit shows at once.
 */
export async function loadManual(): Promise<Manual> {
  if (process.env.NODE_ENV === "development") return (await import("@/lib/manual/en")).default;
  const stored = await readContentJson<Stored>(`${process.env.BUILD_CONTENT_ID}/manual-en.json`);
  return {
    ...stored,
    filter: manualFilter,
    sections: stored.sections.map((s) => ({ ...s, icon: MANUAL_ICONS[s.icon] })),
  };
}
