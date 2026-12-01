import qrcode from "qrcode-generator";
import { lineLink } from "@/lib/site/content";

/**
 * The QR modules for a LINE add-friend link, as one SVG path, or null while
 * the shelter has no LINE id (#8dfud). Encoded here on the server from
 * lineLink(), so the page never asks a third-party QR service for an image
 * (which would tell that service who visits the site) and ships no encoder
 * to the browser. Error correction M: survives a smudged phone screen or a
 * slightly blurred print, and a LINE link stays a small code.
 */
export function lineQrPath(contactLine: string | null | undefined): { d: string; size: number } | null {
  const link = lineLink(contactLine);
  if (!link) return null;
  const qr = qrcode(0, "M");
  qr.addData(link.href, "Byte");
  qr.make();
  const n = qr.getModuleCount();
  let d = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    }
  }
  return { d, size: n };
}
