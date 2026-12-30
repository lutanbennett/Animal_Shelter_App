import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { AlertRecipients } from "@/app/admin/status/AlertRecipients";
import Link from "@/components/Link";
import { WaitingGraph } from "@/components/WaitingGraph";
import { isProductAdmin } from "@/lib/auth/product-admin";
import { hasTwoStep, stepUpHref } from "@/lib/auth/two-step";
import { formatDate } from "@/lib/format";
import { figuresFrom, type ShelterFigures } from "@/lib/health/figures";
import { readAllCounts, readAllHistories } from "@/lib/health/waiting-reads";
import { getT } from "@/lib/i18n/get-t";
import type { Locale } from "@/lib/i18n/locales";
import { isPlatformHostname, platformHost, requestHost } from "@/lib/site-hosts";
import { platformAlertPeople } from "@/lib/status/alerts";
import { createClient } from "@/lib/supabase/server";
import { Alerts } from "../../admin/status/alert-tile";
import { Health } from "../../admin/status/health-tiles";
import { checkShelterHosts, saveProductAlertMail } from "../actions";
import type { ShelterRow, StorageRow } from "../ProductAdminPanel";
import { StoragePie } from "../StoragePie";

type T = Awaited<ReturnType<typeof getT>>["t"];
type Shelter = Pick<ShelterRow, "id" | "name" | "archived_at" | "is_trial" | "trial_ends_at" | "drive_status" | "calendar_status" | "hosts" | "primary_host" | "has_host">;

/**
 * #dhlth t7: the Shelter status page. One section per subject, the open shelters side by side in each. Counts only, never a row. Gated as the
 * console is (is_product_admin(), a list of people, not a role or a card): anyone else gets not-found, and the database refuses them too.
 * Closed shelters are left out: nothing about them is waiting on anybody.
 */
export default async function ShelterStatusPage() {
  const h = await headers();
  if (platformHost() && !isPlatformHostname(requestHost((n) => h.get(n)) ?? "")) notFound();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await isProductAdmin())) notFound();
  const { t, locale } = await getT();
  const p = t.admin.productAdmin;
  const s = p.shelterStatus;

  const [list, storage, paid, figureRows, twoStep] = await Promise.all([
    supabase.rpc("product_admin_shelters"),
    supabase.rpc("product_admin_storage"),
    supabase.rpc("product_admin_shelter_paid_until"),
    supabase.rpc("product_admin_shelter_figures"),
    hasTwoStep(),
  ]);
  // A failed read must not draw an empty page (CR-30).
  // The database's own words go to the log, not the screen (scripts/check-sql-refusal-keys.mjs holds a caller to that).
  for (const r of [list, storage, paid]) {
    if (!r.error) continue;
    console.error(`shelter status: a read failed: ${r.error.code} ${r.error.message}`);
    throw new Error("The shelter status could not be read.");
  }
  const shelters = ((list.data ?? []) as Shelter[]).filter((x) => !x.archived_at);
  const stores = (storage.data ?? []) as StorageRow[];
  const paidUntil = new Map(((paid.data ?? []) as { shelter_id: string; paid_until: string }[]).map((r) => [r.shelter_id, r.paid_until]));

  // A failed read says so in the sections that use it; it is never drawn as zeros.
  if (figureRows.error) console.error(`shelter status: figures: ${figureRows.error.code} ${figureRows.error.message}`);
  const figures = figureRows.error ? null : figuresFrom(figureRows.data as Parameters<typeof figuresFrom>[0]);

  const sections = [
    ["waiting", s.waiting],
    ["animals", s.animals],
    ["activity", s.activity],
    ["storage", s.storage],
    ["account", s.account],
    ["people", s.people],
    ["system", s.system],
  ] as const;

  return (
    <main className="flex flex-1 flex-col gap-8 p-6">
      <div className="flex flex-col gap-2">
        <a href="/platform" className="w-fit text-sm font-medium text-primary underline">
          ← {p.content.back}
        </a>
        <h1 className="text-2xl font-semibold text-foreground">{s.title}</h1>
        <p className="max-w-prose text-sm text-muted">{s.intro}</p>
        <nav aria-label={s.jumpLabel} className="flex flex-wrap gap-2">
          {sections.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="inline-flex min-h-11 items-center rounded border border-border bg-surface px-3 text-sm text-foreground hover:bg-surface-hover md:min-h-9">
              {label}
            </a>
          ))}
        </nav>
      </div>

      <Section id="waiting" title={s.waiting} note={t.review.graph.consoleIntro}>
        {shelters.length === 0 ? (
          <p className="text-sm text-muted">{p.noShelters}</p>
        ) : (
          <Suspense fallback={<p className="text-sm text-muted">{t.review.graph.loading}</p>}>
            <Waiting t={t} locale={locale} shelters={shelters} />
          </Suspense>
        )}
      </Section>

      <Section id="animals" title={s.animals} note={s.thisMonth}>
        <Figures
          shelters={shelters}
          t={t}
          figures={figures}
          rows={[
            ["animals.in_care", s.inCare],
            ["animals.arrivals", s.arrivals],
            ["animals.adoptions", s.adoptions],
            ["animals.deaths", s.deaths],
            ["health.vaccinations", s.overdueVaccinations],
            ["health.blood_tests", s.overdueBloodTests],
          ]}
        />
      </Section>

      <Section id="activity" title={s.activity} note={s.activityNote}>
        {figures === null ? (
          <p role="alert" className="text-sm text-danger">{t.review.graph.couldNotRead}</p>
        ) : (
          <Activity t={t} locale={locale} shelters={shelters} figures={figures} />
        )}
      </Section>

      <Section id="storage" title={s.storage}>
        <Cards shelters={shelters} t={t}>
          {(x) => <StoragePie store={stores.find((r) => r.shelter_id === x.id)} driveStatus={x.drive_status} w={s.storageWords} />}
        </Cards>
      </Section>

      <Section id="account" title={s.account}>
        <Suspense fallback={<p className="text-sm text-muted">{p.hostChecking}</p>}>
          <Account t={t} locale={locale} shelters={shelters} paidUntil={paidUntil} figures={figures} />
        </Suspense>
      </Section>

      <Section id="people" title={s.people}>
        {twoStep ? (
          <Suspense fallback={<p className="text-sm text-muted">{t.review.graph.loading}</p>}>
            <People t={t} shelters={shelters} />
          </Suspense>
        ) : (
          <p className="max-w-prose text-sm text-foreground">
            {s.peopleNeedsStepUp}{" "}
            <Link href={stepUpHref("/platform/status")} className="font-medium underline">
              {p.stepUpLink}
            </Link>
          </p>
        )}
      </Section>

      <Section id="system" title={s.system}>
        <Cards shelters={shelters} t={t}>
          {(x) => (
            <ul className="flex flex-col gap-1 text-sm">
              <li className={connectionTone(x.drive_status)}>{{ not_started: p.driveNotStarted, incomplete: p.driveIncomplete, connected: p.driveConnected, dead: p.driveDead }[x.drive_status]}</li>
              <li className={connectionTone(x.calendar_status)}>{{ not_started: p.calNotStarted, incomplete: p.calIncomplete, connected: p.calConnected, dead: p.calDead }[x.calendar_status]}</li>
            </ul>
          )}
        </Cards>
        {/* #stspl: the plumbing every shelter shares, which only the people who run the platform can fix. */}
        <h3 className="pt-2 font-semibold text-foreground">{t.admin.status.healthHeading}</h3>
        <Suspense fallback={<p className="text-sm text-muted">{t.admin.status.checking}</p>}>
          <Health t={t} locale={locale} audience="platform" />
        </Suspense>
        {/* #sccs7: the one place every open alert belongs, from the system and from every shelter. */}
        <h3 className="pt-2 font-semibold text-foreground">{t.admin.status.alerts.heading}</h3>
        <Suspense fallback={<p className="text-sm text-muted">{t.admin.status.checking}</p>}>
          <Alerts t={t} locale={locale} audience={{ kind: "platform" }} />
        </Suspense>
        <Suspense fallback={<p className="text-sm text-muted">{t.admin.status.checking}</p>}>
          <ProductRecipients canChange={twoStep} />
        </Suspense>
      </Section>
    </main>
  );
}

function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-4 flex-col gap-3">
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      {note && <p className="max-w-prose text-sm text-muted">{note}</p>}
      {children}
    </section>
  );
}

/** The shelters side by side: the same order and the same grid in every section. */
function Cards({ shelters, t, children }: { shelters: Shelter[]; t: T; children: (s: Shelter) => React.ReactNode }) {
  if (shelters.length === 0) return <p className="text-sm text-muted">{t.admin.productAdmin.noShelters}</p>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {shelters.map((s) => (
        <li key={s.id} className="flex min-w-0 flex-col gap-2 rounded border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-medium text-foreground">{s.name}</h3>
            {s.is_trial && <span className="rounded border border-border px-1.5 text-xs text-muted">{t.review.graph.trial}</span>}
          </div>
          {children(s)}
        </li>
      ))}
    </ul>
  );
}

/** A bar for each type of item. Every bar is on one scale, so lengths compare across shelters; the number is always beside it. */
async function Waiting({ t, locale, shelters }: { t: T; locale: Locale; shelters: Shelter[] }) {
  const g = t.review.graph;
  const parts = t.review.parts as Record<string, string>;
  const [hist, counts] = await Promise.all([readAllHistories(), readAllCounts()]);
  const byShelter = new Map((counts ?? []).map((c) => [c.shelterId, c.byQueue]));
  const open = shelters.map((s) => byShelter.get(s.id) ?? {});
  // Only the types something is waiting in somewhere, in the same order on every card so the rows line up.
  const keys = Object.keys(parts).filter((k) => open.some((c) => (c[k] ?? 0) > 0));
  const max = Math.max(1, ...open.flatMap((c) => keys.map((k) => c[k] ?? 0)));
  return (
    <Cards shelters={shelters} t={t}>
      {(s) => {
        const c = byShelter.get(s.id) ?? {};
        const total = keys.reduce((a, k) => a + (c[k] ?? 0), 0);
        const tr = keys.filter((k) => k.startsWith("translations.")).reduce((a, k) => a + (c[k] ?? 0), 0);
        return (
          <>
            {hist === null ? (
              <p role="alert" className="text-sm text-danger">{g.couldNotRead}</p>
            ) : (
              <WaitingGraph points={hist.find((h) => h.shelterId === s.id)?.points ?? []} g={g} locale={locale} />
            )}
            {counts === null ? (
              <p role="alert" className="text-sm text-danger">{g.couldNotRead}</p>
            ) : (
              <ul className="flex flex-col gap-1 text-sm">
                {keys.map((k) => (
                  <li key={k} className="flex flex-col">
                    <span className="flex justify-between gap-2 text-foreground">
                      <span>{k.startsWith("translations.") ? `${t.review.tiles.translations}: ${parts[k]}` : parts[k]}</span>
                      <span className="tabular-nums">{c[k] ?? 0}</span>
                    </span>
                    <span aria-hidden="true" className="h-1.5 rounded bg-border">
                      <span className="block h-full rounded bg-primary" style={{ width: `${((c[k] ?? 0) / max) * 100}%` }} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {total > 0 && tr / total > 0.5 && <p className="text-xs text-muted">{g.translationsShare(tr, total)}</p>}
          </>
        );
      }}
    </Cards>
  );
}

/** Paid until, trial end and whether the website answers (the console's own probe, run here once for every address). */
async function Account({ t, locale, shelters, paidUntil, figures }: { t: T; locale: Locale; shelters: Shelter[]; paidUntil: Map<string, string>; figures: Map<string, ShelterFigures> | null }) {
  const p = t.admin.productAdmin;
  const s = p.shelterStatus;
  const siteHost = (x: Shelter) => x.primary_host ?? x.hosts?.[0] ?? null;
  const probe = await checkShelterHosts(shelters.map(siteHost).filter((h): h is string => !!h));
  return (
    <Cards shelters={shelters} t={t}>
      {(x) => {
        const host = siteHost(x);
        const answer = host && probe.ok ? probe.results[host] : undefined;
        const day = paidUntil.get(x.id);
        return (
          <dl className="flex flex-col gap-1 text-sm">
            <Row k={p.paidUntilLabel} v={day ? formatDate(day, locale) : "—"} />
            <Row k={s.trialEnds} v={x.is_trial && x.trial_ends_at ? formatDate(x.trial_ends_at.slice(0, 10), locale) : s.notTrial} />
            <Row k={s.donations} v={String(figures?.get(x.id)?.counts["account.donations"] ?? "—")} />
            <Row k={p.websiteLabel} v={!host ? p.websiteNone : !answer ? p.hostNotChecked : answer.answers ? `✓ ${p.hostAnswers}` : `✗ ${p.hostSilent}`} tone={answer ? (answer.answers ? "text-success" : "text-danger") : undefined} />
          </dl>
        );
      }}
    </Cards>
  );
}

/** One number per line. A missing figure is a dash, never a zero. */
function Figures({ shelters, t, figures, rows }: { shelters: Shelter[]; t: T; figures: Map<string, ShelterFigures> | null; rows: [string, string][] }) {
  if (figures === null) return <p role="alert" className="text-sm text-danger">{t.review.graph.couldNotRead}</p>;
  return (
    <Cards shelters={shelters} t={t}>
      {(x) => (
        <dl className="flex flex-col gap-1 text-sm">
          {rows.map(([key, label]) => (
            <div key={key} className="flex justify-between gap-2">
              <dt className="text-muted">{label}</dt>
              <dd className="tabular-nums text-foreground">{figures.get(x.id)?.counts[key] ?? "—"}</dd>
            </div>
          ))}
        </dl>
      )}
    </Cards>
  );
}

/** Week by week. Each of the two bars is on one scale across every shelter, so lengths compare; the number is always beside it. */
function Activity({ t, locale, shelters, figures }: { t: T; locale: Locale; shelters: Shelter[]; figures: Map<string, ShelterFigures> }) {
  const s = t.admin.productAdmin.shelterStatus;
  const series = [
    ["activity.people", s.peopleUsing],
    ["activity.records", s.records],
  ] as const;
  const max = (key: string) => Math.max(1, ...shelters.flatMap((x) => figures.get(x.id)?.weeks[key]?.map((w) => w.n) ?? []));
  return (
    <Cards shelters={shelters} t={t}>
      {(x) =>
        series.map(([key, label]) => (
          <div key={key} className="flex flex-col gap-1 text-sm">
            <h4 className="font-medium text-foreground">{label}</h4>
            <ul className="flex flex-col gap-1">
              {(figures.get(x.id)?.weeks[key] ?? []).map((w) => (
                <li key={w.week} className="grid grid-cols-[7rem_1fr_3rem] items-center gap-2">
                  <span className="text-muted">{formatDate(w.week, locale)}</span>
                  <span aria-hidden="true" className="h-1.5 rounded bg-border">
                    <span className="block h-full rounded bg-primary" style={{ width: `${(w.n / max(key)) * 100}%` }} />
                  </span>
                  <span className="text-right tabular-nums text-foreground">{w.n}</span>
                </li>
              ))}
            </ul>
          </div>
        ))
      }
    </Cards>
  );
}

function Row({ k, v, tone = "text-foreground" }: { k: string; v: string; tone?: string }) {
  return (
    <div className="flex flex-wrap gap-x-2">
      <dt className="text-muted">{k}</dt>
      <dd className={tone}>{v}</dd>
    </div>
  );
}

/** How many logins have access: a count of live main roles, never names. The function needs the second step, so the page asks only with it. */
async function People({ t, shelters }: { t: T; shelters: Shelter[] }) {
  const s = t.admin.productAdmin.shelterStatus;
  const supabase = await createClient();
  const counts = new Map(
    await Promise.all(
      shelters.map(async (x) => {
        const { data, error } = await supabase.rpc("product_admin_shelter_access", { p_shelter: x.id });
        if (error) return [x.id, null] as const;
        const live = ((data ?? []) as { is_main: boolean; is_admin: boolean; archived_at: string | null }[]).filter((r) => r.is_main && !r.archived_at);
        return [x.id, { all: live.length, admins: live.filter((r) => r.is_admin).length }] as const;
      }),
    ),
  );
  return (
    <Cards shelters={shelters} t={t}>
      {(x) => {
        const n = counts.get(x.id);
        return n ? (
          <>
            <p className="text-2xl font-semibold tabular-nums text-foreground">{n.all}</p>
            <p className="text-sm text-muted">{s.peopleCount(n.all, n.admins)}</p>
          </>
        ) : (
          <p role="alert" className="text-sm text-danger">{t.review.graph.couldNotRead}</p>
        );
      }}
    </Cards>
  );
}

const connectionTone = (x: Shelter["drive_status"]) => (x === "connected" ? "text-success" : x === "dead" ? "text-danger" : x === "incomplete" ? "text-warning" : "text-muted");

/** #almut: which product administrators the system alerts are mailed to. The page's gate has already passed. */
async function ProductRecipients({ canChange }: { canChange: boolean }) {
  return <AlertRecipients people={await platformAlertPeople()} save={saveProductAlertMail} canChange={canChange} />;
}
