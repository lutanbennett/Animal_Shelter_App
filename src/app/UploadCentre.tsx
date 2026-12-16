import { getCurrentUser } from "@/lib/auth/current-user";
import { loadPermissions } from "@/lib/permissions/load";
import { mayUploadAnything, offeredTypes, residentPhotoFolders } from "@/lib/uploads/document-types";
import { UploadCentreSheet } from "./UploadCentreSheet";

/**
 * The upload centre's one door: an "Add a file" button mounted once in the app header (it was a floating control, which covered the sticky footer buttons, #upfab). Not drawn at all for a login
 * whose cards let it file nothing. It has no card of its own: each type it offers is the activity that type's own route asks.
 */
export async function UploadCentre() {
  const user = await getCurrentUser();
  if (!user) return null;
  const perms = await loadPermissions();
  if (!mayUploadAnything(perms)) return null;
  // The set offered away from a resident's screen; the sheet shows the resident types too only when the person is on one.
  return (
    <UploadCentreSheet
      neutralTypes={offeredTypes(perms, false)}
      residentTypes={offeredTypes(perms, true)}
      photoFolders={[...residentPhotoFolders(perms)]}
    />
  );
}
