"use client";

// eslint-disable-next-line no-restricted-imports -- the hook, not the Link
import { useLinkStatus } from "next/link";
import { LoaderCircle } from "lucide-react";

/**
 * Put inside a filter chip's Link: a spinner from the press until the new page arrives, which also marks the chip
 * `data-pending` so it can look pressed (`has-[[data-pending]]:`). Without it a press showed nothing for about a
 * second (docs/page-checks/residents.md).
 */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? <LoaderCircle data-pending aria-hidden="true" className="ml-1.5 h-4 w-4 shrink-0 animate-spin" /> : null;
}
