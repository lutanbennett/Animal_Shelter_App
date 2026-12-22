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

import { Inbox, Activity, CalendarClock, LogIn, Scissors, BadgeCheck, Camera, Film, Laugh, ClipboardCheck, HandHeart, PartyPopper, Coins, Globe, Grid3x3, HandCoins, ImagePlus, HeartHandshake, History, LayoutDashboard, Languages, Pill, Receipt, Scale, FileText, ShieldCheck, ShoppingBag, ShoppingCart, Truck, Utensils, type LucideIcon } from "lucide-react";
import { CONTACT_ICONS, ENCLOSURE_ICONS, NAV_ICONS, SECTION_ICONS, CLINIC_ICONS } from "@/components/hub-icons";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { can, type Permissions } from "./can";
import type { ActivityKey, Level, LevelKey } from "./catalogue";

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
   * No card carries a home tile for this page, so the section's menu entry is its only way in even when it is the section's one
   * page (see offersSection). /awaiting-documents (#nodoc t47).
   */
  noHomeTile?: true;
};

/** The three sections with a landing page of tiles (Lutan, 2026-10-08). */
export type Section = "operations" | "management" | "settings";

export const ROUTES: readonly RouteEntry[] = [
  {
    path: "/appointments",
    activity: "medical.visits",
    level: "read",
    icon: NAV_ICONS.appointments,
    label: (t) => t.nav.appointments,
    device: "any",
    menu: false,
  },
  {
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
  },
  {
    path: "/stocktake",
    activity: "stock.count",
    icon: ClipboardCheck,
    label: (t) => t.nav.stocktake,
    device: "any",
    menu: true,
    section: "operations",
  },
  {
    path: "/deliveries",
    activity: "stock.delivery",
    icon: Truck,
    label: (t) => t.deliveries.title,
    device: "any",
    menu: true,
    section: "operations",
  },
  {
    path: "/management/purchasing",
    activity: "stock.purchasing",
    icon: ShoppingCart,
    label: (t) => t.management.purchasing.title,
    // Steps on a phone, the table from md up: one page, two layouts (§13).
    device: "any",
    menu: false,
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
  },
  {
    path: "/contacts",
    activity: "contacts.browse",
    icon: NAV_ICONS.contacts,
    label: (t) => t.nav.contacts,
    device: "any",
    menu: true,
    section: "operations",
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
  },
  {
    path: "/management/dashboard",
    activity: "reports.dashboard",
    icon: LayoutDashboard,
    label: (t) => t.nav.dashboard,
    device: "any",
    menu: false,
  },
  {
    path: "/management/contacts",
    activity: "contacts.directory",
    icon: CONTACT_ICONS.contact,
    label: (t) => t.nav.contacts,
    device: "any",
    menu: false,
  },
  {
    // The suppliers list (0338): the businesses the shelter buys from, kept apart from Contacts, which holds only people.
    path: "/management/suppliers",
    activity: "suppliers.directory",
    icon: Truck,
    label: (t) => t.nav.suppliers,
    device: "any",
    menu: false,
  },
  {
    // Remembered names (#lrnnm t5): what supplier_payees holds. Read opens it; Delete on it asks edit.
    path: "/management/suppliers/remembered-names",
    activity: "suppliers.directory",
    level: "read",
    icon: Truck,
    label: (t) => t.management.suppliers.remembered.title,
    device: "any",
    menu: false,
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
  },
  {
    path: "/management/shelter-friends",
    activity: "friends.manage",
    icon: HeartHandshake,
    label: (t) => t.nav.shelterFriends,
    device: "any",
    menu: false,
  },
  {
    // The Director issues receipts from her phone as well as her PC at home (backlog, 2026-10-07).
    path: "/management/donations",
    activity: "donation.receipt",
    icon: HandCoins,
    label: (t) => t.nav.donations,
    device: "any",
    menu: false,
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
  },
  {
    // Sponsorship drives for sick residents (0210). Admin holds the activity; delegable in Settings.
    path: "/management/campaigns",
    activity: "appeal.run",
    icon: HandHeart,
    label: (t) => t.nav.appeals,
    device: "any",
    menu: true,
  },
  {
    // Fundraising events (0312, 0314): a date, a place and a gallery. Opens for the run_fundraising_events card.
    path: "/management/events",
    activity: "events.run",
    icon: PartyPopper,
    label: (t) => t.nav.events,
    device: "any",
    menu: false,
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
  },
  {
    path: "/management/clinics",
    activity: "clinics.list",
    icon: CLINIC_ICONS.clinic,
    label: (t) => t.nav.vets,
    device: "any",
    menu: false,
  },
  {
    path: "/operations/medication-list",
    activity: "medical.prescriptions",
    level: "read",
    icon: Pill,
    label: (t) => t.nav.medicationList,
    device: "any",
    menu: false,
  },
  {
    path: "/operations/feeding-list",
    activity: "medical.diet",
    level: "read",
    icon: Utensils,
    label: (t) => t.nav.feedingList,
    device: "any",
    menu: false,
  },
  {
    // The medical@ queue (0547, #mdocs). Card medical_triage.
    path: "/medical/triage",
    activity: "medical.triage",
    icon: Inbox,
    label: (t) => t.appHome.cards.medicalTriage,
    device: "any",
    menu: false,
  },
  {
    // What people are owed for bills they paid (0553, #stexp). Card repay_people.
    path: "/bills/owed",
    activity: "bills.reimburse",
    icon: Receipt,
    label: (t) => t.appHome.cards.repayPeople,
    device: "any",
    menu: false,
  },
  {
    path: "/medical/weight",
    activity: "medical.weight",
    icon: Scale,
    label: (t) => t.appHome.jobs.recordWeight,
    device: "any",
    menu: false,
  },
  {
    path: "/medical/photos",
    activity: "photos.medical_add",
    icon: Camera,
    label: (t) => t.appHome.jobs.addMedicalPhotos,
    device: "any",
    menu: false,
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
  },
  {
    // News a visitor sent through the anonymous form on the public adoption pages (#adupd, 0482): read it, choose the
    // animal it is about, decide whether it goes on the website. Asks resident.adoption_news, the activity the
    // adoption-update save itself asks, so the inbox cannot offer a press the record would refuse.
    path: "/website-updates",
    activity: "resident.adoption_news",
    level: "read",
    jobLevel: "edit",
    icon: Globe,
    label: (t) => t.websiteUpdate.inbox.title,
    device: "any",
    menu: false,
    section: "operations",
  },
  {
    // Photos filed by a login that may not publish wait here for one that may (0217); approving is the activity the database checks.
    path: "/photos/approve",
    activity: "photos.approve",
    icon: BadgeCheck,
    label: (t) => t.photoApproval.title,
    device: "any",
    menu: false,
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
  },
  {
    // Reports of animals from the public form (0372). Asks animal_report.manage; its card is review_animal_reports.
    path: "/management/animal-reports",
    activity: "animal_report.manage",
    level: "read",
    icon: HandHeart,
    label: (t) => t.nav.animalReports,
    device: "any",
    menu: false,
    section: "management",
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
  },
  {
    // Public text waiting for a reader (0345): the approve_text card. Asks text.approve, the activity the database checks.
    path: "/text/approve",
    activity: "text.approve",
    icon: BadgeCheck,
    label: (t) => t.textApproval.title,
    device: "any",
    menu: false,
    section: "management",
  },
  {
    path: "/medical/diets",
    activity: "medical.diet",
    level: "read",
    icon: Utensils,
    label: (t) => t.appHome.jobs.feedSpecialDiets,
    device: "any",
    menu: false,
  },
  {
    path: "/management/medications",
    activity: "stock.medications",
    // Read opens the page (0280): the forecast card holds only that. Every control on it asks edit.
    level: "read",
    icon: SECTION_ICONS.prescriptions,
    label: (t) => t.nav.medicationStock,
    device: "any",
    menu: false,
  },
  {
    path: "/management/diets",
    activity: "stock.diets",
    // Read opens the page (0280): the forecast card holds only that. Every control on it asks edit.
    level: "read",
    icon: SECTION_ICONS.diet,
    label: (t) => t.nav.dietStock,
    device: "any",
    menu: false,
  },
  {
    path: "/management/recurring-jobs",
    activity: "recurring.manage",
    icon: NAV_ICONS.recurringJobs,
    label: (t) => t.nav.recurringJobs,
    device: "any",
    menu: false,
  },
  {
    path: "/management/stock-usage",
    activity: "stock.usage",
    icon: Scale,
    label: (t) => t.nav.stockUsage,
    device: "any",
    menu: false,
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
  },
  {
    path: "/management/health-schedule",
    activity: "reports.health_schedule",
    level: "read",
    icon: CalendarClock,
    label: (t) => t.nav.healthSchedule,
    device: "any",
    menu: false,
  },
  {
    path: "/management/files",
    activity: "files.browse",
    level: "read",
    icon: FileText,
    label: (t) => t.nav.files,
    device: "any",
    menu: false,
  },
  {
    // What the nightly check found dead in Drive (0555, #dlnkc). Card drive_links.
    path: "/management/drive-links",
    activity: "files.dead_links",
    level: "read",
    icon: FileText,
    label: (t) => t.appHome.cards.driveLinks,
    device: "any",
    menu: false,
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
  },
  {
    path: "/admin/enclosures",
    activity: "facility.enclosures",
    icon: ENCLOSURE_ICONS.enclosure,
    label: (t) => t.nav.enclosures,
    device: "any",
    menu: false,
  },
  {
    path: "/admin/zones",
    activity: "facility.enclosures",
    icon: ENCLOSURE_ICONS.zone,
    label: (t) => t.nav.zones,
    device: "any",
    menu: false,
  },
  {
    path: "/admin/facility-map",
    activity: "facility.enclosures",
    icon: ENCLOSURE_ICONS.map,
    label: (t) => t.nav.facilityMap,
    device: "any",
    menu: false,
  },
  {
    path: "/admin/immunization-types",
    activity: "reference.types",
    icon: SECTION_ICONS.immunizations,
    label: (t) => t.nav.immunizationTypes,
    device: "any",
    menu: false,
  },
  {
    path: "/admin/procedure-types",
    activity: "reference.types",
    icon: SECTION_ICONS.procedures,
    label: (t) => t.nav.procedureTypes,
    device: "any",
    menu: false,
  },
  {
    path: "/admin/blood-test-types",
    activity: "reference.types",
    icon: SECTION_ICONS["blood-tests"],
    label: (t) => t.nav.bloodTestTypes,
    device: "any",
    menu: false,
  },
  {
    // Settings → Medications, the option-list half of the split of 2026-10-08. Admin only:
    // the page also asks the item's stock cell (canEditItemSettings), which Admin alone holds with this one.
    // (Settings → Diets was the same until 0340 gave it its own card.)
    path: "/admin/medications",
    activity: "reference.types",
    icon: SECTION_ICONS.prescriptions,
    label: (t) => t.nav.medications,
    device: "any",
    menu: false,
  },
  {
    path: "/admin/diets",
    // Its own card since 0340 (#d3cw7). It asked reference.types here and stock.diets on the page, together.
    activity: "diets.settings",
    icon: SECTION_ICONS.diet,
    label: (t) => t.nav.diets,
    device: "any",
    menu: false,
  },
  {
    // Settings → Sign-in buttons (0456, #prvpk): its own card's activity, the one the save asks.
    path: "/admin/sign-in-buttons",
    activity: "shelter.sign_in_providers",
    icon: LogIn,
    label: (t) => t.nav.signInButtons,
    device: "any",
    menu: false,
  },
  {
    // Settings → Correct an intake date (0302): moves the dates an intake stamped. Opens on its own card's activity.
    path: "/admin/intake-date",
    activity: "resident.correct_intake_date",
    icon: CalendarClock,
    label: (t) => t.nav.intakeDate,
    device: "any",
    menu: false,
  },
  {
    // Utility bills by month, read from the bill lines.
    path: "/bills/utilities",
    activity: "bills.all",
    icon: Receipt,
    label: (t) => t.nav.billsUtilityCosts,
    device: "any",
    menu: false,
  },
  {
    // Veterinary care billed per animal over a date range (#orgcl t6). Read only; the bill_lines read asks bills.all.
    path: "/bills/vet-costs",
    activity: "bills.all",
    icon: Receipt,
    label: (t) => t.nav.billsVetCosts,
    device: "any",
    menu: false,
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
  },
  {
    // Documents uploaded and stored but not yet filed (#rvhub t5). document_uploads has no card of its own: its read policy asks the type's own
    // activity (0551), so the page opens for a login holding any of them and the database shows only the types its cards read.
    path: "/uploads/waiting",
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
  },
  {
    // The list of records saved without their file (#nodoc t45, t47). Opens for a login whose cards read any of the six marked
    // types; the page guards with requireRoute, so this list is the one list. Under Operations: it is daily follow-up work.
    path: "/awaiting-documents",
    activity: "bills.all",
    anyOf: [
      { activity: "medical.blood_tests", level: "read" },
      { activity: "medical.visits", level: "read" },
      { activity: "resident.record", level: "read" },
    ],
    icon: FileText,
    label: (t) => t.awaitingDocs.title,
    device: "any",
    menu: false,
    section: "operations",
    noHomeTile: true,
  },
  {
    // The one bill screen (#bdsln): enter and list every bill, on the Bills activity.
    path: "/bills/list",
    activity: "bills.all",
    icon: Receipt,
    label: (t) => t.nav.billsScreen,
    device: "any",
    menu: false,
  },
  {
    // Add a bill (#fmspl): the form that used to sit on top of /bills/list. saveBill asks bills.all, so the page does.
    path: "/bills/new",
    activity: "bills.all",
    icon: Receipt,
    label: (t) => t.nav.billsNew,
    device: "any",
    menu: false,
  },
  {
    // Bills settings (0305): the places, accounts and kinds bills are filed under. Opens on its own card's activity, bills.sites.
    path: "/bills/settings",
    activity: "bills.sites",
    icon: Receipt,
    label: (t) => t.nav.billsSettings,
    device: "any",
    menu: false,
  },
  {
    // Add many bills from a spreadsheet: opens for whoever may save a bill, the same test as canImportBills.
    path: "/bills/import",
    activity: "bills.all",
    icon: Receipt,
    label: (t) => t.nav.billsImport,
    device: "any",
    menu: false,
  },
  {
    // #bulku: zones from a spreadsheet, the activity canImportSheet asks.
    path: "/admin/setup/import/zones",
    activity: "facility.enclosures",
    icon: FileText,
    label: (t) => t.admin.setup.import.sheetTitle.zones,
    device: "any",
    menu: false,
  },
  {
    // #bulku: enclosures from a spreadsheet, the activity canImportSheet asks.
    path: "/admin/setup/import/enclosures",
    activity: "facility.enclosures",
    icon: FileText,
    label: (t) => t.admin.setup.import.sheetTitle.enclosures,
    device: "any",
    menu: false,
  },
  {
    // #bulku: residents from a spreadsheet, the activity canImportSheet asks.
    path: "/admin/setup/import/residents",
    activity: "resident.register",
    icon: FileText,
    label: (t) => t.admin.setup.import.sheetTitle.residents,
    device: "any",
    menu: false,
  },
  {
    // #bulku: contacts from a spreadsheet, the activity canImportSheet asks.
    path: "/admin/setup/import/contacts",
    activity: "contacts.add",
    icon: FileText,
    label: (t) => t.admin.setup.import.sheetTitle.contacts,
    device: "any",
    menu: false,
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
  },
  {
    // Settings → Units (0252): the units of measure ingredients and medicines are counted in.
    path: "/admin/units",
    activity: "reference.types",
    icon: SECTION_ICONS.diet,
    label: (t) => t.nav.units,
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
  },
  {
    path: "/admin/held-files",
    adminOnly: true,
    icon: Activity,
    label: (t) => t.nav.heldFiles,
    device: "any",
    menu: false,
  },
  {
    path: "/admin/google-connection",
    adminOnly: true,
    icon: Activity,
    label: (t) => t.nav.googleConnection,
    device: "any",
    menu: false,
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
