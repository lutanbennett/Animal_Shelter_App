import type { Metadata } from "next";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { loadAdoptedResidents, loadWaitingSubmissions } from "@/lib/website-updates/inbox";
import { WebsiteUpdateInbox } from "./WebsiteUpdateInbox";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.websiteUpdate.inbox.title };
}

/**
 * Updates from the website (#adupd): what a visitor sent through the anonymous form on the adoption pages, waiting for
 * a person to read it, choose the animal it is about and decide whether it goes on the website.
 *
 * It opens on resident.adoption_news at read, the activity the route registry names and the table's own select policy
 * asks. The two publish ticks are drawn only for a login that may actually approve what they publish, so no control is
 * offered that the database would refuse (Lutan, 2026-10-27).
 */
export default async function WebsiteUpdatesPage() {
  const { supabase, perms } = await requirePermission("resident.adoption_news", "read");
  const { t, locale } = await getT();
  const waiting = await loadWaitingSubmissions(supabase);
  // Each card offers the adopted residents; with nothing waiting there is no card to offer them on.
  const residents = waiting.length > 0 ? await loadAdoptedResidents(supabase) : [];

  return (
    <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t.websiteUpdate.inbox.title}</h1>
        <p className="text-sm text-muted">{t.websiteUpdate.inbox.subtitle}</p>
      </div>
      <WebsiteUpdateInbox
        waiting={waiting}
        residents={residents}
        locale={locale}
        canSettle={can(perms, "resident.adoption_news", "edit")}
        canApproveText={can(perms, "text.approve")}
        canApprovePhotos={can(perms, "photos.approve")}
        canFilePhotos={can(perms, "photos.resident_publish")}
      />
    </main>
  );
}
