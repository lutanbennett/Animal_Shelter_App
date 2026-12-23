import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { loadPermissions } from "@/lib/permissions/load";
import { entersApp } from "@/lib/permissions/can";
import { ROUTES, canOpen, HUBS } from "@/lib/permissions/routes";
import { defaultHomes } from "@/lib/menu/hub-pages";
import { loadNavLayout } from "@/lib/menu/nav-layout-load";
import { NavLayoutEditor } from "./NavLayoutEditor";

/**
 * Account → Your menu layout (#nvsix t7): the hubs as boxes, drag a page into another box, Replicate to put it in more than one,
 * Delete only on a replica. Open to any signed-in login that has a menu: it lists only the pages this login's cards open, and
 * it saves layout only, so it can deny nobody anything (docs/decisions/2026-12-23-personal-nav-layout.md).
 */
export default async function NavLayoutPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const perms = await loadPermissions();
  if (!perms || !entersApp(perms)) redirect("/my");

  const { t } = await getT();
  const homes = defaultHomes();
  const items = ROUTES.filter((r) => r.hub && canOpen(perms, r)).map((r) => ({ path: r.path, label: r.label(t) }));
  const layout = await loadNavLayout(supabase);

  return (
    <main className="flex flex-1 flex-col gap-4 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t.account.navLayout.title}</h1>
        <p className="text-sm text-muted">{t.account.navLayout.intro}</p>
      </div>
      <NavLayoutEditor
        items={items}
        defaults={homes}
        layout={layout}
        hubs={HUBS.map((key) => ({ key, title: t.nav.subjects[key] }))}
      />
    </main>
  );
}
