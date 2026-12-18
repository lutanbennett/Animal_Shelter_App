import { fromPlatform, platformFolderId } from "@/lib/google/shelter-drive-decide";

/** Holding needs the platform's own Google settings; test and UAT have none (#emhld t12), so nothing is offered there. */
export function platformHoldingConfigured(): boolean {
  try {
    fromPlatform();
    platformFolderId();
    return true;
  } catch {
    return false;
  }
}
