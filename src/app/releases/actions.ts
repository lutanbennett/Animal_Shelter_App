"use server";
// write-requests: read-only -- loadReleaseNotes only reads the release register and the login's permissions.

import { entersApp } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { loadReleases } from "@/lib/content/releases";
import { shownNotes, type ViewNote } from "./notes";

/** One release's notes, read when it is opened (#pgown t5). Filtered for the reader here, as the page does. */
export async function loadReleaseNotes(version: string, showAll: boolean): Promise<ViewNote[] | null> {
  const [perms, { releases }] = await Promise.all([loadPermissions(), loadReleases()]);
  const release = releases.find((r) => r.version === version);
  if (!perms || !release) return null;
  return shownNotes(release.notes, perms, showAll || !entersApp(perms));
}
