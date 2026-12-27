import Link from "@/components/Link";
import { FriendBadge } from "@/components/FriendBadge";

/**
 * Display only: this contact or supplier is a Shelter Friend. With `href` (given to a login that holds friends.manage) it
 * opens the profile under Management → Shelter Friends, the one place it is changed.
 */
export function FriendTag({ label, published, href }: { label: string; published: boolean; href?: string | null }) {
  const badge = <FriendBadge label={label} published={published} />;
  return href ? (
    <Link href={href} className="inline-flex min-h-11 items-center md:min-h-0">
      {badge}
    </Link>
  ) : (
    badge
  );
}
