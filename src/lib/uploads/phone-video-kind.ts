import { VIDEO_MIME_TYPES } from "./limits";

/**
 * What a phone's picker reports for a clip is not always `video/mp4` or `video/quicktime`:
 * some give an empty type, some `video/3gpp`, `video/webm` or `video/x-matroska`.
 * The page tells the kinds apart so it can refuse in words, before anything is sent.
 * The server's own list (VIDEO_MIME_TYPES) is unchanged and stays the judge.
 */
export type VideoKind =
  | { ok: true; type: string }
  | { ok: false; label: string };

/** A short name for the refusal sentence. */
function labelFor(type: string): string {
  const sub = type.split("/")[1] ?? "";
  if (sub === "3gpp" || sub === "3gpp2") return "3GP";
  if (sub === "webm") return "WebM";
  if (sub === "x-matroska") return "MKV";
  if (sub === "x-msvideo") return "AVI";
  return sub.replace(/^x-/, "").toUpperCase() || "this kind";
}

/** The `ftyp` brand of an MP4 / MOV family file, from its first bytes; null if it is not one. */
export function ftypBrand(head: Uint8Array): string | null {
  if (head.length < 12) return null;
  const word = String.fromCharCode(...head.subarray(4, 8));
  return word === "ftyp" ? String.fromCharCode(...head.subarray(8, 12)) : null;
}

export async function videoKind(file: File): Promise<VideoKind> {
  if (VIDEO_MIME_TYPES.has(file.type)) return { ok: true, type: file.type };
  if (file.type === "") {
    const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const brand = ftypBrand(head);
    if (brand === "qt  ") return { ok: true, type: "video/quicktime" };
    // 3GP files are ftyp too, but the server does not take them.
    if (brand && !brand.startsWith("3g") && !["heic", "heix", "mif1", "msf1"].includes(brand)) return { ok: true, type: "video/mp4" };
    if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return { ok: false, label: "WebM / MKV" };
    if (brand?.startsWith("3g")) return { ok: false, label: "3GP" };
    return { ok: false, label: "" };
  }
  return { ok: false, label: labelFor(file.type) };
}

/** The adopter form's file picker: every video, so a phone offers them; kinds the server will not take are refused in words on the page. */
export const ADOPTER_FILE_ACCEPT = "image/*,video/*";
