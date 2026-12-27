import type { Locale } from "@/lib/i18n/locales";
import Link from "@/components/Link";
import { WaitingGraph } from "@/components/WaitingGraph";
import { readOwnHistory } from "@/lib/health/waiting-reads";
import type { getT } from "@/lib/i18n/get-t";

type T = Awaited<ReturnType<typeof getT>>["t"];

/** #dhlth t4: this shelter's own graph, the same component the platform console draws for it. The page is Admin's (requireAdminUser); the read
 *  (public.waiting_history) answers an Admin of THIS shelter only. A failed read says so and never shows zeros. No alert and no threshold (t5). */
export async function WaitingTrend({ t, locale }: { t: T; locale: Locale }) {
  const g = t.review.graph;
  const points = await readOwnHistory();
  return (
    <div className="flex max-w-xl flex-col gap-2 rounded border border-border bg-surface p-4">
      <p className="text-sm text-muted">{g.statusIntro}</p>
      {points === null ? (
        <p role="alert" className="text-sm text-danger">{g.couldNotRead}</p>
      ) : (
        <WaitingGraph points={points} g={g} locale={locale} />
      )}
      <Link href="/review" className="w-fit text-sm font-medium text-primary underline">{g.openWaiting}</Link>
    </div>
  );
}
