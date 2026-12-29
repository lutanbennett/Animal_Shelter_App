import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PUBLIC_FRAME } from "@/lib/site/frame";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { isUuid } from "@/lib/tags/links";
import { loadPublicResident } from "@/lib/residents/public";
import { loadPublicOriginStory } from "@/lib/residents/origin-story";
import { localizedField } from "@/lib/translations/localize";
import { requirePageVisible } from "@/lib/public-page-access";
import { BackLink } from "../../BackLink";
import { PublicHeader } from "../../PublicHeader";
import { PublicFooter } from "../../PublicFooter";

/** /adopt/<resident id>/origin: the approved public story of where this animal came from (#ostry t6). No story, a 404. */
async function load(id: string) {
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const [resident, story] = await Promise.all([loadPublicResident(supabase, id), loadPublicOriginStory(supabase, id)]);
  return resident && story ? { resident, story } : null;
}

export async function generateMetadata(props: PageProps<"/adopt/[id]/origin">): Promise<Metadata> {
  const { id } = await props.params;
  const [{ t }, found] = await Promise.all([getT(), load(id)]);
  if (!found) return { title: t.header.appName };
  return { title: `${t.adopt.originStory.heading(found.resident.name)} · ${t.header.appName}`, robots: { index: false } };
}

export default async function OriginStoryPage(props: PageProps<"/adopt/[id]/origin">) {
  await requirePageVisible("adopt");
  const { id } = await props.params;
  const [{ t, locale }, found] = await Promise.all([getT(), load(id)]);
  if (!found) notFound();
  const { resident, story } = found;
  const o = t.adopt.originStory;
  return (
    <main className="flex flex-1 flex-col font-site text-site-ink">
      <PublicHeader current="adopt" trail={[{ label: t.adopt.adoptNav, href: "/adopt" }, { label: resident.name }]} />
      <div className={`${PUBLIC_FRAME} flex flex-col gap-6 py-6 lg:py-10 [&>*]:max-w-3xl`}>
        <BackLink
          href={`/adopt/${id}`}
          className="flex min-h-11 w-fit items-center gap-1.5 rounded-full px-1 text-base font-semibold text-site-ink hover:text-site-action-hover"
        >
          {o.back(resident.name)}
        </BackLink>
        <h1 className="font-display text-[32px] font-bold leading-tight sm:text-4xl">{o.heading(resident.name)}</h1>
        <p className="whitespace-pre-line text-[17px] leading-relaxed">
          {localizedField(locale, story.story, story.translations, "website_story_public")}
        </p>
      </div>
      <PublicFooter />
    </main>
  );
}
