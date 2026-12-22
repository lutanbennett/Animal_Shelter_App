"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { recordVisit } from "./admin/pins-actions";

/**
 * Drawn for Admin only (layout.tsx). Reports the page a moment after it has painted; it renders nothing and blocks nothing.
 * The wait lets a page that is still loading finish its own requests first, and a ref keeps one report per path even when
 * React runs the effect twice in development.
 */
export function RecentVisitRecorder() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (!pathname || pathname === "/admin" || last.current === pathname) return;
    const timer = setTimeout(() => {
      last.current = pathname;
      void recordVisit(pathname).catch(() => {});
    }, 1500);
    return () => clearTimeout(timer);
  }, [pathname]);
  return null;
}
