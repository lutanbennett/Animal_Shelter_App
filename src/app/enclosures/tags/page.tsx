import Link from "next/link";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { requirePermission } from "@/lib/permissions/require";
import { getTagOrigin } from "@/lib/tags/origin";
import { TagPress } from "./TagPress";

/** The Lifecycle pseudo-zone holds status buckets, not kennels, so it gets no tags. */
const SYSTEM_ZONE = "Lifecycle";

/**
 * Kennel tag artwork for the reader's own shelter (#qr3dp, #noscr). Reading the enclosures is the whole permission:
 * the same tag links are already copyable from /enclosures. The shelter comes from the per-shelter policies.
 */
export default async function KennelTagsPage() {
  const { supabase, perms } = await requirePermission("facility.enclosures", "read");
  const { t } = await getT();
  const [{ data, error }, tagOrigin] = await Promise.all([
    supabase
      .from("enclosures")
      .select("name, short_code, zones(name)")
      .returns<{ name: string; short_code: string; zones: { name: string } | null }[]>(),
    getTagOrigin(),
  ]);
  const enclosures = (data ?? []).filter((e) => e.zones?.name !== SYSTEM_ZONE).map(({ name, short_code }) => ({ name, short_code }));

  return (
    <main className="flex flex-1 flex-col gap-4 p-6">
      <Link href="/enclosures" className="text-sm text-muted">
        ← {t.enclosures.pageTitle}
      </Link>
      <h1 className="text-2xl font-semibold text-foreground">{t.enclosures.tagsTitle}</h1>
      <p className="max-w-prose text-sm text-muted">{t.enclosures.tagsIntro}</p>
      <p className="max-w-prose text-sm text-muted">{t.enclosures.tagsVisitor}</p>
      {can(perms, "facility.signage_print", "read") && (
        <Link href="/enclosures/playing-cards" className="inline-flex min-h-11 w-fit items-center text-sm font-medium underline">
          {t.playingCards.title}
        </Link>
      )}
      {error ? (
        <p className="text-sm text-danger">
          {t.enclosures.couldntLoadEnclosures}: {error.message}
        </p>
      ) : enclosures.length === 0 ? (
        <p className="text-sm">{t.enclosures.tagsNone}</p>
      ) : (
        <>
          <p className="text-sm">
            {t.enclosures.tagsCount} {enclosures.length}
          </p>
          <TagPress enclosures={enclosures} tagOrigin={tagOrigin} />
        </>
      )}
    </main>
  );
}
