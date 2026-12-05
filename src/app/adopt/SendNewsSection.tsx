import { WebsiteUpdateForm } from "./WebsiteUpdateForm";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";

/**
 * "Send us news about your animal" on the public adoption pages (#adupd). Lutan, 2026-12-05: "put a form on the
 * adoption page, they provide all the updates, it's reviewed and attached to a resident by staff."
 *
 * On the adoption list it asks which animal; on one animal's own page it arrives with that animal's name already in the
 * box, which the visitor may change. Either way the words are theirs and the animal is chosen by staff afterwards.
 */
export function SendNewsSection({
  t,
  aboutDefault,
  fromResidentId,
}: {
  t: Dictionary;
  aboutDefault?: string;
  fromResidentId?: string;
}) {
  const w = t.websiteUpdate;
  return (
    <section
      id="send-news"
      data-reveal
      aria-labelledby="send-news-heading"
      className="flex scroll-mt-6 flex-col gap-4 rounded-[20px] border border-border bg-surface p-6 sm:p-8"
    >
      <div className="flex flex-col gap-1">
        <h2 id="send-news-heading" className="text-xl font-semibold text-foreground">
          {w.heading}
        </h2>
        <p className="text-sm text-muted">{w.intro}</p>
      </div>
      <WebsiteUpdateForm t={t} aboutDefault={aboutDefault} fromResidentId={fromResidentId} />
    </section>
  );
}
