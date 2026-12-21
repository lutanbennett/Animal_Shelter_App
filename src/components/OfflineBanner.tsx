"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";

// The PRODUCT's own small icon, not any shelter's file: it was /lca-logo.jpg, the first
// shelter's photograph, so every shelter's browser polled it every ten seconds. Static, 5 KB,
// and in both PUBLIC_PATHS and LOCKED_PUBLIC_PATHS, so it answers when a site is locked.
const PROBE_URL = "/icon-192.png";
const PROBE_EVERY_MS = 10_000;

function isOwnOrigin(input: RequestInfo | URL): boolean {
  try {
    const url = input instanceof Request ? input.url : String(input);
    return new URL(url, location.href).origin === location.origin;
  } catch {
    return true;
  }
}

/**
 * "You're offline, changes will not save."
 *
 * navigator.onLine is only a hint: it stays true on Wi-Fi with no route
 * out, which is the shelter's likely failure. The truth is a fetch that
 * rejects — a rejected fetch is a network failure, whereas an expired
 * session or a server error still comes back as a response — so fetch is
 * wrapped here, and while the banner is up a small probe decides when the
 * network is back.
 */
export function OfflineBanner() {
  const { t } = useI18n();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    // Deferred: setState straight in an effect cascades a render.
    const initial = window.setTimeout(() => setOffline(!navigator.onLine), 0);
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);

    // A page that is being left abandons its own in-flight requests, and Chrome rejects
    // them as network failures. That is the browser tearing the page down, not the network.
    let leaving = false;
    const onLeave = () => { leaving = true; };
    const onShow = () => { leaving = false; };
    window.addEventListener("pagehide", onLeave);
    window.addEventListener("pageshow", onShow);

    const realFetch = window.fetch;
    window.fetch = async (...args: Parameters<typeof fetch>) => {
      try {
        const response = await realFetch(...args);
        goOnline();
        return response;
      } catch (error) {
        // An aborted request is the caller's doing, and a failed third-party
        // host says nothing about our own connection.
        const aborted = error instanceof DOMException && error.name === "AbortError";
        if (!aborted && !leaving && isOwnOrigin(args[0])) goOffline();
        throw error;
      }
    };

    return () => {
      window.clearTimeout(initial);
      window.fetch = realFetch;
      window.removeEventListener("pagehide", onLeave);
      window.removeEventListener("pageshow", onShow);
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  useEffect(() => {
    if (!offline) return;
    const id = window.setInterval(() => {
      // Goes through the wrapped fetch: success clears the banner.
      fetch(PROBE_URL, { method: "HEAD", cache: "no-store" }).catch(() => {});
    }, PROBE_EVERY_MS);
    return () => window.clearInterval(id);
  }, [offline]);

  if (!offline) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-40 flex items-center justify-center gap-2 bg-danger px-4 py-2 text-sm font-medium text-danger-foreground"
    >
      <WifiOff aria-hidden="true" className="h-4 w-4" />
      {t.common.offlineBanner}
    </div>
  );
}
