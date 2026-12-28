import { getT } from "@/lib/i18n/get-t";

/**
 * The welcome video (#wlcme t4), the same for every shelter: files in public/onboarding/, written by
 * scripts/welcome-video.mjs. Nothing of the video is downloaded until someone presses play.
 * docs/decisions/2026-12-28-welcome-video-in-the-app.md
 */
export async function WelcomeVideo() {
  const { t, locale } = await getT();
  const w = t.appHome.welcomeVideo;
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
        <track kind="captions" src="/onboarding/welcome-video.en.vtt" srcLang="en" label="English" default={locale !== "th"} />
        <track kind="captions" src="/onboarding/welcome-video.th.vtt" srcLang="th" label="ไทย (ฉบับร่าง)" default={locale === "th"} />
      </video>
      <p className="text-xs text-muted">{w.draft}</p>
    </figure>
  );
}
