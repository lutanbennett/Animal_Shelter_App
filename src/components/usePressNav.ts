"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * A move made by code (a table row, a map area, a drop-down) with the same pressed state as a link (#prsfb).
 * A press handler calls `go` instead of `router.push` or `router.replace`
 * (scripts/check-press-feedback.mjs fails lint on a new one); `pressed` is that press's key until the next page shows.
 * Draw it with `data-pressed` on what was pressed (the highlight, globals.css) and `<PressedMark />` (the spinner).
 */
export function usePressNav() {
  const router = useRouter();
  const [isPending, start] = useTransition();
  const [key, setKey] = useState<string | null>(null);
  return {
    pressed: isPending ? key : null,
    go(href: string, pressKey: string = href, { replace = false } = {}) {
      setKey(pressKey);
      start(() => (replace ? router.replace(href) : router.push(href)));
    },
  };
}
