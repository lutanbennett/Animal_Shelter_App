"use client";

import { useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { otherLanguageHref } from "@/lib/public-paths";
import { localeCookie, type Locale } from "@/lib/i18n/locales";

const TONES = {
  app: {
    // 44px segments on a phone, 36px with a mouse (the rule ActionButton and
    // RowAction settled); the pill has no padding, so it is the segments.
    group: "border-border bg-background text-xs font-medium",
    button:
      "flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 md:min-h-9",
    on: "bg-primary text-primary-foreground",
    off: "text-muted hover:text-foreground",
  },
  // The public site (globals.css, "Public site"): ink for the chosen
  // language, as in the mockups, and 44px segments to tap on a phone.
  site: {
    group: "overflow-hidden border-site-line-strong text-sm font-semibold",
    button: "flex min-h-11 min-w-12 items-center justify-center px-4",
    on: "bg-site-ink text-site-paper",
    off: "text-site-ink hover:bg-site-sand",
  },
} as const;

const BUTTON_LABELS: Record<Locale, string> = { en: "EN", th: "ไทย", lo: "ລາວ" };

/** `place` says which of the shelter's two lists to draw from (0658); it follows the tone unless a caller says otherwise. */
export function LanguageSwitcher({
  tone = "app",
  place = tone === "site" ? "website" : "app",
}: {
  tone?: keyof typeof TONES;
  place?: "app" | "website";
}) {
  const style = TONES[tone];
  const { locale, languages } = useI18n();
  const offered = languages[place];
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleChange(next: Locale) {
    if (next === locale || isPending) return;
    startTransition(() => {
      // Pi failover (D): written here rather than by a Server Action, so the
      // switcher puts no write on the address of whatever page it is drawn on.
      // The reason, and why this is not a weakening, is on localeCookie().
      document.cookie = localeCookie(next);
      router.refresh();
    });
  }

  // English alone needs no switcher. A person still on a language since switched off keeps the way back.
  if (offered.length < 2 && offered.includes(locale)) return null;

  return (
    <div className={`flex items-center rounded-full border ${style.group}`}>
      {offered.map((key) => (
        <button
          key={key}
          type="button"
          disabled={isPending}
          onClick={() => handleChange(key)}
          aria-pressed={locale === key}
          className={`transition disabled:opacity-50 ${style.button} ${locale === key ? style.on : style.off}`}
        >
          {BUTTON_LABELS[key]}
        </button>
      ))}
    </div>
  );
}
