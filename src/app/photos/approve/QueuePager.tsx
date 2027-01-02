"use client";

import { usePathname, useSearchParams } from "next/navigation";
import Link from "@/components/Link";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { queuePageCount, queuePageParam } from "@/lib/photos/queue-paging";

const linkClass =
  "inline-flex min-h-11 items-center rounded border border-border bg-surface px-4 text-sm font-medium text-foreground hover:bg-background";

/** Previous and Next for one tab's queue. Reads the address when drawn, so the other tabs' pages stay where they were. */
export function QueuePager({ tab, page, total }: { tab: string; page: number; total: number }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const params = useSearchParams();
  const pages = queuePageCount(total);
  if (pages <= 1) return null;
  const href = (n: number) => {
    const next = new URLSearchParams(params.toString());
    next.set("tab", tab);
    next.set(queuePageParam(tab), String(n));
    return `${pathname}?${next}`;
  };
  const words = t.awaitingDocs;
  return (
    <nav aria-label={t.photoApproval.title} className="flex flex-wrap items-center justify-between gap-3">
      {page > 1 ? <Link href={href(page - 1)} className={linkClass}>{words.previous}</Link> : <span />}
      <span className="text-sm text-muted">{words.pageOf(page, pages)}</span>
      {page < pages ? <Link href={href(page + 1)} className={linkClass}>{words.next}</Link> : <span />}
    </nav>
  );
}
