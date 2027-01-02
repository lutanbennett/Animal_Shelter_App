/**
 * The route registry: every page a person can open because they hold an
 * activity, once. Path, activity, level, icon, label, device. The page's own
 * guard (requirePermission) names the same activity, and
 * check-permission-catalogue.mjs fails when a page and its entry disagree.
 *
 * It is data, not only a guard list. The menu, the home screens, a hub's
 * buttons and the recurring-job "who can do this" rule read it, so a role's
 * page set is derived from its cells (`routesFor`) instead of written out
 * per role (§8). Adding a page is one entry here plus the guard on the page.
 *
 * Pure and client-safe. Only stock is registered so far; the sweeps add the
 * rest, and Settings and Management landing pages with their areas.
 */

import { Boxes, FolderClock, Plug, ScrollText, Inbox, Activity, BookHeart, CalendarClock, LogIn, Scissors, BadgeCheck, Camera, Film, Laugh, ClipboardCheck, HandHeart, PartyPopper, Coins, Globe, Grid3x3, HandCoins, ImagePlus, HeartHandshake, History, LayoutDashboard, Languages, Pill, Receipt, Ruler, Scale, FileText, ShieldCheck, ShoppingBag, ShoppingCart, Truck, Utensils, Stethoscope, type LucideIcon, Warehouse } from "lucide-react";
import { CONTACT_ICONS, ENCLOSURE_ICONS, NAV_ICONS, SECTION_ICONS, CLINIC_ICONS } from "@/components/hub-icons";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { can, type Permissions } from "./can";
import type { ActivityKey, Level, LevelKey } from "./catalogue";

/**
 * The sidebar's subject headings, in the order they are drawn (#mgnav, 2026-12-09). A hub is where a page lives in the menu;
 * LAYOUT ONLY, never a permission (docs/decisions/2026-12-22-navigation-two-surfaces.md).
 */
export const HUBS = ["residents", "money", "place", "people", "publicFace", "shelter"] as const;
export type HubKey = (typeof HUBS)[number];

/** A page's place under one hub. `at` is its position there; the menu draws a hub's pages in that order. */
/** The two sub-hubs: a tile on their parent hub that opens a page of its own tiles. Never a third level (#nvsix t2). */
export const SUB_HUBS = { medical: "residents", setup: "shelter", bills: "money" } as const;
export type SubHubKey = keyof typeof SUB_HUBS;

export type HubPlacement = { hub: HubKey; at: number; sub?: SubHubKey };

/** A page's tile on a landing page: its heading, one sentence, and anything about the tile that differs from the entry itself. */
export type TileSpec = {
  section: Section;
  /** Position among the section's tiles; the landing draws groups in the order their first tile appears. */
  at: number;
  group: (t: Dictionary) => string;
  description: (t: Dictionary) => string;
  /** Only where the tile reads differently from the menu entry's own label. */
  label?: (t: Dictionary) => string;
  /** Only where the tile's icon differs from the entry's. */
  icon?: LucideIcon;
  /** A pill on phones: the page shows a LargerScreenNotice there. */
  phoneNote?: true;
};

export type RouteEntry = {
  /** The path as a person types it, no trailing slash. A page under it inherits nothing: list each page. */
  path: string;
  /** The activity that opens the page. Absent only on an adminOnly entry. */
  activity?: ActivityKey;
  /**
   * Opens for Admin alone, through the perms.isAdmin short-circuit in can.ts and no card (Lutan, 2026-11-17: system status).
   * Such an entry names no activity and no role; nothing but Admin can be granted it.
   */
  adminOnly?: true;
  /** A second yes/no activity that opens the page as well (either is enough); see requireAnyPermission. */
  alsoActivity?: ActivityKey;
  /**
   * Any number of further activities that open the page as well, each at its own level (either is enough). The page guards
   * with requireRoute(path), which reads this entry, so the guard and the entry cannot disagree.
   */
  anyOf?: readonly { activity: ActivityKey; level?: Level }[];
  /**
   * Activities needed as well as `activity`, for a page whose reads cross areas: each group needs at
   * least one of its activities, at Read. Admin passes through can().
   */
  requiresAlso?: readonly (readonly ActivityKey[])[];
  /** The level the page needs to open. Omit for a yes/no activity. */
  level?: Level;
  /**
   * The level a recurring job that links here needs, when it is higher than the one that opens the
   * page: the maintenance board opens at Read, but doing its work is Edit. Omit when they are the same.
   */
  jobLevel?: Level;
  icon: LucideIcon;
  /** The person's own words for it, from the dictionary. */
  label: (t: Dictionary) => string;
  /** "phone" and "desk" are two pages over one action (§8); "any" is one page for both. */
  device: "any" | "phone" | "desk";
  /**
   * A page people reach for on their own: the sidebar until 2026-10-08, now mostly a tile on the
   * Operations landing. False is still guarded and reachable; a home tile may show it.
   * Where two pages share a word, the home screen opens the one with this set.
   */
  menu: boolean;
  /**
   * The landing whose grid lists it, when that is not the one its URL says: a page that keeps its
   * address and moves in the menu (docs/decisions/2026-10-07-management-settings-split.md). Omit
   * for a page under /operations, /management or /admin that sits where its URL says.
   */
  section?: Section;
  /**
   * Where the page lives in the menu: its one home hub, and the position in it (docs/decisions/2026-12-22-navigation-two-surfaces.md).
   * Absent for a page the menu does not list under a subject heading (a fixed link, or a sub-page).
   */
  hub?: HubPlacement;
  /** Any number of other hubs that list the same page too (deliberate: both entries show, as one tile). */
  alsoHubs?: readonly HubPlacement[];
  /** The page's tile on each landing page that lists it (one per section). */
  tiles?: readonly TileSpec[];
  /**
   * A recurring job that links here is one anyone may do, whatever they hold: the page reads the person's own list (/residents).
   * Registering the page for the menu must not change who may do such a job (src/lib/recurring-jobs/eligibility.ts).
   */
  jobForAnyone?: true;
  /** A fixed sidebar link outside the subject headings: "tasks" directly under My tasks, "lead" among the daily links, "footer" pinned at the bottom. Layout only. */
  sidebar?: "tasks" | "lead" | "footer";
  /**
   * A page that links to this one (#onelk): a login that opens it gets no hub tile for this page, and a login that cannot keeps
   * the tile. Layout only; this page's own guard is unchanged.
   */
  replacedBy?: string | readonly string[];
  /**
   * No card carries a home tile for this page, so the section's menu entry is its only way in even when it is the section's one
   * page (see offersSection). /awaiting-documents (#nodoc t47).
   */
  noHomeTile?: true;
  /** The date (YYYY-MM-DD) a release added this page: for 60 days it is marked new in its hub (#nvsix t8). Layout only. */
  newSince?: string;
};

/** The three sections with a landing page of tiles (Lutan, 2026-10-08). */
export type Section = "operations" | "management" | "settings";

export const ROUTES: readonly RouteEntry[] = [
  {
    // The most-opened page in the app, drawn in the sidebar's lead links (it used to be a hand-written line in NavLinks).
    path: "/residents",
    activity: "resident.record",
    level: "read",
    icon: NAV_ICONS.residents,
    label: (t) => t.nav.residents,
    device: "any",
    menu: false,
    sidebar: "lead",
    jobForAnyone: true,
  },
  {
    // /appointments is not registered (#vvdup): it was a second card for this page. Its route stays, guarded by its own
    // requirePermission, and redirects here, so bookmarks and old links still open (src/app/appointments/page.tsx).
    // The shelter-wide view of every booked visit, for whoever books them (the Director). Who
    // sees which visits is the database's answer, not this entry's.
    path: "/upcoming-visits",
    activity: "medical.visits",
    level: "read",
    icon: NAV_ICONS.appointments,
    label: (t) => t.nav.vetVisits,
    device: "any",
    menu: false,
    section: "operations",
    hub: { hub: "residents", at: 0, sub: "medical" },
    tiles: [{ section: "operations", at: 8, group: (t) => t.operations.landing.groups.today, description: (t) => t.operations.landing.tiles.vetVisits }],
  },
  {
    path: "/stocktake",
    activity: "stock.count",
    icon: ClipboardCheck,
    label: (t) => t.nav.stocktake,
    device: "any",
    menu: true,
    section: "operations",
    hub: { hub: "place", at: 3 },
    tiles: [{ section: "operations", at: 4, group: (t) => t.operations.landing.groups.place, description: (t) => t.operations.landing.tiles.stocktake }],
  },
  {
    // Record a delivery (#fmspl t5): the form that sat above the list. recordDelivery asks stock.delivery, so the page does.
    path: "/deliveries/new",
    activity: "stock.delivery",
    icon: Truck,
    label: (t) => t.nav.deliveriesNew,
    device: "any",
    menu: false,
    hub: { hub: "place", at: 4.5 },
  },
  {
    path: "/deliveries",
    activity: "stock.delivery",
    icon: Truck,
    label: (t) => t.deliveries.title,
    device: "any",
    menu: true,
    section: "operations",
    hub: { hub: "place", at: 4 },
    tiles: [{ section: "operations", at: 5, group: (t) => t.operations.landing.groups.place, description: (t) => t.operations.landing.tiles.deliveries }],
  },
  {
    path: "/management/purchasing",
    activity: "stock.purchasing",
    icon: ShoppingCart,
    label: (t) => t.management.purchasing.title,
    // Steps on a phone, the table from md up: one page, two layouts (§13).
    device: "any",
    menu: false,
    hub: { hub: "money", at: 5 },
    tiles: [{ section: "management", at: 15, group: (t) => t.management.landing.groups.money, description: (t) => t.management.landing.tiles.purchasing, label: (t) => t.nav.purchasing }],
  },
  {
    path: "/maintenance",
    activity: "maintenance.jobs",
    level: "read",
    jobLevel: "edit",
    icon: NAV_ICONS.maintenance,
    label: (t) => t.nav.maintenance,
    device: "any",
    menu: true,
    section: "operations",
    hub: { hub: "place", at: 2 },
    tiles: [{ section: "operations", at: 3, group: (t) => t.operations.landing.groups.place, description: (t) => t.operations.landing.tiles.maintenance }],
  },
  {
    path: "/projects",
    activity: "projects.folders",
    level: "read",
    icon: NAV_ICONS.projects,
    label: (t) => t.nav.projects,
    device: "any",
    menu: true,
    section: "operations",
    hub: { hub: "publicFace", at: 6 },
    tiles: [{ section: "operations", at: 6, group: (t) => t.operations.landing.groups.out, description: (t) => t.operations.landing.tiles.projects }],
  },
  {
    // Outreach visits to temples and villages (0169): one short note, typed standing there.
    path: "/outreach",
    activity: "community.outings",
    level: "read",
    icon: HandHeart,
    label: (t) => t.nav.outreach,
    device: "any",
    menu: true,
    section: "operations",
    hub: { hub: "publicFace", at: 7 },
    tiles: [{ section: "operations", at: 7, group: (t) => t.operations.landing.groups.out, description: (t) => t.operations.landing.tiles.outreach }],
  },
  {
    path: "/contacts",
    activity: "contacts.browse",
    icon: NAV_ICONS.contacts,
    label: (t) => t.nav.contacts,
    device: "any",
    menu: true,
    section: "operations",
    hub: { hub: "people", at: 0 },
    tiles: [{ section: "operations", at: 13, group: (t) => t.operations.landing.groups.other, description: (t) => t.operations.landing.tiles.contacts }],
  },
  {
    path: "/clinics",
    activity: "clinics.list",
    level: "read",
    icon: NAV_ICONS.clinics,
    label: (t) => t.nav.vets,
    device: "any",
    menu: true,
    section: "operations",
    hub: { hub: "residents", at: 3, sub: "medical" },
    tiles: [{ section: "operations", at: 9, group: (t) => t.operations.landing.groups.today, description: (t) => t.operations.landing.tiles.vets }],
  },
  {
    path: "/enclosures",
    activity: "facility.enclosures",
    level: "read",
    icon: NAV_ICONS.enclosures,
    label: (t) => t.nav.enclosures,
    device: "any",
    menu: true,
    section: "operations",
    hub: { hub: "place", at: 0 },
    tiles: [{ section: "operations", at: 0, group: (t) => t.operations.landing.groups.place, description: (t) => t.operations.landing.tiles.enclosures }],
  },
  {
    // The residents' playing cards (#tapcd): its own activity, so printing can be given to one person.
    path: "/enclosures/playing-cards",
    activity: "facility.signage_print",
    level: "read",
    icon: NAV_ICONS.enclosures,
    label: (t) => t.playingCards.title,
    device: "any",
    menu: false,
    hub: { hub: "place", at: 1 },
  },
  {
    // Facility set-up (#mrhub t3): the hub over zones, enclosures, the map status and what is printed. Either part opens it.
    path: "/facility-setup",
    activity: "facility.enclosures",
    level: "read",
    anyOf: [{ activity: "facility.signage_print", level: "read" }],
    icon: Warehouse,
    label: (t) => t.facilitySetup.title,
    device: "any",
    menu: false,
    // Reached from Place and things, not a home tile of its own.
    noHomeTile: true,
    newSince: "2026-12-30",
    hub: { hub: "place", at: 0.5 },
  },
  {
    // Stock and buying (#mrhub t4): the hub over the stocktake, deliveries, purchasing and stock usage. Any one part opens it.
    path: "/stock-buying",
    activity: "stock.count",
    anyOf: [
      { activity: "stock.delivery" },
      { activity: "stock.purchasing" },
      { activity: "stock.medications", level: "read" },
      { activity: "stock.diets", level: "read" },
      { activity: "stock.usage" },
      { activity: "reference.types", level: "edit" },
    ],
    icon: Boxes,
    label: (t) => t.stockBuying.title,
    device: "any",
    menu: false,
    // Reached from Place and things, not a home tile of its own.
    noHomeTile: true,
    newSince: "2026-12-30",
    hub: { hub: "place", at: 1.5 },
  },
  {
    path: "/management/dashboard",
    activity: "reports.dashboard",
    icon: LayoutDashboard,
    label: (t) => t.nav.dashboard,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 1 },
    tiles: [{ section: "management", at: 0, group: (t) => t.management.landing.groups.running, description: (t) => t.management.landing.tiles.dashboard }],
  },
  {
    path: "/management/contacts",
    activity: "contacts.directory",
    icon: CONTACT_ICONS.contact,
    label: (t) => t.nav.contacts,
    device: "any",
    menu: false,
    hub: { hub: "people", at: 1 },
    tiles: [{ section: "management", at: 1, group: (t) => t.management.landing.groups.people, description: (t) => t.management.landing.tiles.contacts }],
  },
  {
    // The suppliers list (0338): the businesses the shelter buys from, kept apart from Contacts, which holds only people.
    path: "/management/suppliers",
    activity: "suppliers.directory",
    icon: Truck,
    label: (t) => t.nav.suppliers,
    device: "any",
    menu: false,
    hub: { hub: "money", at: 3 },
    tiles: [{ section: "management", at: 2, group: (t) => t.management.landing.groups.people, description: (t) => t.management.landing.tiles.suppliers }],
  },
  {
    // Remembered names (#lrnnm t5): what supplier_payees holds. Read opens it; Delete on it asks edit.
    path: "/management/suppliers/remembered-names",
    activity: "suppliers.directory",
    level: "read",
    // Each tab has its own card (#rmtab): suppliers.directory (names a bill slip may carry), resident.record (animal names), stock.delivery or
    // stock.purchasing (stock names). The page guards with requireRoute and draws only the tabs this login holds the card for.
    anyOf: [{ activity: "resident.record", level: "read" }, { activity: "stock.delivery" }, { activity: "stock.purchasing" }],
    icon: Truck,
    label: (t) => t.management.suppliers.remembered.title,
    device: "any",
    menu: false,
    hub: { hub: "money", at: 4 },
  },
  {
    // A supplier's own page (0338), the link the translation queue and the lists use. Read opens it.
    path: "/suppliers",
    activity: "suppliers.directory",
    level: "read",
    icon: Truck,
    label: (t) => t.nav.suppliers,
    device: "any",
    menu: false,
    hub: { hub: "money", at: 2 },
  },
  {
    path: "/management/shelter-friends",
    activity: "friends.manage",
    icon: HeartHandshake,
    label: (t) => t.nav.shelterFriends,
    device: "any",
    menu: false,
    hub: { hub: "people", at: 5 },
    tiles: [{ section: "management", at: 3, group: (t) => t.management.landing.groups.people, description: (t) => t.management.landing.tiles.shelterFriends }],
  },
  {
    // The Director issues receipts from her phone as well as her PC at home (backlog, 2026-10-07).
    path: "/management/donations",
    activity: "donation.receipt",
    icon: HandCoins,
    label: (t) => t.nav.donations,
    device: "any",
    menu: false,
    hub: { hub: "money", at: 0 },
    tiles: [{ section: "management", at: 4, group: (t) => t.management.landing.groups.money, description: (t) => t.management.landing.tiles.donations }],
  },
  {
    // Desexing drives and who signed up to them (0233). Opens with the rest of the public site's content.
    path: "/management/sterilisation-drives",
    activity: "website.content",
    level: "read",
    icon: Scissors,
    label: (t) => t.nav.desexingDrives,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 10, sub: "medical" },
    tiles: [{ section: "management", at: 7, group: (t) => t.management.landing.groups.care, description: (t) => t.desexingAdmin.landingTile }],
  },
  {
    // Sponsorship drives for sick residents (0210). Admin holds the activity; delegable in Settings.
    path: "/management/campaigns",
    activity: "appeal.run",
    icon: HandHeart,
    label: (t) => t.nav.appeals,
    device: "any",
    menu: true,
    hub: { hub: "money", at: 1 },
    tiles: [{ section: "management", at: 5, group: (t) => t.management.landing.groups.money, description: (t) => t.appealsAdmin.landingTile }],
  },
  {
    // Fundraising events (0312, 0314): a date, a place and a gallery. Opens for the run_fundraising_events card.
    path: "/management/events",
    activity: "events.run",
    icon: PartyPopper,
    label: (t) => t.nav.events,
    device: "any",
    menu: false,
    hub: { hub: "publicFace", at: 9 },
    tiles: [{ section: "management", at: 6, group: (t) => t.management.landing.groups.money, description: (t) => t.eventsAdmin.landingTile }],
  },
  {
    // The social media library (0223): memes made elsewhere, and where each was posted. Opens at Read; never public.
    path: "/memes",
    activity: "social.library",
    level: "read",
    icon: Laugh,
    label: (t) => t.nav.memes,
    device: "any",
    menu: false,
    section: "management",
    hub: { hub: "publicFace", at: 4 },
    tiles: [{ section: "management", at: 29, group: (t) => t.management.landing.groups.publicFace, description: (t) => t.management.landing.tiles.memes }],
  },
  {
    // The reels library (0322): short videos kept for posting to Facebook, and where each was posted. Its own activity since 0329
    // (apart from the memes). Opens at Read; never public.
    path: "/reels",
    activity: "social.reels",
    level: "read",
    icon: Film,
    label: (t) => t.nav.reels,
    device: "any",
    menu: false,
    section: "management",
    hub: { hub: "publicFace", at: 5 },
    tiles: [{ section: "management", at: 30, group: (t) => t.management.landing.groups.publicFace, description: (t) => t.management.landing.tiles.reels, label: (t) => t.reels.title }],
  },
  {
    // Add a clinic (#fmspl t5): the form that sat above the list. createClinic asks clinics.list, so the page does.
    path: "/management/clinics/new",
    activity: "clinics.list",
    icon: CLINIC_ICONS.clinic,
    label: (t) => t.nav.clinicsNew,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 2.5, sub: "medical" },
  },
  {
    path: "/management/clinics",
    activity: "clinics.list",
    icon: CLINIC_ICONS.clinic,
    label: (t) => t.nav.vets,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 2, sub: "medical" },
    tiles: [{ section: "management", at: 9, group: (t) => t.management.landing.groups.care, description: (t) => t.management.landing.tiles.vets }],
  },
  {
    // Medicines and food (#mrhub t2): the hub over the two stock pages and the medicine settings. Any one part opens it.
    path: "/medicines-food",
    activity: "stock.medications",
    level: "read",
    anyOf: [
      { activity: "stock.diets", level: "read" },
      { activity: "medical.prescriptions", level: "read" },
      { activity: "medical.diet", level: "read" },
      { activity: "diets.settings" },
    ],
    icon: Pill,
    label: (t) => t.nav.medicinesFood,
    device: "any",
    menu: false,
    newSince: "2026-12-30",
    hub: { hub: "residents", at: 3.5 },
    tiles: [{ section: "management", at: 9.5, group: (t) => t.management.landing.groups.care, description: (t) => t.medicinesFood.subtitle }],
  },
  {
    path: "/operations/medication-list",
    activity: "medical.prescriptions",
    level: "read",
    icon: Pill,
    label: (t) => t.nav.medicationList,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 12, sub: "medical" },
    tiles: [{ section: "operations", at: 1, group: (t) => t.operations.landing.groups.today, description: (t) => t.operations.landing.tiles.medicationList }],
  },
  {
    path: "/operations/feeding-list",
    activity: "medical.diet",
    level: "read",
    icon: Utensils,
    label: (t) => t.nav.feedingList,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 13 },
    tiles: [{ section: "operations", at: 2, group: (t) => t.operations.landing.groups.today, description: (t) => t.operations.landing.tiles.feedingList }],
  },
  {
    // 0694 (#ntmch t1): documents nobody could place. Card unplaced_documents.
    path: "/review/unplaced",
    activity: "documents.unplaced",
    level: "read",
    icon: Inbox,
    label: (t) => t.appHome.cards.unplacedDocuments,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 20, sub: "medical" },
    newSince: "2027-01-02",
  },
  {
    // The medical@ queue (0547, #mdocs). Card medical_triage.
    path: "/medical/triage",
    activity: "medical.triage",
    icon: Inbox,
    label: (t) => t.appHome.cards.medicalTriage,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 14, sub: "medical" },
  },
  {
    // What people are owed for bills they paid (0553, #stexp). Card repay_people.
    path: "/bills/owed",
    activity: "bills.reimburse",
    icon: Receipt,
    label: (t) => t.appHome.cards.repayPeople,
    device: "any",
    menu: false,
    hub: { hub: "money", at: 8, sub: "bills" },
  },
  {
    path: "/medical/weight",
    activity: "medical.weight",
    icon: Scale,
    label: (t) => t.appHome.jobs.recordWeight,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 15, sub: "medical" },
  },
  {
    path: "/medical/photos",
    activity: "photos.medical_add",
    icon: Camera,
    label: (t) => t.appHome.jobs.addMedicalPhotos,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 16, sub: "medical" },
  },
  {
    // Photo first, then the resident (docs/decisions/2026-10-12-photo-first-tagging.md). Open to anyone
    // holding the activity; the page picks the folders and the upload route from what the login may use.
    path: "/photos/add",
    activity: "photos.resident_add",
    alsoActivity: "photos.shelter_add",
    icon: ImagePlus,
    label: (t) => t.appHome.cards.addPhotos,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 18 },
  },
  {
    // News a visitor sent through the anonymous form on the public adoption pages (#adupd, 0482): read it, choose the
    // animal it is about, decide whether it goes on the website. Asks resident.adoption_news, the activity the
    // adoption-update save itself asks, so the inbox cannot offer a press the record would refuse.
    path: "/website-updates",
    replacedBy: "/review",
    activity: "resident.adoption_news",
    level: "read",
    jobLevel: "edit",
    icon: Globe,
    label: (t) => t.websiteUpdate.inbox.title,
    device: "any",
    menu: false,
    section: "operations",
    hub: { hub: "publicFace", at: 1 },
    tiles: [{ section: "operations", at: 12, group: (t) => t.operations.landing.groups.other, description: (t) => t.operations.landing.tiles.websiteUpdates }],
  },
  {
    // Photos filed by a login that may not publish wait here for one that may (0217); approving is the activity the database checks.
    path: "/photos/approve",
    replacedBy: "/review",
    activity: "photos.approve",
    icon: BadgeCheck,
    label: (t) => t.photoApproval.title,
    device: "any",
    menu: false,
    hub: { hub: "publicFace", at: 3 },
  },
  {
    // The foundation's own papers (0362). Asks foundation.papers, the activity the database checks. Board ID copies are the next page, their own card.
    path: "/management/foundation-papers",
    activity: "foundation.papers",
    level: "read",
    icon: FileText,
    label: (t) => t.foundationPapers.title,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 7 },
    tiles: [{ section: "management", at: 26, group: (t) => t.management.landing.groups.running, description: (t) => t.management.landing.tiles.foundationPapers }],
  },
  {
    // The merchandise shop, staff side (0369). Asks merch.manage. The page is built by the shop-staff stream; this entry is what lets its card open it.
    path: "/management/merch-shop",
    activity: "merch.manage",
    level: "read",
    icon: ShoppingBag,
    label: (t) => t.nav.merchShop,
    device: "any",
    menu: false,
    section: "management",
    hub: { hub: "money", at: 13 },
    tiles: [{ section: "management", at: 18, group: (t) => t.management.landing.groups.money, description: (t) => t.management.landing.tiles.merchShop }],
  },
  {
    // Reports of animals from the public form (0372). Asks animal_report.manage; its card is review_animal_reports.
    path: "/management/animal-reports",
    replacedBy: "/review",
    activity: "animal_report.manage",
    level: "read",
    icon: HandHeart,
    label: (t) => t.nav.animalReports,
    device: "any",
    menu: false,
    section: "management",
    hub: { hub: "residents", at: 11 },
    tiles: [{ section: "management", at: 20, group: (t) => t.management.landing.groups.care, description: (t) => t.management.landing.tiles.animalReports }],
  },
  {
    path: "/management/foundation-papers/board-ids",
    activity: "foundation.id_copies",
    level: "read",
    icon: ShieldCheck,
    label: (t) => t.foundationPapers.idTitle,
    device: "any",
    menu: false,
    section: "management",
    hub: { hub: "shelter", at: 8 },
    tiles: [{ section: "management", at: 27, group: (t) => t.management.landing.groups.running, description: (t) => t.management.landing.tiles.boardIds }],
  },
  {
    // Public text waiting for a reader (0345): the approve_text card. Asks text.approve, the activity the database checks.
    path: "/text/approve",
    replacedBy: "/review",
    activity: "text.approve",
    icon: BadgeCheck,
    label: (t) => t.textApproval.title,
    device: "any",
    menu: false,
    section: "management",
    hub: { hub: "publicFace", at: 2 },
    tiles: [{ section: "management", at: 28, group: (t) => t.management.landing.groups.publicFace, description: (t) => t.management.landing.tiles.textApproval }],
  },
  {
    path: "/medical/diets",
    activity: "medical.diet",
    level: "read",
    icon: Utensils,
    label: (t) => t.appHome.jobs.feedSpecialDiets,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 17, sub: "medical" },
  },
  {
    path: "/management/medications",
    replacedBy: "/medicines-food",
    activity: "stock.medications",
    // Read opens the page (0280): the forecast card holds only that. Every control on it asks edit.
    level: "read",
    icon: SECTION_ICONS.prescriptions,
    label: (t) => t.nav.medicationStock,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 4, sub: "medical" },
    tiles: [{ section: "management", at: 10, group: (t) => t.management.landing.groups.care, description: (t) => t.management.landing.tiles.medications }],
  },
  {
    path: "/management/diets",
    replacedBy: "/medicines-food",
    activity: "stock.diets",
    // Read opens the page (0280): the forecast card holds only that. Every control on it asks edit.
    level: "read",
    icon: SECTION_ICONS.diet,
    label: (t) => t.nav.dietStock,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 7 },
    tiles: [{ section: "management", at: 12, group: (t) => t.management.landing.groups.care, description: (t) => t.management.landing.tiles.diets }],
  },
  {
    path: "/management/recurring-jobs",
    activity: "recurring.manage",
    icon: NAV_ICONS.recurringJobs,
    label: (t) => t.nav.recurringJobs,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 2 },
    tiles: [{ section: "management", at: 13, group: (t) => t.management.landing.groups.running, description: (t) => t.management.landing.tiles.recurringJobs }],
  },
  {
    path: "/management/stock-usage",
    replacedBy: "/stock-buying",
    activity: "stock.usage",
    icon: Scale,
    label: (t) => t.nav.stockUsage,
    device: "any",
    menu: false,
    hub: { hub: "place", at: 3 },
    tiles: [{ section: "management", at: 14, group: (t) => t.management.landing.groups.running, description: (t) => t.management.landing.tiles.stockUsage }],
  },
  {
    // Read only (#rxcap t7). Bills, deliveries, prescriptions and animals: without any one the report would be wrong.
    path: "/management/prescription-exceptions",
    activity: "bills.all",
    requiresAlso: [["medical.prescriptions"], ["resident.record"], ["stock.delivery", "stock.purchasing"]],
    icon: Pill,
    label: (t) => t.nav.prescriptionExceptions,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 8, sub: "medical" },
    tiles: [{ section: "management", at: 11, group: (t) => t.management.landing.groups.care, description: (t) => t.management.landing.tiles.prescriptionExceptions, icon: SECTION_ICONS.prescriptions }],
  },
  {
    path: "/management/health-schedule",
    activity: "reports.health_schedule",
    level: "read",
    icon: CalendarClock,
    label: (t) => t.nav.healthSchedule,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 9, sub: "medical" },
    tiles: [{ section: "management", at: 23, group: (t) => t.management.landing.groups.care, description: (t) => t.management.landing.tiles.healthSchedule }],
  },
  {
    path: "/vet",
    activity: "vet.patients",
    level: "read",
    icon: Stethoscope,
    label: (t) => t.nav.visitingVet,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 10, sub: "medical" },
    newSince: "2026-12-28",
    tiles: [{ section: "management", at: 31, group: (t) => t.management.landing.groups.care, description: (t) => t.management.landing.tiles.visitingVet }],
  },
  {
    path: "/management/files",
    activity: "files.browse",
    level: "read",
    icon: FileText,
    label: (t) => t.nav.files,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 5 },
    tiles: [{ section: "management", at: 24, group: (t) => t.management.landing.groups.running, description: (t) => t.management.landing.tiles.files }],
  },
  {
    // What the nightly check found dead in Drive (0555, #dlnkc). Card drive_links.
    path: "/management/drive-links",
    replacedBy: "/admin/status",
    activity: "files.dead_links",
    level: "read",
    icon: FileText,
    label: (t) => t.appHome.cards.driveLinks,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 6 },
    tiles: [{ section: "management", at: 25, group: (t) => t.management.landing.groups.running, description: (t) => t.driveLinks.intro }],
  },
  {
    // The accountant's tax pack (0557, #00e3u). Card tax_pack. It has no control that writes.
    path: "/management/tax-pack",
    activity: "reports.finance",
    level: "read",
    icon: Coins,
    label: (t) => t.nav.taxPack,
    device: "any",
    menu: false,
    hub: { hub: "money", at: 4 },
    tiles: [{ section: "management", at: 22, group: (t) => t.management.landing.groups.money, description: (t) => t.management.landing.tiles.taxPack }],
  },
  {
    path: "/management/expenses",
    activity: "reports.expenses",
    // Read opens the page (0317); the page has no control that writes.
    level: "read",
    icon: Coins,
    label: (t) => t.nav.expenses,
    device: "any",
    menu: false,
    hub: { hub: "money", at: 3 },
    tiles: [{ section: "management", at: 21, group: (t) => t.management.landing.groups.money, description: (t) => t.management.landing.tiles.expenses }],
  },
  {
    path: "/management/explorer",
    // Opens for a login holding any one subject's card, or the share card (rename and delete shared views); the page and the database function ask the subject's own card again.
    activity: "reports.expenses",
    level: "read",
    anyOf: [{ activity: "resident.record", level: "read" }, { activity: "medical.visits", level: "read" }, { activity: "medical.blood_tests", level: "read" }, { activity: "stock.delivery" }, { activity: "donation.receipt" }, { activity: "bills.all" }, { activity: "medical.immunizations" }, { activity: "medical.prescriptions" }, { activity: "bills.reimburse" }, { activity: "medical.procedures", level: "read" }, { activity: "medical.weight", level: "read" }, { activity: "maintenance.jobs", level: "read" }, { activity: "merch.manage", level: "read" }, { activity: "animal_report.manage", level: "read" }, { activity: "reports.explorer_share" }],
    icon: LayoutDashboard,
    label: (t) => t.nav.explorer,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 2 },
    newSince: "2026-12-22",
    tiles: [{ section: "management", at: 30, group: (t) => t.management.landing.groups.running, description: (t) => t.management.landing.tiles.explorer }],
  },
  {
    path: "/management/cashflow",
    activity: "reports.cashflow",
    // Read opens the page (0280): the forecast card holds only that. Every control on it asks edit.
    level: "read",
    icon: Coins,
    label: (t) => t.nav.cashflow,
    device: "any",
    menu: false,
    hub: { hub: "money", at: 2 },
    tiles: [{ section: "management", at: 16, group: (t) => t.management.landing.groups.money, description: (t) => t.management.landing.tiles.cashflow }],
  },
  {
    path: "/management/translations",
    // Opens on READING the queue (0298). Every card that touches this screen holds translations.view (translations,
    // propose_translations, view_translations), so one activity opens it and none needs an alsoActivity. The controls
    // on the page each ask their own activity (manage, propose) and are drawn only for a holder of that.
    activity: "translations.view",
    icon: Languages,
    label: (t) => t.nav.translations,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 4 },
    tiles: [{ section: "management", at: 17, group: (t) => t.management.landing.groups.running, description: (t) => t.management.landing.tiles.translations }],
  },
  {
    path: "/admin/who-does-what",
    activity: "roles.view",
    level: "read",
    icon: Grid3x3,
    label: (t) => t.nav.whoDoesWhat,
    device: "any",
    menu: false,
    // Management opens it from its own landing (Lutan, 2026-10-10); Admin lists it on the Settings landing too.
    section: "management",
    hub: { hub: "people", at: 6 },
    tiles: [{ section: "management", at: 31, group: (t) => t.management.landing.groups.running, description: (t) => t.management.landing.tiles.whoDoesWhat }, { section: "settings", at: 16, group: (t) => t.admin.landing.groups.system, description: (t) => t.admin.landing.tiles.whoDoesWhat }],
  },
  {
    path: "/admin/website",
    activity: "website.content",
    // The page itself already admits a login holding only website.propose (page.tsx: requireAnyPermission) and shows it the settings draft form; the entry now says so too.
    anyOf: [{ activity: "website.propose" }],
    // Read opens the page: the photo card (website_photos) holds only that and the photo strip.
    level: "read",
    icon: Globe,
    label: (t) => t.nav.website,
    device: "any",
    menu: false,
    // The website is the Director's job, by day on her phone as Management (Lutan, 2026-10-08).
    section: "management",
    hub: { hub: "publicFace", at: 0 },
    tiles: [{ section: "management", at: 8, group: (t) => t.management.landing.groups.publicFace, description: (t) => t.admin.landing.tiles.website }],
  },
  {
    path: "/admin/shop",
    activity: "shop.manage",
    // Read opens the page (0285); every control on it asks edit.
    level: "read",
    icon: ShoppingBag,
    label: (t) => t.nav.shopLinks,
    device: "any",
    menu: false,
    section: "management",
    hub: { hub: "money", at: 14 },
    tiles: [{ section: "management", at: 19, group: (t) => t.management.landing.groups.money, description: (t) => t.management.landing.tiles.shopLinks }],
  },
  {
    path: "/admin/enclosures",
    replacedBy: "/facility-setup",
    activity: "facility.enclosures",
    icon: ENCLOSURE_ICONS.enclosure,
    label: (t) => t.nav.enclosures,
    device: "any",
    menu: false,
    hub: { hub: "place", at: 0 },
    tiles: [{ section: "settings", at: 0, group: (t) => t.admin.landing.groups.facility, description: (t) => t.admin.landing.tiles.enclosures, phoneNote: true }],
  },
  {
    path: "/admin/zones",
    replacedBy: "/facility-setup",
    activity: "facility.enclosures",
    icon: ENCLOSURE_ICONS.zone,
    label: (t) => t.nav.zones,
    device: "any",
    menu: false,
    hub: { hub: "place", at: 1 },
    tiles: [{ section: "settings", at: 1, group: (t) => t.admin.landing.groups.facility, description: (t) => t.admin.landing.tiles.zones, phoneNote: true }],
  },
  {
    path: "/admin/facility-map",
    replacedBy: "/facility-setup",
    activity: "facility.enclosures",
    icon: ENCLOSURE_ICONS.map,
    label: (t) => t.nav.facilityMap,
    device: "any",
    menu: false,
    hub: { hub: "place", at: 5 },
    tiles: [{ section: "settings", at: 2, group: (t) => t.admin.landing.groups.facility, description: (t) => t.admin.landing.tiles.facilityMap, phoneNote: true }],
  },
  {
    // Medical settings (#mrhub t6): the three medical type lists, with adding and editing, on one page. All three pages ask reference.types.
    path: "/admin/medical-settings",
    activity: "reference.types",
    icon: Stethoscope,
    label: (t) => t.nav.medicalSettings,
    device: "any",
    menu: false,
    newSince: "2026-12-30",
    hub: { hub: "residents", at: 2, sub: "medical" },
    tiles: [{ section: "settings", at: 3, group: (t) => t.admin.landing.groups.medical, description: (t) => t.medicalSettings.subtitle }],
  },
  {
    // Add one (#fmspl t5): the form that sat above the list. The create action asks reference.types, so the page does.
    path: "/admin/immunization-types/new",
    replacedBy: "/admin/medical-settings",
    activity: "reference.types",
    icon: SECTION_ICONS.immunizations,
    label: (t) => t.nav.immunizationTypesNew,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 2.5, sub: "medical" },
  },
  {
    path: "/admin/immunization-types",
    replacedBy: "/admin/medical-settings",
    activity: "reference.types",
    icon: SECTION_ICONS.immunizations,
    label: (t) => t.nav.immunizationTypes,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 2, sub: "medical" },
  },
  {
    // Add one (#fmspl t5): the form that sat above the list. The create action asks reference.types, so the page does.
    path: "/admin/procedure-types/new",
    replacedBy: "/admin/medical-settings",
    activity: "reference.types",
    icon: SECTION_ICONS.procedures,
    label: (t) => t.nav.procedureTypesNew,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 3.5, sub: "medical" },
  },
  {
    path: "/admin/procedure-types",
    replacedBy: "/admin/medical-settings",
    activity: "reference.types",
    icon: SECTION_ICONS.procedures,
    label: (t) => t.nav.procedureTypes,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 3, sub: "medical" },
  },
  {
    // Add one (#fmspl t5): the form that sat above the list. The create action asks reference.types, so the page does.
    path: "/admin/blood-test-types/new",
    replacedBy: "/admin/medical-settings",
    activity: "reference.types",
    icon: SECTION_ICONS["blood-tests"],
    label: (t) => t.nav.bloodTestTypesNew,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 4.5, sub: "medical" },
  },
  {
    path: "/admin/blood-test-types",
    replacedBy: "/admin/medical-settings",
    activity: "reference.types",
    icon: SECTION_ICONS["blood-tests"],
    label: (t) => t.nav.bloodTestTypes,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 4, sub: "medical" },
  },
  {
    // Add one (#fmspl t5): the form that sat above the list. The create action asks reference.types, so the page does.
    path: "/admin/medications/new",
    activity: "reference.types",
    icon: SECTION_ICONS.prescriptions,
    label: (t) => t.nav.medicationsNew,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 5.5, sub: "medical" },
  },
  {
    // Settings → Medications, the option-list half of the split of 2026-10-08. Admin only:
    // the page also asks the item's stock cell (canEditItemSettings), which Admin alone holds with this one.
    // (Settings → Diets was the same until 0340 gave it its own card.)
    path: "/admin/medications",
    replacedBy: "/medicines-food",
    activity: "reference.types",
    icon: SECTION_ICONS.prescriptions,
    label: (t) => t.nav.medications,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 5, sub: "medical" },
    tiles: [{ section: "settings", at: 6, group: (t) => t.admin.landing.groups.medical, description: (t) => t.admin.landing.tiles.medications, phoneNote: true }],
  },
  {
    path: "/admin/diets",
    // Its own card since 0340 (#d3cw7). It asked reference.types here and stock.diets on the page, together.
    activity: "diets.settings",
    icon: SECTION_ICONS.diet,
    label: (t) => t.nav.diets,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 6 },
    tiles: [{ section: "settings", at: 7, group: (t) => t.admin.landing.groups.medical, description: (t) => t.admin.landing.tiles.diets, phoneNote: true }],
  },
  {
    // Settings → Sign-in buttons (0456, #prvpk): its own card's activity, the one the save asks.
    path: "/admin/sign-in-buttons",
    activity: "shelter.sign_in_providers",
    icon: LogIn,
    label: (t) => t.nav.signInButtons,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 7 },
    tiles: [{ section: "settings", at: 17, group: (t) => t.admin.landing.groups.system, description: (t) => t.admin.landing.tiles.signInButtons }],
  },
  {
    // Settings → Correct an intake date (0302): moves the dates an intake stamped. Opens on its own card's activity.
    path: "/admin/intake-date",
    activity: "resident.correct_intake_date",
    icon: CalendarClock,
    label: (t) => t.nav.intakeDate,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 8 },
    tiles: [{ section: "settings", at: 8.4, group: (t) => t.admin.landing.groups.residents, description: (t) => t.admin.landing.tiles.intakeDate, phoneNote: true }],
  },
  {
    // Utility bills by month, read from the bill lines.
    path: "/bills/utilities",
    activity: "bills.all",
    icon: Receipt,
    label: (t) => t.nav.billsUtilityCosts,
    device: "any",
    menu: false,
    hub: { hub: "money", at: 9, sub: "bills" },
  },
  {
    // Veterinary care billed per animal over a date range (#orgcl t6). Read only; the bill_lines read asks bills.all.
    path: "/bills/vet-costs",
    activity: "bills.all",
    icon: Receipt,
    label: (t) => t.nav.billsVetCosts,
    device: "any",
    menu: false,
    hub: { hub: "money", at: 10, sub: "bills" },
  },
  {
    // What is waiting (#rvhub, 0585): every queue's count on one page. Asks hub.waiting, the activity of its own card, and nothing else.
    path: "/review",
    activity: "hub.waiting",
    icon: ClipboardCheck,
    label: (t) => t.review.title,
    device: "any",
    menu: true,
    section: "operations",
    sidebar: "tasks",
    tiles: [{ section: "operations", at: 10, group: (t) => t.operations.landing.groups.today, description: (t) => t.operations.landing.tiles.review }],
  },
  {
    // Documents uploaded and stored but not yet filed (#rvhub t5). document_uploads has no card of its own: its read policy asks the type's own
    // activity (0551), so the page opens for a login holding any of them and the database shows only the types its cards read.
    path: "/uploads/waiting",
    replacedBy: "/review",
    activity: "bills.all",
    anyOf: [
      { activity: "bills.record" },
      { activity: "stock.delivery" },
      { activity: "medical.blood_tests" },
      { activity: "medical.visits", level: "read" },
      { activity: "photos.resident_add" },
      { activity: "photos.shelter_add" },
    ],
    icon: FileText,
    label: (t) => t.uploadsWaiting.title,
    device: "any",
    menu: false,
    section: "operations",
    noHomeTile: true,
    hub: { hub: "residents", at: 6 },
  },
  {
    // The list of records saved without their file (#nodoc t45, t47). Opens for a login whose cards read any of the five marked
    // types; the page guards with requireRoute, so this list is the one list. Under Operations: it is daily follow-up work.
    path: "/awaiting-documents",
    replacedBy: "/review",
    activity: "bills.all",
    anyOf: [
      { activity: "medical.blood_tests", level: "read" },
      { activity: "resident.record", level: "read" },
    ],
    icon: FileText,
    label: (t) => t.awaitingDocs.title,
    device: "any",
    menu: false,
    section: "operations",
    noHomeTile: true,
    hub: { hub: "residents", at: 5 },
    tiles: [{ section: "operations", at: 11, group: (t) => t.operations.landing.groups.today, description: (t) => t.operations.landing.tiles.awaitingDocuments }],
  },
  {
    // The one bill screen (#bdsln): enter and list every bill, on the Bills activity.
    path: "/bills/list",
    activity: "bills.all",
    icon: Receipt,
    label: (t) => t.nav.billsScreen,
    device: "any",
    menu: false,
    hub: { hub: "money", at: 6, sub: "bills" },
  },
  {
    // Add a bill (#fmspl): the form that used to sit on top of /bills/list. saveBill asks bills.all, so the page does.
    path: "/bills/new",
    activity: "bills.all",
    icon: Receipt,
    label: (t) => t.nav.billsNew,
    device: "any",
    menu: false,
    hub: { hub: "money", at: 7, sub: "bills" },
  },
  {
    // Bills settings (0305): the places, accounts and kinds bills are filed under. Opens on its own card's activity, bills.sites.
    path: "/bills/settings",
    activity: "bills.sites",
    icon: Receipt,
    label: (t) => t.nav.billsSettings,
    device: "any",
    menu: false,
    hub: { hub: "money", at: 12, sub: "bills" },
  },
  {
    // Add many bills from a spreadsheet: opens for whoever may save a bill, the same test as canImportBills.
    path: "/bills/import",
    activity: "bills.all",
    icon: Receipt,
    label: (t) => t.nav.billsImport,
    device: "any",
    menu: false,
    hub: { hub: "money", at: 11, sub: "bills" },
  },
  {
    // #bulku: zones from a spreadsheet, the activity canImportSheet asks.
    path: "/admin/setup/import/zones",
    activity: "facility.enclosures",
    icon: FileText,
    label: (t) => t.admin.setup.import.sheetTitle.zones,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 10, sub: "setup" },
  },
  {
    // #bulku: enclosures from a spreadsheet, the activity canImportSheet asks.
    path: "/admin/setup/import/enclosures",
    activity: "facility.enclosures",
    icon: FileText,
    label: (t) => t.admin.setup.import.sheetTitle.enclosures,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 11, sub: "setup" },
  },
  {
    // #bulku: residents from a spreadsheet, the activity canImportSheet asks.
    path: "/admin/setup/import/residents",
    activity: "resident.register",
    icon: FileText,
    label: (t) => t.admin.setup.import.sheetTitle.residents,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 12, sub: "setup" },
  },
  {
    // #bulku: contacts from a spreadsheet, the activity canImportSheet asks.
    path: "/admin/setup/import/contacts",
    activity: "contacts.add",
    icon: FileText,
    label: (t) => t.admin.setup.import.sheetTitle.contacts,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 13, sub: "setup" },
  },
  {
    // #bulku: placements from a spreadsheet, the activity canImportSheet asks.
    path: "/admin/setup/import/placements",
    activity: "placement.move",
    alsoActivity: "placement.rehome",
    icon: FileText,
    label: (t) => t.admin.setup.import.sheetTitle.placements,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 14, sub: "setup" },
  },
  {
    // Settings → Origins (0609, #ostry): the list and each origin's own page below it. Card edit_origins.
    path: "/admin/origins",
    activity: "reference.origins",
    level: "read",
    icon: BookHeart,
    label: (t) => t.nav.origins,
    device: "any",
    menu: false,
    hub: { hub: "residents", at: 19 },
    tiles: [{ section: "settings", at: 8.6, group: (t) => t.admin.landing.groups.residents, description: (t) => t.admin.landing.tiles.origins, phoneNote: true }],
  },
  {
    // Add one (#fmspl t5): the form that sat above the list. The create action asks reference.types, so the page does.
    path: "/admin/units/new",
    activity: "reference.types",
    icon: Ruler,
    label: (t) => t.nav.unitsNew,
    device: "any",
    menu: false,
    hub: { hub: "place", at: 9.5 },
  },
  {
    // Settings → Units (0252): the units of measure ingredients and medicines are counted in.
    path: "/admin/units",
    replacedBy: "/stock-buying",
    activity: "reference.types",
    icon: Ruler,
    label: (t) => t.nav.units,
    device: "any",
    menu: false,
    hub: { hub: "place", at: 9 },
    tiles: [{ section: "settings", at: 8, group: (t) => t.admin.landing.groups.medical, description: (t) => t.admin.landing.tiles.units, phoneNote: true }],
  },
  {
    // Set up your shelter (#stadm, Lutan 2026-12-23: "limited to Admin"). It had no entry and opened for any Settings login. The steps it lists
    // keep their own pages' rules; the import pages under it (/admin/setup/import/*) are separate entries with their own cards.
    path: "/admin/setup",
    adminOnly: true,
    icon: Activity,
    label: (t) => t.admin.setup.title,
    device: "any",
    menu: false,
  },
  {
    path: "/admin/status",
    adminOnly: true,
    icon: Activity,
    label: (t) => t.nav.systemStatus,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 15 },
    tiles: [{ section: "settings", at: 11, group: (t) => t.admin.landing.groups.system, description: (t) => t.admin.landing.tiles.systemStatus }],
  },
  {
    path: "/admin/held-files",
    replacedBy: ["/admin/status", "/review"],
    adminOnly: true,
    icon: FolderClock,
    label: (t) => t.nav.heldFiles,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 16 },
    tiles: [{ section: "settings", at: 13, group: (t) => t.admin.landing.groups.system, description: (t) => t.admin.landing.tiles.heldFiles }],
  },
  {
    path: "/admin/google-connection",
    replacedBy: "/admin/status",
    adminOnly: true,
    icon: Plug,
    label: (t) => t.nav.googleConnection,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 17 },
    tiles: [{ section: "settings", at: 14, group: (t) => t.admin.landing.groups.system, description: (t) => t.admin.landing.tiles.googleConnection }],
  },
  {
    path: "/admin/stocktaking",
    replacedBy: "/stock-buying",
    adminOnly: true,
    icon: ClipboardCheck,
    label: (t) => t.nav.stocktaking,
    device: "any",
    menu: false,
    hub: { hub: "place", at: 29 },
    tiles: [{ section: "settings", at: 10, group: (t) => t.admin.landing.groups.system, description: (t) => t.admin.landing.tiles.stocktaking}],
  },
  {
    path: "/admin/recent-changes",
    adminOnly: true,
    icon: History,
    label: (t) => t.nav.recentChanges,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 32 },
    tiles: [{ section: "settings", at: 12, group: (t) => t.admin.landing.groups.system, description: (t) => t.admin.landing.tiles.recentChanges}],
  },
  {
    path: "/admin/security",
    adminOnly: true,
    sidebar: "footer",
    icon: NAV_ICONS.security,
    label: (t) => t.nav.security,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 33 },
    tiles: [{ section: "settings", at: 15, group: (t) => t.admin.landing.groups.system, description: (t) => t.admin.landing.tiles.security}],
  },
  {
    path: "/admin/assistant",
    replacedBy: "/admin/status",
    adminOnly: true,
    icon: ScrollText,
    label: (t) => t.nav.assistantLog,
    device: "any",
    menu: false,
    hub: { hub: "shelter", at: 38 },
    tiles: [{ section: "settings", at: 18, group: (t) => t.admin.landing.groups.system, description: (t) => t.admin.landing.tiles.assistantLog}],
  },
];

/** Whether `perms` opens this entry. */
export function canOpen(perms: Permissions | null | undefined, route: RouteEntry): boolean {
  if (route.adminOnly || !route.activity) return !!perms?.isAdmin;
  if (route.requiresAlso && !route.requiresAlso.every((any) => any.some((a) => can(perms, a as LevelKey, "read")))) return false;
  if (route.alsoActivity && can(perms, route.alsoActivity as LevelKey)) return true;
  if (route.anyOf?.some((o) => can(perms, o.activity as LevelKey, o.level))) return true;
  return can(perms, route.activity as LevelKey, route.level);
}

/**
 * Whether What is waiting stands in for this page's tile (#onelk t2): the page names /review in replacedBy and this login opens
 * /review (the card holding hub.waiting). Layout only. The section landings and their group tiles ask this; the hubs ask replacedBy.
 */
export function replacedByWaiting(perms: Permissions | null | undefined, path: string): boolean {
  const review = routeFor("/review");
  return !!review && canOpen(perms, review) && [routeFor(path)?.replacedBy ?? []].flat().includes("/review");
}

/** The entries this person may open, in registry order; the caller groups and sorts. */
export function routesFor(perms: Permissions | null | undefined): readonly RouteEntry[] {
  return ROUTES.filter((r) => canOpen(perms, r));
}

/** The landing that lists this entry: its own `section`, else the one its URL is under. */
export function sectionOf(route: RouteEntry): Section | undefined {
  if (route.section) return route.section;
  if (route.path.startsWith("/operations/")) return "operations";
  if (route.path.startsWith("/management/")) return "management";
  if (route.path.startsWith("/admin/")) return "settings";
  return undefined;
}

/** Whether `perms` opens at least one page in the section: what its landing and its menu entry ask. */
export function opensAnyIn(perms: Permissions | null | undefined, section: Section): boolean {
  return ROUTES.some((r) => sectionOf(r) === section && canOpen(perms, r));
}

/** The entry for a path (exact), or undefined. */
export function routeFor(path: string): RouteEntry | undefined {
  return ROUTES.find((r) => r.path === path);
}

/**
 * Whether the menu draws the section's entry: two or more pages, or one that no home tile carries (noHomeTile), where the entry is
 * the only way to it.
 */
export function offersSection(perms: Permissions | null | undefined, section: Section): boolean {
  return pagesIn(perms, section) > 1 || ROUTES.some((r) => r.noHomeTile && sectionOf(r) === section && canOpen(perms, r));
}

/**
 * How many pages of the section this person opens. The menu's section entry is drawn only when it leads somewhere the Home tile does not:
 * a section that would list one page is that page's own tile again (Card review 1, 2026-10-26, do_stocktaking: "hide the Operations menu entry").
 */
export function pagesIn(perms: Permissions | null | undefined, section: Section): number {
  return ROUTES.filter((r) => sectionOf(r) === section && canOpen(perms, r)).length;
}
