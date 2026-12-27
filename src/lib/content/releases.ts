import type { Release, ReleaseNote } from "@/lib/releases";
import { readContentJson } from "./public-bytes";

export type ReleaseContent = { releases: Release[]; unreleased: ReleaseNote[] };

/**
 * The release register. In a build it is read from .content/ (written from
 * src/lib/releases.ts by scripts/build-content.mjs) so the notes are not in the
 * program (#cfsiz t5). `next dev` imports the source, so an edit shows at once.
 */
export async function loadReleases(): Promise<ReleaseContent> {
  if (process.env.NODE_ENV === "development") {
    const { releases, unreleased } = await import("@/lib/releases");
    return { releases, unreleased };
  }
  return readContentJson<ReleaseContent>(`${process.env.BUILD_CONTENT_ID}/releases.json`);
}
