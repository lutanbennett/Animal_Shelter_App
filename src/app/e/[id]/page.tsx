import { labelIn } from "@/lib/i18n/labels";
import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound, redirect } from "next/navigation";
import { LogIn } from "lucide-react";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { getSiteOrigin } from "@/lib/site-origin";
import { getShareOrigin } from "@/lib/tags/origin";
import { tagHostPrefix } from "@/lib/tags/tag-host-request";
import { placeName } from "@/lib/enclosures/names";
import { loadPublicEnclosure } from "@/lib/enclosures/public";
import { enclosureCodeFrom, enclosureTagPath, isUuid, residentTagPath } from "@/lib/tags/links";
import { LanguageSwitcher } from "@/app/LanguageSwitcher";
import { PublicHeader } from "@/app/adopt/PublicHeader";
import { PublicFooter } from "@/app/adopt/PublicFooter";
import { ResidentCard } from "@/app/adopt/ResidentCard";

/**
 * The address on an enclosure's QR code (src/lib/tags/links.ts), shaped
 * like /r/ so a kennel's code and a resident's card behave alike
 * (docs/decisions.md, 2026-09-24): a signed-in staff member is sent on to the
 * enclosure page; a visitor stays here and sees the enclosure's name, its
 * zone and everyone living in it, each card linking to their /r/ page.
 *
 * The visitor's page reads public_enclosures (0079) and nothing else — no
 * capacity, notes or maintenance. The view has no row for the Lifecycle
 * pseudo-enclosures (Hospital, Fostered…), so their ids 404 exactly as an
 * unknown id does, and a visitor can't tell the two apart.
 *
 * Signed in, there is no lookup: /enclosures/[id] 404s on its own, and a
 * Lifecycle enclosure is still an enclosure page to staff. The redirect is
 * temporary — browsers cache 308s, which would pin a printed code to
 * today's page layout, and to whoever was signed in.
 *
 * A doctor is signed in but is not sent on: the enclosure pages are the
 * shelter's, not a visiting clinic's (isShelterRole), so a doctor who scans a
 * kennel gets this card — who lives here, each opening their resident page —
 * rather than a refusal. The sign-in hint is for the signed out only.
 */
export async function generateMetadata(
  props: PageProps<"/e/[id]">,
): Promise<Metadata> {
  const { id } = await props.params;
  const [supabase, { t, locale }, origin] = await Promise.all([
    createClient(),
    getT(),
    getSiteOrigin(),
  ]);
  const enclosure = await loadPublicEnclosure(supabase, id);
  if (!enclosure) return { title: t.header.appName };
  return {
    title: `${placeName(locale, enclosure.name, labelIn(enclosure.labels, "name", "th"))} · ${t.header.appName}`,
    ...(origin ? { metadataBase: origin } : {}),
    // Not a page to be found by search: it exists for the code.
    robots: { index: false },
  };
}

export default async function EnclosureTagPage(props: PageProps<"/e/[id]">) {
  const { id: raw } = await props.params;
  // A short code (new tags) or a uuid (any tag printed before codes existed): both keep resolving.
  const code = enclosureCodeFrom(raw);
  const id = code ?? raw;
  if (!code && !isUuid(raw)) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // Staff go on to the enclosure page; whoever may not open Enclosures (a doctor, a public viewer) sees the card.
  const staff = !!user && can(await loadPermissions(), "facility.enclosures", "read");
  if (staff && !code) redirect(`/enclosures/${id}`);

  const [enclosure, { t, locale }] = await Promise.all([
    loadPublicEnclosure(supabase, id),
    getT(),
  ]);
  if (!enclosure) notFound();
  if (staff) redirect(`/enclosures/${enclosure.id}`);

  const c = t.enclosureCard;
  // On the tag host (#tgdom) nothing but a tag page and its photo is served, so the way into the app is the shelter's own address, and
  // the site header and footer (whose links all point at pages that host does not serve) are left off.
  const prefix = await tagHostPrefix();
  const onTagHost = prefix !== "";
  const appBase = onTagHost ? ((await getShareOrigin()) ?? "") : "";
  const signInHref = `${appBase}/login?next=${encodeURIComponent(enclosureTagPath(id))}`;

  return (
    <main className="flex flex-1 flex-col">
      {!onTagHost && <PublicHeader />}
      {onTagHost && (
        <div className="flex justify-end px-6 pt-4 sm:px-12">
          <LanguageSwitcher tone="site" />
        </div>
      )}

      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-10 sm:px-12">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-medium text-muted">
              {c.zone}: {placeName(locale, enclosure.zone_name, labelIn(enclosure.labels, "zone_name", "th"))}
            </span>
          </div>
          <h1 className="break-words font-display text-[32px] font-bold leading-tight text-site-ink sm:text-4xl">{enclosure.name}</h1>
          {labelIn(enclosure.labels, "name", "th") && (
            <p className="text-base text-muted">{labelIn(enclosure.labels, "name", "th")}</p>
          )}
        </div>

        <section aria-labelledby="residents-heading" className="flex flex-col gap-4">
          <h2 id="residents-heading" className="text-lg font-semibold text-foreground">
            {c.residentsHeading}
          </h2>
          {enclosure.residents.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {enclosure.residents.map((resident) => (
                <ResidentCard
                  key={resident.id}
                  resident={resident}
                  t={t}
                  href={`${prefix}${residentTagPath(resident.resident_code)}`}
                  photoPrefix={prefix}
                />
              ))}
            </div>
          ) : (
            <p className="rounded-[20px] border border-border bg-surface px-5 py-4 text-sm text-muted">
              {c.empty}
            </p>
          )}
        </section>

        {/* Staff who scanned while signed out: sign in and come straight back. */}
        {!user && (
          <p className="flex flex-wrap items-center gap-2 border-t border-border pt-6 text-sm text-muted">
            <LogIn className="h-4 w-4" aria-hidden />
            {t.residentCard.staffHint}
            <Link href={signInHref} className="inline-flex min-h-11 items-center md:min-h-9 font-medium text-foreground underline hover:text-primary">
              {c.staffSignIn}
            </Link>
          </p>
        )}
      </div>

      {!onTagHost && <PublicFooter />}
    </main>
  );
}
