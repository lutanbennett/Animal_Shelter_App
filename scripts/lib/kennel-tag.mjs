// Kennel QR tag artwork (#qr3dp). Pure functions: a link in, SVG text and module arithmetic out. No database, no network.
// Encoded here with the repo's own qrcode-generator at error correction M, exactly as src/lib/site/line-qr-path.ts does, so no
// third-party QR service ever learns which kennel a tag points at. Units are millimetres (the SVG viewBox is in mm).
import qrcode from "qrcode-generator";

export const PLATE_MM = 100;
export const DEFAULT_CODE_MM = 65;
const CORNER_MM = 6;
const NAME_MAX_MM = 84; // text must fit inside the plate with 8mm each side
const NAME_FONT_MM = 11;
const NAME_MIN_FONT_MM = 6;
const RULE_Y = 24;

/** The QR as module grid + one path in module units. */
export function qrModules(link) {
  const qr = qrcode(0, "M");
  qr.addData(link, "Byte");
  qr.make();
  const n = qr.getModuleCount();
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return { d, size: n, isDark: (r, c) => qr.isDark(r, c) };
}

/** Module count, mm per module and the rule-of-thumb read distance. The distance is UNVERIFIED: check it on a real phone. */
export function moduleArithmetic(link, codeMm = DEFAULT_CODE_MM) {
  const { size } = qrModules(link);
  return { modules: size, mmPerModule: codeMm / size, readDistanceMm: codeMm * 10 };
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Name font size that fits NAME_MAX_MM, by an estimate of 0.55 em per character; null fit flag when below the minimum. */
export function nameFit(name) {
  const est = (size) => name.length * size * 0.55;
  if (est(NAME_FONT_MM) <= NAME_MAX_MM) return { fontMm: NAME_FONT_MM, fits: true };
  const fontMm = NAME_MAX_MM / (name.length * 0.55);
  return { fontMm: Math.max(fontMm, NAME_MIN_FONT_MM), fits: fontMm >= NAME_MIN_FONT_MM };
}

/** One plate's inner SVG, origin at its top-left corner. Name on top, rule, code beneath. */
export function plateGroup({ name, link, codeMm = DEFAULT_CODE_MM }) {
  const { d, size } = qrModules(link);
  const { fontMm } = nameFit(name);
  const scale = codeMm / size;
  const x = (PLATE_MM - codeMm) / 2;
  const y = RULE_Y + (PLATE_MM - RULE_Y - codeMm) / 2;
  return [
    `<rect width="${PLATE_MM}" height="${PLATE_MM}" rx="${CORNER_MM}" fill="#fff" stroke="#000" stroke-width="0.2"/>`,
    `<text x="${PLATE_MM / 2}" y="${RULE_Y - 6}" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="${fontMm.toFixed(2)}" fill="#000">${esc(name)}</text>`,
    `<rect x="8" y="${RULE_Y}" width="${PLATE_MM - 16}" height="0.8" fill="#000"/>`,
    `<path transform="translate(${x} ${y}) scale(${scale})" d="${d}" fill="#000" shape-rendering="crispEdges"/>`,
  ].join("\n");
}

const svg = (w, h, inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">\n${inner}\n</svg>\n`;

export function tagSvg(tag, codeMm) {
  return svg(PLATE_MM, PLATE_MM, plateGroup({ ...tag, codeMm }));
}

/** Many plates on one sheet, `columns` across, `gapMm` between. */
export function sheetSvg(tags, { codeMm = DEFAULT_CODE_MM, columns = 4, gapMm = 5 } = {}) {
  const rows = Math.ceil(tags.length / columns) || 1;
  const w = columns * PLATE_MM + (columns + 1) * gapMm;
  const h = rows * PLATE_MM + (rows + 1) * gapMm;
  const inner = tags
    .map((t, i) => {
      const tx = gapMm + (i % columns) * (PLATE_MM + gapMm);
      const ty = gapMm + Math.floor(i / columns) * (PLATE_MM + gapMm);
      return `<g transform="translate(${tx} ${ty})">\n${plateGroup({ ...t, codeMm })}\n</g>`;
    })
    .join("\n");
  return svg(w, h, inner);
}

export const safeFileName = (s) => String(s).replace(/[^A-Za-z0-9._-]+/g, "_");
