"use client";

// eslint-disable-next-line no-restricted-imports -- the hook, not the Link
import { useLinkStatus } from "next/link";
import type { Ref } from "react";
import { LoaderCircle } from "lucide-react";

/**
 * A link sits inside a sentence when it is laid out inline and there are words beside it. Buttons, menu rows,
 * cards and back links are flex, inline-flex or block; a lone text link (a name in a table cell) has no words beside it.
 */
function inSentence(link: HTMLElement) {
  if (getComputedStyle(link).display !== "inline") return false;
  return [...(link.parentNode?.childNodes ?? [])].some((n) => n.nodeType === Node.TEXT_NODE && !!n.textContent?.trim());
}

function mark(marker: HTMLSpanElement | null) {
  const link = marker?.parentElement;
  if (marker && link && inSentence(link)) marker.dataset.sentence = "";
}

/**
 * The pressed state of a link, from the press until the next page shows (#prsfb). The shared Link puts this inside
 * every link, so nothing else needs to; it must be a child of a next/link. It draws nothing until pressed. The
 * highlight and the spinner's place are CSS on `[data-link-pending]` in globals.css, which anything else that opens
 * a page can reuse.
 */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? <PressedMark ref={mark} /> : null;
}

/** The spinner on its own, for something pressed that is not a link (usePressNav). Its parent must be positioned. */
export function PressedMark({ ref }: { ref?: Ref<HTMLSpanElement> }) {
  return (
    <span ref={ref} data-pending data-link-pending aria-hidden="true">
      <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
    </span>
  );
}
