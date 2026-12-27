import type { Metadata } from "next";
import { PUBLIC_FRAME } from "@/lib/site/frame";
import Link from "@/components/Link";
import { createClient } from "@/lib/supabase/server";
import { driveImageUrl } from "@/lib/google/drive-client";
import { getT } from "@/lib/i18n/get-t";
import { getSiteOrigin } from "@/lib/site-origin";
import { loadSiteContent } from "@/lib/site/content";
import { defaultShareImage, shareImageMetadata } from "@/lib/site/share";
import { friendMaps, loadPublicFriends } from "@/lib/shelter-friends/public";
import { staffDraftFriends } from "@/lib/shelter-friends/staff-drafts";
import { FriendCard } from "@/components/FriendCard";
import { PublicHeader } from "../adopt/PublicHeader";
import { PublicFooter } from "../adopt/PublicFooter";
import { requirePageVisible } from "@/lib/public-page-access";
import { publicAlternates, ogAlternateLocale } from "@/lib/site/alternates";
import { localizedHref } from "@/lib/public-paths";

/**
 * Open Graph for /friends. The first Friend's logo is the share image when
 * there is one — a link posted in a supporters' group then previews with
 * a face the business will recognise.
 */
export async function generateMetadata(): Promise<Metadata> {
  const [supabase, { t, locale }, origin] = await Promise.all([
    createClient(),
    getT(),
    getSiteOrigin(),
  ]);
  const [{ friends }, content] = await Promise.all([
    loadPublicFriends(supabase),
    loadSiteContent(supabase),
  ]);
  const f = t.shelterFriends;
  const title = `${f.pageTitle} · ${t.header.appName}`;
  const description = f.shareFallback;
  const logo = friends.find((friend) => friend.logo_drive_file_id)?.logo_drive_file_id;
  // A Friend's logo as before; the site's default picture while there is none.
  const image = logo
    ? { url: driveImageUrl(logo, 1200), alt: f.pageTitle }
    : defaultShareImage(content, locale, t.header.appName);
  const share = shareImageMetadata(image, title, description);

  return {
    title,
    description,
    ...(origin ? { metadataBase: origin } : {}),
    alternates: publicAlternates("/friends", locale),
    openGraph: {
      type: "website",
      title,
      description,
      url: localizedHref("/friends", locale),
      siteName: t.header.appName,
      locale: locale === "th" ? "th_TH" : "en_GB",
      alternateLocale: ogAlternateLocale(locale),
      images: share.images,
    },
    // A logo is a small, square thing: the plain card, as before.
    twitter: { ...share.twitter, card: "summary" },
  };
}

/**
 * /friends — the businesses that help the shelter, thanked in public.
 * Everything on it comes from public_shelter_friends (0076): only
 * published profiles of live contacts, and each contact detail only when
 * its opt-in box was ticked. This page never reads contacts or
 * shelter_friends; if it needs something the view doesn't give, the view
 * is what changes. The one exception is staffDraftFriends(): a count, for
 * signed-in staff only, of drafts that are why the page looks empty.
 */
export default async function FriendsPage() {
  await requirePageVisible("friends");
  const supabase = await createClient();
  const { t, locale } = await getT();
  const f = t.shelterFriends;

  const [{ friends, error }, drafts] = await Promise.all([
    loadPublicFriends(supabase),
    staffDraftFriends(supabase),
  ]);
  const maps = await friendMaps(friends);

  return (
    <main className="flex flex-1 flex-col">
      <PublicHeader
        current="friends"
        trail={[{ label: t.publicNav.getInvolved }, { label: t.shelterFriends.navLabel }]}
      />

      <div className={`${PUBLIC_FRAME} flex flex-col gap-6 py-10`}>
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-[40px] font-bold leading-[1.05] text-site-ink sm:text-5xl xl:text-[60px]">{f.pageTitle}</h1>
          <p className="max-w-2xl text-lg text-site-ink-soft sm:text-xl">{f.pageSubtitle}</p>
          <p className="max-w-2xl text-sm text-muted">
            {f.joinLine}{" "}
            <Link href="/friends/join" className="inline-flex min-h-11 items-center md:min-h-9 font-medium text-primary hover:underline">
              {f.joinLink} &rarr;
            </Link>
          </p>
        </div>

        {drafts && (
          <p className="rounded border border-dashed border-primary/40 bg-background px-4 py-3 text-sm text-foreground">
            <span className="block text-xs font-medium text-muted">{f.draftsNotice.label}</span>
            {f.draftsNotice.count(drafts.count)}{" "}
            {drafts.canPublish ? (
              <>
                {f.draftsNotice.publishFrom}{" "}
                <Link href="/management/shelter-friends" className="text-primary hover:underline">
                  {f.draftsNotice.manageLink}
                </Link>
                .
              </>
            ) : (
              f.draftsNotice.needsPublishPermission
            )}
          </p>
        )}

        {error && (
          <p className="text-sm text-danger">
            {f.couldntLoad}: {error}
          </p>
        )}

        {!error && friends.length === 0 && (
          <p className="rounded border border-border bg-surface p-6 text-center text-sm text-muted">
            {f.noneYet}
          </p>
        )}

        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2 lg:grid-cols-3">
          {friends.map((friend) => (
            <FriendCard
              key={friend.id}
              friend={friend}
              t={t}
              locale={locale}
              map={maps.get(friend.id) ?? null}
              reveal
            />
          ))}
        </div>
      </div>

      <PublicFooter />
    </main>
  );
}
