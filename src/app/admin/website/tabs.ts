// A plain module, not "use client": the server page reads this list to decide which tab to load.
export const WEBSITE_TABS = ["home", "contact", "pages", "donate", "gallery", "projects"] as const;
export type WebsiteTab = (typeof WEBSITE_TABS)[number];
