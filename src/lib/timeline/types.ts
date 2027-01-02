/**
 * One thing on a timeline (#rtmln). Generic over its kind so the Placement timeline (#rtmln t4) can reuse the page,
 * the layouts and the zoom with kinds of its own. A point has a date; a bar has a date and an end (null = still open).
 */
export type TimelineItem<K extends string = string> = {
  id: string;
  kind: K;
  /** yyyy-mm-dd */
  date: string;
  end?: string | null;
  bar?: boolean;
  label: string;
  href: string;
  /** Opens a file (a picture or report) rather than a page of the app. */
  external?: boolean;
};
