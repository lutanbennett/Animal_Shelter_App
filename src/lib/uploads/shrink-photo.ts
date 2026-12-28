/**
 * The one shrink step for photos before they are uploaded (#shrnk t1,
 * docs/decisions/2026-12-28-shrink-photos-before-upload.md).
 *
 * A photo longer than MAX_SIDE on its longest side is redrawn at MAX_SIDE, the right way up, and sent
 * only if that came out smaller. Everything else, and every failure, sends the original: a screen never
 * has to handle an error from here. NOT for bills or medical paperwork: those screens do not call it.
 *
 * Redrawing drops all hidden data in the photo, location included (wanted). The date taken is put back
 * into a JPEG, and the file keeps its `lastModified`.
 */

export const MAX_SIDE = 2560;

const SHRINKABLE = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);

/** Draws `file` no longer than `maxSide` as `type`; null when it already fits or cannot be drawn. */
export type Redraw = (file: File, maxSide: number, type: string) => Promise<Blob | null>;

export async function shrinkPhoto(file: File, redraw: Redraw = redrawOnCanvas): Promise<File> {
  try {
    if (!SHRINKABLE.has(file.type)) return file;
    // PNG and WebP stay what they are (a logo keeps its see-through background); a HEIC becomes a JPEG.
    const type = file.type === "image/png" || file.type === "image/webp" ? file.type : "image/jpeg";
    const drawn = await redraw(file, MAX_SIDE, type);
    // A browser that cannot write `type` silently writes something else; that is a failure too.
    if (!drawn || drawn.type !== type) return file;
    let blob = drawn;
    if (type === "image/jpeg") {
      const date = readExifDate(new Uint8Array(await file.arrayBuffer()));
      if (date) blob = new Blob([withExifDate(new Uint8Array(await drawn.arrayBuffer()), date)], { type });
    }
    if (blob.size >= file.size) return file;
    const name = type === file.type ? file.name : `${file.name.replace(/\.(heic|heif)$/i, "")}.jpg`;
    return new File([blob], name, { type, lastModified: file.lastModified });
  } catch {
    return file;
  }
}

/** An <img> applies the photo's own rotation when drawn, so the result is the right way up. */
async function redrawOnCanvas(file: File, maxSide: number, type: string): Promise<Blob | null> {
  const source = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("undrawable"));
      el.src = source;
    });
    const longest = Math.max(img.naturalWidth, img.naturalHeight);
    if (longest <= maxSide) return null;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round((img.naturalWidth * maxSide) / longest);
    canvas.height = Math.round((img.naturalHeight * maxSide) / longest);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) => canvas.toBlob(resolve, type, 0.85));
  } finally {
    URL.revokeObjectURL(source);
  }
}

/**
 * The "date taken" written inside a photo, as EXIF writes it ("2026:12:28 09:30:00"), or null. It looks
 * for the Exif block by its own marker, so it reads a JPEG and the usual HEIC alike.
 */
export function readExifDate(bytes: Uint8Array): string | null {
  for (let at = 0; at + 14 < bytes.length; at++) {
    // "Exif\0\0"
    if (bytes[at] !== 0x45 || bytes[at + 1] !== 0x78 || bytes[at + 2] !== 0x69 || bytes[at + 3] !== 0x66 || bytes[at + 4] || bytes[at + 5]) continue;
    const date = dateInTiff(bytes.subarray(at + 6));
    if (date) return date;
  }
  return null;
}

function dateInTiff(tiff: Uint8Array): string | null {
  const little = tiff[0] === 0x49 && tiff[1] === 0x49;
  if (!little && !(tiff[0] === 0x4d && tiff[1] === 0x4d)) return null;
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const u16 = (o: number) => view.getUint16(o, little);
  const u32 = (o: number) => view.getUint32(o, little);
  const find = (ifd: number, tag: number): number | null => {
    const count = u16(ifd);
    for (let i = 0; i < count; i++) if (u16(ifd + 2 + i * 12) === tag) return ifd + 2 + i * 12;
    return null;
  };
  const text = (entry: number | null): string | null => {
    if (entry === null) return null;
    const start = u32(entry + 8);
    const s = String.fromCharCode(...tiff.subarray(start, start + 19));
    return /^[12]\d{3}:\d{2}:\d{2} \d{2}:\d{2}:\d{2}$/.test(s) ? s : null;
  };
  try {
    const ifd0 = u32(4);
    const sub = find(ifd0, 0x8769);
    // DateTimeOriginal, else the plain DateTime.
    return (sub === null ? null : text(find(u32(sub + 8), 0x9003))) ?? text(find(ifd0, 0x0132));
  } catch {
    return null; // a truncated or odd block
  }
}

/** A JPEG with an Exif block holding only DateTimeOriginal: no location, camera or rotation. */
export function withExifDate(jpeg: Uint8Array<ArrayBuffer>, date: string): Uint8Array<ArrayBuffer> {
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) return jpeg;
  const app1 = new Uint8Array(74);
  const view = new DataView(app1.buffer);
  app1.set([0xff, 0xe1, 0x00, 0x48, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x4d, 0x4d, 0x00, 0x2a]);
  view.setUint32(14, 8); // first directory, from the "MM" at byte 10
  view.setUint16(18, 1);
  view.setUint16(20, 0x8769); // pointer to the Exif directory
  view.setUint16(22, 4);
  view.setUint32(24, 1);
  view.setUint32(28, 26);
  view.setUint16(36, 1);
  view.setUint16(38, 0x9003); // DateTimeOriginal
  view.setUint16(40, 2);
  view.setUint32(42, 20);
  view.setUint32(46, 44);
  for (let i = 0; i < 19; i++) app1[54 + i] = date.charCodeAt(i);
  // After the JFIF header when there is one, which expects to come first.
  const cut = jpeg[2] === 0xff && jpeg[3] === 0xe0 ? 4 + ((jpeg[4] << 8) | jpeg[5]) : 2;
  const out = new Uint8Array(jpeg.length + app1.length);
  out.set(jpeg.subarray(0, cut), 0);
  out.set(app1, cut);
  out.set(jpeg.subarray(cut), cut + app1.length);
  return out;
}
