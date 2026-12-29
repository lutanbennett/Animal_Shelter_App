import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { requireAnyPageInHub } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { hubPageTiles, isHubPageKey, parentOf } from "@/lib/menu/hub-pages";
import { loadNavLayout } from "@/lib/menu/nav-layout-load";
import { cookies } from "next/headers";
import { SEEN_COOKIE } from "@/lib/menu/new-pages";
import { loadSeen } from "@/lib/menu/nav-seen-load";
import { dismissNewPage } from "./actions";
import { SectionTiles } from "@/components/SectionTiles";

/**
 * A subject hub (#nvsix t2): Residents, Money, Place and things, People, Public face, The shelter, and the two sub-hubs,
 * Medical (under Residents) and Set up (under The shelter). A page of tiles DERIVED from the route registry
 * (src/lib/menu/hub-pages.ts); which tiles show is the login's own cards, and the page opens for anyone who opens one of them.
 * A sub-hub has no sub-hub of its own: there is no third level. The old Operations, Management and Settings landings still work
 * until #nvsix t3 retires them.
 */
export default async function HubPage(props: PageProps<"/hub/[hub]">) {
  const { hub } = await props.params;
  if (!isHubPageKey(hub)) notFound();
  const { perms, supabase } = await requireAnyPageInHub(hub);
  const { t } = await getT();
  const seen = await loadSeen((await cookies()).get(SEEN_COOKIE)?.value, supabase);
  const tiles = hubPageTiles(perms, hub, t, await loadNavLayout(supabase), seen);
  const parent = parentOf(hub);

  return (
    <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <div>
        {parent && (
          <Link href={`/hub/${parent}`} className="text-sm text-primary">
            {t.hubs[parent].title}
          </Link>
        )}
        <h1 className="text-2xl font-semibold text-foreground">{t.hubs[hub].title}</h1>
        <p className="text-sm text-muted">{t.hubs[hub].subtitle}</p>
      </div>
      <SectionTiles tiles={tiles} compactOnPhone newMark={{ label: t.hubs.newPage, dismissLabel: t.hubs.dismissNew, dismiss: dismissNewPage }} />
    </main>
  );
}
