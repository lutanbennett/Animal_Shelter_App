import type { Locale } from "@/lib/i18n/locales";
import { WaitingGraph } from "@/components/WaitingGraph";
import { readOwnHistory } from "@/lib/health/waiting-reads";
import type { getT } from "@/lib/i18n/get-t";

type T = Awaited<ReturnType<typeof getT>>["t"];

/** #dhlth t6: the same graph the System status page draws, on What is waiting. The page asks hub.waiting; the read (public.waiting_history,
 *  0604) asks the same card. A failed read says so and never shows zeros. */
export async function WaitingTrendTile({ t, locale }: { t: T; locale: Locale }) {
  const g = t.review.graph;
  const points = await readOwnHistory();
  return (
    <div className="flex flex-col gap-2 rounded border border-border bg-surface p-4">
      <p className="text-sm text-muted">{g.statusIntro}</p>
      {points === null ? (
        <p role="alert" className="text-sm text-danger">{g.couldNotRead}</p>
      ) : (
        <WaitingGraph points={points} g={g} locale={locale} />
      )}
    </div>
  );
}
