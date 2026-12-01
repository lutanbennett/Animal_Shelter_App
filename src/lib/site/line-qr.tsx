import { lineQrPath } from "@/lib/site/line-qr-path";

/**
 * The code itself: dark modules on white with the four-module quiet zone a
 * scanner needs, whatever the colour of the page behind it. Renders nothing
 * while contact_line is empty, exactly as the footer's LINE line does.
 */
export function LineQr({
  contactLine,
  label,
  className = "h-28 w-28",
}: {
  contactLine: string | null | undefined;
  /** Read by a screen reader instead of the picture. */
  label: string;
  className?: string;
}) {
  const qr = lineQrPath(contactLine);
  if (!qr) return null;
  const quiet = 4;
  const box = qr.size + quiet * 2;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`${-quiet} ${-quiet} ${box} ${box}`}
      shapeRendering="crispEdges"
      className={`${className} rounded-md`}
      data-line-qr
    >
      <rect x={-quiet} y={-quiet} width={box} height={box} fill="#fff" />
      <path d={qr.d} fill="#000" />
    </svg>
  );
}
