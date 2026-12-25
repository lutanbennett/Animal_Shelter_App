import { Suspense } from "react";
import Link from "next/link";
import { PinnedAndRecent } from "@/app/admin/PinnedAndRecent";
import { WaitingOnHome } from "@/app/admin/WaitingOnHome";
import { DriveStatus } from "@/app/admin/DriveStatus";
import { CalendarStatus } from "@/app/admin/CalendarStatus";
import { AssistantConversation } from "@/components/assistant/AssistantConversation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { emptyAssistantContext, loadAssistantContext } from "@/lib/assistant/data";
import { can, type Permissions } from "@/lib/permissions/can";
import { HUBS } from "@/lib/permissions/routes";

/**
 * Admin's Home (#ainav t10, t11; Lutan, 2026-12-25). Drawn by /home only when `perms.isAdmin`, the same line that used to redirect to
 * Settings. Pins, the five most recent, the waiting counts, a link to each subject hub, the Drive and calendar notices (only when
 * something needs fixing) and the assistant's own conversation, the same component as the header's. Settings is settings only.
 */
export async function AdminHome({ perms }: { perms: Permissions }) {
  const { t } = await getT();
  const supabase = await createClient();
  const context = can(perms, "assistant.ask") ? await loadAssistantContext(supabase, perms) : emptyAssistantContext();
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold text-foreground">{t.appHome.pageTitle}</h1>

      <Suspense fallback={null}>
        <DriveStatus connectHref="/admin/google-connection" onlyWhenBroken />
      </Suspense>
      <Suspense fallback={null}>
        <CalendarStatus onlyWhenBroken />
      </Suspense>

      <section aria-label={t.assistant.pageTitle} className="flex max-w-2xl flex-col gap-2">
        <h2 className="font-semibold text-foreground">{t.assistant.pageTitle}</h2>
        {context.error ? (
          <p className="text-sm text-danger">
            {t.assistant.couldntLoad}: {context.error}
          </p>
        ) : null}
        {context.canAsk ? (
          <AssistantConversation context={context} />
        ) : (
          <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted">{t.assistant.notAuthorized}</p>
        )}
      </section>

      <PinnedAndRecent perms={perms} />
      <Suspense fallback={null}>
        <WaitingOnHome perms={perms} />
      </Suspense>

      <nav className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {HUBS.map((k) => (
          <Link key={k} href={`/hub/${k}`} className="rounded-lg border border-border bg-surface p-4 hover:border-primary">
            <span className="block font-semibold text-foreground">{t.hubs[k].title}</span>
            <span className="block text-sm text-muted">{t.hubs[k].subtitle}</span>
          </Link>
        ))}
      </nav>
    </main>
  );
}
