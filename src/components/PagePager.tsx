"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";
import { queuePageCount } from "@/lib/photos/queue-paging";

const buttonClass =
  "inline-flex min-h-11 items-center rounded border border-border bg-surface px-4 text-sm font-medium text-foreground hover:bg-background";

/**
 * Previous and Next over a list held in memory (#phstd t5). Only the page's tiles are drawn, so only their pictures are
 * fetched; the filters and the viewer work on the whole list. Drawn only when there is more than one page.
 */
export function PagePager({ page, total, onPage, label }: { page: number; total: number; onPage: (n: number) => void; label: string }) {
  const { t } = useI18n();
  const pages = queuePageCount(total);
  if (pages <= 1) return null;
  const words = t.awaitingDocs;
  return (
    <nav aria-label={label} className="mt-3 flex flex-wrap items-center justify-between gap-3">
      {page > 1 ? <button type="button" onClick={() => onPage(page - 1)} className={buttonClass}>{words.previous}</button> : <span />}
      <span className="text-sm text-muted">{words.pageOf(page, pages)}</span>
      {page < pages ? <button type="button" onClick={() => onPage(page + 1)} className={buttonClass}>{words.next}</button> : <span />}
    </nav>
  );
}
