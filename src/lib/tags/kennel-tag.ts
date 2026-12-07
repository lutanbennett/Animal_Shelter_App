// Kennel QR tag artwork (#qr3dp). Pure functions: a link in, SVG text and module arithmetic out. No database, no network, no filesystem:
// the app (/enclosures/tags, in the browser) and scripts/kennel-tags.mjs both import this file, so both draw the same artwork.
//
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

/**
 * The dark modules as ONE closed outline per connected region (holes included), not one square per module. Abutting squares give a
 * CAD importer coincident edges, which become zero-width slivers or non-manifold solids; merged outlines extrude cleanly. Built by
 * keeping every module edge that has a light (or outside) neighbour, then chaining them. Where two dark modules only touch at a
 * corner the chain turns so they stay two loops, never a figure-eight.
 */
export function mergedOutline(n: number, isDark: (r: number, c: number) => boolean) {
  const dark = (r: number, c: number) => r >= 0 && c >= 0 && r < n && c < n && isDark(r, c);
  const out = new Map<string, number[][]>(); // "x,y" -> directed edges leaving that corner, dark on the right-hand side
  const add = (x1: number, y1: number, x2: number, y2: number) => { const k = x1 + "," + y1; if (!out.has(k)) out.set(k, []); out.get(k)!.push([x2, y2]); };
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!dark(r, c)) continue;
    if (!dark(r - 1, c)) add(c, r, c + 1, r);
    if (!dark(r, c + 1)) add(c + 1, r, c + 1, r + 1);
    if (!dark(r + 1, c)) add(c + 1, r + 1, c, r + 1);
    if (!dark(r, c - 1)) add(c, r + 1, c, r);
  }
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const dirIndex = (dx: number, dy: number) => dirs.findIndex(([a, b]) => a === dx && b === dy);
  let d = "";
  for (const [k, list] of out) {
    while (list.length) {
      const [sx, sy] = k.split(",").map(Number);
      let [x, y] = [sx, sy];
      let [nx, ny] = list.pop()!;
      const pts = [[x, y]];
      let heading = dirIndex(nx - x, ny - y);
      for (;;) {
        x = nx; y = ny;
        if (x === sx && y === sy) break;
        pts.push([x, y]);
        const cand = out.get(x + "," + y)!;
        let pick = -1;
        // right turn first, then straight, then left: corner-touching modules stay separate loops
        for (const turn of [1, 0, 3]) {
          const want = (heading + turn) % 4;
          pick = cand.findIndex(([ex, ey]) => dirIndex(ex - x, ey - y) === want);
          if (pick >= 0) { heading = want; break; }
        }
        [nx, ny] = cand.splice(pick, 1)[0];
      }
      const keep = pts.filter((p, i) => {
        const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
        return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]);
      });
      d += "M" + keep.map((p) => p.join(" ")).join("L") + "Z";
    }
  }
  return d;
}

/** The QR as module grid + one merged path in module units. */
export function qrModules(link: string) {
  const qr = qrcode(0, "M");
  qr.addData(link, "Byte");
  qr.make();
  const n = qr.getModuleCount();
  const isDark = (r: number, c: number) => qr.isDark(r, c);
  return { d: mergedOutline(n, isDark), size: n, isDark };
}

/** Module count, mm per module and the rule-of-thumb read distance. The distance is UNVERIFIED: check it on a real phone. */
export function moduleArithmetic(link: string, codeMm = DEFAULT_CODE_MM) {
  const { size } = qrModules(link);
  return { modules: size, mmPerModule: codeMm / size, readDistanceMm: codeMm * 10 };
}

const esc = (s: string) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Name font size that fits NAME_MAX_MM, by an estimate of 0.55 em per character; null fit flag when below the minimum. */
export function nameFit(name: string) {
  const est = (size: number) => name.length * size * 0.55;
  if (est(NAME_FONT_MM) <= NAME_MAX_MM) return { fontMm: NAME_FONT_MM, fits: true };
  const fontMm = NAME_MAX_MM / (name.length * 0.55);
  return { fontMm: Math.max(fontMm, NAME_MIN_FONT_MM), fits: fontMm >= NAME_MIN_FONT_MM };
}

/** The two things fontkit gives that the outline needs; any font it opens satisfies this. */
export type NameFont = {
  unitsPerEm: number;
  hasGlyphForCodePoint(codePoint: number): boolean;
  layout(text: string): {
    glyphs: { path: { commands: { command: string; args: number[] }[] } }[];
    positions: { xAdvance: number; xOffset: number; yOffset: number }[];
  };
};

export type Tag = { code: string; name: string; link: string };
type PlateTag = { name: string; link: string };

/** The name as filled outlines (no live text, so no font is needed on the machine that opens the SVG). Centred on cx, baseline at y. */
export function outlineName(
  font: NameFont,
  name: string,
  { cx, y, maxMm = NAME_MAX_MM, fontMm = NAME_FONT_MM, minMm = NAME_MIN_FONT_MM }: { cx: number; y: number; maxMm?: number; fontMm?: number; minMm?: number },
) {
  const run = font.layout(name);
  const em = font.unitsPerEm;
  const emWidth = run.positions.reduce((w, p) => w + p.xAdvance, 0) / em;
  const size = Math.max(Math.min(fontMm, maxMm / emWidth), minMm);
  const k = size / em;
  let x = cx - (emWidth * size) / 2;
  const f = (v: number) => Number(v.toFixed(3));
  let d = "";
  run.glyphs.forEach((g, i) => {
    const p = run.positions[i];
    const gx = x + p.xOffset * k, gy = y - p.yOffset * k;
    for (const { command, args } of g.path.commands) {
      const pt = (a: number, b: number) => `${f(gx + a * k)} ${f(gy - b * k)}`;
      if (command === "moveTo") d += "M" + pt(args[0], args[1]);
      else if (command === "lineTo") d += "L" + pt(args[0], args[1]);
      else if (command === "quadraticCurveTo") d += "Q" + pt(args[0], args[1]) + " " + pt(args[2], args[3]);
      else if (command === "bezierCurveTo") d += "C" + pt(args[0], args[1]) + " " + pt(args[2], args[3]) + " " + pt(args[4], args[5]);
      else if (command === "closePath") d += "Z";
    }
    x += p.xAdvance * k;
  });
  return { d, fontMm: size, widthMm: emWidth * size, fits: maxMm / emWidth >= minMm };
}

/** The plate body as one closed path carrying its corner radius (a geometry, not a stroked rectangle). */
export function plateBodyPath(size = PLATE_MM, r = CORNER_MM) {
  return `M${r} 0H${size - r}A${r} ${r} 0 0 1 ${size} ${r}V${size - r}A${r} ${r} 0 0 1 ${size - r} ${size}H${r}A${r} ${r} 0 0 1 0 ${size - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
}

/** One plate's inner SVG, origin at its top-left corner. Name on top, rule, code beneath. */
export function plateGroup({ name, link, codeMm = DEFAULT_CODE_MM, font = null, hairline = false }: PlateTag & { codeMm?: number; font?: NameFont | null; hairline?: boolean }) {
  const { d, size } = qrModules(link);
  const scale = codeMm / size;
  const x = (PLATE_MM - codeMm) / 2;
  const y = RULE_Y + (PLATE_MM - RULE_Y - codeMm) / 2;
  // Two groups with stable ids, so a two-colour print can assign the filament change to #black at the layer the code starts.
  // With a font the name is outlined into the black group; without one (tests only) it falls back to live text.
  const nameEl = font
    ? `<path d="${outlineName(font, name, { cx: PLATE_MM / 2, y: RULE_Y - 6 }).d}"/>`
    : `<text x="${PLATE_MM / 2}" y="${RULE_Y - 6}" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="${nameFit(name).fontMm.toFixed(2)}">${esc(name)}</text>`;
  return [
    `<g id="base" fill="#fff"${hairline ? ' stroke="#000" stroke-width="0.2"' : ""}><path d="${plateBodyPath()}"/></g>`,
    `<g id="black" fill="#000">`,
    nameEl,
    `<rect x="8" y="${RULE_Y}" width="${PLATE_MM - 16}" height="0.8"/>`,
    `<path transform="translate(${x} ${y}) scale(${scale})" d="${d}"/>`,
    `</g>`,
  ].join("\n");
}

const svg = (w: number, h: number, inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">\n${inner}\n</svg>\n`;

export function tagSvg(tag: PlateTag, codeMm = DEFAULT_CODE_MM, font: NameFont | null = null) {
  return svg(PLATE_MM, PLATE_MM, plateGroup({ ...tag, codeMm, font }));
}

/** Many plates on one sheet, `columns` across, `gapMm` between. */
export function sheetSvg(tags: PlateTag[], { codeMm = DEFAULT_CODE_MM, columns = 4, gapMm = 5, font = null }: { codeMm?: number; columns?: number; gapMm?: number; font?: NameFont | null } = {}) {
  const rows = Math.ceil(tags.length / columns) || 1;
  const w = columns * PLATE_MM + (columns + 1) * gapMm;
  const h = rows * PLATE_MM + (rows + 1) * gapMm;
  const inner = tags
    .map((t, i) => {
      const tx = gapMm + (i % columns) * (PLATE_MM + gapMm);
      const ty = gapMm + Math.floor(i / columns) * (PLATE_MM + gapMm);
      return `<g transform="translate(${tx} ${ty})">\n${plateGroup({ ...t, codeMm, font, hairline: true }).replace(/ id="(base|black)"/g, ' class="$1"')}\n</g>`;
    })
    .join("\n");
  return svg(w, h, inner);
}

export const safeFileName = (s: string) => String(s).replace(/[^A-Za-z0-9._-]+/g, "_");

/** The typed-URL list: what he reads from while typing each link into a model's customiser. Full URL, name beside it, in work order. */
export function typingList(tags: Tag[], { origin, shelterName = "" }: { origin: string; shelterName?: string }) {
  const w = Math.max(4, ...tags.map((t) => t.code.length));
  const nw = Math.max(4, ...tags.map((t) => t.name.length));
  const lines = [`Kennel tags${shelterName ? " for " + shelterName : ""}: ${tags.length} to type. Check the name matches before you move on.`, ""];
  tags.forEach((t, i) => lines.push(`${String(i + 1).padStart(3)}.  ${t.code.padEnd(w)}  ${t.name.padEnd(nw)}  ${t.link}`));
  lines.push("", `Every link starts ${origin}/e/ and ends in the code: a capital E then digits only. No letter I or O is ever used, so nothing here is a 1/I or 0/O mix-up.`);
  return lines.join("\n") + "\n";
}

/** Enclosures as tags, in code order by NUMBER (E2 before E10). The link is the short form, /e/<short code> (0470). */
export function tagsFor(rows: { name: string; short_code: string }[], origin: string): Tag[] {
  return rows
    .map((r) => ({ code: r.short_code, name: r.name, link: `${origin}/e/${r.short_code}` }))
    .sort((a, b) => Number(a.code.slice(1)) - Number(b.code.slice(1)));
}

export const tagFileName = (t: Tag) => `${safeFileName(t.code)}-${safeFileName(t.name)}.svg`;

export function tagsCsv(tags: Tag[]) {
  return ["code,name,url", ...tags.map((t) => `${t.code},"${t.name.replace(/"/g, '""')}",${t.link}`)].join("\n") + "\n";
}
