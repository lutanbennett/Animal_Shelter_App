import type { Locale } from "@/lib/i18n/locales";
import { WaitingGraph } from "@/components/WaitingGraph";
import { readAllHistories } from "@/lib/health/waiting-reads";
import type { getT } from "@/lib/i18n/get-t";
import { ShelterCounts } from "./ShelterCounts";

type T = Awaited<ReturnType<typeof getT>>["t"];

/**
 * #dhlth t3: a card per shelter with its graph, arrow and percentage. NO action, message, nudge or alert (Lutan, 2026-12-19). Only
 * rendered by the console page, which has already passed isProductAdmin(); the history function refuses anyone else on its own.
 * The graph is the same component the shelter sees on its own System status. If the read fails it says so and draws nothing.
 */
export async function ShelterHealthCards({
  t,
  locale,
  shelters,
}: {
  t: T;
  locale: Locale;
  shelters: { id: string; name: string; archived_at: string | null; is_trial?: boolean | null }[];
}) {
  const g = t.review.graph;
  const hist = await readAllHistories();
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-semibold text-foreground">{g.consoleHeading}</h2>
        <p className="max-w-prose text-sm text-muted">{g.consoleIntro}</p>
      </div>
      {hist === null ? (
        <p role="alert" className="text-sm text-danger">{g.couldNotRead}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shelters.map((s) => (
            <li key={s.id} className="rounded border border-border bg-surface p-4">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <h3 className="font-medium text-foreground">{s.name}</h3>
                {s.is_trial && <span className="rounded border border-border px-1.5 text-xs text-muted">{g.trial}</span>}
                {s.archived_at && <span className="rounded border border-border px-1.5 text-xs text-muted">{g.closed}</span>}
              </div>
              <WaitingGraph points={hist.find((h) => h.shelterId === s.id)?.points ?? []} g={g} locale={locale} />
              <ShelterCounts shelterId={s.id} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
