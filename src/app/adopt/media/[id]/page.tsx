import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PUBLIC_FRAME } from "@/lib/site/frame";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { isUuid } from "@/lib/tags/links";
import { loadPublicMedia } from "@/lib/adoption-updates/public-media";
import { requirePageVisible } from "@/lib/public-page-access";
import { BackLink } from "../../BackLink";
import { PublicHeader } from "../../PublicHeader";
import { PublicFooter } from "../../PublicFooter";
import { MediaGrid } from "../../MediaLink";

/**
 * /adopt/media/<resident id>: every approved photo and video of one animal, a deliberate visit from the
 * profile or journey page. Reads only the views those pages already read; no media is a 404.
 */
async function load(id: string) {
  if (!isUuid(id)) return null;
  const media = await loadPublicMedia(await createClient(), id);
  return media && media.items.length > 0 ? media : null;
}

export async function generateMetadata(props: PageProps<"/adopt/media/[id]">): Promise<Metadata> {
  const { id } = await props.params;
  const [{ t }, media] = await Promise.all([getT(), load(id)]);
  if (!media) return { title: t.header.appName };
  return { title: `${t.adopt.media.heading(media.name)} · ${t.header.appName}`, robots: { index: false } };
}

export default async function MediaPage(props: PageProps<"/adopt/media/[id]">) {
  await requirePageVisible("adopt");
  const { id } = await props.params;
  const [{ t }, media] = await Promise.all([getT(), load(id)]);
  if (!media) notFound();
  const m = t.adopt.media;
  return (
    <main className="flex flex-1 flex-col font-site text-site-ink">
      <PublicHeader current="adopt" trail={[{ label: t.adopt.adoptNav, href: "/adopt" }, { label: media.name }]} />
      <div className={`${PUBLIC_FRAME} flex flex-col gap-6 py-6 lg:py-10 [&>*]:max-w-3xl`}>
        <BackLink
          href={`/adopt/${id}`}
          className="flex min-h-11 w-fit items-center gap-1.5 rounded-full px-1 text-base font-semibold text-site-ink hover:text-site-action-hover"
        >
          {m.back(media.name)}
        </BackLink>
        <h1 className="font-display text-[32px] font-bold leading-tight sm:text-4xl">{m.heading(media.name)}</h1>
        <MediaGrid items={media.items} photoAlt={m.photoAlt(media.name)} videoAlt={m.videoAlt(media.name)} />
      </div>
      <PublicFooter />
    </main>
  );
}
