import Link from "@/components/Link";
import { Lock } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import type { CountKey, PartCount } from "@/lib/review/queues";

export type TilePart = { key: CountKey; count: PartCount; open: boolean; href: string | null };

/**
 * One tile of What is waiting: a name, then its parts. Each part is a line: label, the number, and a link (open) or a padlock (locked).
 * A locked part carries the number and nothing else: no title, no hover, no preview, and no link (docs/decisions/2026-12-20-review-hub-shape.md, section 8).
 * A failed count draws a dash and a message, never a zero.
 */
export function ReviewTile({ name, parts, r }: { name: string; parts: TilePart[]; r: Dictionary["review"] }) {
  return (
    <section className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-4" aria-label={name}>
      <h2 className="text-base font-semibold text-foreground">{name}</h2>
      <ul className="flex flex-col divide-y divide-border">
        {parts.map((p) => {
          const label = r.parts[p.key];
          const failed = "failed" in p.count;
          const n = "n" in p.count ? p.count.n : 0;
          const body = (
            <>
              <span className="min-w-0 text-sm text-foreground">{label}</span>
              <span className="flex shrink-0 items-center gap-2 text-right">
                {failed ? (
                  <span className="text-sm text-danger">
                    <span aria-hidden="true">—</span> {r.couldNotCount}
                  </span>
                ) : n === 0 ? (
                  <span className="text-sm text-muted">{r.zero}</span>
                ) : (
                  <span className="text-sm text-foreground"><span className="text-2xl font-semibold">{n}</span> {r.waiting}</span>
                )}
                {!p.open && p.href !== null && <Lock aria-hidden="true" className="h-4 w-4 text-muted" />}
              </span>
            </>
          );
          const row = "flex min-h-11 items-center justify-between gap-3 py-2";
          return (
            <li key={p.key}>
              {p.open && p.href ? (
                <Link href={p.href} className={`${row} rounded hover:bg-surface-hover`}>{body}</Link>
              ) : p.href === null ? (
                <div className={row}>
                  {body}
                  <span className="sr-only">{r.notListed}</span>
                </div>
              ) : (
                <div className={row} aria-disabled="true" aria-label={`${label}. ${r.locked}`}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
