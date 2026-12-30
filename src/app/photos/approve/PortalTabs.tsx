"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useKeptTabs } from "@/lib/use-kept-tabs";

export type PortalTab = { key: string; label: string; count: number };

/**
 * The portal's tabs. Which tabs exist is decided by the server page from the login's cards, so this only draws what it is
 * handed; a tab nobody may use is never in the list. The tab chosen is in the address (?tab=who, #rvhub t6), so a link from
 * What is waiting opens its own tab, and refresh and Back keep it. An unknown or unusable ?tab= falls back to the first busy tab, with no error.
 * Only the open tab's list is loaded (#pgown t3): the others load when first opened and are then kept.
 */
export function PortalTabs({ tabs, loadedKey, panel }: { tabs: PortalTab[]; loadedKey: string; panel: ReactNode }) {
  const pathname = usePathname();
  const { t } = useI18n();
  const [active, setActive] = useState(loadedKey);
  const kept = useKeptTabs({ active, loaded: loadedKey, panel, versions: Object.fromEntries(tabs.map((x) => [x.key, x.count])) });

  // The address names the tab shown, so a re-read after an approval loads this tab and not whichever is now busiest.
  function address(key: string) {
    const next = new URLSearchParams(window.location.search);
    next.set("tab", key);
    // replaceState keeps Back pointing at the page the person came from.
    window.history.replaceState(null, "", `${pathname}?${next.toString()}`);
  }
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") !== loadedKey && active === loadedKey) address(loadedKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = tabs.find((x) => x.key === active) ?? tabs[0];
  if (!current) return null;
  function choose(key: string) {
    // A clip left playing on a hidden tab would go on making noise.
    document.querySelectorAll("video").forEach((v) => v.pause());
    setActive(key);
    address(key);
  }
  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" className="flex flex-wrap gap-2 border-b border-border">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            role="tab"
            type="button"
            aria-selected={tab.key === current.key}
            onClick={() => choose(tab.key)}
            className={`min-h-11 px-4 py-2 text-sm font-medium md:min-h-9 ${
              tab.key === current.key ? "border-b-2 border-primary text-foreground" : "text-muted hover:text-foreground"
            }`}
          >
            {tab.label}
            {tab.count > 0 && <span className="ml-2 rounded-full bg-primary/10 px-2 text-xs">{tab.count}</span>}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div key={tab.key} role="tabpanel" hidden={tab.key !== current.key}>
          {kept[tab.key]?.node ?? (tab.key === current.key ? <p role="status" className="text-base text-muted">{t.common.loading}</p> : null)}
        </div>
      ))}
    </div>
  );
}
