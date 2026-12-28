import { getT } from "@/lib/i18n/get-t";

/** The caption files there are. Another language is another line here; a reader whose language has none gets the first. */
const CAPTIONS = [
  { lang: "en", label: "English" },
  { lang: "th", label: "ไทย (ฉบับร่าง)" },
];

/**
 * The welcome video (#wlcme t4), the same for every shelter: files in public/onboarding/, written by
 * scripts/welcome-video.mjs. Nothing of the video is downloaded until someone presses play.
 * docs/decisions/2026-12-28-welcome-video-in-the-app.md
 */
export async function WelcomeVideo() {
  const { t, locale } = await getT();
  const w = t.appHome.welcomeVideo;
  const shown = CAPTIONS.find((c) => c.lang === locale) ?? CAPTIONS[0];
  return (
    <figure className="flex flex-col gap-1">
      <figcaption className="text-sm font-medium text-foreground">{w.title}</figcaption>
      <video
        data-testid="welcome-video"
        aria-label={w.title}
        controls
        playsInline
        preload="none"
        poster="/onboarding/welcome-video.jpg"
        className="aspect-video w-full rounded bg-black"
      >
        <source src="/onboarding/welcome-video.mp4" type="video/mp4" />
        {CAPTIONS.map((c) => (
          <track key={c.lang} kind="captions" src={`/onboarding/welcome-video.${c.lang}.vtt`} srcLang={c.lang} label={c.label} default={c === shown} />
        ))}
      </video>
      <p className="text-xs text-muted">{w.draft}</p>
    </figure>
  );
}
