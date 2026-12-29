import { Suspense } from "react";
import Link from "@/components/Link";
import { PinnedAndRecent } from "@/app/admin/PinnedAndRecent";
import { DriveStatus } from "@/app/admin/DriveStatus";
import { CalendarStatus } from "@/app/admin/CalendarStatus";
import { AssistantConversation } from "@/components/assistant/AssistantConversation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { emptyAssistantContext, loadAssistantContext } from "@/lib/assistant/data";
import { can, type Permissions } from "@/lib/permissions/can";
import { loadSetupFacts } from "@/lib/onboarding/facts";
import { nextStep, setupSteps } from "@/lib/onboarding/steps";
import { WelcomeVideo } from "@/components/WelcomeVideo";
import { HUBS } from "@/lib/permissions/routes";

/**
 * Admin's Home (#ainav t10, t11; Lutan, 2026-12-25). Drawn by /home only when `perms.isAdmin`, the same line that used to redirect to
 * Settings. Pins, the five most recent, a door to what is waiting, a link to each subject hub, the Drive and calendar notices (only when
 * something needs fixing) and the assistant's own conversation, the same component as the header's. Settings is settings only.
 */
export async function AdminHome({ perms }: { perms: Permissions }) {
  const { t } = await getT();
  const supabase = await createClient();
  const context = can(perms, "assistant.ask") ? await loadAssistantContext(supabase, perms) : emptyAssistantContext();
  // Getting started (#wlcme t1): worked out on each load from the same steps as Settings → Set up your shelter, stored nowhere.
  const steps = setupSteps(await loadSetupFacts(), perms);
  const essential = steps.filter((x) => x.required);
  const doneCount = essential.filter((x) => x.state === "done").length;
  const next = nextStep(steps);
  const nextDef = next ? steps.find((x) => x.key === next) : null;
  const setupWords = t.admin.setup;
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6 lg:gap-4">
      <h1 className="text-2xl font-semibold text-foreground">{t.appHome.pageTitle}</h1>

      {essential.length > 0 && doneCount < essential.length ? (
        <section aria-label={t.appHome.gettingStarted} data-testid="getting-started" className="flex max-w-2xl flex-col gap-2 rounded-lg border-2 border-primary bg-surface p-4">
          <h2 className="font-semibold text-foreground">{t.appHome.gettingStarted}</h2>
          <p className="text-sm font-medium text-foreground">{setupWords.progress(doneCount, essential.length)}</p>
          <WelcomeVideo />
          {nextDef ? (
            <p className="text-sm text-foreground">
              {setupWords.next}:{" "}
              <Link href={nextDef.key === "drive" || nextDef.key === "calendar" ? "/admin" : nextDef.href} className="font-medium text-primary underline">
                {setupWords.steps[nextDef.key].title}
              </Link>
            </p>
          ) : null}
          <Link href="/admin/setup" className="self-start text-sm font-medium text-primary underline">{t.appHome.seeAllSteps}</Link>
        </section>
      ) : null}

      <Suspense fallback={null}>
        <DriveStatus connectHref="/admin/google-connection" onlyWhenBroken />
      </Suspense>
      <Suspense fallback={null}>
        <CalendarStatus onlyWhenBroken />
      </Suspense>

      <section aria-label={t.assistant.pageTitle} className="flex max-w-2xl flex-col gap-2">
        <h2 className="font-semibold text-foreground lg:sr-only">{t.assistant.pageTitle}</h2>
        {context.error ? (
          <p className="text-sm text-danger">
            {t.assistant.couldntLoad}: {context.error}
          </p>
        ) : null}
        {context.canAsk ? (
          <AssistantConversation context={context} showExamples={false} />
        ) : (
          <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted">{t.assistant.notAuthorized}</p>
        )}
      </section>

      {/* What is waiting is one door to /review, not the counts (Lutan, 2026-12-29). Drawn for the card /review asks. */}
      {can(perms, "hub.waiting") ? (
        <Link href="/review" className="block max-w-2xl rounded-lg border border-border bg-surface p-3 hover:border-primary">
          <span className="block font-semibold text-foreground">{t.review.title}</span>
          <span className="block text-sm text-muted">{t.admin.landing.pins.seeAllWaiting}</span>
        </Link>
      ) : null}

      <PinnedAndRecent perms={perms} />

      {/* The left menu lists the same six from lg up, so the cards are for narrower screens (Lutan, 2026-12-29). */}
      <nav className="grid gap-3 sm:grid-cols-2 lg:hidden">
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
