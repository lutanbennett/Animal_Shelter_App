import { shrinkPhoto } from "@/lib/uploads/shrink-photo";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";

/** Where an unnamed photo or video was taken: an enclosure, only a zone (0679), or neither. */
export type PendingPlace = { enclosureId?: string | null; zoneId?: string | null };

/** Files one photo with no animal's name (/api/photos/pending, 0218): same shape as uploadResidentPhoto's answer. */
export function uploadPendingPhoto(t: Dictionary, place: PendingPlace, photoType: string, file: File): Promise<{ error?: string; held?: boolean }> {
  return shrinkPhoto(file).then((photo) => new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/photos/pending");
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        // 202 {held:true}: kept until Drive is connected again (0587); never reported as saved.
        let held = false;
        try { held = JSON.parse(xhr.responseText).held === true; } catch { /* a plain 200 */ }
        resolve({ held });
        return;
      }
      try {
        resolve({ error: JSON.parse(xhr.responseText).error ?? t.photos.uploader.uploadFailed(xhr.status) });
      } catch {
        resolve({ error: t.photos.uploader.uploadFailed(xhr.status) });
      }
    };
    xhr.onerror = () => resolve({ error: t.photos.uploader.networkError });
    const formData = new FormData();
    formData.append("file", photo);
    if (place.enclosureId) formData.append("enclosureId", place.enclosureId);
    else if (place.zoneId) formData.append("zoneId", place.zoneId);
    formData.append("photoType", photoType);
    xhr.send(formData);
  }));
}
