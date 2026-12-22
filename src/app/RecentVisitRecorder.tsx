"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { recordVisit } from "./admin/pins-actions";

/** Drawn for Admin only (layout.tsx). Reports the page after it has painted; it renders nothing and blocks nothing. */
export function RecentVisitRecorder() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname && pathname !== "/admin") void recordVisit(pathname).catch(() => {});
  }, [pathname]);
  return null;
}
