"use client";

import { useEffect, useRef, useState } from "react";
import { ServerOff } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { askPiLost, isServerAction, refusedSave } from "@/lib/pi-status";

const POLL_UP_MS = 30_000;
const POLL_LOST_MS = 5_000;
/** One bad answer is a blip: it is asked again this soon before anything changes. */
const CONFIRM_MS = 3_000;

/**
 * "Offline, read only", for signed-in pages when the Worker cannot reach the shelter's server
 * (docs/decisions/2026-12-27-read-only-when-pi-lost.md).
 *
 * While lost, everything else on the page is `inert`: it can be read and scrolled, and nothing can be
 * pressed or typed. A save already on its way that the Worker refuses is held, not handed back: handing
 * it back makes Next throw, which would replace the page and lose what was typed.
 *
 * It must be a direct child of <body> (no wrapper element), since it spares only itself.
 */
export function PiLostNotice() {
  const { t } = useI18n();
  const [lost, setLost] = useState(false);
  const [held, setHeld] = useState<"unsent" | "unknown" | null>(null);
  const ref = useRef<HTMLDivElement | null>(null);
  const lostRef = useRef(false);

  useEffect(() => {
    const realFetch = window.fetch;
    let timer: number | undefined;
    let stopped = false;
    let bad = 0;

    const set = (value: boolean) => {
      lostRef.current = value;
      setLost(value);
    };
    const check = async () => {
      window.clearTimeout(timer);
      if (document.visibilityState === "hidden") return; // asked again when the tab is shown
      const down = await askPiLost(realFetch);
      if (stopped) return;
      bad = down ? bad + 1 : 0;
      if (bad >= 2) set(true);
      else if (!down) set(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(check, down ? (bad >= 2 ? POLL_LOST_MS : CONFIRM_MS) : POLL_UP_MS);
    };

    const hold = (why: "unsent" | "unknown") => {
      setHeld((was) => (was === "unknown" ? was : why));
      return new Promise<Response>(() => {});
    };
    window.fetch = async (input, init) => {
      if (!isServerAction(init)) return realFetch(input, init);
      if (lostRef.current) return hold("unsent");
      const response = await realFetch(input, init);
      const refused = refusedSave(response);
      // Only when the server really is lost: one slow save keeps its ordinary "did not answer in time".
      if (!refused || !(await askPiLost(realFetch))) return response;
      bad = 2;
      set(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(check, POLL_LOST_MS);
      return hold(refused);
    };

    check();
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
      window.fetch = realFetch;
    };
  }, []);

  useEffect(() => {
    if (!lost) return;
    const made = new Set<Element>();
    const lock = () => {
      for (const el of document.body.children) {
        if (el === ref.current || el.hasAttribute("inert")) continue;
        el.setAttribute("inert", "");
        made.add(el);
      }
    };
    lock();
    const observer = new MutationObserver(lock);
    observer.observe(document.body, { childList: true });
    return () => {
      observer.disconnect();
      for (const el of made) el.removeAttribute("inert");
    };
  }, [lost]);

  if (!lost && !held) return null;
  return (
    <div
      ref={ref}
      role="alert"
      className="sticky top-0 z-50 flex flex-col items-center gap-1 bg-danger px-4 py-2 text-center text-sm font-medium text-danger-foreground"
    >
      {lost && (
        <p className="flex items-center gap-2">
          <ServerOff aria-hidden="true" className="h-4 w-4 shrink-0" />
          {t.common.piLost}
        </p>
      )}
      {held && <p>{held === "unsent" ? t.common.piLostUnsent : t.common.piLostUnknown}</p>}
      {held && !lost && (
        <button type="button" className="underline" onClick={() => window.location.reload()}>
          {t.common.piLostReload}
        </button>
      )}
    </div>
  );
}
