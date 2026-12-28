import { shrinkPhoto } from "@/lib/uploads/shrink-photo";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";

/** Files one photo against an enclosure (/api/photos/pending, 0218): same shape as uploadResidentPhoto's answer. */
export function uploadPendingPhoto(t: Dictionary, enclosureId: string | null, file: File): Promise<{ error?: string; held?: boolean }> {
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
    if (enclosureId) formData.append("enclosureId", enclosureId);
    xhr.send(formData);
  }));
}
