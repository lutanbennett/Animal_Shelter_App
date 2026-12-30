// eslint-disable-next-line no-restricted-imports -- the one place next/link is imported
import NextLink from "next/link";
import type { ComponentProps } from "react";
import { LinkPending } from "@/components/LinkPending";

/**
 * The app's Link: next/link with background prefetch OFF by default, and a highlight and spinner from the press until
 * the next page shows (LinkPending).
 * Every page view was fetching 15-23 other pages ahead of a click, which
 * starved the one small origin (docs/decisions/2026-12-27-links-do-not-prefetch.md).
 * Pass prefetch explicitly to opt a link back in.
 */
export default function Link({ prefetch = false, children, ...rest }: ComponentProps<typeof NextLink>) {
  return (
    <NextLink prefetch={prefetch} {...rest}>
      {children}
      <LinkPending />
    </NextLink>
  );
}
