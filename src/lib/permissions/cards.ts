/**
 * Cards: the unit the Director assigns to a role (docs/decisions/2026-10-13-cards-are-what-a-role-is-given.md).
 * A card is a name, the page it opens, and a bundle of activities at a level. A role is given cards, and
 * its `role_permissions` rows are exactly the union of those cards' grants (0261 dropped `role_extras`: a role is the set of
 * cards it holds, and nothing else gives it an activity). `role_permissions` stays the table the database checks, so has_permission(), every policy and can()
 * are untouched.
 *
 * Definitions live here, in code, because knowing that Purchasing also needs the last count takes reading
 * the code (the 2026-10-04 ruling: the bundles are written by a session). WHICH cards a role has is data
 * (role_cards, 0194).
 *
 * ADDING CARD TWENTY-SEVEN is one entry in NEW_CARDS below, its key in NewCardKey, its title in NEW_CARD_LABEL
 * and in appHome.cards in both dictionaries. Nothing else lists the cards: the eight jobs are cards by being
 * in JOBS, and the database holds no copy of a bundle (set_role_cards() is handed the bundle this file
 * computes). check-card-grants.mjs fails if what the database holds for a role ever differs from what this
 * file says its cards give.
 *
 * Pure and client-safe.
 */
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import type { ActivityKey, Level } from "./catalogue";
import { JOBS, type BundleEntry, type JobKey } from "./jobs";

export type NewCardKey =
  | "view_residents"
  | "residents"
  | "view_medical"
  | "medical_records"
  | "book_clinic_visits"
  | "view_contacts"
  | "contacts"
  | "publish_shelter_friends"
  | "recurring_jobs"
  | "dashboard"
  | "donations_receipts"
  | "bills"
  | "website"
  | "website_photos"
  | "manage_shop_page"
  | "outreach_notes"
  | "assistant"
  | "enclosures"
  | "add_photos"
  | "approve_photos"
  | "run_appeals"
  | "meme_library"
  | "meme_add"
  | "meme_view"
  | "reel_library"
  | "reel_add"
  | "reel_view"
  | "my_tasks"
  | "who_does_what"
  | "translations"
  | "propose_translations"
  | "view_translations"
  | "approve_product_translations"
  | "food_forecast"
  | "medicine_forecast"
  | "view_cashflow"
  | "record_vet_care"
  | "record_microchip"
  | "adoption_news"
  | "correct_intake_date"
  | "bill_sites"
  | "run_fundraising_events"
  | "propose_website"
  | "approve_website"
  | "view_expenses"
  | "view_health_schedule"
  | "print_signage"
  | "correct_bills"
  | "close_deposits"
  | "drive_links"
  | "edit_origins"
  | "share_explorer_views"
  | "tax_pack"
  | "record_bill"
  | "review_hub"
  | "medical_triage"
  | "unplaced_documents"
  | "repay_people"
  | "browse_files"
  | "project_folders"
  | "suppliers"
  | "diet_settings"
  | "approve_text"
  | "foundation_papers"
  | "foundation_id_copies"
  | "view_foundation_papers"
  | "run_merch_shop"
  | "review_animal_reports"
  | "sign_in_settings"
  | "withdraw_death"
  | "publish_resident_photos"
  | "add_project_photos"
  | "publish_projects"
  | "correct_stock"
  | "edit_reference_types"
  | "show_medical_photos"
  | "visiting_vet";

export type CardKey = JobKey | NewCardKey;

export type Card = {
  key: CardKey;
  label: (t: Dictionary) => string;
  /** Cards this one includes: giving it gives everything they give (levels flow down). */
  includes: readonly CardKey[];
  /** This card's own activities, at the level it needs; what an included card gives is not repeated. */
  bundle: readonly BundleEntry[];
  /** The page the card's tile opens: a route in the registry. */
  opens: string;
  /**
   * Cards that SOME OTHER role must hold before any role may be given this one (0221 enforces it in set_role_cards()).
   * Each name is satisfied by the cards in CARD_SATISFIED_BY, not only by itself.
   */
  requiresCardSomewhere?: readonly CardKey[];
};

type NewCard = Omit<Card, "key" | "label">;

const NEW_CARDS: Record<NewCardKey, NewCard> = {
  // #tapcd (0501): printing the signs on the fences is one person's job, so one card covers the enclosure QR codes and the resident
  // playing cards. It is bigger than Enclosures on purpose: a playing card prints the animal's record, so its printer reads it.
  print_signage: {
    includes: [],
    bundle: [
      { activity: "facility.signage_print", level: "read" },
      { activity: "facility.enclosures", level: "read" },
      { activity: "resident.record", level: "read" },
    ],
    opens: "/enclosures/playing-cards",
  },
  // Who and where, read only: the floor every role that opens the app can already have (0134).
  // Card review 1 (2026-10-26, 0265): the whole non-medical record (medical records are in their own tables) and the enclosure read, so the
  // Enclosure column fills. The "who and where only" narrowing was rejected for this card; the four job cards hold resident.who_and_where.
  view_residents: {
    includes: [],
    bundle: [
      { activity: "resident.record", level: "read" },
      { activity: "facility.enclosures", level: "read" },
    ],
    opens: "/residents",
  },
  // Lutan, 2026-10-13: the full record, edit, move, photos and intake. Photo upload follows the edit card.
  // Card review 1 (2026-10-26, 0265): new photos go through approval
  // (photos.shelter_add) instead of straight to the website (photos.resident_publish); the Foster carer list reads contacts' names only
  // (contacts.directory at read); the enclosure lookup its forms need comes from view_residents.
  residents: {
    includes: ["view_residents"],
    bundle: [
      { activity: "resident.record", level: "edit" },
      { activity: "resident.register" },
      { activity: "resident.microchip" },
      { activity: "resident.adoption_news", level: "edit" },
      { activity: "placement.move" },
      { activity: "placement.rehome" },
      // placement.death_withdraw is NOT here: Management does not hold it, so the card would have handed it a power
      // on the day cards land (found by the 0194 seed check). It is given only by a card that carries it, since 0261 removed extras.
      { activity: "photos.resident_add" },
      { activity: "photos.resident_manage" },
      { activity: "photos.shelter_add" },
      { activity: "contacts.directory", level: "read" },
    ],
    opens: "/residents",
  },
  // Card review 2 (2026-10-26, 0268): reading medical history is its own card (view_medical); this one, shown as "Manage medical", adds
  // writing it and booking visits. Staff held Medical records alone, so staff keeps every cell and gains visit.book and the clinic list.
  view_medical: {
    includes: ["view_residents"],
    bundle: [
      { activity: "medical.visits", level: "read" },
      { activity: "medical.procedures", level: "read" },
      { activity: "medical.blood_tests", level: "read" },
      { activity: "medical.prescriptions", level: "read" },
      { activity: "medical.immunizations", level: "read" },
      { activity: "medical.weight", level: "read" },
      { activity: "medical.diet", level: "read" },
      { activity: "clinics.list", level: "read" },
      { activity: "photos.resident_medical", level: "read" }, // the Medical photo folder (0276)
    ],
    opens: "/residents",
  },
  medical_records: {
    includes: ["view_medical"],
    bundle: [
      { activity: "medical.visits", level: "edit" },
      { activity: "medical.procedures", level: "edit" },
      { activity: "medical.blood_tests", level: "edit" },
      { activity: "medical.prescriptions", level: "edit" },
      { activity: "medical.immunizations", level: "edit" },
      { activity: "medical.weight", level: "edit" },
      { activity: "medical.diet", level: "edit" },
      { activity: "medical.archive" },
      { activity: "visit.book" },
      // 0269: Send to hospital is a medical action, visible only through this card (Lutan, 2026-10-26).
      { activity: "placement.hospital" },
      // 0282: recording a death folds into this card (Lutan, 2026-10-29: "B, fold it into the medical card"); record_death is retired.
      { activity: "placement.death" },
      // 0276/0278: the Medical photo folder is read through photos.resident_medical and filed into through photos.medical_add.
      { activity: "photos.resident_medical", level: "read" },
      { activity: "photos.medical_add" },
    ],
    opens: "/residents",
  },
  // Card review 2 (0268): the clinic list and the resident's medical history at READ come through View medical; it edits and cancels the
  // visits it books (medical.visits at edit; clinic_visits has no delete policy, so it cannot delete one).
  book_clinic_visits: {
    includes: ["view_medical"],
    bundle: [{ activity: "visit.book" }, { activity: "medical.visits", level: "edit" }],
    // One card, one page. It used to open /appointments for a clinic login and /upcoming-visits for everyone else, chosen by
    // the role's clinical column; a card now opens the same page for every role that holds it (docs/decisions/2026-10-25-remove-hard-coded-security.md).
    opens: "/upcoming-visits",
  },
  // Card review 2 (0268): looking people up is View contacts; this card, shown as "Manage contacts", edits them. Publishing Shelter Friends to the
  // public website is its own card. Management held Contacts alone and was given Publish Shelter Friends by the migration.
  view_contacts: {
    includes: [],
    bundle: [
      { activity: "contacts.browse" },
      { activity: "contacts.directory", level: "read" },
      { activity: "clinics.list", level: "read" },
      { activity: "friends.view" },
    ],
    // The look-up list, not the management list: that one asks contacts.directory at edit, which this card does not hold.
    opens: "/contacts",
  },
  publish_shelter_friends: {
    includes: ["view_contacts"],
    bundle: [{ activity: "friends.manage" }],
    opens: "/management/shelter-friends",
  },
  contacts: {
    includes: ["view_contacts"],
    bundle: [
      { activity: "contacts.directory", level: "edit" },
      { activity: "contacts.add" },
      { activity: "clinics.list", level: "edit" },
      { activity: "clinics.doctors" },
    ],
    opens: "/management/contacts",
  },
  // 0338 (2026-11-08, #xkfsv): suppliers are their own records and Contacts holds only people. This card is exactly suppliers.directory at
  // edit: the supplier list, a supplier's page, add, change, archive and restore. Not friends.manage (making a supplier a Shelter Friend is
  // Publish Shelter Friends) and not stock.delivery (recording a delivery that names one). Edit implies read, so the screen opens.
  suppliers: { includes: [], bundle: [{ activity: "suppliers.directory", level: "edit" }], opens: "/management/suppliers" },
  // 0340 (2026-11-09, #d3cw7): Settings → Diets on one card, Lutan 2026-11-08. Exactly diets.settings: the recipe book, the ingredients,
  // their ways of measuring, add, change and delete. Not stock.diets (cost, counts and the forecast are /management/diets, the food
  // forecast card) and not reference.types (the other setup lists). Before this the page needed those two cells together.
  diet_settings: { includes: [], bundle: [{ activity: "diets.settings" }], opens: "/admin/diets" },
  // 0345 (2026-11-09, #7aev4 app half): read the public text of a resident, an adoption update, an appeal, an event, a project folder or a
  // sterilisation drive that is waiting, and say whether the website may show it. Exactly text.approve. It is about APPROVING, not editing: the
  // point of the review is a second person reading what the public will read, so it grants no right to edit any of those records.
  // Given to no role: Lutan assigns it in Who does what.
  approve_text: { includes: [], bundle: [{ activity: "text.approve" }], opens: "/text/approve" },
  // 0362 (2026-11-12, #98se8): the foundation's own papers, filed and read. Exactly foundation.papers at edit (read, file, remove). It does NOT reach the
  // board members' ID copies: those are their own activity and their own card, a much narrower audience. Given to no role.
  foundation_papers: { includes: [], bundle: [{ activity: "foundation.papers", level: "edit" }], opens: "/management/foundation-papers" },
  foundation_id_copies: { includes: [], bundle: [{ activity: "foundation.id_copies", level: "edit" }], opens: "/management/foundation-papers/board-ids" },
  // 0368 (#t1zyc B): the same papers at READ only, for an outside accountant. Never the ID copies: those stay their own, narrower card.
  view_foundation_papers: { includes: [], bundle: [{ activity: "foundation.papers", level: "read" }], opens: "/management/foundation-papers" },
  // 0369 (#cjxq0): the staff side of the merchandise shop: catalogue, orders, marking paid, tracking, supplier delivery method. Exactly merch.manage at edit.
  // Given to no role. Not manage_shop_page, which is the affiliate-links page.
  run_merch_shop: { includes: [], bundle: [{ activity: "merch.manage", level: "edit" }], opens: "/management/merch-shop" },
  // 0372 (#z1qn7): the staff side of the public report-an-animal form: see what has come in and mark it handled. Exactly animal_report.manage at edit.
  review_animal_reports: { includes: [], bundle: [{ activity: "animal_report.manage", level: "edit" }], opens: "/management/animal-reports" },
  // 0456 (#prvpk app half): choose which sign-in buttons this shelter's login page draws. Exactly shelter.sign_in_providers. It changes what
  // is SHOWN, never what is refused, and nothing reads the choice or a login's provider to grant anything. Given to no role.
  sign_in_settings: { includes: [], bundle: [{ activity: "shelter.sign_in_providers" }], opens: "/admin/sign-in-buttons" },
  // 0473 (#rlcrd, Lutan 2026-12-03 "Create the cards"): seven activities no card granted, each ruled Admin-only before. One card each,
  // holding the activity and the access its page needs to be reached, so the tile draws and the action runs. Given to no role.
  withdraw_death: { includes: ["view_residents"], bundle: [{ activity: "placement.death_withdraw" }], opens: "/residents" },
  publish_resident_photos: { includes: [], bundle: [{ activity: "photos.shelter_add" }, { activity: "photos.resident_publish" }, { activity: "resident.who_and_where", level: "read" }], opens: "/photos/add" },
  add_project_photos: { includes: [], bundle: [{ activity: "projects.folders", level: "read" }, { activity: "projects.photos" }], opens: "/projects" },
  publish_projects: { includes: [], bundle: [{ activity: "projects.folders", level: "read" }, { activity: "projects.publish" }], opens: "/projects" },
  correct_stock: { includes: [], bundle: [{ activity: "stock.correct" }, { activity: "stock.diets", level: "edit" }, { activity: "stock.medications", level: "edit" }], opens: "/management/diets" },
  edit_reference_types: { includes: [], bundle: [{ activity: "reference.types", level: "edit" }], opens: "/admin/blood-test-types" },
  show_medical_photos: { includes: [], bundle: [{ activity: "appeal.run" }, { activity: "appeal.medical_photo" }], opens: "/management/campaigns" },
  recurring_jobs: {
    includes: [],
    bundle: [{ activity: "recurring.manage" }, { activity: "recurring.do_any" }, { activity: "recurring.do_own" }],
    opens: "/management/recurring-jobs",
  },
  dashboard: {
    includes: [],
    // Card review 2 (0268): it also reads what the dashboard counts, as who-and-where, clinic visits and maintenance jobs at read.
    // Cashflow came off it in 0280 (Lutan, 2026-10-28: "Keep dashboard and cashflow separate"); View cashflow is its own card.
    bundle: [
      { activity: "reports.dashboard" },
      { activity: "resident.who_and_where", level: "read" },
      { activity: "medical.visits", level: "read" },
      { activity: "maintenance.jobs", level: "read" },
    ],
    opens: "/management/dashboard",
  },
  // Card review 2 (0268): a gift can be for a resident or a project, so the card reads who-and-where and project folders.
  donations_receipts: {
    includes: [],
    bundle: [
      { activity: "donation.receipt" },
      { activity: "resident.who_and_where", level: "read" },
      { activity: "projects.folders", level: "read" },
    ],
    opens: "/management/donations",
  },
  // Card review 2 (0268), narrowed by 0355 (#n9z65): the holder can list jobs to attach a bill to one (maintenance.job_picker), not open the board.
  bills: { includes: [], bundle: [{ activity: "maintenance.job_picker" }, { activity: "bills.all" }], opens: "/bills" },
  // 0323 (2026-11-06, Lutan): the write side of Projects had no card, so New folder, Rename, Move and Delete were drawn for Admin only and
  // nobody had chosen that. This card is exactly projects.folders at edit and nothing else: not projects.photos (add/remove/caption) and not
  // projects.publish (putting a folder on the public website), which stay their own activities. Edit implies read, so the page opens.
  project_folders: { includes: [], bundle: [{ activity: "projects.folders", level: "edit" }], opens: "/projects" },
  website: { includes: [], bundle: [{ activity: "website.content", level: "edit" }], opens: "/admin/website" },
  // Card review 2 (0268): the photo strip is its own card, so a person who changes the opening hours cannot add a public photo. The page
  // opens on website.content, held here at read. The hero photo is a column of site_content and stays with Website until the app half moves it.
  website_photos: {
    includes: [],
    bundle: [{ activity: "website.content", level: "read" }, { activity: "website.gallery" }],
    opens: "/admin/website",
  },
  // 0285: the Shop for the shelter page. Its own activity, not friends.manage: a marketplace link is not a Shelter Friend. Opens the management screen that edits the public /shop page.
  manage_shop_page: { includes: [], bundle: [{ activity: "shop.manage", level: "edit" }], opens: "/admin/shop" },
  outreach_notes: { includes: [], bundle: [{ activity: "community.outings", level: "edit" }], opens: "/outreach" },
  // Card review 2 (0268): reads who-and-where and the enclosures to name an animal. It also dropped
  // assistant.record ("it can do nothing alone"), true then and wrong now: 0295 puts it back (Lutan,
  // 2026-10-31), because the assistant writes ten kinds of thing and every one asks assistant.record.
  // Asking and acting are the one card on purpose; a separate card for acting is a later item.
  assistant: {
    includes: [],
    bundle: [
      { activity: "assistant.ask" },
      { activity: "assistant.record" },
      { activity: "resident.who_and_where", level: "read" },
      { activity: "facility.enclosures", level: "read" },
    ],
    opens: "/assistant",
  },
  // Lutan, 2026-10-13: deliberately narrow. Which animal is where; NOT bundled with Do Maintenance, so the
  // 2IC gets no maintenance write access by it. The facility map and rooms belong to no card (accepted).
  // Card review 2 (0268): plus who-and-where, so the occupancy it shows is true.
  enclosures: {
    includes: [],
    bundle: [{ activity: "facility.enclosures", level: "read" }, { activity: "resident.who_and_where", level: "read" }],
    opens: "/enclosures",
  },
  // Card twenty-two (2026-10-17): file photos into the Shelter folder, phone-first, for a volunteer. The bundle is
  // photos.shelter_add and the who-and-where read the picker needs, and NOTHING else: never photos.resident_publish,
  // which is what puts a photo on the website. The photo waits for a role holding Approve photos to approve it (0217, 0224).
  add_photos: {
    includes: [],
    bundle: [{ activity: "photos.shelter_add" }, { activity: "resident.who_and_where", level: "read" }],
    opens: "/photos/add",
    requiresCardSomewhere: ["approve_photos"],
  },
  // Card twenty-four (2026-10-18): approve the photos that wait for it, and remove one that should not be seen. The bundle is
  // exactly what /photos/approve needs and nothing wider: photos.approve (the database guard 0221/0222/0224 keys on this
  // activity; it is NOT photos.resident_publish, which Residents holds to publish its own uploads), photos.resident_manage (delete_resident_photo and refiling a waiting photo ask it, 0152), and the who-and-where
  // read. NOT resident.record at edit, not photos.resident_add, not any placement or medical cell: a role can approve photos
  // without being able to edit a resident. Residents does NOT approve (Lutan, 2026-10-19: a Residents holder publishes their own photos but cannot approve the queue). Management holds this card (0224); nobody else.
  // Card review 2 (0268): includes View residents, the wider read, so an approver can look at age and sex (Lutan's words).
  approve_photos: {
    includes: ["view_residents"],
    bundle: [{ activity: "photos.approve" }, { activity: "photos.resident_manage" }],
    opens: "/photos/approve",
  },
  // Card twenty-three (2026-10-18): run the fundraising appeals. donation.receipt is bundled because the appeals
  // pages show what has been raised only to a login that holds it (the one donations read there is). NOT granted to
  // any role here: the Director ticks it onto roles in Settings.
  // Card review 2 (0268): includes View residents (read only). 0269: and the medical history at read through View medical (his answer: "Make it a yes").
  run_appeals: {
    includes: ["view_residents", "view_medical"],
    bundle: [{ activity: "appeal.run" }, { activity: "donation.receipt" }],
    opens: "/management/campaigns",
  },
  // Card twenty-five (2026-10-18): the social media library, for whoever runs the shelter's Facebook and Instagram. One
  // activity at Edit: browse the memes, add one, record where it was posted, archive one. Nothing about residents' photos or
  // records: a meme is not a resident's photo (docs/decisions/2026-10-18-social-shares-schema.md). NOT granted to any role
  // here: who gets it is a Settings answer, and the Director ticks it on.
  meme_library: {
    includes: [],
    bundle: [
      { activity: "social.library", level: "edit" },
      { activity: "social.library_manage" },
      { activity: "resident.who_and_where", level: "read" },
    ],
    opens: "/memes",
  },
  // 2026-11-06 (#i7qkz, Lutan 2026-11-05): add and change memes and record where one was posted, but not archive and not
  // delete. social.library is that add-and-change activity; archiving, deleting a meme and removing a share record are
  // social.library_manage, which this card does not hold. The Reels screens ask social.reels since 0329 (the Reels cards are the
  // other half of the item).
  meme_add: {
    includes: [],
    bundle: [{ activity: "social.library", level: "edit" }, { activity: "resident.who_and_where", level: "read" }],
    opens: "/memes",
  },
  // 2026-11-06: browse the memes and nothing else. No card held social.library at Read alone, so a Read-only login for the
  // library could not be built.
  meme_view: {
    includes: [],
    bundle: [{ activity: "social.library", level: "read" }],
    opens: "/memes",
  },
  // 2026-11-07 (0329, #i7qkz): the Reels library, the same three shapes as the memes. reel_library does everything the Reels screens do:
  // add, change, record where one was posted, archive, take a post record off. Reels have no path to the website.
  reel_library: {
    includes: [],
    bundle: [
      { activity: "social.reels", level: "edit" },
      { activity: "social.reels_manage" },
      { activity: "resident.who_and_where", level: "read" },
    ],
    opens: "/reels",
  },
  // Add and change reels and record where one was posted, but not archive and not delete (Lutan, 2026-11-05).
  reel_add: {
    includes: [],
    bundle: [{ activity: "social.reels", level: "edit" }, { activity: "resident.who_and_where", level: "read" }],
    opens: "/reels",
  },
  // Browse the reels and nothing else: the card that makes a Read-only login for the Reels library possible.
  reel_view: {
    includes: [],
    bundle: [{ activity: "social.reels", level: "read" }],
    opens: "/reels",
  },
  // Card twenty-six (2026-10-21, Lutan's ruling on menu-removal orphans 1 of 6): do the recurring tasks assigned to me, and
  // nothing else. recurring.do_own is what /my reads and what record_recurring_job() enforces as own only; it gives no
  // other person's tasks and no way to set tasks up. The tile is drawn only for a role that has been given this card.
  my_tasks: { includes: [], bundle: [{ activity: "recurring.do_own" }], opens: "/my" },
  // The Operations and Management landings were cards twenty-seven and twenty-eight; they are gone (0268, Lutan 2026-10-26: "it is a
  // grouping, not a card"). The landings and their menu links open on opensAnyIn, which never read these cards.
  // Card twenty-nine (2026-10-25, Lutan: only a card gives an ability): see the roles grid on Settings -> Who does what. Read only, in the grant too
  // since 0268 (roles.view is a level activity held at read); editing stays Admin at 2-step. Management is given it by 0262 so it keeps the page it had when the code asked for the role name.
  who_does_what: { includes: [], bundle: [{ activity: "roles.view", level: "read" }], opens: "/admin/who-does-what" },
  // Lutan, 2026-10-27: "Management will also do translations so a card is required for this" (0271). Who holds it is assigned in Who does what.
  translations: {
    includes: [],
    bundle: [
      { activity: "translations.view" },
      { activity: "translations.manage" },
      // 0296 split proposing from approving. Without this line every holder of this card would press
      // Save-as-proposal and have the database refuse it, which is the half-working card 0295 closed.
      { activity: "translations.propose" },
    ],
    opens: "/management/translations",
  },
  // 0296: propose a Thai label and nothing else. This is the card the proposing path is for -- a session or
  // the machine-translation caller -- and the point of it is what it does NOT grant: translations.manage, so
  // a holder cannot approve a proposal, its own included. translations.view comes with it because proposing
  // blind is not a usable card: label_translations() is what lists the labels to propose against.
  // The screen opens on translations.view, which this card holds (routes.ts, 0298), so a holder of this card alone gets the tile.
  propose_translations: {
    includes: [],
    bundle: [{ activity: "translations.propose" }, { activity: "translations.view" }],
    opens: "/management/translations",
  },
  // 0298: read the Thai queue and its drafts and nothing else. Someone who reads Thai can be asked to check the queue
  // without being handed the power to propose, approve, reject or save: no translations.manage, no translations.propose.
  view_translations: {
    includes: [],
    bundle: [{ activity: "translations.view" }],
    opens: "/management/translations",
  },
  // 0477 (#ptxlq, app half): approve the Thai of the product site's own words (the cooperjaidee.org pages), which every shelter's public
  // site shows. NOT translations.manage: that card is a shelter manager's, and a platform row is not any one shelter's. This is the interpreter's
  // card (#intpl): it holds translations.view too, because the screen it works on opens on that, and it grants no ability on a shelter's own
  // rows. The console (/platform/content) is outside the card system and does not use it.
  approve_product_translations: {
    includes: [],
    bundle: [{ activity: "translations.view" }, { activity: "translations.product" }],
    opens: "/management/translations",
  },
  // Card review 2, his answers of 2026-10-28 (0280): three cards, each at READ, because the diet list, the medicine list and the cashflow
  // outgoings are Admin tasks and stay with Admin (outside the card system). Read sees the page; every control that changes something asks
  // the same activity at edit, so none of them is drawn for a holder of one of these cards.
  // stock.usage added 2026-11-12 (0361): Lutan ruled "Stock between counts" onto these two existing cards rather than a card of its
  // own, because it is a read-only report over the very stock figures they already show. It is the "Stock between counts" link on
  // Diets, Medications and Deliveries, and the page behind it. Nothing that changes a figure is added: correcting a count still
  // asks stock.correct, which is Admin-only by his ruling of 2026-11-09.
  food_forecast: {
    includes: [],
    bundle: [{ activity: "stock.diets", level: "read" }, { activity: "stock.usage" }],
    opens: "/management/diets",
  },
  medicine_forecast: {
    includes: [],
    bundle: [{ activity: "stock.medications", level: "read" }, { activity: "stock.usage" }],
    opens: "/management/medications",
  },
  view_cashflow: { includes: [], bundle: [{ activity: "reports.cashflow", level: "read" }], opens: "/management/cashflow" },
  // Vet cards (2026-10-29, 0281): the nine activities a vet performs that no card was sized for, split so a vet is not handed Manage medical
  // (archive, send to hospital, booking) or Residents (move, rehome, register). Each includes the read it needs to be usable.
  record_vet_care: {
    includes: ["view_medical"],
    bundle: [
      { activity: "medical.visits", level: "edit" },
      { activity: "medical.procedures", level: "edit" },
      { activity: "medical.blood_tests", level: "edit" },
      { activity: "medical.prescriptions", level: "edit" },
      { activity: "medical.immunizations", level: "edit" },
      { activity: "medical.diet", level: "edit" },
    ],
    opens: "/residents",
  },
  record_microchip: { includes: ["view_residents"], bundle: [{ activity: "resident.microchip" }], opens: "/residents" },
  adoption_news: { includes: ["view_residents"], bundle: [{ activity: "resident.adoption_news", level: "edit" }], opens: "/residents" },
  // 0302 (Lutan, 2026-11-02): correct a resident's intake date, moving the four dates the intake stamped with it. It includes
  // view_residents so the page can find a resident by name or code. Who holds it is assigned in Who does what.
  correct_intake_date: { includes: ["view_residents"], bundle: [{ activity: "resident.correct_intake_date" }], opens: "/admin/intake-date" },
  // 0305 made one card per bill activity; 0327 (Lutan, 2026-11-05) folded utility_bills and general_bills into bills, the one card for filing a bill.
  // bill_sites stays apart: it administers the places, accounts and kinds (opens Bills settings), which is not filing a bill.
  bill_sites: { includes: [], bundle: [{ activity: "bills.sites" }], opens: "/bills/settings" },
  // 0529 (#bdsln step 3): photograph a receipt for a Bills card holder to check. It writes a waiting card, never a bill.
  record_bill: { includes: [], bundle: [{ activity: "bills.record" }], opens: "/bills" },
  // 0585 (#rvhub): What is waiting. One page, /review, counting every queue for a person. It holds only hub.waiting: the number, never the detail
  // (docs/decisions/2026-12-20-review-hub-shape.md). Opening a queue still asks that queue's own card. Given to every existing role by 0585.
  review_hub: { includes: [], bundle: [{ activity: "hub.waiting" }], opens: "/review" },
  // 0694 (#ntmch t1): documents nobody could place (charge lists, statements). It reads, fills and sets them aside, and nothing else: joining a
  // line to a visit or a bill line also asks that record's own card (medical.visits, bills.all), so this card opens no money screen by a side door.
  unplaced_documents: { includes: [], bundle: [{ activity: "documents.unplaced", level: "edit" }], opens: "/review/unplaced" },
  // 0547 (#mdocs): sort the medical@ queue and file each document down its usual path. It carries what that filing writes; a bill is only
  // ever a receipt card for review (bills.record). Who holds it is the Director's decision (#mdocs t2).
  medical_triage: {
    includes: [],
    bundle: [
      { activity: "medical.triage" },
      { activity: "medical.blood_tests", level: "edit" },
      { activity: "medical.procedures", level: "edit" },
      { activity: "medical.visits", level: "edit" },
      { activity: "bills.record" },
      { activity: "resident.record", level: "read" },
      { activity: "clinics.list", level: "read" },
      { activity: "visit.book" },
    ],
    opens: "/medical/triage",
  },
  // 0520 (#bedit): correct and void filed bills. It carries bills.all, which the bill pages and their photos ask.
  correct_bills: { includes: [], bundle: [{ activity: "bills.correct" }, { activity: "bills.all" }], opens: "/bills/list" },
  // 0554 (#bdpst): close a deposit that will never settle. reports.expenses is what the deposits report asks, so the card reads it.
  close_deposits: { includes: [], bundle: [{ activity: "bills.deposit_close" }, { activity: "reports.expenses", level: "read" }], opens: "/management/expenses" },
  // 0555 (#dlnkc): what the nightly check found dead in Drive (Read), and clearing the dead size-ledger rows (Edit).
  drive_links: { includes: [], bundle: [{ activity: "files.dead_links", level: "edit" }], opens: "/management/drive-links" },
  // 0553 (#stexp): repay the people who paid bills themselves. Its functions list what is owed, so it needs no bill-entry card.
  repay_people: { includes: [], bundle: [{ activity: "bills.reimburse" }], opens: "/bills/owed" },
  // 0312 (Lutan, 2026-11-04: an event is its own thing, with its own table): plan, publish and close a fundraising event and
  // its photos. It does NOT include run_appeals or add_photos and grants no approval: every event photo still waits in the
  // /photos/approve queue (photos.approve). opens /management/events (0314).
  // Given to no role: Lutan assigns it in Who does what.
  run_fundraising_events: { includes: [], bundle: [{ activity: "events.run" }], opens: "/management/events" },
  // 0315 (Lutan, 2026-11-04: one approval activity across every tab): the approver for the whole portal. Holds website.approve for
  // page content plus photos.approve and photos.resident_manage, which the photo tabs ask. Given to no role.
  approve_website: {
    includes: [],
    bundle: [{ activity: "website.approve" }, { activity: "photos.approve" }, { activity: "photos.resident_manage" }],
    opens: "/photos/approve",
  },
  // 0315: draft a website change and leave it waiting. It cannot publish, so the live site does not move. Given to no role.
  propose_website: { includes: [], bundle: [{ activity: "website.propose" }], opens: "/admin/website" },
  // 0317 (Lutan, 2026-11-04: "basic reports that show expenses by type and date / Month and links to the receipts", "all one card"):
  // the shelter's expenses by type and month with a link to each receipt, for an outside accountant. Read only: reports.expenses is a
  // level activity because the bill activities are yes/no and could not be held without the right to write. Given to no role.
  view_expenses: { includes: [], bundle: [{ activity: "reports.expenses", level: "read" }], opens: "/management/expenses" },
  // 0557 (#00e3u, Lutan 2026-12-17): the accountant's tax pack. Read only. reports.expenses is what the expense functions and the
  // bill photos ask; reports.finance opens the pack and the issued donation receipts. Given to no role.
  // 0609 (#ostry): the origins screen. Edit changes name, date, story and the origin's photos and videos; Read lists them. Given to no role.
  edit_origins: { includes: [], bundle: [{ activity: "reference.origins", level: "edit" }], opens: "/admin/origins" },
  // 0622 (#xprpt t4): save, rename and delete explorer views that the whole shelter sees. Reading the figures still asks each subject card. Given to no role.
  share_explorer_views: { includes: [], bundle: [{ activity: "reports.explorer_share" }], opens: "/management/explorer" },
  tax_pack: {
    includes: [],
    bundle: [{ activity: "reports.finance", level: "read" }, { activity: "reports.expenses", level: "read" }],
    opens: "/management/tax-pack",
  },
  // 2026-12-06 (#bvsch): the upcoming blood-test and vaccination schedule. The read that opens the page, plus exactly the reads its two views
  // depend on (resident.record, medical.blood_tests, medical.immunizations) and nothing wider: it does not include view_medical.
  // 0652 (#vtmod t4): a vet with a login. Which animals is the database's rule (a booked or completed visit at a clinic the linked doctor works
  // at, not deceased), so this card holds one activity and includes nothing: view_medical or view_residents would show the whole shelter.
  visiting_vet: { includes: [], bundle: [{ activity: "vet.patients", level: "read" }], opens: "/vet" },
  view_health_schedule: {
    includes: [],
    bundle: [
      { activity: "reports.health_schedule", level: "read" },
      { activity: "resident.record", level: "read" },
      { activity: "medical.blood_tests", level: "read" },
      { activity: "medical.immunizations", level: "read" },
    ],
    opens: "/management/health-schedule",
  },
  // 2026-12-07 (#fbrow, 0494): opens the files page and nothing else. Which files show is decided by the cards that own each record.
  browse_files: { includes: [], bundle: [{ activity: "files.browse", level: "read" }], opens: "/management/files" },
};

/** Titles of the new cards, from the dictionary; the eight jobs keep theirs under appHome.jobs. */
const NEW_CARD_LABEL: Record<NewCardKey, (t: Dictionary) => string> = {
  view_residents: (t) => t.appHome.cards.viewResidents,
  residents: (t) => t.appHome.cards.residents,
  view_medical: (t) => t.appHome.cards.viewMedical,
  medical_records: (t) => t.appHome.cards.medicalRecords,
  book_clinic_visits: (t) => t.appHome.cards.bookClinicVisits,
  view_contacts: (t) => t.appHome.cards.viewContacts,
  contacts: (t) => t.appHome.cards.contacts,
  publish_shelter_friends: (t) => t.appHome.cards.publishShelterFriends,
  recurring_jobs: (t) => t.appHome.cards.recurringJobs,
  dashboard: (t) => t.appHome.cards.dashboard,
  donations_receipts: (t) => t.appHome.cards.donationsReceipts,
  bills: (t) => t.appHome.cards.bills,
  website: (t) => t.appHome.cards.website,
  website_photos: (t) => t.appHome.cards.websitePhotos,
  manage_shop_page: (t) => t.appHome.cards.manageShopPage,
  outreach_notes: (t) => t.appHome.cards.outreachNotes,
  assistant: (t) => t.appHome.cards.assistant,
  enclosures: (t) => t.appHome.cards.enclosures,
  add_photos: (t) => t.appHome.cards.addPhotos,
  approve_photos: (t) => t.appHome.cards.approvePhotos,
  run_appeals: (t) => t.appHome.cards.runAppeals,
  meme_library: (t) => t.appHome.cards.memeLibrary,
  meme_add: (t) => t.appHome.cards.memeAdd,
  meme_view: (t) => t.appHome.cards.memeView,
  reel_library: (t) => t.appHome.cards.reelLibrary,
  reel_add: (t) => t.appHome.cards.reelAdd,
  reel_view: (t) => t.appHome.cards.reelView,
  my_tasks: (t) => t.appHome.cards.myTasks,
  who_does_what: (t) => t.appHome.cards.whoDoesWhat,
  translations: (t) => t.appHome.cards.translations,
  propose_translations: (t) => t.appHome.cards.proposeTranslations,
  view_translations: (t) => t.appHome.cards.viewTranslations,
  approve_product_translations: (t) => t.appHome.cards.approveProductTranslations,
  project_folders: (t) => t.appHome.cards.projectFolders,
  suppliers: (t) => t.appHome.cards.suppliers,
  diet_settings: (t) => t.appHome.cards.dietSettings,
  approve_text: (t) => t.appHome.cards.approveText,
  foundation_papers: (t) => t.appHome.cards.foundationPapers,
  foundation_id_copies: (t) => t.appHome.cards.foundationIdCopies,
  view_foundation_papers: (t) => t.appHome.cards.viewFoundationPapers,
  run_merch_shop: (t) => t.appHome.cards.runMerchShop,
  review_animal_reports: (t) => t.appHome.cards.reviewAnimalReports,
  sign_in_settings: (t) => t.appHome.cards.signInSettings,
  withdraw_death: (t) => t.appHome.cards.withdrawDeath,
  publish_resident_photos: (t) => t.appHome.cards.publishResidentPhotos,
  add_project_photos: (t) => t.appHome.cards.addProjectPhotos,
  publish_projects: (t) => t.appHome.cards.publishProjects,
  correct_stock: (t) => t.appHome.cards.correctStock,
  edit_reference_types: (t) => t.appHome.cards.editReferenceTypes,
  show_medical_photos: (t) => t.appHome.cards.showMedicalPhotos,
  food_forecast: (t) => t.appHome.cards.foodForecast,
  medicine_forecast: (t) => t.appHome.cards.medicineForecast,
  view_cashflow: (t) => t.appHome.cards.viewCashflow,
  record_vet_care: (t) => t.appHome.cards.recordVetCare,
  record_microchip: (t) => t.appHome.cards.recordMicrochip,
  adoption_news: (t) => t.appHome.cards.adoptionNews,
  correct_intake_date: (t) => t.appHome.cards.correctIntakeDate,
  bill_sites: (t) => t.appHome.cards.billSites,
  run_fundraising_events: (t) => t.appHome.cards.runFundraisingEvents,
  approve_website: (t) => t.appHome.cards.approveWebsite,
  propose_website: (t) => t.appHome.cards.proposeWebsite,
  view_expenses: (t) => t.appHome.cards.viewExpenses,
  view_health_schedule: (t) => t.appHome.cards.viewHealthSchedule,
  visiting_vet: (t) => t.appHome.cards.visitingVet,
  print_signage: (t) => t.appHome.cards.printSignage,
  correct_bills: (t) => t.appHome.cards.correctBills,
  close_deposits: (t) => t.appHome.cards.closeDeposits,
  drive_links: (t) => t.appHome.cards.driveLinks,
  edit_origins: (t) => t.appHome.cards.editOrigins,
  share_explorer_views: (t) => t.appHome.cards.shareExplorerViews,
  tax_pack: (t) => t.appHome.cards.taxPack,
  record_bill: (t) => t.appHome.cards.recordBill,
  review_hub: (t) => t.appHome.cards.reviewHub,
  medical_triage: (t) => t.appHome.cards.medicalTriage,
  unplaced_documents: (t) => t.appHome.cards.unplacedDocuments,
  repay_people: (t) => t.appHome.cards.repayPeople,
  browse_files: (t) => t.appHome.cards.browseFiles,
};

export const CARDS: Record<CardKey, Card> = {
  ...(Object.fromEntries(
    Object.values(JOBS).map((j) => [j.key, { key: j.key, label: j.label, includes: [], bundle: j.bundle, opens: j.opens }]),
  ) as unknown as Record<JobKey, Card>),
  ...(Object.fromEntries(
    (Object.keys(NEW_CARDS) as NewCardKey[]).map((k) => [k, { key: k, label: NEW_CARD_LABEL[k], ...NEW_CARDS[k] }]),
  ) as unknown as Record<NewCardKey, Card>),
};

/**
 * Which cards satisfy a requirement named in requiresCardSomewhere. The Approve photos card is satisfied by itself only.
 * The Residents card holds neither photos.approve nor photos.resident_publish. The database counts the ACTIVITY (photos.approve) on roles
 * that are not retired (0222), so it stays correct whichever cards carry it; the screen must ask the same question (approverTest).
 */
export const CARD_SATISFIED_BY: Partial<Record<CardKey, readonly CardKey[]>> = {
  approve_photos: ["approve_photos"],
};

export const CARD_KEYS = Object.keys(CARDS) as CardKey[];

export function isCardKey(key: unknown): key is CardKey {
  return typeof key === "string" && Object.hasOwn(CARDS, key);
}

/** The cards a card brings with it, transitively, not counting itself. */
export function includedCards(key: CardKey): CardKey[] {
  const seen = new Set<CardKey>();
  const walk = (k: CardKey) => {
    for (const i of CARDS[k].includes) {
      if (!seen.has(i)) {
        seen.add(i);
        walk(i);
      }
    }
  };
  walk(key);
  return [...seen];
}

/** Add entries, keeping the higher level; a yes/no activity is held at "edit" (cell 2). */
function add(into: Map<ActivityKey, Level>, entries: readonly BundleEntry[]) {
  for (const { activity, level = "edit" } of entries) {
    if (into.get(activity) !== "edit") into.set(activity, level);
  }
}

/** The union of these cards and everything they include: each activity once, at the highest level any asks. */
export function bundleOfCards(keys: readonly CardKey[]): Map<ActivityKey, Level> {
  const union = new Map<ActivityKey, Level>();
  for (const k of keys) for (const c of [k, ...includedCards(k)]) add(union, CARDS[c].bundle);
  return union;
}

/** What set_role_cards() is handed: the bundle as [{activity, level}] with level 1 (read) or 2 (edit / yes). */
export function bundleJson(keys: readonly CardKey[]): { activity: ActivityKey; level: 1 | 2 }[] {
  return [...bundleOfCards(keys)].map(([activity, level]) => ({ activity, level: level === "edit" ? 2 : 1 }));
}
