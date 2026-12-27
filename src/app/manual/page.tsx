import type { Metadata } from "next";
import Link from "@/components/Link";
import { AlertTriangle, Info, Lightbulb } from "lucide-react";
import { loadManual } from "@/lib/content/manual";
import { manualFilter } from "@/lib/manual/filter";
import { getT } from "@/lib/i18n/get-t";
import { cardsForTable, cardsOfTopic, holdsCard, mayViewAll, topicView, type TopicView } from "@/lib/manual/for-topic";
import { CARDS, CARD_KEYS, type CardKey } from "@/lib/permissions/cards";
import { entersApp, type Permissions } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { showMenuForLogin } from "@/lib/menu/show-menu";
import screenshotSizes from "@/lib/manual/screenshot-sizes.json";
import { TocScroller } from "./TocScroller";
import { UntilFound } from "./UntilFound";
import type {
  ManualCallout,
  ManualScreenshot,
  ManualSection,
  ManualTopic,
} from "@/lib/manual/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: `${t.manualPage.title} · ${t.header.appName}` };
}

/** Pixel size of each PNG, written by scripts/manual-screenshots.mjs. */
const SCREENSHOT_SIZES: Record<string, { width: number; height: number } | undefined> =
  screenshotSizes;

/** The most cards a topic names under its heading before the rest are counted. */
const CARDS_SHOWN = 4;

const CALLOUT_STYLES: Record<
  ManualCallout["kind"],
  { icon: typeof Info; className: string; label: string }
> = {
  tip: { icon: Lightbulb, className: "border-success/40 bg-success/10 text-success", label: "Tip" },
  note: { icon: Info, className: "border-info/40 bg-info/10 text-info", label: "Note" },
  warning: {
    icon: AlertTriangle,
    className: "border-danger/40 bg-danger/10 text-danger",
    label: "Careful",
  },
};

/**
 * The in-app user manual. Content comes from src/lib/manual/en.ts (English
 * only for now — the Thai edition is a later pass once the app settles);
 * this file is just the layout: a sticky table of contents beside the
 * sections on wide screens, a collapsible one above them on a phone.
 *
 * The page scrolls on the window (nothing between here and <body> sets
 * overflow), so the sticky contents are measured against the viewport, below
 * the pinned app header: header height plus 1.5rem at the top and an equal
 * gap at the bottom is 100dvh - header - 3rem. The heading stays put and the list below it
 * scrolls in its own box.
 *
 * It opens filtered to the reader's cards: a topic belonging only to cards they do not hold
 * is tucked away (hidden until found — Find on page and #anchors still
 * reach it, greyed), and a section left with none of the reader's topics
 * goes with its intro, since the intro describes the whole section. "The reader's" means a topic that belongs to a card
 * they hold (for-topic.ts); a topic meant for everyone always shows, and so does one not yet assigned to a card, marked
 * as such, because a topic with no card must never silently disappear. ?view=all shows the lot,
 * greying what isn't the reader's, because "can I do this?" deserves a
 * greyed answer rather than none (backlog, "A role-based manual").
 */
export default async function ManualPage({ searchParams }: PageProps<"/manual">) {
  const manual = await loadManual();
  const [{ view }, perms, { t }, hasMenu] = await Promise.all([searchParams, loadPermissions(), getT(), showMenuForLogin()]);
  const c = t.manualPage;
  const showAll = mayViewAll(perms, view);
  const sections: ViewSection[] = manual.sections.map((section) => ({
    section,
    topics: section.topics.map((topic) => ({ topic, view: topicView(topic, perms, hasMenu) })),
  }));
  const myTopicCount = sections.reduce(
    (n, { topics }) => n + topics.filter((t) => t.view !== "notMine").length,
    0,
  );
  const filtered = entersApp(perms);
  const label = (key: CardKey) => CARDS[key].label(t);
  // The last topic on show cannot reach the top of the window unless the page
  // runs on below it, so it alone gets a minimum height: the empty space is
  // only what that topic is short of a screen, not a flat screenful.
  const lastShownId =
    sections
      .flatMap(({ topics }) => topics)
      .filter((t) => showAll || t.view !== "notMine")
      .at(-1)?.topic.id ?? null;

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-foreground">{c.title}</h1>
        {c.englishNotice ? (
          <p className="max-w-3xl rounded-lg border border-border bg-surface px-4 py-3 text-sm text-foreground">
            {c.englishNotice}
          </p>
        ) : null}
        <p className="max-w-3xl text-sm text-muted">{manual.subtitle}</p>
        <p className="text-xs text-muted">{c.version}</p>
      </header>

      <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
        {/* Phone: collapsible contents above the text. */}
        <details className="rounded-lg border border-border bg-surface lg:hidden">
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-foreground">
            {c.contents}
          </summary>
          <div className="border-t border-border px-4 py-3">
            <Toc sections={sections} showAll={showAll} c={c} />
          </div>
        </details>

        {/* Desktop: sticky contents beside the text, with their own scroll bar. */}
        <aside className="hidden w-56 shrink-0 lg:sticky lg:top-[calc(var(--app-header-h)+1.5rem)] lg:flex lg:max-h-[calc(100dvh-var(--app-header-h)-3rem)] lg:flex-col">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">
            {c.contents}
          </h2>
          <TocScroller>
            <Toc sections={sections} showAll={showAll} c={c} />
          </TocScroller>
        </aside>

        <div className="flex min-w-0 max-w-3xl flex-1 flex-col gap-12">
          {filtered && <FilterBar showAll={showAll} count={myTopicCount} canShowAll={perms?.isAdmin === true} c={c} />}
          <CardsTable perms={perms} label={label} describe={(k) => t.admin.whoDoesWhat.cardsView.description[k]} c={c} />
          {sections.map(({ section, topics }) => {
            const Icon = section.icon;
            const tucked = !showAll && !topics.some((t) => t.view !== "notMine");
            return (
              <section
                key={section.id}
                id={section.id}
                hidden={tucked}
                data-until-found={tucked || undefined}
                className="flex scroll-mt-6 flex-col gap-6"
              >
                <div className="flex flex-col gap-2 border-b border-border pb-4">
                  <h2 className="flex items-center gap-3 text-xl font-semibold text-foreground">
                    <Icon aria-hidden="true" className="h-6 w-6 shrink-0 text-primary" />
                    {section.title}
                  </h2>
                  <p className="text-sm text-muted">{section.intro}</p>
                </div>
                {topics.map(({ topic, view: topicState }) => (
                  <Topic
                    key={topic.id}
                    topic={topic}
                    view={topicState}
                    label={label}
                    c={c}
                    tucked={!showAll && topicState === "notMine"}
                    last={topic.id === lastShownId}
                  />
                ))}
              </section>
            );
          })}
        </div>
      </div>
      <UntilFound />
    </main>
  );
}

type ViewSection = {
  section: ManualSection;
  /** `view`: how the topic stands for the reader (for-topic.ts): theirs or everyone's, not yet assigned, or not theirs. */
  topics: { topic: ManualTopic; view: TopicView }[];
};

type Words = Awaited<ReturnType<typeof getT>>["t"]["manualPage"];

function FilterBar({
  showAll,
  count,
  canShowAll,
  c,
}: {
  showAll: boolean;
  count: number;
  /** Admin only: the whole manual is not for anyone else (mayViewAll). */
  canShowAll: boolean;
  c: Words;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border bg-surface px-4 py-3 text-sm">
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-foreground">
        <span>
          {showAll ? c.showingEverything : c.showingMine(count)}
        </span>
        {canShowAll && (
          <Link
            href={showAll ? "/manual" : "/manual?view=all"}
            className="font-medium text-primary underline-offset-2 hover:underline"
          >
            {showAll ? c.showOnlyMine : c.showEverything}
          </Link>
        )}
      </p>
      {!showAll && <p className="text-xs text-muted">{c.findHint}</p>}
      <p className="flex flex-wrap gap-x-3 text-xs">
        <a
          href={showAll ? "/manual/pdf?view=all" : "/manual/pdf"}
          className="font-medium text-primary underline-offset-2 hover:underline"
        >
          {c.printPdf}
        </a>
        <a
          href={showAll ? "/manual/pdf?view=all&images=0" : "/manual/pdf?images=0"}
          className="text-muted underline-offset-2 hover:underline"
        >
          {c.withoutScreenshots}
        </a>
      </p>
    </div>
  );
}

function Toc({ sections, showAll, c }: { sections: ViewSection[]; showAll: boolean; c: Words }) {
  return (
    <nav aria-label={c.contentsLabel} className="flex flex-col gap-1 text-sm">
      <a href="#roles-table" className="rounded px-2 py-1 text-muted hover:bg-surface-hover hover:text-foreground aria-[current=location]:bg-surface-hover aria-[current=location]:text-foreground">
        {c.cardsAtAGlance}
      </a>
      {sections.map(({ section, topics }) => {
        const shown = showAll ? topics : topics.filter((t) => t.view !== "notMine");
        if (shown.length === 0) return null;
        return (
          <div key={section.id} className="flex flex-col">
            <a
              href={`#${section.id}`}
              className="rounded px-2 py-1 font-medium text-foreground hover:bg-surface-hover aria-[current=location]:bg-surface-hover"
            >
              {section.title}
            </a>
            <div className="ml-2 flex flex-col border-l border-border pl-2">
              {shown.map(({ topic, view }) => (
                <a
                  key={topic.id}
                  href={`#${topic.id}`}
                  className={`rounded px-2 py-1 text-xs text-muted hover:bg-surface-hover hover:text-foreground aria-[current=location]:bg-surface-hover aria-[current=location]:text-foreground ${
                    view === "notMine" ? "opacity-60" : ""
                  }`}
                >
                  {topic.title}
                </a>
              ))}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

function CardsTable({
  perms,
  label,
  describe,
  c,
}: {
  perms: Permissions | null;
  label: (key: CardKey) => string;
  describe: (key: CardKey) => string;
  c: Words;
}) {
  const keys = cardsForTable(perms, CARD_KEYS);
  if (keys.length === 0) return null;
  return (
    <section id="roles-table" className="flex scroll-mt-6 flex-col gap-3">
      <h2 className="text-lg font-semibold text-foreground">{c.cardsAtAGlance}</h2>
      <p className="text-sm text-muted">{c.cardsIntro}</p>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <tbody>
            {keys.map((k) => {
              const held = !perms?.isAdmin && holdsCard(perms, k);
              return (
                <tr key={k} className="border-b border-border last:border-b-0">
                  <th scope="row" className="w-44 bg-surface px-3 py-2 text-left align-top font-medium text-foreground">
                    <CardBadge text={label(k)} />
                    {held && <span className="mt-1 block text-xs font-normal text-muted">{manualFilter.you}</span>}
                  </th>
                  <td className={`px-3 py-2 ${held ? "text-foreground" : "text-muted"}`}>{describe(k)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function CardBadge({ text }: { text: string }) {
  return (
    <span className="inline-block rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
      {text}
    </span>
  );
}

/**
 * `last` is the final topic on show: see lastShownId.
 * `view` is how the topic stands for the reader: "notMine" greys it and says so, "unassigned" marks it as not yet linked to a
 * card. `tucked` hides it until found.
 */
function Topic({
  topic,
  view,
  label,
  c,
  tucked,
  last,
}: {
  topic: ManualTopic;
  view: TopicView;
  label: (key: CardKey) => string;
  c: Words;
  tucked: boolean;
  last: boolean;
}) {
  return (
    <article
      id={topic.id}
      hidden={tucked}
      data-until-found={tucked || undefined}
      className={`flex scroll-mt-6 flex-col gap-3 ${view === "notMine" ? "opacity-60" : ""} ${
        last ? "min-h-[calc(100dvh-3rem)]" : ""
      }`}
    >
      <div className="flex flex-col gap-1">
        <h3 className="text-base font-semibold text-foreground">{topic.title}</h3>
        {topic.path && (
          <p className="font-mono text-xs text-muted">{topic.path}</p>
        )}
        <TopicCards topic={topic} label={label} c={c} />
        {view === "notMine" && <p className="text-xs font-medium text-muted">{manualFilter.notYours}</p>}
        {view === "unassigned" && <p className="text-xs font-medium text-muted">{manualFilter.unassigned}</p>}
      </div>

      {topic.intro && <p className="text-sm text-foreground">{topic.intro}</p>}

      {topic.steps && (
        <ol className="flex list-decimal flex-col gap-2 pl-6 text-sm text-foreground marker:font-semibold marker:text-primary">
          {topic.steps.map((step, i) => (
            <li key={i} className="pl-1">
              {step}
            </li>
          ))}
        </ol>
      )}

      {topic.screenshot && <Screenshot shot={topic.screenshot} />}

      {topic.callouts?.map((callout, i) => (
        <Callout key={i} callout={callout} />
      ))}
    </article>
  );
}

function Screenshot({ shot }: { shot: ManualScreenshot }) {
  // The file's own size, so the browser reserves the space before the lazy
  // image arrives. Without it every screenshot is zero-height until it
  // loads, and a deep link like /manual#weight lands on the topic and is
  // then pushed down the page as the pictures above it fill in. Missing
  // only for a src with no PNG on disk yet.
  const size = SCREENSHOT_SIZES[shot.src];
  return (
    <figure className={`flex flex-col gap-2 ${shot.mobile ? "items-center" : ""}`}>
      {/* Plain <img>: screenshots are static files under public/manual and
          the app already opts out of next/image optimisation. */}
      <img
        src={shot.src}
        alt={shot.alt}
        width={size?.width}
        height={size?.height}
        loading="lazy"
        className={`h-auto rounded-lg border border-border bg-surface ${
          shot.mobile ? "w-full max-w-xs" : "w-full"
        }`}
      />
      {shot.caption && (
        <figcaption className="text-center text-xs text-muted">{shot.caption}</figcaption>
      )}
    </figure>
  );
}

function Callout({ callout }: { callout: ManualCallout }) {
  const { icon: Icon, className, label } = CALLOUT_STYLES[callout.kind];
  return (
    <div className={`flex gap-3 rounded-lg border p-3 text-sm ${className}`}>
      <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <p className="text-foreground">
        <span className="font-semibold">{label}: </span>
        {callout.text}
      </p>
    </div>
  );
}

/** The cards that give a topic, under its heading; a long list is cut short and counted. */
function TopicCards({ topic, label, c }: { topic: ManualTopic; label: (key: CardKey) => string; c: Words }) {
  const own = cardsOfTopic(topic);
  if (own.kind !== "cards") return null;
  const shown = own.cards.slice(0, CARDS_SHOWN);
  const more = own.cards.length - shown.length;
  return (
    <p className="flex flex-wrap items-center gap-1 text-xs text-muted">
      <span className="mr-1">{c.cardsLabel}</span>
      {shown.map((k) => (
        <CardBadge key={k} text={label(k)} />
      ))}
      {more > 0 && <span>+{more}</span>}
    </p>
  );
}
