/**
 * The release notes register, rendered at /releases and mailed to admins on
 * a major release (scripts/deploy.mjs → worker/release-mail.mjs).
 *
 * How it is kept (docs/decisions.md, "Release notes register"):
 *
 *  - A PR that changes something a user would notice adds a line to
 *    `unreleased`, in the same PR — written for a shelter user, not as a
 *    commit message. Fixes nobody sees don't need one, but the test plan
 *    says so: its release-notes line is `n/a: <reason>`, and
 *    scripts/check-test-plan.mjs flags a PR that touches pages, components,
 *    the manual, i18n or the Worker with neither.
 *  - Cutting a release is its own small PR: move `unreleased` into a new
 *    entry at the top of `releases`, give it the next version and today's
 *    date, decide `major`, and set package.json's "version" to match.
 *    `scripts/deploy.mjs --env production` refuses to deploy while
 *    `unreleased` has lines in it or package.json disagrees with the newest
 *    entry, so what goes live is always a release someone wrote down.
 *  - Numbering, until go-live: a major release bumps the middle number
 *    (0.1.0 → 0.2.0), anything else the last (0.1.0 → 0.1.1). Go-live is
 *    1.0.0, and from there major bumps the first number.
 *
 * The app reads these from built JSON, not from this file (src/lib/content/releases.ts, #cfsiz t5); the
 * tag helpers are in release-note.ts.
 *
 * Plain data with no imports: scripts/deploy.mjs loads this file directly
 * under Node's type stripping, and the Worker bundles it to answer
 * /api/releases/current.
 */

export type Release = {
  /** Semver without the "v": "0.1.0". */
  version: string;
  /** The day the release was cut, YYYY-MM-DD. */
  date: string;
  title: string;
  /**
   * Worth an email: something admins should know has changed. Only a major
   * release is mailed; the rest just appear on the page.
   */
  major: boolean;
  /** What changed, one plain-language line each. */
  notes: ReleaseNote[];
};

import type { CardKey } from "./permissions/cards";

/**
 * One line of a release. A plain string is for everyone. A line that is plainly
 * not for everyone is tagged by CARD: `{ text, cards: [...] }` is for
 * whoever holds one of those cards, and Admin (outside the card system) sees
 * every line; a card nobody recognises widens, never narrows.
 * `{ text, admin: true }` is for Admin ONLY, on /releases under every view; Admin holds no card, so no card tag can say it
 * (docs/decisions/2026-11-03-release-note-admin-flag.md). The mail goes to admins, so it carries these too.
 * `{ text, platform: true }` is for the PRODUCT administrators only (the platform console): a shelter's own admins do not see it
 * on /releases or in the mail, and the mail it rides in goes to product administrators alone (docs/decisions/2026-12-12-release-mail-audience.md).
 * There is no role tag: a shelter may rename its roles, and the tag would then mean nothing. The old role-tagged history
 * was converted on 2026-11-04 (docs/decisions/2026-11-04-release-notes-by-card.md). Tag a line only when it is plainly not
 * for some card's holders, since an untagged line is never filtered out, and a wrong tag hides it from the people it is
 * for. Untagged reads as everyone.
 */
export type ReleaseNote =
  | string
  | { text: string; cards: CardKey[] }
  | { text: string; admin: true }
  | { text: string; platform: true };

/** Written by feature PRs; becomes the next release when one is cut. */
export const unreleased: ReleaseNote[] = [
  { text: "System emails, such as alerts and release notes, no longer need your address to be approved first, and they now come from cooperjaidee.org. If you don't see one, check your junk folder.", admin: true },
  "Add a file now lists clinic visits with readable dates, and says clearly when a bill or photo was not saved.",
  { text: "Admin's Home page opens with less to load. The assistant box fetches what it needs when you first tap into it, so the first reply may take a moment longer.", admin: true },
  "Release notes and the Bills page open with less to load. An older release, or a bill photo you open, now shows Loading for a moment while its details arrive.",
  { text: "Logging a Blood Chemistry Panel now has a box for each value, such as kidney and liver results, with its unit and normal range. They are marked, listed and charted on the resident's Blood Tests page the same way as CBC values.", cards: ["medical_records", "record_vet_care", "medical_triage"] },
  { text: "The Health schedule now shows vaccinations due to anyone who holds its card. Before, it showed only blood tests unless the person could also see the vaccination types list.", cards: ["view_health_schedule"] },
  { text: "The Share explorer views card now opens the Report explorer on its own. Its holder can rename or delete the views shared with the shelter, and still sees no figures without a card that reads them.", cards: ["share_explorer_views"] },
];

/** Newest first. */
export const releases: Release[] = [
  {
    version: "0.64.0",
    date: "2026-12-31",
    title: "New pages that bring things together, searching in plain words, and buttons that answer at once",
    major: true,
    notes: [
      "When something fails to save or load, you now see a plain message (with a reference number if we did not expect it) instead of technical database text.",
      { text: "Translations: text the public website shows is now translated into the website’s languages, and text only staff see into the app’s languages. A language that is switched off keeps what was already translated.", cards: ["translations"] },
      { text: "Typing where you want to go now works for more ways of asking, such as \"time to do the stock count\", \"the delivery just arrived\" or \"where can I see the weights\".", cards: ["assistant"] },
      "Add a file now has a box for a few words about the files, and the assistant's paperclip passes on what you typed. The animal, date, clinic and amount are filled in from them without AI, marked as read from your words; it asks which when more than one animal fits, and nothing is saved until you press Save.",
      { text: "Report explorer: a view shared with the shelter is now listed only for people whose cards let them read what it shows. Your own views are unchanged.", cards: ["share_explorer_views", "view_expenses", "view_residents"] },
      { text: "On Residents and All bills, your next sentence now narrows or changes the list you are looking at, and \"start again\" clears it. No AI is used.", cards: ["view_residents", "bills"] },
      { text: "Photos and videos of where animals were rescued from can now go on the website, on the Where they came from page. Each one waits in Photos to approve, under Origin media, and nothing is public until someone approves it. Ones added earlier are waiting there too.", cards: ["approve_photos", "edit_origins"] },
      { text: "Photos to approve and Settings, Website now load a tab when you first open it, so the page no longer fetches the tabs you have not looked at. What you have typed stays when you switch tabs.", cards: ["approve_photos", "approve_website", "website", "website_photos"] },
      { text: "The assistant has a paperclip: take a photo or choose files, say what they are, and press Save. It offers the same kinds of file as Add a file.", cards: ["assistant"] },
      { text: "The CooperJaidee console's Shelter status page now also shows, for each shelter, animals in care, this month's arrivals, adoptions, deaths and donations, overdue vaccinations and blood tests, and how much the app was used week by week. Counts only.", platform: true },
      "After you save something that takes you to another page, a spinner now shows at the top of the screen until that page arrives.",
      { text: "The search box on Residents also finds animals by their records: \"residents who need a rabies shot\", blood tests due, who is on medication, weight and clinic visits. Each only works if your cards let you see that record, and it says so if not.", cards: ["view_residents"] },
      "The Data explorer's filters and charts, and the project folder search, now light up and show a small spinner while the new results load.",
      { text: "A new Stock and buying page shows what is running low, the last count, the latest deliveries and what to buy, with links to the stocktake, deliveries and Purchasing.", cards: ["do_stocktaking", "record_delivery", "do_purchasing", "medicine_forecast", "food_forecast", "correct_stock"] },
      { text: "A supplier's page now shows what has been spent with them, bills someone paid and has not been paid back for, the latest deliveries and, for a vet, clinic visits, each with a link to the full list.", cards: ["suppliers"] },
      { text: "Enclosures, Donors, Vet care per animal, Records waiting for their document, Recent changes, merchandise orders and My patients now look like Residents: an Advanced filters bar that starts closed, and any print or download button in an Actions bar. Playing cards is no longer on the Enclosures page; open it from Residents or Facility set-up.", cards: ["enclosures"] },
      { text: "Playing cards is now in the Actions bar on Residents. The copy icon at the end of each row has gone: the card links are in the chip list on the Playing cards page.", cards: ["print_signage"] },
      { text: "Vaccination, procedure and blood test types are now together on one Medical settings page, where you can also add new ones.", cards: ["edit_reference_types"] },
      { text: "A new Medicines and food page shows what needs ordering, how much is left, how long it lasts, which animals are on each medicine or food and the expected cost, with a page for each one.", cards: ["view_medical", "medical_records", "record_vet_care", "medicine_forecast", "food_forecast", "correct_stock", "diet_settings"] },
      { text: "On a phone, the photo on an animal's page now sits at the top beside the name instead of halfway down.", cards: ["view_residents"] },
      { text: "The top of an animal's page is simpler: one Share button, one date (Since, when the animal arrived) and \"Size not set\" on its own. The microchip is recorded in Edit resident details, and the page shows the number when there is one.", cards: ["view_residents"] },
      { text: "System status now starts with one line saying whether anything needs attention, then a card for each area (Drive links, Files held, Google connection and the Assistant log) with its current figure.", admin: true },
      { text: "Animal reports sent in by the public are now counted on What is waiting. If you can open it, open the list from there instead of from a menu tile.", cards: ["review_hub"] },
      { text: "The search box on Residents now also takes a sentence in English or Thai, such as \"show me all residents in the middle zone\" or \"residents with no microchip\", and sets the filters for you. Part of a zone's name is enough, here and on the Files page.", cards: ["view_residents"] },
      { text: "A recurring job done before its day can now be recorded: press Done early on its next date on My tasks.", cards: ["my_tasks"] },
      { text: "On the CooperJaidee console, a new Shelter status button shows every shelter side by side: what is waiting, storage, account, people and system. The graphs, health checks and alerts have moved there from the console home, and each shelter's card now shows how full its storage is.", platform: true },
      "Pressing a row in the residents list or a zone on the shelter map, or choosing from the sort and home-screen drop-downs, now lights it up and shows a small spinner until the next page arrives.",
      "Whatever you press that opens another page (the menu, buttons, back links and cards) now lights up at once and shows a small spinner until the page arrives.",
      { text: "The Files page has a new box, Ask for files: type what you want in English or Thai, such as \"profile pictures in Zone 1\", and it sets the filters for you. On All bills, \"from last month\" now means last month only.", cards: ["browse_files", "bills"] },
      { text: "Residents and All bills now look the same: the search box at the top, then an Advanced filters bar that starts closed and says how many filters are on. On Residents the Download, Log immunizations, Book clinic visit and New resident buttons sit in an Actions bar that opens when you tick animals. All bills has an Actions bar too, and its Download now gives just the bills being shown. What is narrowing either list shows as small tags you can remove.", cards: ["view_residents", "bills"] },
      { text: "If you can open What is waiting, the menu pages no longer repeat its lists as separate tiles (documents awaited or not yet filed, photos and public text to approve, website updates, files held). Open each from What is waiting, even when it is empty.", cards: ["review_hub"] },
      { text: "New Facility set-up page under Place and things: zones and enclosures with the spaces free, what is on the map, and what to print. It takes the place of the separate Zones, Enclosures and Facility map buttons there.", cards: ["enclosures"] },
      { text: "The page called Enclosure tags is now called QR codes, so it is easier to find.", cards: ["enclosures"] },
      { text: "What is waiting is now in the left menu, under My tasks, instead of a tile on The shelter page.", cards: ["review_hub"] },
      { text: "System status now links to Drive links, Files held for Google Drive, Google connection and the Assistant log, and their tiles have left The shelter page.", admin: true },
      "What is waiting is easier to read: queues with nothing in them are gathered into one box, big numbers have commas, a pressed line shows a spinner, and a counting error is said once at the top instead of on every line.",
      "On an animal's edit page, the pictures for choosing a profile photo now open in a popup when you press Change picture, so the rest of the form is in view straight away.",
      "The Request access page now says what to do without a Google account: email the shelter, whose address is easier to tap.",
      { text: "On the CooperJaidee console, Edit the product site's words and photos and Refresh UAT from production are now buttons.", platform: true },
      "On an iPad or a computer, every button on the menu pages (Money, Residents, Settings and the rest) is now the same size.",
      { text: "The residents list no longer has the On-site / Off-site column, so names and enclosures have more room. The Off-site chip still finds animals away from the shelter.", cards: ["view_residents"] },
      { text: "On a phone or iPad, My tasks now starts with Coming up folded away, so overdue and today's jobs are what you see first. Tap it to open.", cards: ["my_tasks", "do_maintenance"] },
      "On an iPad, the small buttons and links are now as tall as they are on a phone.",
      "On an iPad held sideways, the top of the public website no longer runs off the edge when you are signed in.",
    ],
  },
  {
    version: "0.63.1",
    date: "2026-12-30",
    title: "Faster pictures, blood results over time, and simpler menus and settings",
    major: false,
    notes: [
      { text: "System status now lists each Admin with a switch, Gets system alerts by email. Turning someone off stops the alert and test mails to them and nothing else; the platform console has the same switch for product administrators.", admin: true },
      { text: "On All bills you can now type a question such as \"fuel bills between 1 Oct and 31 Dec\", in English or Thai. The list shows what it understood, each part can be removed, and it says what it could not read. No AI is used.", cards: ["bills"] },
      { text: "The nightly check for files missing from Google Drive now works through them in small parts, so it finishes and shows its result however many files there are.", cards: ["drive_links"] },
      "Choosing a profile photo is quicker: pictures load as you scroll to them, one that cannot load says so, and videos are no longer offered. A video sent through the website is now saved as a video.",
      "On a phone, the menu pages (Residents, Medical, The shelter and the rest) now show each button without the sentence under it, so there is much less to scroll. The cross that dismisses a New label is easier to tap.",
      { text: "Settings is tidier: clearer words and pictures, new Residents and System headings, and on a phone each heading opens and closes.", cards: ["enclosures", "diet_settings", "edit_reference_types", "sign_in_settings"] },
      "The Assistant's example sentences are now behind a Suggestions lightbulb, and a pressed tile shows a spinner while the next page opens.",
      "On the sign-in page, Continue with Google is now at the top, with the email and password boxes below it.",
      "The Reset your password page now says it is only for signing in with an email and password. If you use Continue with Google, your password is managed by Google.",
      "If a language is switched off for your shelter, anyone who had chosen it now sees English in the app and on the public website. Their choice is kept, and comes back if the language is switched on again.",
      { text: "A project's date can now be just a month and year. A project folder's name starts with its year and month, in Projects, on the Files page and in Google Drive, and the Our work page shows a month without inventing a day.", cards: ["project_folders"] },
      { text: "An animal's Blood Tests page now lines up the results by test date, marks anything outside the normal range, and draws a chart when you tap a value.", cards: ["view_medical", "medical_records", "record_vet_care", "medical_triage"] },
      { text: "The Languages box has left the Website page's Contact tab. CooperJaidee now sets which languages your app and website offer, so ask them if you want one added or removed.", cards: ["website"] },
      { text: "All bills has one search box for invoice number, supplier, animal, category or words on a line, and a category filter under More filters. Filtering by date finds month and year bills again.", cards: ["bills"] },
      "Pages with many pictures should load them faster for people who are signed in.",
      "Change password has left the side menu and the home screen: tap your name at the top of the screen instead.",
      "If you sign in with Google, the password boxes are no longer shown, and the line under the password page’s title is correct again.",
      "Menu layout now lists only what you see under each heading of the menu, with icons for move and copy.",
      "Menu layout on a phone: each section starts closed and opens when you tap it, and Reset to default asks first.",
      "Home screen icons is much shorter: smaller cards with Save picture and Copy page link, and no two icons share a name.",
      "Someone new can ask for access from How to get access with their Google account, and an administrator approves or denies it.",
      "Signing in without access now sends your request by itself. The page thanks you and says an administrator will review it.",
      { text: "Logging a CBC blood test now has a box for each value, with its unit and normal range. Values outside the range are marked, and they show on the resident's Blood Tests page.", cards: ["medical_records", "record_vet_care", "medical_triage"] },
      { text: "The cashflow page’s “Forecast against what was billed” table now opens instead of timing out, and longer forecast windows are much quicker. If the forecast ever fails to load, the message now says so.", cards: ["view_cashflow"] },
      "Clearer icons: Origins shows a book with a heart, The shelter shows a building so the gear means Settings only, and pages that have nothing to do with food no longer show a knife and fork.",
      { text: "The Playing cards page opens again. It had stopped loading once many bill files were in the system.", cards: ["print_signage"] },
    ],
  },
  {
    version: "0.63.0",
    date: "2026-12-29",
    title: "A welcome video, a card for visiting vets, and utilities in the cashflow forecast",
    major: true,
    notes: [
      "The shelter's logo now loads quickly wherever a page or an email shows it.",
      { text: "Admin home is shorter: What is waiting is a single card with the total, opening the waiting page. On a laptop, Pinned and Recently used sit side by side as links and the section cards are left to the menu.", admin: true },
      { text: "An origin can now tell its story on the website: choose on the origin’s page to show the same story or write a separate one. Nothing is published until you choose it and someone approves the text; the animal’s adoption page then links to it.", cards: ["edit_origins"] },
      { text: "Language buttons now follow the languages chosen for your shelter, separately for the app and the public website. A language that is not chosen, such as Lao, no longer shows a button.", admin: true },
      { text: "System status: a scheduled job that has not run for more than two days, or has never run, now shows a clear warning on the Scheduled jobs tile.", platform: true },
      { text: "Settings → Origins is now a set of cards: press anywhere on one to open that origin. Each shows its date, how many residents came from it and whether its story is written, and nothing runs off the side on a phone.", cards: ["edit_origins"] },
      { text: "A fundraising event that has finished moves to Past events on the website by itself. The event's page now says so and asks before you take a finished one off, and the events list shows how many of its photos still wait for approval.", cards: ["run_fundraising_events"] },
      "Residents list: search and the filter chips are now behind a Search and filters bar, closed on phones and iPads and open on a computer. Each name has a small profile photo, or a paw outline when there is none. The edit pencil has moved off the list (open the resident to edit); Copy link stays, and a copied link now carries the photo in its preview.",
      "iPads: buttons are now as large as on a phone, and the residents list fits an upright iPad.",
      { text: "The cashflow forecast now includes utilities such as electricity and water, estimated from their own bills, and it works out food and medicine much faster, which should stop longer windows and the comparison with what was billed from timing out. A fixed outgoing can say which utility it is for, so it is not counted twice.", cards: ["view_cashflow"] },
      { text: "A three-minute welcome video shows how to set up your shelter. Watch it from Getting started on your Home page, or at the top of Settings → Set up your shelter. It has no sound, only captions; the Thai captions are a draft.", admin: true },
      "Residents: the separate \"Scan a chip\" box is gone. The Search box takes a name, ID or chip number, and a chip reader can scan straight into it.",
      { text: "The storage figure is now checked every night against the files really in your Google Drive, so files added or removed outside the app are counted correctly. The date of the last count is shown with it.", admin: true },
      "Vet visits of an animal that has died: notes on the visit can be saved again, and finished visits no longer pile up as waiting to be sent to the shelter calendar.",
      "The menu is tidier: Photos to approve is no longer listed in it (open it from its tile on your home screen; an Admin goes through Public face), and Settings now sits at the bottom of the menu, just above Security.",
      { text: "Nightly backups now go to Cloudflare R2 only, and no new copy is put in Google Drive; the backups already in Drive stay there. The Daily backup tile on System status reads R2. The nightly job changes when this release reaches the shelter's Raspberry Pi.", admin: true },
      { text: "A new Visiting vet card: a vet with a login sees only the animals that have visited their clinic, with their medical history, photos and reports, and nothing about money, contacts or where the animal is kept. An Admin links the login to the doctor.", cards: ["visiting_vet"] },
      { text: "My patients now shows a vet's animals from every shelter that has given them the Visiting vet card, in one list with each animal's shelter and clinics. It can be searched, and filtered by shelter or clinic.", cards: ["visiting_vet"] },
      { text: "All bills now shows one line for each bill: date, supplier, what it was for and the amount, with marks for no receipt, a bank slip and voided. Tap a line to open the bill, its receipts and its buttons. The page loads much less.", cards: ["bills"] },
      "Photos: a large photo is now made smaller on your phone or computer before it uploads, so it sends faster and takes less storage. There is nothing to press. Photos of bills and medical paperwork, PDFs, videos and files added through the upload button in the header are sent exactly as they are.",
      { text: "Utilities: a meter reading is now filed under the month the bill covers, not the date it was paid, so a bill paid late no longer shows in the wrong month. A second reading for the same meter and month is refused with a message instead of replacing the first.", cards: ["bills"] },
      { text: "Console: a shelter whose set-up is finished now shows Ready without you entering the authenticator code first. If its website could not be checked, the card says Website not checked instead of Still being set up. Changing anything still needs the code.", platform: true },
    ],
  },
  {
    version: "0.62.0",
    date: "2026-12-28",
    title: "A page for every bill, eight more report subjects, and much faster pages",
    major: true,
    notes: [
      { text: "Bills: each bill now has its own page, with its lines, receipts, bank slips, Change, Void and no invoice. Press the supplier name on the bills list to open it. Links to a bill from elsewhere open that page.", cards: ["bills"] },
      "Pages with small pictures, such as enclosures, contacts, projects and bills, now load them much faster. Tapping a picture still opens it at full size.",
      { text: "Home (Admin): the list of example sentences under Assistant is gone. The typing box and the answers are unchanged, and the examples still show in the assistant panel and on the Assistant page.", admin: true },
      "If the shelter's own server can't be reached, the app now says \"Offline, read only\" and stops anything being pressed until it is back, instead of failing with an error. The red \"You're offline\" bar that could flash up when nothing was wrong has been removed.",
      { text: "The CooperJaidee product pages are closed to visitors for now. CooperJaidee administrators still see them after signing in; everyone else sees an under-construction page. Signing in to a shelter is unchanged.", admin: true },
      "Translations: cards for enclosures, appeals, ways to give, events, shop products and shop links are now headed with the record's name and can open it. The open link shows only if your cards open that record.",
      { text: "System status: the Scheduled jobs tile now also shows the job that files documents held while Google Drive was disconnected, so a failure to file is seen.", platform: true },
      "Expenses, the Tax pack and Translations open much faster. Expenses and the Tax pack show their totals first and open one month or type at a time (the Tax pack has Show every line for printing, and the downloads are unchanged); Translations shows the first 40 of each section with a link to the rest.",
      { text: "Bills list: a bill dated only by month or year now shows when that month or year falls inside the Dated from / Dated to range, and a new tick, Also show bills with no date, brings undated bills back into a dated search.", cards: ["bills"] },
      "Pages open faster and are less likely to time out: links no longer load other pages in the background while you read the one you are on.",
      { text: "The bills list and the Add a bill page open much faster, and the Change button on a bill responds at once. The list now shows 50 bills a page (use Next and Previous), and the words search no longer slows the page. The visit picker offers the 300 newest vet visits plus any a bill already names.", cards: ["bills"] },
      "The Residents page is now just the list of residents, with its search and filters, so you no longer scroll past cards to reach the animals. The cards have moved to a new menu link, Resident care, directly under Residents. It appears only if your cards open at least one of its pages.",
      { text: "System status: the Usage figures (sign-ins, records added, uploads, assistant questions) now count your own shelter only, not every shelter on the platform.", admin: true },
      { text: "Report explorer: three more subjects. Count maintenance jobs raised or completed, shop orders and their value, and the animal reports sent by the public, and open what is behind a bar. Buyers and people who send reports are never named or shown. Each appears only to a login that can already read those records. The Thai and Lao wording has not been read by a native speaker.", cards: ["do_maintenance", "dashboard", "run_merch_shop", "review_animal_reports"] },
      { text: "Report explorer: Weighings is now a subject. Count the times animals were weighed by month, by species, by sex or by size, and open the weighings behind a bar. Notes are not shown, and removed records are not counted. It appears only to a login that can read weights. The Thai and Lao wording has not been read by a native speaker.", cards: ["view_medical", "record_weight", "medical_records"] },
      { text: "Report explorer: Hospital stays is now a subject. Count the times animals were sent to hospital, or add up the days they spent there, by month, by species, by sex or by whether they are still there, and open the animals behind a bar. Notes are not shown. It appears only to a login that can view residents. The Thai and Lao wording has not been read by a native speaker.", cards: ["view_residents"] },
      { text: "Report explorer: Procedures is now a subject. Count operations and treatments by month, by procedure type, by species or by whether they were done at a clinic visit, and open the animals behind a bar. Notes are not shown. It appears only to a login that can read medical history. The Thai and Lao wording has not been read by a native speaker.", cards: ["view_medical"] },
      { text: "Report explorer: Repayments to people is now a subject. Count the repayments made to people who paid bills from their own money, or add up the baht repaid, by month, by who was repaid, by whether it still stands or was undone, or by how many bills it covered, and open the repayments behind a bar. It appears only to a login that can open Owed. The Thai and Lao wording has not been read by a native speaker.", cards: ["repay_people"] },
      { text: "Report explorer: Utility readings is now a subject. Count meter readings, or add up the units used, by month, by property, by utility (electricity, water) or by account, and open the readings behind a bar. It appears only to a login that can open Bills. The Thai and Lao wording has not been read by a native speaker.", cards: ["bills"] },
      { text: "Report explorer: a login that holds only the vaccinations or the prescriptions card can now open it (it showed No access before) and sees only the subjects its cards allow.", cards: ["view_medical", "medical_records"] },
    ],
  },
  {
    version: "0.61.1",
    date: "2026-12-26",
    title: "Type where you want to go, two more report subjects, and Lao across Management and Admin",
    major: false,
    notes: [
      "Translations: a card whose record has no name now shows the text to be translated as its heading, instead of a long code.",
      "Assistant: when a typed sentence could mean two things, it now asks which you mean. Name one, say \"the first\", or say \"either\" to see them all together (Thai works too). The Thai wording has not been read by a Thai speaker.",
      "Assistant: typing where you want to go now also finds jobs and queues, like \"receipts with missing files\", \"record a delivery\" or \"weigh an animal\". It only offers what your cards allow.",
      { text: "Report explorer: Vaccinations is now a subject. Count vaccinations by month, by vaccine, by species or by whether the vaccine is mandatory, and open the animals behind a bar. It appears only to a login that can read vaccinations. The Thai wording has not been read by a Thai speaker.", cards: ["view_medical"] },
      { text: "Report explorer: Bills by supplier is now a subject. Count bills or add up their totals by month, by supplier, by bill type or by whether VAT is printed, and open the bills behind a bar. It appears only to a login that can open Bills. The Thai wording has not been read by a Thai speaker.", cards: ["bills"] },
      "Lao: the whole Management area (the landing page, recurring jobs, stock, purchasing, expenses, the report explorer, cashflow, the dashboard, clinics, diets, medications, contacts and suppliers) now reads in Lao for a shelter set to Lao. It is a machine draft that no Lao speaker has read yet.",
      "Lao: the whole Admin area (Settings, Security, System status, Website settings, Who does what, the reference lists, the facility map and Set up your shelter) now reads in Lao for a shelter set to Lao. It is a machine draft that no Lao speaker has read yet.",
      "Assistant: on the home page, type where you want to go and it takes you there, like \"show me the bills\", \"add a bill\" or \"Panda's page\" (Thai works too). It only offers pages your cards open, and it opens a page without saving anything. The Thai wording has not been read by a Thai speaker.",
      "Home (Admin): a Getting started box shows how many essential set-up steps are done, the next one to do and a link to the full list. It goes away once the essential steps are finished. The Thai wording has not been read by a Thai speaker.",
    ],
  },
  {
    version: "0.61.0",
    date: "2026-12-25",
    title: "The Report explorer covers more, a Home page for Admin, and Lao begins",
    major: true,
    notes: [
      "Vet visits: the time you type when booking or editing a visit is now always read as shelter time, wherever the app is running, and a visit that failed to reach Google Calendar the first time is now retried however many visits there are.",
      { text: "Security: a sign-in that holds no role at your shelter is no longer listed on Settings → Security, and an administrator can no longer act on it, until that person presses Ask to join on the access page. Logins that belong to your shelter are unchanged. A page address typed into a structured-data block can no longer end the block early.", admin: true },
      "Intake: an animal can now be admitted without a size or a starting diet. A missing size is fed as medium. An animal with no diet shows as \"No diet set\" at the top of the Feed Special Diets list and on its Diet page, and its page links to Edit so you can fill in the size. The Thai and Lao wording has not been read by a native speaker.",
      { text: "Report explorer: Adoptions and fosters is now a subject. Count placements started or ended by month, by adopt or foster, by species or by whether they are still open, and open the animals behind a bar. Adopters and foster carers are never named. It appears only to a login that can view residents. The Thai wording has not been read by a Thai speaker.", cards: ["view_residents"] },
      "Lao: the Maintenance pages (board, log a job, job page, bills on a job) now read in Lao for a shelter set to Lao. It is a machine draft that no Lao speaker has read yet.",
      "Admin: Home is now a page of its own, with your pinned cards, the five pages you opened last, what is waiting for review, a link to each subject and the assistant ready to type into. Settings goes back to being settings only. The Google Drive and calendar notices show on Home only when something needs fixing.",
      "Lao: the bills and Expenses pages and the new-resident intake form now read in Lao for a shelter set to Lao. It is a machine draft that no Lao speaker has read yet.",
      "Bills: when a bill you are entering has the same supplier, date and amount as one already recorded, the warning now has an Open this bill link beside each existing bill. You can still record it as a second bill. The bills loader also no longer doubles a bill that is already there: a row with the same supplier, date, amount and animal is skipped, and one with another or no animal is held back and counted for a person to look at.",
      "Bill import: a category or place typed with different capitals (food for Food) now matches. If two have names that differ only by capitals, that row is asked about instead of guessed. The Thai wording has not been read by a Thai speaker.",
      "Bills list: narrow the bills by supplier, date range, amount range, animal or words in a line description, and page through every match instead of seeing only the newest 100. A filtered list can be bookmarked. The Thai wording has not been read by a Thai speaker.",
      { text: "Report explorer: Prescriptions is now a subject. Count prescriptions started by month, by medication, by species or by whether they are still current, and open the prescriptions behind a bar. Doses and notes are not shown. It appears only to a login that can read prescriptions. The Thai wording has not been read by a Thai speaker.", cards: ["view_medical"] },
      "Maintenance: a job can now be about somewhere that is not an enclosure or a zone, like the truck, the front gate or the water pump. Tick Somewhere else and type the place. These jobs show as Elsewhere on the board, the job page and My tasks, and the board's zone filter has an Elsewhere choice. A job with no place at all is still refused. The Thai wording has not been read by a Thai speaker.",
      "Dismissing a page's New mark now follows your login, so dismissing it on the computer also hides it on your phone.",
      { text: "Report explorer: Donations is now a subject. Count gifts or add up the baht given by month, channel, designation or appeal, and open the gifts behind a bar. Donor names are not shown. It appears only to a login that can issue donation receipts. The Thai wording has not been read by a Thai speaker.", cards: ["donations_receipts"] },
      "More of the app is now in Lao: clinic visits, prescriptions, immunizations, blood tests, procedures, medical emails, the resident list and hub, the hospital pages, the area hubs and What is waiting. It is still a machine draft that no Lao speaker has read, and every other screen stays in English.",
      { text: "Website → Contact: a new Languages card lets a shelter tick Lao beside English and Thai, so the Translations page offers Lao drafts. English is always kept. Typed Lao is now recognised as Lao.", cards: ["website"] },
      "Lao is now offered beside English and Thai in the language switch (ລາວ). The Lao is a machine draft that no Lao speaker has read: it covers the menu, the common buttons and the Log Weight page, and every other screen stays in English until it is translated.",
      "Donations: the list of receipts not yet saved to Drive can now be narrowed to a date range, or to a financial year (add fy=2026 to the address). The year starts in the month set for the shelter’s country: January for Thailand, July for Australia.",
      "Report explorer: Deliveries is now a subject. Count the lines received by month, by supplier, by line type or by item, and open the lines behind a bar. It shows only to a login that can record deliveries.",
      { text: "Translations: bill categories (Food, Other and the rest) now appear on the Translations page under Money, so you can give each a Thai name. Expenses and the bill form show it in Thai and keep the typed English otherwise.", cards: ["translations"] },
      "Expenses: the Covers column now shows only in a table where at least one bill covers a month, so tables without any are not padded with an empty column.",
      { text: "Translations: an enclosure’s description (the words after its name) now appears on the Translations page under Places, so you can write and approve its Thai there.", cards: ["translations"] },
      "Cashflow: a new table compares each of the last six months’ forecast with what was actually billed, so you can see whether the estimates are close. It shows only to a login that can also see Expenses.",
      "Report explorer: Blood tests is now a subject. Count tests by month, by test type, by species or by the vet who saw the animal, and open the tests behind a bar. It shows only to a login that can see blood tests.",
      "Expenses page: the total now counts every bill line in the year. A year with more than 1,000 lines used to show a total that was too low.",
      "A page added in a release now appears in its hub in your menu, marked New, even if you have rearranged your layout. Press the x on the mark, or move the page yourself, and the mark goes.",
      "Report explorer: you can now save a chart as a view, rename it, open it again later exactly as you left it, and delete it. A login with the new Share explorer views card can also save a view for the whole shelter.",
      "In Thai, the Expenses year now shows the Buddhist-era year like every other date (2569, not 2026), and the GST label on the bill form has a space before the Thai words.",
      { text: "The UAT refresh page has a Clear history button that removes old finished, failed and stopped refreshes from the list, keeping the latest.", platform: true },
    ],
  },
  {
    version: "0.60.1",
    date: "2026-12-24",
    title: "Special diets list and an animal's enclosure on its Edit page work again",
    major: false,
    notes: [
      { text: "Feed Special Diets shows its list again, instead of \"Couldn't load the special diets\".", cards: ["view_medical", "medical_records"] },
      { text: "An animal's Edit page shows the enclosure it is in again. It had been blank; no animal was moved by it.", cards: ["residents"] },
    ],
  },
  {
    version: "0.60.0",
    date: "2026-12-24",
    title: "Report explorer, a menu you arrange yourself, and one panel to put things on the website",
    major: true,
    notes: [
      { text: "In the Report explorer, click a bar, point, slice or table row to see the same figures broken down for just that group, and the records behind it, 25 at a time. The selection is kept in the web address. A record opens its page only where your cards let you.", cards: ["view_expenses", "view_residents", "view_medical"] },
      { text: "There is now a Report explorer page on The shelter: pick expenses, residents or clinic visits, choose what to measure, how to group it, the time step and a bar, line, area, donut or table chart. Your choices are kept in the web address, and each total says what it leaves out. You only see the subjects your cards let you read.", cards: ["view_expenses", "view_residents", "view_medical"] },
      { text: "A one-off vaccine can now be saved: leave Repeats every blank when adding an immunization type and it is recorded as given once and never due again.", cards: ["edit_reference_types"] },
      { text: "When you type a bill line like \"Lucky Dog 20kg x 7\", the bill form now offers \"Add 7 x 20 kg to stock as\" with a list of your foods. Pick one and saving the bill also records the delivery, so the assistant can answer average cost. Leave it on Not now and nothing changes; you never have to use it.", cards: ["bills", "record_delivery"] },
      { text: "You can now ask the assistant what a food costs on average: \"average cost of a 20 kg bag of Lucky Dog\". It answers the average paid per pack and per kilo over the last twelve months (or the months you name), after discounts, and says how many purchases it used and how many had no pack size recorded. It needs the expense report, Bills and a delivery card together.", cards: ["assistant", "view_expenses", "bills", "record_delivery"] },
      { text: "A campaign's page now has one Publish button, in the \"Put this on the website\" box. The second Publish and Take down buttons beside it are gone; marking the goal reached, reopening, closing and deleting a draft are unchanged.", cards: ["run_appeals"] },
      { text: "A shelter created from Platform now arrives filled in with its default pages, bill kinds and settings, instead of empty until Seed defaults is pressed.", admin: true },
      { text: "Who paid on a bill now lists only the people marked Can pay for things. Tick it on a contact's page or on a sign-in in Settings → Security (it lets nobody do anything, it only lists them), and anyone already named on a bill stays shown on it. A new I paid for this tick on the bill form and when you photograph a receipt records that you paid with your own money, and remembers your last choice.", cards: ["bills", "contacts"] },
      { text: "Settings \u2192 Remembered names now opens for a login that holds only the animal-names or the stock-names card, and shows just the tab it may use. Set up your shelter is now for the Admin only.", cards: ["view_residents", "record_delivery", "suppliers"] },
      "You can now arrange your own left-hand menu: Account \u2192 Your menu layout shows each subject as a box. Drag a page into another box, use Replicate to show the same page in more than one box, and Delete a copy when you no longer want it. The page itself always stays in one box, and Reset to default puts everything back. It changes only how your menu is laid out, never what you may open.",
      { text: "Adding a delivery, a clinic, a medicine, a unit, a blood test type, an immunization type or a procedure type now has its own page, and each list is just the list with an Add button at the top.", cards: ["contacts", "edit_reference_types"] },
      "The manual now names the page to open (for example the Suppliers page or the Diets page) instead of a path through the Management, Operations or Settings menus, which the new left-hand menu no longer has.",
      { text: "The left-hand menu now has one link per subject (Residents, Money, Place and things, People, Public face, The shelter) and each opens its page; the long folding list and the Operations and Management links are gone. Residents shows its subject tiles at the top of the animal list.", cards: ["view_residents", "bills", "enclosures", "contacts", "website", "dashboard"] },
      "Account \u2192 Home screen icons now has a search box: type part of a page name (in English or Thai) and only the matching icons stay, and clearing it brings them all back.",
      { text: "Bills now opens its own page under Money, holding every bill, what is owed, utilities, vet costs, imports and settings. Medical and Set up pages now say what each tile is for, Security sits on The shelter, and \u201cAnimals\u201d in the menu groups now reads \u201cResidents\u201d.", cards: ["bills", "view_residents"] },
      { text: "The left-hand menu\u2019s subject headings now have a page of their own: Residents, Money, Place and things, People, Public face and The shelter, each a grid of the pages you may open with a sentence on what each is for. Medical (under Residents) and Set up (under The shelter) open pages of their own. The Operations, Management and Settings pages still work.", cards: ["view_residents", "bills", "enclosures", "contacts", "website", "dashboard"] },
      { text: "An origin can now be archived from Settings \u2192 Origins, so it stops being offered when an animal is registered. Its animals keep it, with its story and photos, and it can be restored any time.", cards: ["edit_origins"] },
      { text: "An adoption update now has one Put this on the website panel on its edit page: whether its photos and words are approved and whether it is shared, with each press offered only if your cards allow it.", cards: ["adoption_news", "approve_text", "approve_photos"] },
      { text: "A project folder and an animal\u2019s Edit page now each have one Put this on the website panel: what is done and what is still to do (photos, words, listing), with each press offered only if your cards allow it.", cards: ["project_folders", "residents"] },
      { text: "A fundraising event can now have a start and end time and a map link. The website shows the time beside the date, and a Get directions link on the event page.", cards: ["run_fundraising_events"] },
      { text: "Settings \u2192 Remembered names now has a Stock names tab, and an animal-name form on the Animal names tab: type a name a document uses and pick what it means, and the loaders read it before their old lists.", cards: ["suppliers", "residents"] },
      { text: "An animal that came from a group with a recorded story now shows a link on its page to read that story and see the rescue photos and videos.", cards: ["view_residents", "residents", "edit_origins"] },
      { text: "There is now an Origins page in Settings: list the places groups of animals came from, fix a misspelt name, set the date, write the story, and add the rescue photos and videos. They show on that page only, never on an animal's own gallery, and nothing there is public.", cards: ["edit_origins"] },
      { text: "An enclosure's description (for example Hallway Small Dogs Only) now shows after its name on the Enclosures list, and can be edited in Settings. The tag still carries the short name only. The tag page also has a zone filter, so one download is one zone.", cards: ["enclosures"] },
      { text: "An animal\u2019s page and its Edit page open again, instead of showing \"This page couldn\u2019t load\".", cards: ["view_residents", "residents"] },
      { text: "Making a bill from a payment slip now remembers the name printed on the slip for the supplier you chose, so the next slip with that name is matched to it. If the same name is later chosen for two suppliers, it asks you instead of picking one.", cards: ["suppliers"] },
      { text: "Settings now shows what is waiting for a person (photos, bills, medical emails and so on) next to your pinned cards, with a link to the full list.", cards: ["review_hub"] },
      { text: "Platform console: a country's tax, currency and zone are now entered once and every shelter in that country follows them. Each shelter just picks its country.", admin: true },
      { text: "The assistant now only offers to record a weight, a vaccination, a move, a hospital stay, a booking, a death or a placement when your cards let you save it, instead of offering it and then refusing.", cards: ["assistant"] },
      { text: "An event now has one \"Put this on the website\" box that says what is still outstanding (cover photo, photo approval, words approval, publishing) and gives you each button you are allowed to press right there.", cards: ["run_fundraising_events"] },
      { text: "A campaign now has the same \"Put this on the website\" box: the story, words approval and publishing in one place, with each button shown only if your cards let you press it.", cards: ["run_appeals"] },
      { text: "A sterilisation drive now has the same \"Put this on the website\" box, showing whether its words are approved and letting you open it to the public or put it back to a draft.", cards: ["website"] },
      { text: "When a bill line has no tax figure typed, the tax worked out for it now uses your shelter's own tax rate instead of always 7%.", cards: ["correct_bills"] },
      { text: "What is waiting now shows a graph of how the total waiting has changed over the last month, for anyone who can open that page.", cards: ["review_hub"] },
    ],
  },
  {
    version: "0.59.3",
    date: "2026-12-22",
    title: "Animal names remembered, a media page for each animal, pinned settings",
    major: false,
    notes: [
      { text: "Remembered names now has an Animal names tab. When a person corrects which animal a vet document belongs to, the name on the document is remembered, so the next document with that name is matched. Two animals with one name are always asked about, and a deceased animal is offered but never applied on its own.", cards: ["residents"] },
      "An animal's page on the website now shows its cover photo and a link to a separate page with all its photos and videos, so the page loads fast and videos only download when played.",
      { text: "Adding a bill now has its own page (Add a bill), and the Bills list is just the list, with an Add a bill button at the top.", cards: ["correct_bills"] },
      { text: "Settings now has a Pinned section and a Recently used section at the top: pin the cards you open most, and the last five pages you visited are one tap away.", admin: true },
    ],
  },
  {
    version: "0.59.2",
    date: "2026-12-22",
    title: "Adopter videos, Thai tag pages and remembered slip names",
    major: false,
    notes: [
      "The update form on the adoption pages, the one that needs no account, now lets an adopter send a short video (MP4 or MOV, up to 40 MB) as well as photos. Staff can play it on the news from the adoption pages screen before deciding what to do with it.",
      "The page you get when you tap or scan an animal or enclosure tag now has an EN / ไทย language button at the top, so a visitor whose phone is in English can read it in Thai.",
      "Attaching a payment slip to a bill now remembers the name on the slip for that supplier by itself, so the Remember tick is gone. A new Remembered names page, opened from Suppliers, lists every remembered name and lets a login with the Suppliers card forget a wrong one.",
      "The Files page now shows who uploaded each file to anyone who can open it, instead of a dash.",
      "Uploads not yet filed now shows who uploaded each item to anyone who can see the list, instead of a dash.",
      "A date that is not on the calendar, such as 31 February or 29 February in a year that is not a leap year, is now refused wherever a date is typed in (weights, vaccinations, moves, hospital stays and more) instead of being quietly moved to March.",
      { text: "A bill or medical document that arrives by email now keeps the words of the email as well. Open the card in the Bills inbox, or the document on the Medical emails page, and press \u201cWhat the email said\u201d to read it. An email with no attachment is kept too, under the emails that could not be filed. The text is only shown, never copied into anything. Emails that arrived before this update have none.", cards: ["bills", "medical_triage"] },
      "The red \u201cyou\u2019re offline\u201d bar no longer flashes up when you move from one page to another. It still appears when the connection really fails.",
      "A bill saved, a payment recorded, or a vaccination or blood test due date worked out between midnight and 7 am now takes today\u2019s date instead of yesterday\u2019s.",
    ],
  },
  {
    version: "0.59.1",
    date: "2026-12-21",
    title: "What is waiting, payment slips that find their bill, more files held.",
    major: false,
    notes: [
      { text: "The playing cards page now lists only animals that have a photo approved for the website, and says under the list how many are not shown and why. Searching for one of them tells you it has no photo, instead of finding nothing.", cards: ["print_signage"] },
      "On the page where an adopter sends news, a phone now offers videos as well as photos when they tap to add a file. A kind of video we cannot take, such as 3GP or WebM, is refused on the page with a sentence that names it and asks for an MP4 or MOV clip, before anything is sent.",
      { text: "On All bills, a bill that already has pages now also says when another page of it is being kept until Google Drive is reconnected, with how many. Before, only a bill with no pages said so, and only for the first forty. The line goes when the page is filed.", cards: ["bills"] },
      { text: "The Translations page now lists only your own shelter's words, and its counts match What is waiting exactly. A text a machine has drafted now counts as waiting for approval, not as missing.", cards: ["translations"] },
      { text: "System status now shows a small graph of how much is waiting in your shelter over the last month, with an arrow and a percentage: more waiting, less waiting or no change, and over how many days. It fills in one day at a time from this release, so for the first days it says there are not enough days yet. A day with no number is a gap in the line, never a zero. A rise is not a fault: it tells you where help may be needed. The graph has a link to What is waiting.", admin: true },
      { text: "The console now has a card for each shelter with the same graph of how much is waiting there over the last month, an arrow and a percentage. Open a card to see the numbers for each list. It fills in one day at a time from this release. There is nothing to press on the cards: they are for reading.", platform: true },
      { text: "What is waiting now takes you to exactly what each line counted. Each photo line opens its own tab on the approval page, and the tab stays after a refresh. Bills with no supplier opens All bills already filtered to them, and Payment slips opens the slips on Bills. Receipts not yet saved to Drive opens a list with a Save to Drive now button on each, and Uploaded documents not yet filed opens a new page where you can file a document or discard it. You only see documents your own access reads, and the page says when there are others you cannot see.", cards: ["review_hub", "approve_photos", "bills", "record_bill", "donations_receipts"] },
      { text: "While Google Drive is disconnected you can still add a photo of an animal nobody has named yet, tagged to a place or saved for later. The photo is kept, the screen says it is held and not saved, and when Google Drive works again it is filed to be named later under Who\u2019s in the photo. It is never public and never on a resident until a person names it. Admins also have a new page, Files held for Google Drive, under Settings: it lists what is waiting, who added it, when the holding area closes and why the last try failed, with a Try again now button, and the What is waiting tile for held files now opens it. Files kept for a resident, a bill or a record are now also filed by the timer as soon as Google Drive works, without waiting for the next upload.", cards: ["add_photos", "publish_resident_photos"] },
      { text: "While Google Drive is disconnected you can still add the photo of a bill when you record a delivery, on the phone steps and on the full form. The delivery saves, the photo is kept, and the screen says it is kept and will be filed on that same bill, or on the waiting invoice, when Google Drive is connected again. It is never shown as added. A bill with a kept photo is no longer listed under Awaiting a document, and the bill, or its waiting card on Bills, says how many photos are waiting. If the kept-files area is full or has expired you are told the photo was not kept.", cards: ["record_delivery", "bills"] },
      { text: "When two payment slips could belong to the same bill, the warning on Bills now names the other slip too, by its date, payee and amount, beside the bills. You only see slips you can already see.", cards: ["bills"] },
      { text: "A payment slip can now carry its own transaction ID, typed where you type the payee, on a waiting slip, when you add a slip to a bill and when you record a repayment. If another slip already has the same ID, Bills says the payment is already recorded before anything is saved, and you choose to stop or to keep both. You only see which bill it is when you can already open it. The ID is optional, and slips without one are left as they are.", cards: ["bills"] },
      { text: "There is now one page that shows everything in the shelter waiting for a person: What is waiting, in the menu under Operations. Each queue has a tile with its number: photos to approve, website changes, public text, medical emails, bills, bills with no supplier, files held for Drive, uploads not yet filed, receipts not on Drive, news from the website, records awaiting a document, and translations. A padlock means your cards do not open that list, but you still see how many are waiting, so you can notice a queue growing and tell the person who can clear it. Tap a tile without a padlock to open the queue. If a number cannot be counted the tile says so instead of showing zero. Every role that exists today has been given the new What is waiting card, and it can be taken away in Settings, Who does what.", cards: ["review_hub"] },
      { text: "The page that makes QR tags is now called Enclosure tags, in the Enclosures screen, the page heading and the manual, instead of Kennel tags. The two downloads are now named enclosure-tags-sheet.svg and enclosure-tags.zip.", cards: ["enclosures"] },
      { text: "While Google Drive is disconnected, the New blood test, New procedure and New maintenance job forms now take a file. The record saves, the file is kept, and the screen says so in words: kept, and filed when Google Drive is connected again. A kept file is never shown as saved, and if the kept-files area is full or has expired you are told that file was not kept.", cards: ["residents"] },
      { text: "Donation receipts that have been saved to Drive now show on the Files page. Open Files, then Finances, then Donations, then the year. Each file is named by its receipt number (the donor\u2019s name is not shown), and a voided receipt is marked as void. You only see them if your access lets you read donation receipts as well as browse files.", cards: ["donations_receipts", "browse_files"] },
      "The Add file buttons on Awaiting a document now take you straight to the place where the file is added: a blood test opens the resident\u2019s Blood Tests with that test in view, a photo opens the resident\u2019s Photos, and a bill that is not among the newest on All bills is now shown at the top of the page instead of being missing. The Search box on that page is now full width on a phone. On the Residents list, the tick box is easier to hit on a tablet.",
      { text: "A waiting payment slip now suggests the bill it most likely belongs to. Open the slip on Bills: if it has an amount and the day of the payment, the bill with the same amount on the same day is shown first, with the reason (same amount, same day, same supplier) and an Attach to this one button. If the same supplier has a bill that day for a different amount, it is shown with the difference, so a part payment is easy to spot. When two bills or two slips fit equally well nothing is guessed: they are listed for you to check. A slip with no amount, or no day typed, says what to type. Slips that look like staff pay, personal payments, lump reimbursements or gateway payments say so beside Make a new bill. Nothing is attached by itself.", cards: ["bills"] },
      { text: "The Expenses download and the tax pack\u2019s expenses file now end with an Invoice number column, so an accountant can match a line to its paper invoice. The number is written exactly as saved and repeated on every line of its bill; a bill with no number leaves the cell empty. Excel may show 00123 as 123 when you open the file, so format the column as text first if the leading zeros matter. The Expenses page itself is unchanged.", cards: ["view_expenses", "tax_pack"] },
      { text: "Awaiting a document, the list of records saved without their file, now has a way in for everyone who can open it. Open Operations in the menu and tap Awaiting a document: it is there for anyone whose access reads bills, blood tests, clinic visits or residents, not only for people who hold Bills. You still see only the kinds of record your own access lets you read, and the button to add a file only where you may add it.", cards: ["bills", "view_medical", "view_residents", "medical_records"] },
      { text: "A payment slip that matches no bill can now start a new one, when a person decides. Open the slip on Bills and tap Make a new bill from this slip: the bill form opens with the slip\u2019s amount and date, and saving it keeps the slip on the new bill as its payment slip. Attaching to a bill that already exists is still the first choice, and if a bill of the same amount sits within a week of the slip you are shown it first and can attach to it instead. A slip never makes a bill by itself, and slips for staff pay, personal payments or lump reimbursements should be left alone. The new bill waits for its invoice like any bill with only a slip.", cards: ["bills"] },
      { text: "An adoption update can now be words, a picture or video with no words, or both. The website form no longer insists on words (it asks for words or a picture), and staff can share a picture-only update on the website from the website updates page or from the resident\u2019s own form; it still needs the picture\u2019s own approval before anything is public. An update with neither is still refused. If someone sends only a picture and it fails to arrive, the form tells them nothing was sent, and the inbox shows a plain note instead of a blank message.", cards: ["adoption_news"] },
      { text: "A bill whose invoice will never come can now say so. On All bills, a bill that has a payment slip but no invoice has a new button, The invoice will never come: choose Lost, Damaged beyond use or Never issued, add a note if you like, and the bill leaves Awaiting a document. It is still easy to find: the new filters on All bills list the imported bills and the declared ones, and Take this off puts the bill back. Bills brought in from old paperwork are now marked as imported, so they are not chased either.", cards: ["bills"] },
      { text: "The Excel download on All bills and Utility bills now has an Invoice number column at the end, repeated on every line of a bill. A number such as 00123 is written exactly as saved; Excel may show it as 123 when you open the file, so format the column as text first if the leading zeros matter.", cards: ["bills"] },
      "The Residents list now shows 50 residents at a time, with Previous and Next at the bottom and a count of the whole list at the top, so it opens quickly however many animals there are. Sorting by Zone, Enclosure or Location puts the whole list in order, not just the page you are on, and the spreadsheet download still contains every resident that matches. Ticks are cleared when you change page.",
      "While Google Drive is disconnected, a photo you give to a resident through Add photos, the Add a file button, Add Medical Photos or Add Shelter Photos is now held instead of refused: you are told it is waiting, and when Drive is connected again it is filed in its place, a Shelter photo still waits for approval and a Medical photo stays Medical. A photo with no resident (a place, or saved for later) and a video still need Drive.",
    ],
  },
  {
    version: "0.59.0",
    date: "2026-12-19",
    title: "Holding area for files, payment slips, invoice numbers",
    major: true,
    notes: [
      { text: "A new page, Awaiting a document (reached from All bills), lists every bill, blood test, past clinic visit and resident without a photo that was saved without its file, oldest first. You can filter by type and date, search by supplier, animal or amount, and open a record to add the file; it leaves the list by itself once the file is there.", cards: ["bills"] },
      { text: "A new merchandise product, and a new shop on the Shop page, now needs a photo, because something with no picture does not sell. Without one the form says so and keeps what you typed, and a product or shop without a photo cannot be switched on. Existing ones with no photo stay as they are, and you can still change their price or stock; you will see a note asking for a photo. While photo storage is not connected, the form for a new product or shop is switched off and says why.", cards: ["run_merch_shop", "manage_shop_page"] },
      "While Google Drive is disconnected, a photo added to a maintenance job or to a resident is now held instead of refused: the job or resident is kept, you are told the photo is waiting, and a count shows on the job and on the resident\u2019s Photos tab. When Drive is connected again the photo is filed in its place, and a resident photo still waits for approval before anyone outside the shelter can see it. Videos cannot be held and still need Drive. A shelter that has never connected Drive is unchanged.",
      { text: "While Google Drive is disconnected, a file added to a blood test or a procedure is now held instead of refused: the test or procedure is kept, you are told the file is waiting, and it appears on the record once Drive is connected again. A shelter that has never connected Drive still cannot add files.", cards: ["medical_records"] },
      { text: "Bills now have an optional Invoice number, the number printed on the supplier\u2019s paper. Type it when you enter a bill or save one from the waiting list; leave it blank for a handwritten receipt. It shows on each bill in All bills, and you can find a bill by typing all or part of the number above the list. If the same supplier already has a bill with that number you are asked before saving a second one.", cards: ["bills"] },
      "Importing bills from a file now accepts an optional invoice_number column, the number printed on the supplier's receipt. Leave it blank when there is none; files without the column load as before, and the downloadable template shows it.",
      "The public Report an animal form and the Sterilisation sign-up form now tell the database which shelter they are for. On the test copy, a report (with and without a photo) and a sign-up were each saved and read back under the right shelter, and a full drive still refused a second sign-up. Whether any were lost on the live site is still being checked.",
      "A bill photo that fails to upload no longer makes the bill disappear: the card stays in the waiting list marked as having no photo, and you can add the photo again or type the bill in. A receipt recorded on a maintenance job can now be sent for review without a photo, like a typed bill. A report of an animal found is no longer lost if its photo cannot be saved: the report is sent and you are told the photo did not attach.",
      { text: "A lab report for a blood test can now be attached at any time, including for a resident who has died, when you add the result and afterwards. Before, a report that arrived a week late had nowhere to go.", cards: ["medical_records"] },
      "A request to join a shelter, from someone who works at another one, now counts with the other access requests on System status and as the Review access requests task on My tasks, so it no longer waits unseen. Only how many and since when are shown; who is asking stays on Security. The manual has a new topic on asking to join.",
      { text: "When you attach a payment slip to a bill, a person who can edit Suppliers is now offered to remember the slip\u2019s payee name for that bill\u2019s supplier, so the name is known next time. An emailed slip arrives with no payee, so a box to type it appears on the slip. Attaching never depends on remembering the name.", cards: ["bills", "suppliers"] },
      "Adding a doctor\u2019s report to a clinic visit no longer asks for a report date. The report is filed under the date of the visit itself.",
      { text: "A payment slip emailed to the Bills address with the word slip (or สลิป) in the subject now arrives already marked as a slip. It still waits for a person to attach it to a bill, and Not a slip undoes a wrong guess.", cards: ["bills"] },
      { text: "On Bills, a photo can now be marked as a payment slip. A slip waits in its own list until you attach it to a bill that already exists, and a slip never makes a bill. Slips that match nothing stay listed, so you can see which receipts are still to chase.", cards: ["bills"] },
      "While Google Drive is disconnected, you can now add a page to a doctor\u2019s report on a clinic visit, and a receipt photographed on a maintenance job. The file is held, not lost: the visit says how many pages are waiting, and when Drive is connected again the page appears on the visit and the receipt reaches the Bills inbox with its job. (The amount and note typed for a held receipt are not kept; add them when it arrives.)",
      { text: "On a bill with a Discount line, the discount now takes its own share of the VAT, as a minus, worked out for you like any other line. A discounted bill with the receipt's VAT typed in now saves without you entering each line's VAT.", cards: ["bills"] },
      "A person who works at more than one shelter can no longer have their password changed, their two-step reset or their login deleted by one shelter's admin. Those options are not shown for them, and an admin can still remove their role at their own shelter.",
      "A person who works at one shelter can now ask to join another from the sign-in page there. The request shows on that shelter\u2019s Settings \u2192 Security list, where an administrator approves it with a role (that shelter only) or dismisses it. Nothing changes at the person\u2019s other shelter.",
      "Product admin: when a UAT refresh fails, a Continue button picks it up from the tables already copied instead of starting all over.",
      "While Google Drive is disconnected, a red banner now says that files sent in are being held, not lost, and to contact your administrator. Admins also see how many files are waiting and how many days are left before the holding area closes, on the Drive status line, and get a daily email until Drive is reconnected.",
      { text: "Files now opens on the same folders as the shelter's Drive: Residents, Projects and Finances, with each area inside them, and Bills split by year (a bill with no known day shows under Undated).", cards: ["browse_files"] },
      { text: "Bills has a new page, Veterinary care per animal: pick two dates and see what was billed for each animal's vet visits, with a CSV download. It counts vet care only, not medicine, and is not the full cost of an animal.", cards: ["bills"] },
      { text: "A supplier now has an Is a vet box. Medicine bought from a supplier with it ticked carries VAT, and a new clinic starts with it ticked. Suppliers already marked as a vet by their kind of bill are ticked for you, so no existing bill changes.", cards: ["suppliers"] },
    ],
  },
  {
    version: "0.58.0",
    date: "2026-12-18",
    title: "One bill list with discounts, deposits and who paid; prescriptions from the vet's report; and Google Drive watched, held and repaired.",
    major: true,
    notes: [
      { text: "Settings → System status now says how big the copy of Google Drive on the shelter's own computer is and how much room is left, warns when that disk is filling up or nearly full, and says roughly how many days of room are left. It never sends an alert email about it.", admin: true },
      { text: "Clinics and suppliers are now one list, so a business you both buy from and take animals to is entered once. A clinic's contact details are now its phone, address and map link, shared with its supplier record. Removing a clinic keeps it in Suppliers.", cards: ["contacts", "view_contacts", "view_medical", "suppliers"] },
      { text: "While Google Drive is disconnected, you can still add a bill from the Bills page or with Add a file. It is kept and waits for Drive to be reconnected. Once Drive is reconnected it is moved into the Bills inbox by itself.", cards: ["record_bill", "bills"] },
      { text: "On the Drive links page a missing photo or document can now be pointed at the right file, or have its link removed (what was there is kept). Where the shelter's Pi still holds a copy of a removed file, the page says so.", cards: ["drive_links"] },
      { text: "If the shelter's Google Drive connection stops working, emailed bills and medical documents are now kept for up to 7 days instead of being bounced back to the sender. When the connection is working again they are moved into the Bills inbox or the Medical emails page by themselves, once each. A held bill keeps the supplier its sender matched.", cards: ["bills", "medical_records"] },
      { text: "New Prescription exceptions page under Management: prescriptions with no medicine arriving, and medicine on bills with no prescription. Medicine the owner supplies is left out.", cards: ["bills"] },
      { text: "A prescription can now be added straight from the doctor's report on a clinic visit. The form proposes a dose from the latest weight, warns when the animal is already on that medicine and can replace the old course, and can be marked as supplied by the owner.", cards: ["medical_records", "record_vet_care"] },
      "Somebody signing in who has not been given a role yet now gets a page telling them so, instead of being signed straight out again with a refusal. It says their sign-in is itself the request an administrator sees, and that no email is sent about it, so they should contact the shelter. If they already have access at another shelter it says that instead, because nobody at this shelter can see them yet.",
      { text: "A new event's cover picture can now be chosen while you add the event, instead of saving first and going back in.", cards: ["run_fundraising_events"] },
      { text: "Vet costs typed on a visit before bills have become bills, so they now show on Expenses as Vet appointment bills. The dashboard's monthly clinic spend now counts vet bills.", cards: ["view_expenses", "dashboard"] },
      { text: "The Translations page now opens on what needs review: the counts and filter come first, and the Product site lines below them leave out approved ones until you ask for them.", cards: ["translations", "view_translations", "propose_translations", "approve_product_translations"] },
      { text: "A new project folder now asks for its date, and its Google Drive folder is named with the date first. Changing the date renames the Drive folder.", cards: ["project_folders"] },
      { text: "New Tax pack page for the accountant (given to no one yet): pick a range of months and see expenses by type with every receipt, the donation receipts issued in the same months, and a spreadsheet of each. It changes nothing. It needs the new Tax pack card.", cards: ["tax_pack"] },
      { text: "A deposit that will never come back can now be closed. On Expenses, Deposits not yet settled, press Close deposit, choose what the money was for and give a reason; the expense total does not change. It needs the new Close deposits card, given to no one yet.", cards: ["close_deposits", "view_expenses"] },
      { text: "A bill can now say who paid for it, when a person used their own money. Choose them under Who paid when entering the bill.", cards: ["bills", "correct_bills"] },
      { text: "New Repay people page (given to no one yet): what each person is owed for bills they paid, recording the transfer that repays them with its slip, and undoing it. A repayment is not counted as an expense.", cards: ["repay_people"] },
      { text: "The Settings warning about photo storage is now in plain words, says whether Google Drive was never connected or has stopped working, and has a button to the page where it is connected. The alert email about it now names that page.", admin: true },
      "New files are now named in Google Drive by date and kind, for example 261216 - Blood test - scan.pdf, with the original name kept at the end. A resident's photos are filed by year, and blood tests and procedures together under Medical. Files already in Drive have not been moved or renamed.",
      "The Add a file button has moved from the bottom right corner to the top of the screen, so it no longer covers buttons such as Next and Register. On a phone, scroll to the top to reach it.",
        "When photo storage (Google Drive) is not connected, or has stopped working, the buttons that add photos and files are now greyed out and say why, instead of failing after you have chosen a file.",
      { text: "A supplier can now record its email domains (Management, Suppliers, Edit). When a bill arrives by email signed by one of them, the Bills inbox fills in that supplier; emailed bills from anyone else are held in their own list to be checked first.", cards: ["bills", "suppliers"] },
      { text: "The Expenses download has a new last column, Payment slip, saying yes or no for each bill.", cards: ["view_expenses"] },
      { text: "New Medical emails page and card (given to no one yet): documents sent to a medical address will wait there for a person to say what each is and which resident it is about, then file it. This is the manual first version, and nothing is read off the document. Email delivery is not switched on yet.", admin: true },
      { text: "Expenses has a new list, Deposits not yet settled: each deposit from any supplier that later bills have not fully taken off, with its age, what has been settled and what is left.", cards: ["view_expenses"] },
      { text: "A vet visit shows the pages of the bills that name it, on its edit page too.", cards: ["bills"] },
      { text: "Bills now takes discounts and deposits. Discount and Deposit are ordinary types of bill line, and only those two may be typed with a minus (a discount is a minus line; the form refuses a minus on anything else). On a Deposit line, \"Settles deposit\" lists the deposits still open, for any supplier, and fills in the amount as minus what is left; a bill that totals less than zero is allowed only when a line settles a deposit, and is labelled a refund. A deposit bill whose Deposit line another bill has settled cannot have that line removed. The new Thai wording has not been read by a Thai speaker.", cards: ["bills"] },
      { text: "The old separate utility, general and maintenance bill records are gone: every bill is now on the one bill list. Who does what no longer lists the three old bill permissions; the Bills and Correct bills cards work as before, and Correct bills can now see every job bill's photos.", admin: true },
      { text: "The app now checks every night that the photos and documents it points at are still in Google Drive. The Drive links page lists any that are missing, and old storage entries for deleted files can be cleared there. It needs the Drive links card, given to no one yet.", cards: ["drive_links"] },
    ],
  },
  {
    version: "0.57.3",
    date: "2026-12-16",
    title: "A payment slip on a bill, suppliers filtered by kind, and a vet visit that shows its invoice pages",
    major: false,
    notes: [
      { text: "A bill can now carry a payment slip (a bank or PromptPay screenshot) as well as its tax receipt. On the Bills page, press Add a payment slip under the bill. Slips are listed apart from the receipt, never count as a receipt, and Expenses says Payment slip filed on a bill that has a slip but no receipt.", cards: ["bills"] },
      { text: "Settings, Suppliers: choosing a kind of bill now lists only the suppliers set to that kind (or a group it sits in or under). A new \"No kind set\" choice lists the suppliers with no kind yet, and the note saying they appear under every kind is gone. What a supplier may be billed for is unchanged. The new Thai wording has not been read by a Thai speaker.", cards: ["suppliers"] },
      { text: "A vet visit now shows the invoice pages filed on its bill to anyone who can open the visit, even without access to Bills. They see the pages only: no amounts, and no other bill.", cards: ["view_medical"] },
      { text: "The two Bills pages in the menu now say what they are: \"Bills\" is the one screen for entering and listing every bill, and \"Utility costs by month\" is the monthly utility report. Settings, Bills, Kinds now says that ticking a group covers every kind beneath it, including kinds added later. Nothing behaves differently. The new Thai wording has not been read by a Thai speaker.", cards: ["bills"] },
    ],
  },
  {
    version: "0.57.2",
    date: "2026-12-14",
    title: "Refresh UAT actually refreshes: the schedule now calls the step that copies the tables",
    major: false,
    notes: [
      { text: "Refresh UAT on the product console now does what it says. Until now the schedule never called the step that copies the tables, so a refresh was started and then sat on Waiting with nothing happening. The note shown on a refresh that is still waiting has been rewritten to say what to check instead of naming one cause. The new Thai wording has not been read by a Thai speaker.", platform: true },
    ],
  },
  {
    version: "0.57.1",
    date: "2026-12-14",
    title: "A bill from the vet visit, Expenses opening again, and Add person for someone who already has a login",
    major: false,
    notes: [
      { text: "Add a bill on a vet visit now opens the bill form with the animal, the visit and its date filled in, and you can attach the invoice as you save. It replaces adding an invoice photo to the visit itself, so it is offered to people who can enter bills. Older invoices stay on the visit, and invoices on a bill for the visit show there too. The Thai wording has not been read by a Thai speaker.", cards: ["bills","correct_bills"] },
      "Settings, Security: setting up 2-step verification no longer has a deadline. Once someone is made an administrator it stays open until they have set up their authenticator app, so nobody has to ask for it to be opened again. There is new wording in Thai.",
      { text: "Management, Expenses opens quickly again with a full year of bills, where it could stop with \"Couldn't load the expenses\". A vet bill whose invoice was filed on the vet appointment now shows that invoice as its receipt, on Expenses and on the bill itself, which says \"filed on the vet visit\". Nothing was moved or copied. The new wording is in Thai too.", cards: ["view_expenses", "bills", "correct_bills"] },
      "The release email now carries your shelter's own logo, where you have set one. There is no new Thai wording.",
      "The Suppliers card works on its own again: someone holding it can see the supplier list, add, edit and archive a supplier, open its branches and pick its kinds of bill. When adding a Shelter Friend, a brand-new supplier is offered only to someone who also holds the Suppliers card. There is no new Thai wording.",
      "Settings, Security: Add person now works for someone who already has a login, for instance because they work at another shelter on CooperJaidee. They are given access here with the role you choose, keep signing in as they do now, and no new password is made. Someone already in your list is pointed to their row instead. The new wording is in Thai too.",
    ],
  },
  {
    version: "0.57.0",
    date: "2026-12-13",
    title: "One bill path: every bill on All bills, receipts recorded then checked, and Expenses you can read by type, supplier or month.",
    major: true,
    notes: [
      { text: "A type of bill can now be moved into a group or out of one in Bills settings, groups can be more than two deep, and you choose what a new type's bills ask for. No bill is changed by a move. The Thai wording has not been read by a Thai speaker.", cards: ["bills", "correct_bills"] },
      { text: "Expenses now subtotals each group of bill types, with the types inside it listed underneath. The spreadsheet's group column names every level. The Thai wording has not been read by a Thai speaker.", cards: ["view_expenses"] },
      "If you are asked for a second sign-in step and have no authenticator app set up yet, the page now says so and that an administrator at your shelter has to allow it. The Thai wording has not been read by a Thai speaker.",
      { text: "Add many bills from a spreadsheet is back on the Bills page, and each row now becomes a bill on All bills. A meter reading written in a utility bill's description is saved with it when the row names an account. A vet bill without a named animal, or a utility bill without its place, is refused with the reason. The Thai wording has not been read by a Thai speaker.", cards: ["bills", "correct_bills"] },
      "When a sign-in is turned away because the account is not set up yet, the page now says no mail is sent and who to contact, instead of saying an administrator has been told. The Request access link is now called How to get access. The Thai wording has not been read by a Thai speaker.",
      { text: "Expenses can now be read by type, then supplier, then month, down to each day. Bills that name no supplier are grouped together. The spreadsheet download has one row for each line of a bill, with the supplier and VAT. The Thai wording has not been read by a Thai speaker.", cards: ["view_expenses"] },
      { text: "A clinic visit's cost is no longer typed on the visit. Enter the vet's bill on All bills with a Vet appointment line that names the animal and, if you like, the visit: the visit then shows that amount. Costs typed before stay as they were. The Thai wording has not been read by a Thai speaker.", cards: ["bills", "correct_bills", "book_clinic_visits", "medical_records", "view_medical"] },
      "If Google or Microsoft refuses a sign-in, or new accounts are not being accepted, the sign-in page now says so instead of only saying the sign-in did not finish. The Thai wording has not been read by a Thai speaker.",
      { text: "A bill added on a maintenance job is now an ordinary bill, so it also appears on All bills and can be corrected or voided there. With the Record a receipt card you can photograph a receipt on the job itself, and it keeps the job until someone with the Bills card checks it. Older job bills stay as they were and still count. The Thai wording has not been read by a Thai speaker.", cards: ["bills", "correct_bills", "record_bill"] },
      "The shelter's logo on the sign-in page and in emails loads sooner.",
      { text: "Receiving a delivery counts the stock at once, and the invoice is now optional. With the Bills card and a total typed, it is saved as a bill straight away. Otherwise it waits on the Bills page, with the items and prices filled in, for someone with that card to check, and it counts in no expense figure until then. The Thai wording has not been read by a Thai speaker.", cards: ["record_delivery", "bills", "correct_bills"] },
      { text: "Pages in the app do a little less work before they appear. After you change the shelter's logo, the one at the top of the app's pages can take up to a minute to follow.", cards: ["website_photos", "website"] },
      { text: "Management → Suppliers has a search box, which also finds a supplier by any of its branches' names or suburbs, and a filter by kind of bill. The Thai wording has not been read by a Thai speaker.", cards: ["suppliers"] },
      { text: "Receipts are now recorded, then checked. With the new Record a receipt card (given in Who does what) you photograph a receipt and type the amount and a note. Someone with the Bills card saves it as a bill or rejects it with a reason, and rejected ones are kept. Matching a receipt straight to a delivery, visit or job from the Bills page has gone, and logins that only record deliveries, visits or jobs need the new card to add receipts there. The Thai wording has not been read by a Thai speaker.", cards: ["record_bill", "bills", "correct_bills"] },
      { text: "Bills now has one All bills page in place of the separate general and utility screens. A bill has a supplier, a total and lines saying what each part was for (a vet treatment names the animal, a utility names the property), with VAT worked out per line. Change, void and the Excel download are there too, and utility bills by month still shows use per meter. Adding bills from a spreadsheet is not offered until it has been rebuilt. The Thai wording has not been read by a Thai speaker.", cards: ["bills", "correct_bills"] },
      { text: "On the Expenses page, every bill now opens month by month, then type, then the bills, each with its total. You can switch it to type first, then month. The Thai wording has not been read by a Thai speaker.", cards: ["view_expenses"] },
      { text: "Bills settings: adding a new kind of bill now asks what VAT it has, which will pre-tick VAT on bill lines. The Thai wording has not been read by a Thai speaker.", cards: ["bill_sites"] },
      { text: "Expenses, General bills and Utility bills have a Download for Excel button. The file has one line per bill, with Thai notes intact, ready to sort or pivot. The Thai wording has not been read by a Thai speaker.", cards: ["view_expenses", "bills"] },
      { text: "A supplier can now say which kinds of bill it sells, more than one if need be, under Management → Suppliers. A bill then lists those suppliers' accounts first, with the others still below. A supplier with nothing ticked is listed on every bill, as before. The Thai wording has not been read by a Thai speaker.", cards: ["suppliers", "bills"] },
      { text: "Shelter Friends are now added, edited and removed only under Management → Shelter Friends: tap a name to open its profile. A contact's or supplier's page just shows the Shelter Friend tag. Add a Shelter Friend from Contacts starts on partners and from Suppliers starts on suppliers. The Thai wording has not been read by a Thai speaker.", cards: ["publish_shelter_friends"] },
      { text: "Contacts: the count of archived contacts now matches what Show archived reveals.", cards: ["contacts"] },
      "A clinic visit no longer has to name a clinic. Tick \"Done at the shelter\" for volunteer work with no clinic, or tick it and choose the clinic when a clinic's vet comes to the shelter. A visit needs a clinic or the tick. The Thai wording has not been read by a Thai speaker.",
      "Date boxes on the forms now start empty and must be filled in, instead of starting on today: new resident, moves, hospital, rehoming, death, immunization, weight, blood test, procedure, prescription, diet, delivery, donation, outing, recurring jobs, memes and reels. Event, project folder and maintenance bill dates are now required too, and a maintenance bill without a date is no longer given today's. Photo dates still start on today. The Thai wording has not been read by a Thai speaker.",
      { text: "Adding or renaming a supplier to a name that is already taken now tells you which supplier has it, and says so when that supplier is archived, so you know to restore it.", cards: ["suppliers"] },
      { text: "The release email now goes out once per kind of reader: product administrators get the product-level notes under the product's name, and each shelter's admins get only the notes they can see, under their own shelter's name. A release whose notes are all product-level mails no shelter at all, and a shelter's admins are found by the Admin flag on the role, not by the role being named admin. A note can now be marked platform: true for product administrators only.", platform: true },
    ],
  },
  {
    version: "0.56.0",
    date: "2026-12-11",
    title: "Bills you can correct, VAT on every bill, meter readings, and supplier branches with a suburb",
    major: true,
    notes: [
      { text: "Management → Translations: Save & approve works again. It had been failing on every line with \"That translation no longer exists\", because the page was listing other shelters' lines alongside your own and those could never be saved. The page now shows only your own shelter's lines, plus the product-site section as before. If a save does fail from now on, the message says which of three things happened — nothing was saved, something was saved but could not be shown back to you, or the line really has gone — instead of one sentence covering all of them. The Thai wording has not been read by a Thai speaker.", cards: ["translations"] },
      "When you record a bill from the Bills inbox, or type a utility bill, there is now a VAT box: type the VAT printed on the invoice (leave it blank if there is none). The cost stays the full amount and the bill shows what it comes to without VAT. Before recording, the app also asks whether a bill that looks the same as one you already have (same supplier, amount and date) is really a second one, and lets you carry on if it is. The Thai wording has not been read by a Thai speaker.",
      { text: "A supplier branch can now have a suburb (Management, Suppliers, Branches): type one, or pick from the suburbs already entered. Pickers then read Pet Mart — San Sai instead of just a house number, the full address is kept as it was, and Bills settings has a By suburb tab listing what was bought in a suburb (bills and total per branch).", cards: ["suppliers", "bill_sites"] },
      { text: "On the general bills page, a filed bill can now be given a supplier, or ticked No name on the receipt, straight from the list, so the bills still under No supplier yet can be worked through there. Needs the Correct and void bills card. The Thai wording has not been read by a Thai speaker.", cards: ["correct_bills"] },
      { text: "A filed general or utility bill can now be changed (amount, date, VAT, note) with a reason, or voided if it was entered twice or by mistake. A voided bill stays on the list greyed out with its reason, links to the bill that was kept, and no longer counts in the expense figures. Who may do this is a new card, Correct and void bills, which nobody holds until it is given in Who does what. The Thai wording has not been read by a Thai speaker.", cards: ["correct_bills"] },
      "On the general bills page, a No supplier yet filter shows the bills nobody has named a supplier for, and a bill filed from the inbox can be ticked No name on the receipt so it leaves that list.",
      "A utility bill can now carry its meter reading (opening, closing, units used, unit and price per unit), all optional, and the Utility bills page shows consumption by property, month by month.",
      "A bill for food, medicine or a vet visit can now be filed on its own, without a delivery, visit or job attached, and keeps its category. The bills import takes a description column, and any bill can carry a place and supplier.",
      { text: "The storage figure on the Status page now shows a full count of the files your shelter has stored, with the date it was counted, rather than saying a full count has not been done.", admin: true },
      "Filing a bill in the Bills inbox: a supplier account set up for one kind of bill (say Food) no longer disappears when you file a different kind (say Cleaning products). It is listed under its own heading, Set up for another kind of bill, with its kind beside it.",
    ],
  },
  {
    version: "0.55.2",
    date: "2026-12-10",
    title: "Bills whose date you cannot read, branches for each supplier, and a left-hand menu that lists every page you can open.",
    major: false,
    notes: [
      "Every resident at Lanna is now recorded as desexed, except Moo Ping (Lek), on the Director's word. Open a resident and the Desexed field reads Yes where it used to read Unknown, and the public profiles of the residents shown on the website now carry the Desexed tick.",
      "A shelter's own logo now shows on its sign-in pages even while its website is locked. Before, the logo could appear broken there because the picture was only available to people already signed in.",
      "You can now file a bill even when you cannot read its date. On the bill form, choose that the date is only a month, only a year, or cannot be read, and the app no longer makes up a day for you. Importing old bills works the same way. On Management → Expenses, a bill dated only to a month is counted in that month and marked with a star, with a line saying how many bills and how much of the month's figure rests on a day nobody knows. Bills known only to the year, or not at all, are listed in a separate line above the figures and are not added to any month. The new Thai wording has not been checked by a Thai speaker.",
      "A supplier can now have branches. In Management → Suppliers, the new Branches link beside each supplier lets you add the shops or sites it has, with the branch number printed on the receipt. In Bills settings, an account can be matched to a branch, and the bills pages then show the supplier and branch together. The name you typed before is kept. The new Thai wording has not been checked by a Thai speaker.",
      "The menu on the left now lists every page you can open, grouped under headings such as Money, Animals and People, so you no longer have to type an address to reach Bills or any other page. Click a heading to open it. You only see pages your sign-in can already open. The new Thai headings have not been checked by a Thai speaker.",
      "Bills settings has a new Match old suppliers tab. The supplier names typed in before branches existed are grouped by shop, so one press matches every way a shop was written to its branch. It suggests the branch from the branch number on the receipt when there is one. The name you typed is kept, and an old bill file that uses it still works. The new Thai wording has not been checked by a Thai speaker.",
      {
        text:
          "The release announcement email, and the email sent when a trial shelter is set up, now use the same layout as the app's other emails, so they carry the same heading and look. Nothing they tell you has changed.",
        admin: true,
      },
    ],
  },
  {
    version: "0.55.1",
    date: "2026-12-09",
    title: "Set up a new shelter from spreadsheets, Google connections move to their own tile and say when they were made, and the Management and Operations pages group their cards under headings.",
    major: false,
    notes: [
      { text: "Setting up a new shelter no longer means typing everything in. In Settings → Set up your shelter, zones, enclosures, animals, contacts and where each animal lives can each be loaded from a spreadsheet you download from the app, which already lists the names you have added so you pick them rather than spell them. Every row with a problem is listed with what to fix, and nothing is added until the whole file is right. The new Thai wording has not been checked by a Thai speaker.", admin: true },
      { text: "The “Connect your Google account” buttons have moved off the Settings front page to their own Google connection tile. A working connection now shows no button at all; if it stops working, the page names the account to connect again with, and choosing a different Google account is something to ask us for.", admin: true },
      "The Management and Operations pages now put their cards under headings, such as Money or Animals today, so the one you want is quicker to find. Nothing has been added or taken away. The new Thai headings have not been checked by a Thai speaker.",
      "The page you see when your sign-in cannot open something is clearer. If your sign-in has not been given any pages yet, it now says so and tells you what to do next. The new Thai wording has not been checked by a Thai speaker.",
      { text: "Settings now says when the shelter’s Google Drive and Google Calendar accounts were connected, so you can tell if an account you connected has been replaced. A connection made before this shows that the date was not recorded.", admin: true },
    ],
  },
  {
    version: "0.55.0",
    date: "2026-12-08",
    title: "Files now browses and searches like the folders on a computer, a set-up list walks a new shelter through every decision, emails carry your own logo, and a password reset always asks for the new password.",
    major: true,
    notes: [
      { text: "Platform console: the export for a shelter that is leaving now comes as ordinary files that need no decrypting. Press Ask for an export, wait for it to show as ready, then download the files yourself or make a link for the shelter, which lets each file be downloaded once within 7 days.", admin: true },
      "Emails the app sends for your shelter, such as sign-in links, adoption invitations, supplier orders and status alerts, now carry your shelter’s own logo. This needs a logo added under Settings → Website and a website that is open to the public; otherwise they show the CooperJaidee mark.",
      "A password reset link now always asks you to choose a new password. Before, opening it more than ten minutes after asking could sign you in and leave your old password unchanged: if you reset your password that way, please check it, or reset it again.",
      { text: "Management → Files now says which kinds of file it does not list, such as donation receipts, foundation papers, memes and reels, and where to find them. Photos from adoption updates are labelled as such instead of showing a number.", cards: ["browse_files"] },
      "The public “Where the money goes” page now lists what the CooperJaidee project has paid for and adds up the total itself, growing as each monthly payment falls due.",
      { text: "Settings → Set up your shelter: a list of everything to decide for a new shelter, showing what is done and what is next. It can also create a suggested set of roles and cards, which you can change first and which does nothing until you press the button.", admin: true },
      { text: "Management → Files can now show every file in one list: search by file name, and narrow by category, month or what the file belongs to, such as all medical files from November.", cards: ["browse_files"] },
      "A resident’s page and an enclosure’s page now have two links: one to put on the RFID card or QR code, which never needs reprinting, and one to share on social media, which carries the shelter’s own web address.",
      { text: "Enclosures → Playing cards: choose animals and a photo for each, print their cards ten to an A4 sheet, and download the list of links to write onto the chips.", cards: ["print_signage"] },
      { text: "Management → Files now looks like the folders on a computer: open a folder to see what is in it, go back along the path at the top or with the up arrow, and see files as large pictures.", cards: ["browse_files"] },
      { text: "The Settings page now groups its tiles under headings (Facility, Medical reference data, Daily operations and System), so a page is easier to find.", cards: ["enclosures", "diet_settings", "edit_reference_types", "sign_in_settings"] },
      { text: "Settings now shows the name of the connected Google calendar. A calendar that was already connected may show its long code for a short while, until the app next checks the calendar.", admin: true },
      { text: "Settings → System status: a shelter that uses the CooperJaidee storage now sees how much of its own storage allocation its files take up, instead of the whole Google account. The allocation is a guide only: going over it stops nothing and deletes nothing. It is set per shelter in the platform console.", admin: true },
      { text: "On that same screen, a photo that cannot be loaded now says so instead of leaving an empty space.", cards: ["adoption_news"] },
      { text: "Photos that people send through the news form on the adoption pages now show on the screen where you read them.", cards: ["adoption_news"] },
    ],
  },
  {
    version: "0.54.2",
    date: "2026-12-07",
    title: "Settings keeps the long Google calendar code out of sight while the connection is working.",
    major: false,
    notes: [
      "Settings no longer shows the long Google calendar code under the calendar connection while it is working. It appears only if the connection is broken, to quote when asking for help.",
    ],
  },
  {
    version: "0.54.1",
    date: "2026-12-07",
    title: "Kennel tag QR artwork to print, a new Files screen for browsing a record's files, several files added at once, a website invitation for adopters and foster carers, and a health schedule report of overdue and upcoming tests and vaccinations.",
    major: false,
    notes: [
      { text: "Enclosures → Kennel tags downloads QR tag artwork for every enclosure: one sheet to print, or a zip with a file per tag and a list of the links.", cards: ["enclosures"] },
      { text: "Management → Files is a new screen for browsing the shelter's files by the animal, project, job, event or bill they belong to. You see only the files your cards already let you see.", cards: ["browse_files"] },
      "Add a file now takes several files at once. Choose them all together, say what they are once, and each one is added; if some do not go through, you are told which, and can try just those again.",
      "When you record an adoption or a foster, you can tick \"Email them an invitation to the website\". The carer gets a link to a page where they can send news and photos of their own animal, and see only their own animals; staff still approve everything. The email field now asks for the address they will sign in with, and the page tells them which address it looked for if it finds no animals.",
      { text: "Management → Health schedule is a new report of the blood tests and vaccinations that are overdue or coming up in the next 7, 14, 30 or 60 days, with Print and Download CSV. An animal never tested or never given a mandatory vaccine counts as overdue, except in its first 14 days at the shelter, when it is listed as a new arrival instead.", cards: ["view_health_schedule"] },
    ],
  },
  {
    version: "0.54.0",
    date: "2026-12-06",
    title: "News and photos from the people who adopted or foster your animals, held for you to read before anything is published; your public pages in your own colours, with your own footer name, titles and logo on anything shared; the shelter's own mail properly designed; one Add a file button that now also takes bills, stock receipts and photos; and the CooperJaidee website saying what it costs.",
    major: true,
    notes: [
      { text: "If you can use the product console, the CooperJaidee front door no longer shows a My shelters button beside Open the console: the console lists every shelter already. A shelter you hold a role at now carries a Sign in here button on its card in the console, which takes you straight in without signing in a second time, and a You have access badge instead where the shelter is closed or has no address yet. Your authenticator is unaffected: anything that asked for your code still asks for it. Nothing about who can reach what has changed, and if you do not use the console your My shelters button is exactly as it was.", admin: true },
      "The mail the system sends for your shelter now has a proper design: supplier order emails and system-status alerts open with your shelter's name and the CooperJaidee mark, put the one thing to press in a button, and still read clearly with images switched off. Sign-in and password-reset mail is not changed yet.",
      "The CooperJaidee website now says what it costs: ฿200 a month for each shelter, or ฿2,400 for a year, with a transfer arranged after you send an enquiry, and no charge if a shelter cannot pay. It is on the About page and answered in the Questions page, in English and Thai.",
      { text: "Website settings: your shelter can now choose the colours of its public pages from three ready-made schemes (Ocean, Meadow, Berry) or keep the standard one. Each has been checked so the text stays easy to read. Pick one under Website, in the Contact settings form, and it shows on your pages as soon as you save. Test sites keep their own test colours so they are never mistaken for the real site.", cards: ["website"] },
      { text: "Platform console, a trial shelter's Close tab: Count the sample data shows how many sample rows would go (and changes nothing), then Wipe deletes exactly that many and nothing else, leaving the shelter's own records. It asks for a fresh export of the shelter first, which scripts/shelter-export.mjs now records.", admin: true },
      { text: "Platform console, a closed shelter's Close tab: Count what is in it shows what points at the shelter (and changes nothing), then Remove deletes the shelter and exactly that many rows, after you type its key. A shelter with real history, or the live one, is refused.", admin: true },
      "The Add a file button now also takes bills, utility and maintenance bills, stock receipts and photos: the file is stored once before you say what it is. The bill and photo screens you already use all still work.",
      "Website settings: your shelter can now write its own footer name, its search-result and browser-tab title, and the short description shown in search results and when the site is shared, in English and Thai. Before, these carried the standard wording until we released a change. Leave a box blank to keep the standard wording.",
      "When your shelter's pages are shared, the picture now shows your own logo (or the CooperJaidee mark if you have not uploaded one), and the standard home page wording no longer mentions another shelter's town.",
      "Anyone who adopted or fosters one of your animals can now send you news about them from your website, with photos, and without an account. The form is on the Adopt page and on each animal’s own page. Nothing they send appears on your website until somebody at the shelter has read it.",
      {
        text:
          "News sent through that form waits for you under Operations → Updates from the website. Read it, choose which animal it is about, and press Attach to this animal — that one press puts it on the animal’s record and, if you tick the box, on your website. If the sender gave an email address the shelter does not know, the message is held back and marked so you read it carefully first.",
        cards: ["adoption_news"],
      },
    ],
  },
  {
    version: "0.53.1",
    date: "2026-12-05",
    title: "Your own logo across your public pages and sign-in screens, one Add a file button on every screen that now also takes blood-work and clinic visit reports, your own home-page headline in both languages, no second sign-in when you pick your shelter from the list, and the product site's questions page editable with its words in the Thai translation queue.",
    major: false,
    notes: [
      { text: "Your own logo now appears on your public home page, the sign-in screens, the staff header and the meme watermark. If you have not uploaded one in Website, the CooperJaidee mark shows instead, never another shelter's.", cards: ["website"] },
      "The Add a file button now also takes blood-work reports and clinic visit reports, from a resident's own screen. A blood-work report opens the blood test form with the file already attached; a clinic visit report is filed on the visit you choose. The file is stored as soon as you choose it, before you say what it is. Nothing you used before has changed: every existing upload screen still works exactly as it did, so you can keep using either way.",
      { text: "Your home page headline is now yours to change. In Website, under Contact, the line above the headline (for example your foundation or trust name), the place line and the big headline each have an English and a Thai box. Leave a box blank and the standard wording is shown, in that language.", cards: ["website"] },
      "A new Add a file button floats at the bottom right of every screen for anyone whose cards let them file a bill or a photo. Choose the file, say whether it is a bill (general, utility, maintenance or stock delivery) or, from a resident's own screen, a photo of them, and it is filed for you. Only the kinds your cards allow are offered, and a login that can file nothing does not see the button.",
      "Choosing a shelter from the My shelters list now takes you straight into that shelter, with no second sign-in.",
      { text: "The product site’s questions page can now be edited from the product console: in the content screen, Edit the questions page lets you change each question and answer in English, add one, move one up or down, and take one off the page (it is kept and can be put back). The Thai is drafted for you and approved on Management → Translations; until a line has an approved Thai, the Thai page shows the English.", admin: true },
      { text: "The product site’s own words (the CooperJaidee pages every shelter’s website shows) now join the Thai translation queue. When the English changes, a Thai draft is made automatically, and Management → Translations has a new Product site section where a person with the new Approve product site translations card can read the draft, correct it and approve it. The Thai goes live only when approved, and an English edit takes the old Thai off the page until it is approved again. The product console no longer has a Thai box to type into; it shows each line’s state.", cards: ["approve_product_translations"] },
    ],
  },
  {
    version: "0.53.0",
    date: "2026-12-04",
    title: "One sign-in door for the product with buttons that know who you are, the product site in Cooper's cream and brown with its pictures visible to visitors, shorter enclosure codes that scan better, seven Admin-only jobs a role can now be given, and the backup tile reading the backup job's own report.",
    major: true,
    notes: [
      "The CooperJaidee home page now has one Sign in link instead of three. After you sign in, the top of the page shows an Open the console button if you can use the console and a My shelters button if you hold a role at any shelter, and shows both if you are both. Signing in to a shelter from the list still asks for a second sign-in; that is the next step.",
      { text: "In the product console, a shelter now has a Key field you can change at any time, and converting a trial asks for the real key first, so a customer who keeps the trial no longer stays trial-1 for ever. A renamed trial’s number is never given to a new sample shelter.", admin: true },
      { text: "The release emails sent to admins now start with “LCA release …” instead of “Lanna Care release …”, using the shelter’s short name. Only the subject line changed.", admin: true },
      "The picture on the product’s front page, and the pictures on Cooper’s page and the feature pages, now show for a visitor who is not signed in. Before, they showed as an empty box. Residents’ photographs are not affected and are still only for people signed in.",
      "A shelter that has not typed its own name no longer shows as Lanna Care for Animals on its pages and sign-in page; it shows the product name until its own is set, and new trial shelters arrive named as a sample shelter.",
      { text: "In the product console’s content screen, every photograph box now has a title saying which page and which picture it is for. The Home page’s box says it is not Cooper’s picture, and Cooper’s own box says that uploading there is what publishes his page. Only wording was added; where a picture is saved has not changed.", admin: true },
      { text: "The pages on cooperjaidee.org that describe the product — the overview, Cooper’s own page, the questions page, the enquiry form and the feature pages — are no longer dark. They now use the cream and brown taken from Cooper’s coat, with the same headings as a shelter’s public website, so the product site and the shelter sites look like one thing. Only colours and headings changed; the words and the pages are the same. Your own shelter’s website and the screens you work in are untouched.", admin: true },
      { text: "Settings → Sign-in buttons no longer shows a Microsoft tick. Microsoft sign-in has never been switched on, and it is not going to be, so ticking it could not change what your login page showed. Google and the emailed sign-in link are unaffected, and nothing about who may sign in has changed. If Microsoft is ever switched on, the tick comes back on its own.", cards: ["sign_in_settings"] },
      "Every enclosure now has a short code such as E12, and the QR tag and copied link for an enclosure use it. The shorter address makes bigger squares in the QR code, which scan better on a fence in sun and dust. Tags that are already printed with the old long address still work.",
      { text: "The Daily backup tile on System status now shows what the nightly backup job itself recorded — the newest backup, how old it is and how many are being kept — instead of searching Drive and saying no recent backup could be found while a backup was in fact being taken every night. It turns amber if a night is missed and red after two.", admin: true },
      { text: "Seven jobs only an Admin could do now have a card of their own, so they can be given to a role on Settings → Who does what: withdrawing a death, publishing resident photographs, adding project photographs, publishing projects, correcting stock, editing reference types, and showing medical photographs in an appeal. Nobody holds any of them yet — they appear in the list for you to assign.", admin: true },
      { text: "The CooperJaidee sign-in page is no longer headed with a shelter’s name: the product’s own front door belongs to the product rather than to a customer. Your shelter’s own addresses, pages and sign-in page are unchanged.", admin: true },
    ],
  },
  {
    version: "0.52.1",
    date: "2026-12-02",
    title: "A whole trial shelter in one press, the product site's words and photographs changed where they sit, receipt settings in a tab of their own, and Cooper's own colours across the product.",
    major: false,
    notes: [
      { text: "In the product console, a new “Make a trial shelter” button builds a whole trial shelter in one press and asks for nothing: the next trial number, its Admin role, the starting content, the sample animals and its own website address. All the administrator has to add afterwards is the shelter’s contact details. The shelter “short name” help no longer says it cannot be changed: it can be corrected later without losing anything set up under it.", admin: true },
      { text: "In the product console, “Mark as a trial” and its end date are now a step on a shelter’s Setup tab, beside the Admin role and the starting content, instead of on the Close tab. It is optional, so no shelter shows as unfinished for not being a trial. Converting or retiring a trial stays on Close.", admin: true },
      "The product’s colours now come from Cooper’s own coat: the orange and terracotta are now his golden copper and warm brown, on the website and in the app. Nothing moves and nothing is harder to read.",
      { text: "The product site’s content screen now looks like the pages themselves: choose a page, switch between English and Thai, and change any words or photograph right where it sits. Words that come from the app itself are shown too, so Cooper’s page is no longer blank. Cooper’s page is now always listed in the product site’s menu; his photograph appears beside the words once it is uploaded.", admin: true },
      { text: "In the product console, a shelter’s receipt letters, issuer name and address now have a Receipts tab of their own, beside Contact, with its own tick or cross. They used to sit inside the Setting-up checklist, which is read once and then shows as finished, so a correction was hard to find. The Setting-up step is still there and now carries a button that opens the tab. The form itself is unchanged.", admin: true },
      { text: "On System status, the Daily backup tile now says “Can’t tell yet” when the nightly backup job has not reported in, instead of saying no recent backup could be found. On the Pi the tile reads what the job itself records rather than looking in Drive, so the two can no longer disagree; the first reading appears after the next night’s run.", admin: true },
    ],
  },
  {
    version: "0.52.0",
    date: "2026-12-02",
    title: "Shelters choose which sign-in buttons their login page shows, the name and address printed on receipts can be corrected, the CooperJaidee product site answers a shelter's first questions, and a Google Calendar connection that stops working now says so",
    major: true,
    notes: [
      { text: "Platform console, Setting up: the Receipt numbers form now stays available after it is set up, filled in with what is saved, so you can correct the name and address printed on receipts. The receipt letters can still be corrected until the first receipt is issued with them; after that they are shown but cannot be changed, because issued receipts carry them.", admin: true },
      "The CooperJaidee product site has a new Questions page, linked from its menu, answering what a shelter asks before it gets in touch: how people sign in, where records and photos are kept, backups, languages, and what happens if a shelter leaves. In English and Thai.",
      { text: "Platform console, Setting up: every step now offers its own control as soon as it can be done, instead of only the first one still outstanding. A shelter whose web address was not set yet showed later steps, including Receipt numbers, with nothing to press. The web-address step now says that the address is set on the Website tab.", admin: true },
      "Signed in on the CooperJaidee product site, the top of the page now has a way back in: Open the console for product administrators, or My shelters for anyone who works at a shelter. The Staff login link there now keeps you on the product site.",
      { text: "On Platform → Content, lines that no product page shows any more are now marked as such and can no longer be edited, only removed, so an edit can no longer seem to do nothing.", admin: true },
      { text: "Settings → Sign-in buttons lets your shelter choose which buttons its login page shows: Google, Microsoft or both. It only changes which buttons are shown, not who may sign in, and it will not let you hide the button you signed in with yourself.", cards: ["sign_in_settings"] },
      { text: "On the Platform console, a closed shelter now has a Clear their Google connection button. It removes our stored copy of that shelter's Google Drive and Calendar connection so the app can no longer write to their Google account; nothing in their Google account is touched, and an open shelter cannot be cleared.", admin: true },
      { text: "On the Platform console, each shelter now has a Show every sign-in button control, to put a shelter's login page back to every button if it has hidden the one its people use.", admin: true },
      { text: "On the Platform console, a shelter's public website now reads in plain words: open to visitors, under construction, or switched off.", admin: true },
      { text: "If the Google sign-in behind your calendar stops working, your shelter's admins now get one email saying so — naming the Google account to sign in with again, because signing in with a different one would point the shelter at the wrong calendar — and one more email when it is working again. While it is broken, new and changed vet visits do not reach the calendar and changes made in the calendar do not reach the app, but nothing already in the app is lost.", admin: true },
    ],
  },
  {
    version: "0.51.0",
    date: "2026-11-30",
    title: "System status now separates what your shelter can act on from what the people who run CooperJaidee fix, the Pi's power and its backups have their own tiles, and a shelter can be run as a trial or handed every record back on the way out.",
    major: true,
    notes: [
      { text: "If your shelter ever stops using CooperJaidee, we can now hand you every record you keep here as spreadsheets you can open in Excel or Google Sheets, one per kind of record, as well as a database copy for whatever system you move to. Your photos and receipts are already in your own Google Drive.", admin: true },
      { text: "The email you get when something on System status stops working now says, in plain words, what it means for the shelter and what to do. Often that is nothing: it says when the next check runs and that you will hear again when it is working. The technical detail is still there, underneath, and each email has the same in Thai below the English.", admin: true },
      { text: "Settings → System status has a new Credential expiry tile: for each Cloudflare key the app uses, whether it still works and when it expires. It turns amber six weeks before a key expires and red two weeks before, and admins get an email if one stops working or is about to.", admin: true },
      "The privacy notice now says plainly that the app keeps a record of the changes you make, but does not track which pages you open, how long you spend on them, or what you click.",
      "On the CooperJaidee product website, the feature pages are now in a Product menu at the top, with a line about each, and the sign-in links have moved from the bottom of the home page to the top right of every product page.",
      { text: "When you register a new animal, the name warning now also checks the other names an animal goes by, and no longer lists numbered animals like Tiger 2 and Tiger 3 as look-alikes of each other.", cards: ["residents"] },
      { text: "Product administrators can now sign in on the CooperJaidee product address itself. Before, it said the site wasn’t set up.", admin: true },
      { text: "Settings → System status has a new UPS battery tile: whether the Pi is on mains or on its battery, how charged the battery is, and the battery's own estimate of how long it would last. It turns red if the battery needs replacing or is nearly empty.", admin: true },
      { text: "Settings → System status has two new tiles for the Pi's own backups: the nightly copy of the shelter's Drive on the Pi's encrypted disk, and the weekly spare boot disk. Each says when it last worked, and turns amber after one missed run and red after two, so a copy that has quietly stopped is seen. They show on the page only; they do not send an alert email yet.", admin: true },
      { text: "Product console: closed shelters no longer fill the shelter list. A Show closed box above the list says how many are hidden; tick it to see them again and reopen one.", admin: true },
      { text: "Product console: a shelter can now be marked as a trial, with the day the trial ends, from its Close tab, and the trial can be stopped there too. Stopping a trial deletes nothing and leaves an ordinary live shelter. The enquiry form on the product website has a new box to ask for a trial, and the console shows which enquiries ticked it.", admin: true },
      { text: "Settings → System status now shows only what your shelter can act on: your Google Drive connection, its space, the calendar, and last night's backup copy of your Drive. The tiles for the machine that serves every shelter — its battery, its disks, the database and what is deployed — have moved to the people who run CooperJaidee, who are now the ones emailed about them.", admin: true },
      { text: "The jobs that run quietly in the background — the Google Calendar sync, Thai translation and label drafts — now take turns and stop when they have used their share of a run, so one large job no longer uses the whole run up and leaves the others undone. Settings → System status reports them as they are, instead of showing a job as failed when it had only been crowded out.", admin: true },
      { text: "Settings → System status: the Status alert mail tile now lists only alerts about your shelter, and its last-mail line counts only the mail sent to your shelter's admins. Faults in the system that serves every shelter go to the people who run it and are no longer listed there. When a vet visit is cancelled from Google Calendar, the email now goes to your own shelter's admins only.", admin: true },
    ],
  },
  {
    version: "0.50.0",
    date: "2026-11-27",
    title: "Emails say which shelter sent them, duplicate resident names are caught at intake, and the product console tracks its own web addresses",
    major: true,
    notes: [
      { text: "Supplier order emails and status alert emails now come from your shelter’s full name followed by “(via CooperJaidee)”, so you can tell at a glance which shelter sent them. Release emails to admins now come from CooperJaidee.", admin: true },
      "When you are signed in and open the Thai version of the public website (an address starting /th), the app’s own header and side menu no longer appear around it: you see the website as a visitor would, as the English pages already did.",
      "When you register a new resident, the form now tells you if the name is already used by another resident (including ones who have left or died) or looks very like one, so you can check it is not the same animal coming back. If the name is taken, press the button to use the next number (for example Tiger 2), or change the name yourself.",
      "If a password-reset email link no longer works, the sign-in page now says so and offers to send a new one, instead of wrongly saying Google sign-in failed.",
      "Saving a new password while your account has an authenticator app now tells you to enter its code under Security first, instead of showing a technical error.",
      { text: "Product console: each web address on a shelter’s Website tab now has Attach at next deploy and Stop attaching at next deploy. The press only records the wish: the address starts (or stops) answering after the next deploy, and Check it answers tells you when it has.", admin: true },
      { text: "Product console: a shelter’s card now says beside its web address whether the address answers, and the setup checklist no longer ticks the website step until it does. The CooperJaidee name at the top left is now a link back to the product home page.", admin: true },
      { text: "Product console: an address marked to attach now says “marked for the next deploy”, and only the button that applies is shown (Attach, or Stop attaching). If a marked address does not answer yet, the card explains that this is expected until the next deploy.", admin: true },
    ],
  },
  {
    version: "0.49.3",
    date: "2026-11-26",
    title: "Thai wording corrected by a Thai reader, and one person can work at more than one shelter",
    major: false,
    notes: [
      "Thai wording, read by a Thai speaker: the shop page in Thai now shows your own shelter's name instead of Lanna Care, the product pages say สัตวแพทย์ (the vet) where they said the doctor, and a space now separates a name from the Thai around it.",
      { text: "Product console: one person can now work at more than one shelter. Add their existing login on a shelter's Access tab and they keep their place at the other. The Access list says how many other shelters someone also works at (never which ones), shows every role a person holds there, and the Add button now says whether the login was new to the shelter, moved to the role you chose, or already had it.", admin: true },
    ],
  },
  {
    version: "0.49.2",
    date: "2026-11-25",
    title: "The product site's words and photos become editable, and a person may hold a role at more than one shelter",
    major: false,
    notes: [
      { text: "The 2-step verification page is now a plain page: just the code box, the Continue button and the lost-phone note, with no shelter logo, menu or name around it, and it no longer says the code is for a shelter (your authenticator belongs to you, whichever shelter you are at). It still sends you back to the page you came from.", admin: true },
      { text: "Product console: every CooperJaidee feature page can now carry a photo (add a line named photo to the page in Platform → Edit the product site's words and photos), and there is a page for Cooper that appears once you type its heading there.", admin: true },
      { text: "Product console: the words and photos on every CooperJaidee page can now be changed from Platform → Edit the product site's words and photos, in English and Thai side by side, with no developer and no release. A page that is missing a line still shows its built-in words.", admin: true },
      { text: "The CooperJaidee product pages now have an EN / ไทย switch in the header: it takes a visitor to the same page in the other language, and each language keeps its own address.", admin: true },
      { text: "My shelters now lists every shelter you hold a role at: one with no website address yet, or one that has been closed, is shown with the reason instead of being left out, and a sign-in with no shelters gets a sentence instead of a blank page. The not-a-product-admin page now has one My shelters button.", admin: true },
      { text: "Product console: a shelter's website now says when the whole deployment is holding it more closed than the shelter's own setting, so a shelter set to open no longer reads as open while its visitors still see the construction page.", admin: true },
    ],
  },
  {
    version: "0.49.1",
    date: "2026-11-25",
    title: "Outside-the-shelter changes marked, product site pages, a warning before a multi-clip reel, and Admin's phone Home",
    major: false,
    notes: [
      {
        text: "Recent changes now marks any change made by someone from outside your shelter (such as product support) with an \"Outside the shelter\" label beside their email, so you can tell without knowing their name.",
        admin: true,
      },
      {
        text: "The CooperJaidee product site now has a page for each of its subjects (resident records, medical care, adoptions and fostering, volunteers and staff, the public website, and money), in English and Thai, with a menu at the top of every page to move between them.",
        admin: true,
      },
      "When you add several video clips to a reel at once, the page now warns you that your phone needs a moment to get them ready, and suggests a few clips at a time. The photo library can look stuck while it does; that is the phone, and it closes by itself.",
      {
        text: "Pressing Home as Admin on a phone now opens Settings, the same as on a computer, instead of dropping you into one role's home screen with a button for every role. Those role buttons are still under Who does what.",
        admin: true,
      },
    ],
  },
  {
    version: "0.49.0",
    date: "2026-11-23",
    title: "The product site explains the money side of running a shelter",
    major: true,
    notes: [
      "The CooperJaidee product page now has a page about the money side of a shelter (numbered receipts, expenses your accountant can read, and a cashflow forecast), in English and Thai.",
    ],
  },
  {
    version: "0.48.0",
    date: "2026-11-22",
    title: "The product site introduces the software, and Thai label drafts work in the app",
    major: true,
    notes: [
      "The CooperJaidee product page now reads as a proper introduction to the software: a headline, a call to action, and each main feature described and pictured, in English and Thai.",
      { text: "Thai label proposals now work in the live app. Management → Translations can draft a Thai label for you to read and approve, instead of leaving the English showing.", cards: ["view_translations", "translations"] },
    ],
  },
  {
    version: "0.47.10",
    date: "2026-11-22",
    title: "A size limit on the shelter logo, so your public pages stay fast",
    major: false,
    notes: [
      {
        text: "The Shelter logo card on Admin → Website now accepts a logo up to 1 MB (it was 15 MB). A logo only shows about 64 pixels wide, and every visitor to your public website downloads it, so a big file just slows the pages. A larger file is refused with a message saying so, in English and Thai.",
        cards: ["website_photos"],
      },
    ],
  },
  {
    version: "0.47.9",
    date: "2026-11-21",
    title: "Each shelter's own logo on its own website",
    major: false,
    notes: [
      {
        text: "Admin → Website has a new Shelter logo card, next to the hero photo. Upload your shelter's own logo (a PNG with a transparent background looks best) and it shows beside your shelter's name at the top of your public website. A shelter that has not uploaded one shows its name on its own.",
        admin: true,
      },
    ],
  },
  {
    version: "0.47.8",
    date: "2026-11-20",
    title: "Sign-in takes you back where you were, and the app has its own picture",
    major: false,
    notes: [
      "Signing in with Google now takes you back to the page you were trying to open, instead of to the main shelter home page. The link in a forgotten-password email now goes straight to choosing a new password.",
      "The app has its own picture now. In a browser tab, a bookmark, or on a phone home screen you will see a small orange dog tag with a heart on it instead of the shelter photograph that was there before. It is the Cooper Jaidee mark — jaidee, ใจดี, means kind-hearted. Nothing about the app itself has changed, and the puppy is still on the loading screens.",
    ],
  },
  {
    version: "0.47.7",
    date: "2026-11-20",
    title: "Each shelter's own contact details on its own pages",
    major: false,
    notes: [
      "A shelter's adopt page no longer offers another shelter's email address: with no phone or email set, the Book a visit button is simply not shown. The header shows your own shelter's short name, and the Security code prompt no longer names a shelter.",
    ],
  },
  {
    version: "0.47.6",
    date: "2026-11-20",
    title: "The platform console's first login, and an honest website save",
    major: false,
    notes: [
      { text: "Platform console: a product administrator can now create a new shelter's first Admin login from the console, with a temporary password shown once, instead of needing a developer.", admin: true },
      { text: "Website settings: if a shelter has no website settings row yet, a save in Website now says so, and to ask the product administrator, instead of saying it saved when nothing was kept.", admin: true },
    ],
  },
  {
    version: "0.47.5",
    date: "2026-11-19",
    title: "The operator console on its own address, and its writes fixed",
    major: false,
    notes: [
      {
        text: "The product-administrator console has moved off Settings onto the platform's own address, and the old page and its Settings tile are gone. The new address needs its own set-up first — the Cloudflare records and one Supabase redirect URL — before it will open.",
        admin: true,
      },
      {
        text: "Six things on the product-administrator console that were refused with a misleading message about the second step now work: creating a shelter, adding its starting content, setting its receipt numbers, removing an address, giving a shelter its Admin role, and linking its first Admin login. The set-up checklist also shows each shelter's real addresses and pages instead of reporting none.",
        admin: true,
      },
    ],
  },
  {
    version: "0.47.4",
    date: "2026-11-19",
    title: "A shelter's own Google Drive, and giving a new shelter its first login",
    major: false,
    notes: [
      { text: "A second shelter can now keep its photos in its own Google Drive account. A photo added for one shelter goes into that shelter's own Drive folder and is never filed in another shelter's. Nothing changes for Lanna.", admin: true },
      { text: "Settings → Product admin: a product administrator who has verified with their authenticator app can now give a new shelter its Admin role and link a login to it, so someone can sign in to that shelter. The login must already exist (you paste its account id): this screen does not create logins or send invitations, and the screen does not yet show which of the two steps a shelter has had.", admin: true },
    ],
  },
  {
    version: "0.47.3",
    date: "2026-11-19",
    title: "Product admin: set up a new shelter and point addresses at it",
    major: false,
    notes: [
      { text: "Settings → Product admin: a product administrator who has verified with their authenticator app can now create a new shelter and add or remove the web addresses that open it. A new shelter is only a name for now: it still has no Admin role and no first login, which are set up separately, so nobody can use it yet.", admin: true },
    ],
  },
  {
    version: "0.47.2",
    date: "2026-11-18",
    title: "Groundwork so the app can hold more than one shelter",
    major: false,
    notes: [
      "Behind the scenes, each shelter's information is now kept separately in the database, ready for other shelters to join later. Nothing changes on your screens and nothing you do is different.",
    ],
  },
  {
    version: "0.47.1",
    date: "2026-11-16",
    title: "Tax-deductible donations, clearer sold-out merchandise, and quicker Shelter Friends maps",
    major: false,
    notes: [
      "Recording a donation now has a Donor wants a tax deduction tick. Tick it, give the donor's 13-digit ID and say if it is a person or a company, and the gift appears under Management → Donations → Gifts to record in e-Donation, where you can mark it Recorded in e-Donation once it is entered with the Revenue Department. The ID is kept for 7 years, is only visible to logins that issue receipts, and is not printed on the receipt.",
      "On the public Shelter Friends page, the little maps now load only as you scroll down to them, so the page opens quicker on a phone. The Open in Google Maps link under each one is there straight away.",
      "On the merchandise shop, a sold-out product now shows a clear Sold out badge over a dimmed photo and a struck-through price, instead of one line of small grey text. In the cart, a line that has sold out is marked Sold out as soon as the page opens, and Place order waits until you remove it, so nobody fills in their address first only to be told afterwards.",
      { text: "In Management → Merchandise shop → Catalogue, a product that is sold out on the public shop now shows a Sold out on the shop marker beside its name. A product with a supplier is never sold out, however low the shelf stock, because the supplier fulfils it.", cards: ["run_merch_shop"] },
    ],
  },
  {
    version: "0.47.0",
    date: "2026-11-15",
    title: "Report an animal takes a photo, the merchandise shop gains currencies and photo previews, and Management lists nine hidden pages",
    major: true,
    notes: [
      { text: "In Management → Merchandise shop → Catalogue, the photo you add to a product now shows as a preview straight away, even while the product is still hidden from the public shop.", cards: ["run_merch_shop"] },
      { text: "Management now lists nine pages that could only be reached by a tile on someone's home: Merchandise shop, Shop for the shelter, Animal reports, Expenses, Foundation papers, Board ID copies, Approve public text, the Meme library and Reels. Each shows only for a login whose cards open it, and Admin sees them all.", cards: ["run_merch_shop", "manage_shop_page", "review_animal_reports"] },
      { text: "Adding or changing a product in Management → Merchandise shop → Catalogue now has an Add a photo button: pick a picture from your phone or computer and it is uploaded for you, with the current photo shown beside it. You no longer have to find a file id in Google Drive (the id box is still there if you already have one). A photo for a product that is not yet shown on the shop may not preview until the product is shown.", cards: ["run_merch_shop"] },
      { text: "On Management → Merchandise shop → Exchange rates you can now add a new currency (for example CAD) with its baht rate, and remove one. A currency you add is offered to overseas buyers straight away; orders already placed keep the currency and rate they were quoted.", cards: ["run_merch_shop"] },
      { text: "Adding a shop link or a Shelter Friend no longer fails with \"You do not have permission to approve public text\" for someone who holds the card to manage the shop or Shelter Friends but not the one that approves public text.", cards: ["manage_shop_page", "publish_shelter_friends"] },
      { text: "The Report an animal page now lets the person reporting attach a photo (JPEG, PNG or WebP, up to 8 MB). Any location or phone details hidden inside the photo are removed before it is saved, and only staff can see it: it appears under the report on Animal reports.", cards: ["review_animal_reports"] },
      { text: "A photo sent with a Report an animal report is now removed 90 days after you mark the report Resolved or Dismissed. The report itself, and everything typed in it, is kept — only the picture goes. A report still New or In progress keeps its photo however old it is.", cards: ["review_animal_reports"] },
    ],
  },
  {
    version: "0.46.0",
    date: "2026-11-14",
    title: "The shelter sells its own merchandise, anyone can report an animal, and the Cashflow forecast shows income",
    major: true,
    notes: [
      { text: "Merchandise shop: staff can now correct the exchange rate for each currency themselves, on Management → Merchandise shop → Exchange rates, instead of waiting for a developer. The screen shows who set each rate and when. Overseas buyers are still shown the rate and its date, and a change applies to new orders only. The Thai wording has not been checked by a Thai speaker.", cards: ["run_merch_shop"] },
      { text: "The Cashflow forecast now has an income side for anyone who can also see donations: the gifts recorded in each of the last six complete months, their monthly average, and how that average compares with the forecast outgoings, with a dashed line for the average on the chart. These are past figures, clearly labelled, and nothing guesses future gifts. The Thai wording has not been checked by a Thai speaker.", cards: ["donations_receipts"] },
      { text: "The Website settings page (Home tab) now shows how many animals are in your care and how many of them are shown on the website, with the difference, so you can see how much is still to publish. It appears only for logins that can read the residents. The Thai wording has not been checked by a Thai speaker.", cards: ["view_residents"] },
      { text: "The website has a new Report an animal page (under Services) where anyone can tell the shelter about a stray, an injured animal, a welfare concern or a lost pet: what it is, where, and how to reach them. There is no photo upload yet. Reports are read under Management → Animal reports, where you can mark each one In progress, Resolved or Dismissed. This needs the new Review animal reports card, which is given to no role yet. The Thai wording has not been checked by a Thai speaker.", cards: ["review_animal_reports"] },
      "The page where adopters and foster carers send news about their animal now says \"foster\" for a fostered animal and \"adopted\" for an adopted one. Someone with that sign-in who types a staff page address is now taken to their own page, and stays signed in, instead of being signed out with a no-access message. The Thai wording for the foster text has not been checked by a Thai speaker.",
      { text: "New Merchandise shop screens under Management: add products with their sizes, colours, stock and both postage prices; see every order and search by number or name; open an order to press Mark paid once the money has arrived, follow each part with its tracking number, add a note or cancel an unpaid order; and see what is waiting to go to each supplier. The supplier screen has a new How orders reach this supplier field. A once-a-day email to each supplier with the paid orders is built, but nobody has yet checked that the shelter's mail setup can deliver to a supplier's address, so do not rely on it until the first one is seen to arrive.", cards: ["run_merch_shop"] },
      { text: "The website has a new Merchandise page (/shop/merch) where supporters will be able to buy the shelter's own goods: pick a size and colour, check out, and pay by PromptPay (in baht) or by Wise (in their own currency). Orders wait as Waiting for payment until the shelter confirms the money, and each order has its own page to check on it. Nothing is for sale yet, and the page says so. There is not yet a menu link. The Thai wording has not been checked by a Thai speaker.", cards: ["run_merch_shop"] },
      { text: "Settings → Website → Pages now has a separate Show / Hide switch for the Merchandise page, so you can switch the merchandise shop off without switching off Shop for the shelter. The Merchandise page also now appears in the website menu and footer once at least one product is shown.", cards: ["website"] },
      { text: "On the Translations screen, a bio, story or other written text that someone has reviewed now says who reviewed it and when, by name.", cards: ["view_translations", "translations"] },
      { text: "On the Bills page, the four links that sat in a stack above the inbox (utility bills, other bills, add from a spreadsheet, bills settings) are now four rounded buttons in one row. You see exactly the same ones as before, and each opens the same page. The Thai wording for the new Add from spreadsheet button has not been checked by a Thai speaker.", cards: ["bills", "bill_sites"] },
      { text: "There is a new card, View foundation papers, on Settings → Who does what. It lets a login read the foundation's own papers (the bylaws, certificates, minutes, financial statements, the tax ID and the bank statements) and open each one, with no way to file or remove anything, so it suits an outside accountant. It does not include the board members' ID copies, which stay their own card. Nobody holds it until it is given to a role. The Thai wording has not been checked by a Thai speaker.", cards: ["view_foundation_papers"] },
      { text: "On the Thai labels screen, a proposed label now says who proposed it, by name, instead of \"someone else\". Your own proposals still read \"Proposed by you\".", cards: ["view_translations", "translations"] },
      "The last of the messages the database used to show only in English now appear in the language you read the app in: the date preview on a recurring job, the check of whether a role can open a job's page, and proposing a change to the website for approval. Every earlier group of these messages was done in the same way, so none is left in English. The Thai wording has not yet been checked by a Thai speaker.",
    ],
  },
  {
    version: "0.45.0",
    date: "2026-11-12",
    title: "Adopters send news, bills by spreadsheet, and the app says when it is offline",
    major: true,
    notes: [
      { text: "The buttons that open another role's home screen have moved from the top of Settings to Settings → Who does what, under Open a role's home screen, so you can change a role's cards and then look at its home without leaving the page. It still shows the role's tiles only; you stay signed in as Admin.", cards: ["who_does_what"] },
      "Bills can now be added many at a time. Download the spreadsheet from Bills, type the utility and general bills into it away from the app, and bring it back in. You see which rows will be added and which cannot be, with a reason for each, before anything is saved, and the rows that could not be added come back as a spreadsheet to fix. A row can name a receipt photo already added in Bills to join it to its bill.",
      "The user manual no longer shows Operations: the daily work to someone whose cards open nothing in Operations, and no longer shows a My tasks section to someone with no recurring jobs. The topic about covering another role now sits under Getting started, where everyone can read it.",
      "An adopter who signs in with the email they gave the shelter can now send news about their animal with up to six photos or videos. Nothing they send appears on the website until a person has read it and agreed, and their words go to Management → Translations so the other language can be drafted and approved. Photos can be up to 15 MB and videos up to 150 MB, and a progress bar shows while a video is sending.",
      "Anyone with the Food forecast or Medicine forecast card can now open Stock between counts, the report that compares what was used between two stocktakes with what was planned. It was open to the administrator only. Correcting a count is unchanged and stays with the administrator.",
      "If recording a death, withdrawing one, or filing a deceased resident’s records is refused, the reason now shows in Thai when the app is in Thai. Before, a few of these reasons always appeared in English.",
      "If merging two medications, procedure types or blood test types is refused, the reason now shows in Thai when the app is in Thai. Before, these reasons always appeared in English.",
      "Two more kinds of refusal now show in Thai when the app is in Thai, where before they always appeared in English: merging two doctors on a clinic's doctor list, and adding any file to the app — a resident or event photo, a video, a clinic report or a bill page. The Thai wording has not been checked by a Thai speaker.",
      { text: "When giving a role a card or taking one away under Settings → Who does what is refused, the reason now shows in Thai when the app is in Thai. That includes the two warnings about leaving nobody able to approve photos, which until now always appeared in English however the app was set. The Thai wording has not been checked by a Thai speaker.", cards: ["who_does_what"] },
      "If the app is ever offline you now see a short page saying so, in English and Thai, instead of a page that will not finish loading. The public website keeps working while that happens, and anything you were part-way through saving is either refused outright or flagged for you to check once the app is back.",
    ],
  },
  {
    version: "0.44.3",
    date: "2026-11-11",
    title: "Sign-in explains itself inside app browsers, phones show button words, and Bills picks a job without the board",
    major: false,
    notes: [
      "Opening the sign-in page from inside LINE, Messenger or another app’s built-in browser no longer shows a Google button that fails with a confusing error. Google doesn’t allow sign-in there, so the page now says so (it is not a fault) and tells you to open it in Chrome; email and password sign-in still works in place.",
      { text: "The user manual now has a Bills section of its own. It explains filing a photo of a receipt, filing a utility bill by the month it covers, and the Bills settings, and it is shown to anyone whose cards include Bills. Before, the Bills write-up sat under Deliveries and was hidden from them.", cards: ["bills"] },
      "On a closed resident’s page, the Drive folder button is now Archive files. It opens a list inside the app of the archived files you may open, instead of Google Drive, so no Google sign-in is needed. The offline index page now links each file back to the app (you sign in to open it) rather than to Drive, and the Home screen icons page no longer links to a Drive folder.",
      { text: "Make a meme now works for someone who holds only the meme card. Before, choosing a resident’s photo said “That photo cannot be made into a meme”, even though the photo had been offered. The canvas now opens and the meme saves.", cards: ["meme_add"] },
      "On a phone, the main action buttons (New resident, Book vet visit, Log weight and the rest) now show their words beside the icon instead of the icon alone. And End today on a prescription or diet now asks first, naming the record and the date, so a stray tap no longer ends it.",
      {
        text: "If your cards include Bills, attaching a bill to a maintenance job now offers you just the jobs you need to choose from, instead of the whole job board. The board itself is no longer part of the Bills card, so if you used to open it from there and still need it, ask whoever manages cards at your shelter. Bills you have already filed are unchanged.",
        cards: ["bills"],
      },
    ],
  },
  {
    version: "0.44.2",
    date: "2026-11-11",
    title: "The manual fits a login with no menu, a receipt copies the donor's address, and pages say only what you can do",
    major: false,
    notes: [
      "The user manual no longer shows Finding your way around (the menu) or Release notes to a login that has no menu, since they describe a menu that login does not have. A new topic, Your home screen and the header, tells that login about its tiles, the header, language and Sign out. Confirming a delete now gives examples anyone can meet instead of Admin-only ones.",
      "On a donation receipt, the Email draft link is gone. In its place is Copy email address, which puts just the donor's address on the clipboard in one press. Press Copy, press Share, then paste the address into the To line. Share still attaches the PDF with the subject and message already written.",
      "A supplier’s page and the Who does what screen now only say what you can do there. The supplier page no longer says you can make a supplier a Shelter Friend unless you can, and the Features link on Who does what reads See the features, not Edit the features, unless you are an Admin.",
    ],
  },
  {
    version: "0.44.1",
    date: "2026-11-10",
    title: "Links you can't open are hidden, memes tag residents as you make them, and the website narrows to the animals who need it",
    major: false,
    notes: [
      "Buttons and links that lead to a page your login is not allowed to open are no longer shown. Across the clinic, enclosure, contacts, diets, medications, donations, stock, memes and system status pages, you now only see a link when the page it opens would let you in.",
      {
        text: "Settings → Recent changes now names a card by its title, as Who does what does, instead of by its internal key. A card handed to a role reads \"Adoption news\" rather than \"adoption_news\", and a change to what a card allows starts with the card's title. A card the app no longer knows still shows its key, so an old row still reads.",
        admin: true,
      },
      "The user manual no longer tells a login with no menu to look at the bottom of the menu for Release notes, Change password and the manual. It now says they are tiles on the home screen in that case.",
      "The meme maker now lets you choose which residents are in the meme before you save it, whatever photo you started from. You no longer have to save the meme and then edit it to tag them.",
      "A meme you tagged with residents no longer says \"No resident is tagged\" when you open it, even though the tag saved. The residents you chose are named on the meme.",
      "The public website now shows an animal only if it is ticked Ready for adoption or has an appeal that is still running. Before, an appeal that had been closed kept its animal on the website after the appeal was over. The kennel card a visitor reaches by tapping an animal’s tag is not affected: it still answers for every resident.",
    ],
  },
  {
    version: "0.44.0",
    date: "2026-11-09",
    title: "Public words wait to be approved, suppliers get their own list, and the manual follows your cards",
    major: true,
    notes: [
      "On a maintenance job, the enclosure name is now plain text unless your cards let you open enclosures, so it no longer sends you to a No access page. The note at the top of a job you can only view now mentions adding photos only if you can add them. The Thai wording has not been checked by a Thai speaker.",
      "The user manual now follows your cards more closely. Topics about screens you cannot open no longer appear just because they were meant for everyone: Finding a resident, The resident hub and The public pages are now shown only to logins whose cards open them, and Finding your way around no longer assumes you have a menu. Residents and a resident's page each have a shorter who-and-where version for a login without the full record. Cards that had no topic now have one, including Reels (adding one and recording where it went), the website gallery, proposing website changes, approving public text, proposing and reading translations, setting up diets, and Bills settings.",
      "The user manual and its PDF now list only the cards you hold under Cards at a glance, instead of every card the shelter has. The Show everything link and the whole-manual PDF are now for Admin only; for anyone else, asking for them by address gives their own cards' manual.",
      {
        text: "New card, Approve public text, and a new screen of the same name. Words that the public website shows (an animal's story, an adoption update, an appeal, an event, a project folder or a sterilisation drive) can now be read and answered: Approve, or Keep private. Each of those records shows whether its words have been read, and the screen lists the ones still waiting. Changing the public words of a record now sends it back to 'not read yet', and the website hides it until someone holding the card approves it again, so read the waiting list after editing. Nobody holds the card yet; give it under Settings → Who does what to whoever should read the words. New records are still shown straight away for now. The Thai wording has not been checked by a Thai speaker.",
        cards: ["approve_text"],
      },
      "New words and new photos for the public website now wait to be read before anyone can see them. When you add an animal, an adoption update, an appeal, an event, a project folder or a sterilisation drive, its words stay off the website until someone with the Approve public text card has read them, and a photo stays off until someone with the photo approval card has approved it, even if you are allowed to publish. Nothing already on the website has changed. Editing the words of something already approved hides it again until it is re-approved.",
      "A published appeal now shows on the public website for as long as it is published, even when the animal is not ticked Ready for adoption. Before, an appeal for an animal that was not ready for adoption never appeared on the site, and those are the animals appeals are for. Appeals still need to be published and out of draft, and a Medical photo still needs its own tick to appear.",
      {
        text: "Settings → Recent changes now lists a change to which cards a card brings with it, for example \"Adoption news includes View residents\", under \"Cards a card brings with it\". Before, that kind of change altered what a card gives everyone who holds it and left no record anywhere. Like other card changes, it can't be undone from that page. The Thai wording has not been checked by a Thai speaker.",
        admin: true,
      },
      {
        text: "Settings → Diets now opens on one card of its own, Set up diets: the recipe book, the ingredients and the ways each is measured. Before, the page quietly needed two other permissions together, so giving someone just one of them showed nothing and said nothing. Nobody holds the new card yet; give it under Settings → Who does what to whoever should keep the diets. The Thai wording has not been checked by a Thai speaker.",
        cards: ["diet_settings"],
      },
      "Photos to approve: each event photo now shows the event's date under its title, so two events with similar names can be told apart. Two messages on the photo screens were also corrected: the resident picker no longer tells you to ask an admin (it now says to ask whoever manages cards at your shelter), and the 30-day alert on the status page no longer says a waiting photo is tagged to an enclosure, since a photo can now be saved with no place at all. The Thai wording has not been checked by a Thai speaker.",
      "Every home screen now ends with a User manual tile, so the manual is one tap away even if your home has no menu. It was always in the menu under your name at the top right; the tile just makes it easy to find.",
      {
        text: "On Management → Translations, when saving, proposing, approving or rejecting a label's Thai is refused (for example, someone else approved or rejected the proposal first), the reason now shows in Thai for a Thai reader instead of in English. Other screens are not changed yet. The Thai wording has not been checked by a Thai speaker.",
        cards: ["translations", "propose_translations"],
      },
      {
        text: "Suppliers are now their own list, no longer part of Contacts. Management → Suppliers is where you add a supplier, change its details, and archive or restore it; Contacts now holds only people. Every supplier you had filed as a Vendor was copied across, with its deliveries and bills, and the delivery forms, bills and the shopping list read the new list. A supplier can be made a Shelter Friend from its own page, the same as a contact. A new card, Manage suppliers, gives this; anyone who had Manage contacts was given it. Suppliers cannot be deleted, only archived. The Thai wording has not been checked by a Thai speaker.",
        cards: ["suppliers"],
      },
      "Release notes and Change password are now tiles on everyone's home screen, after the user manual. A login with no left-hand menu, such as a Volunteer, could not reach either page, so could not change their own password. Both are also still under your name at the top right.",
      {
        text:
          "Settings → Website no longer looks broken when the shelter's website settings have never been saved. The page now says plainly that nothing is set up yet, and offers a Create the website settings button so whoever holds the Website card can set them up without help. The Thai wording has not been checked by a Thai speaker.",
        cards: ["website"],
      },
    ],
  },
  {
    version: "0.43.6",
    date: "2026-11-08",
    title: "Other bills, Partner contacts, and photos you can save for later",
    major: false,
    notes: [
      {
        text: "Add photos now says why the list of residents is empty: either your cards do not let you see the residents, or there are none on file yet.",
        cards: ["add_photos"],
      },
      {
        text: "Photos to approve no longer describes a photo with no place at all as \"tagged to an enclosure\"; the heading now says it is waiting to be named.",
        cards: ["approve_photos"],
      },
      {
        text: "Photos to approve now names the fundraising event a waiting photo belongs to, instead of just saying \"A fundraising event\". You see only the event's name, not the rest of the event. The campaign and project-folder pickers on an event already say when they are short because your login cannot see campaigns or project folders.",
        cards: ["approve_photos"],
      },
      {
        text: "Contacts can now be a Partner: a business, school, clinic or group that helps the shelter without selling it anything. Before, it had to be filed as a Supplier to appear on the Shelter Friends page. Choose Partner when you add or edit a contact, and a Partner can be made a Shelter Friend just like a supplier. The contacts list has a Partner filter beside Supplier.",
        cards: ["contacts", "publish_shelter_friends"],
      },
      {
        text: "Settings → Recent changes now says what changed for donations, bills, stock, appeals, fundraising events, desexing drives, community dogs, photos, memes, reels, blood tests, procedures and who holds which role. These rows used to show no label at all. The Table filter lists them too, in alphabetical order.",
        admin: true,
      },
      {
        text: "Add shelter photos can now save a photo when you do not know the animal or where it was taken. Press Don't know either: save for later, and the photo is stored (not public) for whoever approves photos to name the animal. When every photo is saved a Done button appears, and pressing it tells you how many photos are stored. In Photos to approve, a photo with no place says so and says there is no one to suggest.",
        cards: ["add_photos"],
      },
      {
        text: "Adding a meme to a resident, from the meme library, now offers the residents. A login that holds only the meme cards got an empty list, because the list was read through a door those cards do not open. If the list is empty it now says whether there are no residents on file or your cards cannot see them.",
        cards: ["meme_library", "meme_add"],
      },
      {
        text: "The Sterilisation drives list now opens for a login that can only view the website, instead of being refused. It shows the drives and their sign-up counts; the Start a drive button and the links into each drive appear only for a login that can edit the website.",
        cards: ["website", "website_photos"],
      },
      {
        text: "Opening a reel no longer says \"No animal is tagged\" when animals are tagged but your card does not let you see their names. It now says how many animals are tagged and that you cannot see which, on the reel and on its tile in the library.",
        cards: ["reel_view", "reel_add"],
      },
      {
        text: "Bills now has an Other bills page. It lists every bill filed as materials, cleaning products or another kind with no screen of its own, shows the pages already on each, and lets you add another page if one turns up after the bill was filed. The new page shows in the expenses report as that bill's receipt. The Thai wording has not been checked by a Thai speaker.",
        cards: ["bills"],
      },
      {
        text:
          "The Reels library no longer shows a Meme library link to a login whose cards cannot open the meme library. Before, the link was there and led to a page saying you had no access.",
        cards: ["reel_view", "reel_add"],
      },
    ],
  },
  {
    version: "0.43.5",
    date: "2026-11-07",
    title: "Website statistic switches, one Bills card, and cards for the meme and reels libraries",
    major: false,
    notes: [
      "When a deceased animal's Drive archive cannot be made or restored, and when a maintenance job or project folder cannot be moved, renamed or deleted in Drive, the message now appears in the language the app is set to instead of always in English. The Thai wording has not been checked by a Thai speaker.",
      {
        text: "Settings → Website now has a switch for every statistic on the public home page: the lifetime figures (animals rehomed, community dogs helped, villages sterilised) and today's counts (in our care, adopted this year, with foster families, in treatment). Switching one off takes it off the home page without losing the numbers you entered, and switching it back on shows it again. It asks you to confirm and is kept in Recent changes. A count under 2 is still left off the home page, and the screen says so. The Events page can now be hidden from Settings → Pages like the others. The Thai wording has not been checked by a Thai speaker.",
        cards: ["website"],
      },
      "The notice at the top of a deceased animal's page no longer says nothing at all can be edited, uploaded or recorded. It now says what is true: the record is closed to changes, but notes can still be added to existing entries, late blood test results can be added, and visit bills can be filled in. The record-a-death and edit pages say the same. The Thai wording has not been checked by a Thai speaker.",
      {
        text: "Filing a bill is now one permission card, Bills. It covers maintenance, utility and other bills, so whoever holds it can answer \"What type of bill is this?\" for any of them and save it. The two cards Add utility bills and Add other bills are gone. Bills settings stays its own card.",
        cards: ["bills", "bill_sites"],
      },
      {
        text: "There are two new permission cards for the meme library. Add and change memes lets someone add a meme, change its words and residents, and record where it was posted, but not archive it or take a post record off. Browse memes only lets someone look. Archiving a meme, and removing a post record, now need the Meme library card; the database enforces it too. The Thai wording has not been checked by a Thai speaker.",
        cards: ["meme_add", "meme_view", "meme_library"],
      },
      {
        text: "There are two new permission cards for the Reels library. Add and change reels lets someone add a reel, change its words and residents, and record where it was posted, but not archive it or take a post record off. Browse reels only lets someone look. Archiving a reel, and removing a post record, now need the Reels library card; the database enforces it too. Anyone who had a meme card was given the matching reel card, so nobody loses Reels today. The Thai wording has not been checked by a Thai speaker.",
        cards: ["reel_add", "reel_view", "reel_library"],
      },

      {
        text: "When you add or change a fundraising event, the campaign and project pickers now say so if they may be short or empty because your login cannot see campaigns or project folders, instead of looking like there is nothing to choose. The Thai wording has not been checked by a Thai speaker.",
        cards: ["run_fundraising_events"],
      },

      "You can now correct the result text of a blood test on a resident who has died. Nothing else on a closed record changes.",
    ],
  },
  {
    version: "0.43.4",
    date: "2026-11-06",
    title: "Faster resident photos, Private only, reels, and vet visits in the Expenses report",
    major: false,
    notes: [
      {
        text: "A resident’s Photos tab now opens much faster, most of all on a phone using mobile data. The small pictures in the grid used to be the full-size photos; they are now small copies, and the full-size photo loads only when you tap one to open it.",
        cards: ["residents"],
      },
      {
        text: "On a resident’s Photos tab, the upload box now shows only to a login that is allowed to add resident photos. Before, a login that could only file into one folder saw the box and was then refused. If your box has gone, that is why; ask whoever sets cards to give you the card that adds resident photos.",
        cards: ["residents"],
      },
      {
        text: "A photo marked Private only now says so on the resident’s Photos tab, instead of saying it is waiting for approval. It was looked at and kept off the website, so there is nothing to approve again.",
        cards: ["residents"],
      },
      {
        text: "The Expenses report now includes what the shelter spent on vet visits, as one type called Veterinary, on the day of each visit. A month you looked at before will read higher by that amount. That is the change, not a mistake. Visits with no cost recorded, cancelled visits and archived visits are not counted, and a visit row says its invoice is on the visit record instead of linking a receipt.",
        cards: ["view_expenses"],
      },
      {
        text: "Photos to approve now has a second answer next to Approve: Private only. Use it for a photo that should never be on the website. It leaves the waiting list for good, so the next person does not have to look at it again. This works for resident, event and project photos, and when you choose who is in a photo that was tagged to an enclosure.",
        cards: ["approve_photos"],
      },
      {
        text: "When a resident has died you can now add a note to their placements, weights, prescriptions, immunizations and procedures, and record a blood test result that arrives afterwards. Nothing else on a closed record can be changed.",
        cards: ["residents"],
      },
      {
        text: "The Meme library now has a Reels button. Add a short video with a description and the date it was filmed, record where and when you posted it, and archive one you no longer need. A resident’s own page now lists the reels they are in. Reels are never shown on the website. Typing # to tag an animal works only for a login that can also open resident records; without that you get a plain description box. The Thai wording has not been checked by a Thai speaker.",
        cards: ["meme_library"],
      },
      {
        text: "There is a new permission card, Look after project folders. It lets someone add, rename, move and delete project folders and write their stories, without being able to add photos or publish. Until now those controls only worked for an administrator, which was an oversight rather than a decision.",
        cards: ["who_does_what"],
      },
    ],
  },
  {
    version: "0.43.3",
    date: "2026-11-06",
    title: "The public website's crest and the locked sign-in page",
    major: false,
    notes: [
      "The public website's top bar now shows a larger crest and the short name LCA on a phone. The home page opens with Lanna Care for Animals Foundation over Chiang Mai, Thailand, and the crest also sits beside the Meet the animals and Help feed them buttons.",
      "The sign-in page on the public web address now says the site is under construction and will be available soon, with a friendly poodle in a hi-vis jacket, and it matches the website's colours.",
    ],
  },
  {
    version: "0.43.2",
    date: "2026-11-05",
    title: "The shelter's new address, an Expenses page and the manual PDF",
    major: false,
    notes: [
      { text: "The full user manual as a PDF no longer fails with a Cloudflare error. It is now prepared once when the shelter's server is updated and opens at once, in English or Thai. If it ever says it has not been prepared, the server needs updating again.", admin: true },
      { text: "There is a new Expenses page, for an accountant or anyone who only needs to look. It lists what the shelter has spent in a year, by type and by month, with a link to each bill's receipt, and it says on the page how many bills are still waiting to be filed and so are not counted. Each bill is placed by the date printed on it. It cannot change anything. Give a login the View expenses card on Settings → Who does what to use it. Vet visit costs are not on it yet. The Thai wording has not been checked by a Thai speaker.", cards: ["view_expenses"] },
      "The shelter's app has moved to a new address: lannacareforanimals.org. Please use that one from now on, and change the shortcut on your phone. The old address, lannacare.org, is now only a practice site filled with test information: anything saved there is not real and never reaches the shelter's records. You sign in exactly as before, and nothing else about the app has changed.",
    ],
  },
  {
    version: "0.43.1",
    date: "2026-11-05",
    title: "Project photos wait for approval, and three fixes to 0.43.0",
    major: false,
    notes: [
      { text: "A login given Propose website changes can now draft the website's settings (tagline, visiting hours, contact details, social links and the gift split) as well as its pages. It saves as a draft that waits on the Photos to approve page, under Page changes, and the live website does not change until someone with Approve website changes publishes it. A second draft replaces the first. The Thai wording has not been checked by a Thai speaker.", cards: ["propose_website", "approve_website"] },
      "The assistant now tells you when a note was saved but the residents you tagged in it could not be linked, instead of saying nothing.",
      { text: "Settings → Who does what opens again. In 0.43.0 the page showed 'This page couldn't load' for an Admin who had entered the authenticator code, because of how the new Create a role box was wired in. Nothing on the screen has changed; you can give and remove cards again.", admin: true },
      { text: "Publishing an adoption update now works. Ticking Publish on the public website, with the story and first name filled in, used to look as if it saved and then show the update as not published, because those three things were never stored. They are stored now, and a first name that contains the letter s is no longer refused. Updates that were ticked before this fix were not saved as published, so tick them again.", cards: ["adoption_news"] },
      { text: "There is now a way in to the photo and website approval page from the menu, for Admin and for anyone who holds an approving card. It is called Photos to approve.", cards: ["approve_photos", "approve_website"] },
      "A photo added to a public project folder now waits for approval before it appears on the public website, the same as resident and event photos. Anyone who can approve photos sees it under a new Project photos tab on the Photos to approve page. Photos added before this change are unaffected, so nothing already on the website has disappeared.",
    ],
  },
  {
    version: "0.43.0",
    date: "2026-11-05",
    title: "Campaigns, the bills wall, fundraising events and a website approval portal",
    major: true,
    notes: [
      "The public website has a new Events page (under Get involved, at /events) listing the shelter's fundraising events: what is coming up and what has happened, each with its date, place and photos. An event appears once it is published and not cancelled, and a photo appears only once it has been approved. The Fundraising events screens under Management are how you add them. The Thai wording is not yet checked by a Thai speaker.",
      { text: "You can now create a role yourself. On Settings → Who does what, Create a role takes a name in English (and Thai if you like), shows the short name it will be saved under, and opens the new role with no cards on it. A new role can do nothing until you give it cards, and then you give the role to people on Settings → Security. Like the other changes on that screen it needs your authenticator app. The Thai wording has not been checked by a Thai speaker.", admin: true },
      "Appeals are now called Campaigns, and Desexing is now called Sterilisation, wherever you read them: the menus, the screens, the manual and the public website. The public pages have moved to /campaigns and /services/sterilisation; anyone who opens a link to the old address is taken to the new one automatically.",
      "The Bills page is now a wall of small pictures, so you can see every bill waiting on one screen (a number on a picture means the bill has several pages). Press one to see it full size and answer one question: what type of bill is this? Choosing a type shows only the boxes that type needs, and once you save the bill it leaves the wall. Nothing about who can file which bills has changed. The Thai wording is not yet checked by a Thai speaker.",
      { text: "When you type a sentence to the assistant that names a second resident (“Panda was bitten by Billy”), the confirm card now shows “Also tag in the note: #Billy”. Press the × to leave one out. When you confirm, the note the assistant saves tags those residents, so the note shows on Billy under Mentioned in, and Billy’s name in it is a link. Nothing is tagged that you did not see on the card. This works only when the assistant’s language model is turned on; the plain keyword matching does not tag anyone. The Thai wording has not been checked by a Thai speaker.", cards: ["assistant"] },
      { text: "On Who does what, the box that read “The public website’s content” now also says it opens the sterilisation drives sign-up list, so you can see what you are giving when you give it. Nothing about who can see what has changed. The Thai wording is our own and has not yet been read by a Thai speaker.", cards: ["website"] },
      { text: "Photos and videos added to an adoption update now wait for approval before they can show on the website. Before, they were approved the moment they were uploaded, so ticking an update to be shared published its pictures straight away. Now a shared update shows nothing publicly until someone with the Approve photos card approves its files on the Photos to approve page, where videos play so they can be judged. This also means the earlier note that a shared update’s videos show on the website is true only after approval. A login that can already publish resident photos, and Admin, still has its own uploads approved on save.", cards: ["adoption_news", "approve_photos"] },
      { text: "You can now add fundraising events under Management: a title, date, place, status and links, with a gallery of photos and memes. New photos wait on the Photos to approve page before anything can be shown publicly. Only logins given the Run fundraising events card can see these screens; the public Events page they feed has its own note. The Thai wording has not been checked by a Thai speaker.", cards: ["run_fundraising_events", "approve_photos"] },
      { text: "The Photos to approve page is now one place for everything waiting, with tabs: Resident photos, Who's in the photo, Event photos and Page changes. Two new cards go with it — Approve website changes makes one person the approver for every tab, and Propose website changes lets a login draft a change to a website page that cannot go live until someone approves it. Only a page's own words can be drafted so far; website photos work as before.", cards: ["approve_website", "propose_website", "approve_photos"] },
      { text: "A login that writes adoption updates can now add the photo or video that illustrates one, without also needing the card that publishes resident photos. The file still waits for approval before it can show on the website.", cards: ["adoption_news"] },
      "When a resident has died, their last clinic visit can now take a bill photo, and its cost and notes can be corrected: open the visit and use Correct cost and notes. Nothing else about the record of a resident who has died can be changed, and Undo is still only for a death recorded in error. The Thai wording has not been checked by a Thai speaker.",
      "Uploading a video for a resident now works. The browser sends a video straight to Google Drive, and the site's security rules had never allowed that address, so every attempt failed and showed a lost-connection message instead. The wording shown when a connection really is lost is also clearer now. The Thai wording has not been checked by a Thai speaker.",
      "A video can no longer become a resident's profile picture. Deleting the profile photo now falls back to the next photo rather than possibly a video, and setting a profile picture refuses a video.",
    ],
  },
  {
    version: "0.42.0",
    date: "2026-11-04",
    title: "Utility bills, one bill with several items, and drawings on the public pages",
    major: true,
    notes: [
      { text: "Deliveries: one bill can now hold several items. Type the bill total, record the first item, and the bill stays open for the next one (Save this item, then Finish this bill when it is done); the bill's photos belong to every item on it, and the screen shows what the items add up to against the bill total, without ever stopping a save. A new Something else choice records what is not on the Medications or Food list (dish soap, rice, a bucket) with a typed unit; it is kept on the bill only and changes no stock count. When the same words are typed twice, the page offers to add them to Medications or Food. The Thai wording is our own and has not yet been read by a Thai speaker.", cards: ["record_delivery"] },
      { text: "When a video cannot be added (for example to an adoption update), the red message now says where it stopped: the app could not open the upload, Google Drive refused it (with its code), the connection kept dropping, or the video reached Drive but could not be saved. Before, all four said the same thing. The Thai wording is our own and has not yet been read by a Thai speaker.", cards: ["add_photos"] },
      { text: "Utility bills: a new Utility bills page records water, electricity and the like against the month each bill covers, and lists them month by month so one month can be compared with another. A photo in the Bills inbox can be filed as a utility bill too, and keeps its photo. Cost only, no units. The Thai wording is our own and has not yet been read by a Thai speaker.", cards: ["bills"] },
      { text: "Release notes can now be written for Admin only. A note about a screen only Admin can open is no longer shown to everyone else on the Release notes page, even under Show everything; Admin still sees it, and it is still in the email sent to admins.", admin: true },
      { text: "Bills settings: a new screen to add, rename and archive the places the shelter pays bills for, the accounts at suppliers, and the kinds of bill. In the Bills inbox, each bill now asks what it is for (the choices follow what you are allowed to file), and shows a place and account where they apply; materials, cleaning products and Other bills can be recorded straight from the card. The Thai wording is our own and has not yet been read by a Thai speaker.", cards: ["bill_sites", "bills"] },
      "The Donate, Foster, Volunteer and About pages now show a poodle drawing beside the heading when no photo has been chosen for them; a chosen photo still replaces it, and removing the photo brings the drawing back. The Page photos screen says so. The Thai wording is our own and has not yet been read by a Thai speaker.",
      { text: "A wrong intake date can now be corrected on a resident who has died too. Correct an intake date works for them exactly as for a living resident, moving the same dates with it; everything else on a closed record stays read-only.", cards: ["correct_intake_date"] },
      { text: "If the resident links for a # tag in the intake note could not be saved, the resident page now says so when it opens (before, the note saved and the link was silently missing). The Thai wording was already in the app; it is our own and has not yet been read by a Thai speaker.", cards: ["residents"] },
      { text: "A clinic visit's details page now opens for anyone who can view medical records, so the View link on Upcoming visits no longer sends them away. Editing the visit still needs the edit permission.", cards: ["view_medical"] },
    ],
  },
  {
    version: "0.41.3",
    date: "2026-11-03",
    title: "Videos on adoption updates, correcting an intake date, and Thai when an upload is refused",
    major: false,
    notes: [
      "When a photo, video or document upload (or opening one) is refused, the message under the file is now in Thai when the app is set to Thai. Before, it stayed English — for example \"File is larger than 15MB.\" or \"Resident not found.\". The Thai wording is new and has not yet been read by a Thai speaker.",
      { text: "Add adoption update now takes videos as well as photos. Pick MP4 or MOV clips (up to 500 MB) alongside pictures; each video uploads with a progress bar and carries on if the connection drops. A file the form cannot take, such as a different kind of file or one over the size limit, is now listed with the reason instead of vanishing. If the update is ticked to be shared, its videos show on the website’s success-story and journey pages with a still picture first, and play only when a visitor presses play. The picking box only shows for logins that can add resident photos. The Thai wording is our own and has not yet been read by a Thai speaker.", cards: ["adoption_news"] },
      { text: "Booking or editing a clinic visit no longer offers to type a new doctor’s name unless your cards let you add doctors (the Contacts card). Without it you now choose from the doctors already listed for that clinic, instead of typing a name and finding the save fails. The Thai for the new wording is our own and has not yet been read by a Thai speaker.", cards: ["book_clinic_visits"] },
      "You can now tag another resident with # in the note on the intake form and in the housing move note on the Edit resident form, the same as in the other resident notes. On the public website, a tag typed in a note that visitors can read (temperament and past story) now shows as the resident’s plain name, with no link, so nothing there points visitors to another resident. Notes written by asking the assistant do not carry tag links yet.",
      { text: "A wrongly typed intake date can now be corrected in Settings, under Correct an intake date. The date moves together on the resident, their first place, their starting diet, their intake weight and the date their age was estimated, and a later move, diet change or weighing is left alone. It is refused, and says which record is in the way, if the new date would fall after one of them. It needs the new card \"Correct an intake date\", which is given in Settings → Who does what. The Thai for the page is our own wording and has not yet been read by a Thai speaker.", cards: ["correct_intake_date"] },
      "Messages about Google Drive no longer tell you to ask an admin. When photo storage is not connected, the message now says it is a server setting that no card can change and points you to the System status page; when a photo file is left behind in Drive, it says anyone who can open the shelter’s Drive folder can delete or move it. The Thai for these messages is our own wording and has not yet been read by a Thai speaker.",
      "A clinic visit booked by asking the assistant now appears on the shelter calendar. Until now the visit was saved in the app but never sent to the calendar, with no message to say so. Visits booked through the assistant before this release are still in the app, but may be missing from the calendar: if one matters, check the resident’s clinic visits and add it by hand.",
    ],
  },
  {
    version: "0.41.2",
    date: "2026-11-02",
    title: "Link one resident to another from inside a note, a smarter assistant, and more Thai",
    major: false,
    notes: [
      "When the assistant guesses a resident from part of a name and only one resident fits, it now asks \"Did you mean this one?\" instead of \"Which one do you mean?\". With several matches it still asks which one. The Thai wording is new and has not yet been read by a Thai speaker.",
      { text: "On Who does what, the box \"Enclosures and zones\" is now called \"Enclosures, zones and the facility map\", because it also opens the facility map. Before, the name left that out, so it was easy to give a role the box without realising it opened the map. Nothing about who can do what has changed. The Thai wording is new and has not yet been read by a Thai speaker.", cards: ["who_does_what"] },
      "The assistant no longer says it cannot help when you type just part of a resident's name. Type \"Gigi\" and it shows a short list (Gigi (1), Gigi (2), Gigi Blue) so you can tap the one you mean, even when there is only one. \"All the Gigi residents\" works too, and a whole name still goes straight to that resident.",
      "You can now link one resident to another from inside a note. Type # in a note box and a few letters of the name, then tap the resident in the list. The note keeps the name as you wrote it and shows it as a link, and on the other resident's page a new \"Mentioned in\" list shows the note, the date, who saved it, and a link back, so \"#Billy bit this resident so we separated them\" can be found from both animals. It works in the behaviour, temperament and past-story notes, and in the notes on moves, clinic visits, vaccinations, prescriptions, procedures, weights, diets and adoption news, wherever your access lets you save that note. Take the name out of the note and the link goes too, and archiving a note removes its links from the list. Someone who is not allowed to see a note does not see its links either. The Thai wording for this is new and has not yet been read by a Thai speaker.",
      { text: "On Who does what, the box \"Setup lists\" now says everything it hands over: the immunization, procedure and blood-test lists and frequencies, and also the Medications, Diets and Units lists. Before, the name mentioned only the first three, so it was easy to give a role the box without realising it also opened the other three. Nothing about who can do what has changed.", cards: ["who_does_what"] },
      "The messages under a date or time box when what you typed is not a real date, is outside the allowed dates, or is not a 24-hour time now appear in Thai when the app is in Thai. Before, those three were always in English.",
      "The desexing drive sign-up on the public website now goes through even when the shelter's own server is not answering, so a supporter's place is kept instead of the form refusing. And if they press Sign up twice, or come back to a form they had already sent, they are told they are signed up rather than being told the drive is full or that there have been too many sign-ups from their phone. Last release said three screens were deliberately left out of this; two are left, both on the sign-in security set-up.",
      { text: "Settings → Who does what has a new box, \"See the Thai queue\". It is for someone who should be able to read the Thai waiting to be approved, and the suggestions in it, without being able to change anything: nothing to suggest, approve, reject or save. A role given this box and nothing else can open Management → Translations and read it, and that is all.", cards: ["who_does_what"] },
    ],
  },
  {
    version: "0.41.1",
    date: "2026-11-01",
    title: "Saves survive the shelter server being off, clearer access wording, and more from the assistant",
    major: false,
    notes: [
      "If the shelter server stops answering while you are saving something, the save now goes through anyway on almost every page, and it cannot be applied twice, so nothing is duplicated. Before, only one Settings page worked that way: everywhere else the save was refused with a message asking you to check whether it had gone in. Three screens are deliberately left out and still refuse, because a repeat of them would not be safe: the two sign-in security set-up pages and the desexing drive sign-up.",
      { text: "The assistant now draws the \"which one do you mean?\" pictures when you ask about a name that fits more than one animal (\"Where is Panda?\", \"Tell me about Panda\"), instead of replying in words. And \"room for two dogs\" now works as the earlier note said: numbers written in words, up to twenty, are read, and a number it cannot read (\"room for a few dogs\") is not answered for one place by mistake.", cards: ["assistant"] },
      { text: "The automatic Thai and English translations are now checked for links before they reach the waiting list. If the machine adds a link the original does not have, or leaves one out, that translation is thrown away instead of waiting for you. And when you press Approve on a translation whose links differ from the English, the message now lists which addresses were added and which are missing, and reminds you the English may have been edited since.", cards: ["translations"] },
      "Three places where the app told you what you could do by job title now name the thing itself. The assistant, for an account that may ask it questions but not record through it, now says that recording something through the assistant is a separate permission this account does not have — the old wording said \"recording changes is for staff and management\", and \"staff\" has not been a role here for a long time. And in the user manual's Cards at a glance, the Manage medical card no longer says that only Admin can withdraw a death: withdrawing one is a separate permission of its own, \"Withdraw a death recorded in error\". Nothing about who can do what has changed — only the wording, which now stays correct whatever your shelter calls its roles.",
      "The user manual now tells you what you can do by the cards you hold, instead of by job title. Sentences such as \"a volunteer's list is who and where only\" or \"this is for staff, Management and doctors\" have been rewritten to name the thing you were given on Who does what, so the manual still reads correctly whatever the shelter calls its roles. Three of them were also wrong and are now right: a maintenance job can be given to anyone with a login, a recurring job is offered to whoever can open the screen it is done on, and the Medications, Diets and Units lists under Settings are not Admin's alone.",
      { text: "The manual's Translating topic now matches the page. It covers the Waiting tab, the waiting count beside each section, and all three buttons: Propose, which leaves the Thai for someone to read first, and Save & approve and Reject on a proposal that is waiting. Before, it told you to type the Thai and press Save, which is no longer the whole story.", cards: ["translations"] },
      { text: "The assistant can now name an animal for someone whose access to residents is limited to who they are and where they live. Before, such a login was offered every request, then found an empty list of residents and could not finish any of them; now it finds the animal, answers where it is and who is in an enclosure, and shows how full each enclosure is. It still cannot see anything beyond name, photo, status and enclosure, and each request still needs its own access to be saved.", cards: ["assistant"] },
      "Three more pieces of the app speak Thai when the app is set to Thai. The printed manual's \"Cards at a glance\" heading now matches the one on the manual page, which has always been in Thai; and the two names a screen reader reads out on a date field — the calendar button and the time box beside it — are in Thai as well. The date and time boxes themselves still show DD/MM/YYYY and HH:MM, on purpose: that is the shape to type, and it is the same in both languages.",
    ],
  },
  {
    version: "0.41.0",
    date: "2026-10-31",
    title: "Thai labels wait for approval, a wider website, and more from the assistant",
    major: true,
    notes: [
      { text: "A Thai label no longer has to go live the moment it is typed. On Management → Translations, beside Save, there is now Propose: it puts the Thai aside for someone to read first, and nobody sees it anywhere in the app or on the website until it is approved. A new Waiting tab lists everything that is waiting, each one showing the Thai, who proposed it and when, and whether the English has changed since. Save & approve puts it live in one press; Reject throws it away and leaves the live Thai as it was. Save still publishes straight away, so nothing about the way you work now has changed. Three sections that were showing a database name as their heading now read Help a sick resident, Home screen and Social media.", cards: ["translations"] },
      { text: "The Thai of a website page's text now has the same style buttons as the English (bold, italic, underline, colour and size), on Management → Translations and on the page's own edit page under Settings → Website → Pages. The English and the Thai are shown as the page will look, side by side, so the Thai can be styled to match by eye. Thai written before looks exactly the same.", cards: ["translations"] },
      "Every page on the public website now fills the screen the same way the home page does, so moving between About, Adopt, Donate and the rest no longer shrinks the page to a narrow strip on a computer. Paragraphs keep a comfortable reading width, and on a large screen the contact details sit beside the text. Phones look the same as before.",
      { text: "Settings → Assistant log now says which brain answered each sentence: a model, or the keyword reader the assistant has always used. The split is counted in a line above the table, so you can see at a glance how much of a screenful each one read, and it is in the downloaded test set as well. Until a model is set up for the shelter every row reads \"Keyword reader\". The assistant has also stopped re-asking a model that is not answering: once one is set up and its machine happens to be asleep, the first sentence waits a few seconds for it and the next few minutes don't.", cards: ["assistant"] },
      { text: "The assistant does three more things. Ask \"tell me about Panda\" and it gathers where she is, her last weight, the medicines she is on, her clinic visits and her vaccinations — only the parts your own cards let you see. Ask \"which enclosure has space?\" (or \"room for two dogs in the cat zone\") and it lists the enclosures with places free. And it can now start a resident on a medicine, which asks for the prescriptions card. Weights and vaccinations no longer stop for a Confirm button when your sentence said everything needed: they are recorded straight away and the reply says what went in.", cards: ["assistant"] },
      { text: "The user manual's Asking the assistant topic now lists every sentence the assistant understands, the three newest included: starting a resident on a medicine, \"which enclosure has space?\" and \"tell me about Panda\". It says which two of them are written the moment you press Send with no Confirm button, and what the reply tells you instead; which sentence needs a model set up for the shelter before it is understood at all; and what you can and cannot do through the assistant described by the permissions your cards give you rather than by job titles. The Assistant log topic now covers which brain answered each sentence.", cards: ["assistant"] },
      { text: "Settings → Website → Pages now has a Hide switch for Shop for the shelter, like every other public page: hidden, it leaves the menu, the footer, the Donate page and the list search engines read, and its address shows Not found to visitors. Once an entry is shown, the Shop page is now in the website's footer and in that search-engine list too, not only in the Get involved menu.", cards: ["website"] },
      { text: "Settings → Website → Pages is now one card for each page on the website, so the job you came to do is at the top instead of below two long lists. Each card carries the page's name, when it was last edited, whether its Thai is missing, its Show or Hide switch and Edit. Edit opens that page on a full page of its own rather than a popup, with its photo on it, so the heading, the text, the Thai and the photo are all in one place; leaving with changes you have not saved asks first. The separate Show / Hide list and Page photos list are gone, and a link you saved to a page's editor still opens it.", cards: ["website"] },
      "On Settings → Units, a save is no longer refused if the shelter's own computer is briefly out of reach as you press it: the backup copy of the site takes the save instead, and the same save cannot go in twice. Every other screen behaves exactly as it did before.",
    ],
  },
  {
    version: "0.40.12",
    date: "2026-10-30",
    title: "Prescriptions on a schedule, a Shop page, and the Assistant log",
    major: false,
    notes: [
      "Settings → Assistant log (Admin only): see what people typed at the assistant that it could not understand or would not do, newest first, filter by what happened and by date, and download them as a spreadsheet with empty columns for the right answer. System status now shows how many each period.",
      { text: "Settings → Website → Pages: each page now opens in a pop-up from an Edit button (full screen on a phone), and the page text can be made bold, italic, underlined, coloured (dark, orange or green) or larger/smaller with buttons above the text box. Pages written before look exactly the same.", cards: ["website"] },
      "Donation receipts and a deceased resident's archive: the filed receipt, summary PDF and offline index now open inside the app instead of taking you to Google Drive. You need the same card you needed before; anyone without it is turned away.",
      "Cashflow: a \"fix\" link for an unpriced item now shows only if you can open the page where the price is entered, instead of leading you to a page that turns you away.",
      "Settings → Security: the list of people waiting for access no longer runs off the side of a phone screen, so the role menu and the Approve and Deny buttons can all be reached.",
      "Prescriptions now set exactly when a medicine is given: every day or every few days, chosen weekdays, or chosen days of the month, and tick Morning, Lunch, Evening or the new Night round (about 10 pm), each with its own amount. The medication list and the medicine forecast follow it, and existing prescriptions keep the days they had. Settings → Frequencies is gone, because the prescription itself now says how often.",
      { text: "Settings → Shop for the shelter: list shops, products and Shelter Friends on a public Shop page, with a photo, a note and a rough price, where the shelter earns a small commission when a supporter buys through the link. A new entry starts hidden, and the page and its menu link appear only once something is shown.", cards: ["manage_shop_page"] },
    ],
  },
  {
    version: "0.40.11",
    date: "2026-10-29",
    title: "Buttons match your cards, medical photos appear, and Happy endings journeys",
    major: false,
    notes: [
      { text: "On a resident's page, the Book vet visit button now only appears if your cards let you book visits. Before, a login that could edit visits but not book them was shown the button, and pressing it turned you away.", cards: ["record_vet_care"] },
      { text: "On Diet stock and Medication stock, the Stocktake, Stock between counts, Purchasing and Record a delivery buttons now only appear if your cards let you use them. Before, a login that could only look at the forecast was shown all four, and pressing one turned you away. The page descriptions no longer promise counting and pricing to people who cannot do them.", cards: ["food_forecast", "medicine_forecast"] },
      { text: "On a resident's Clinic Visits tab, Log blood test, Add prescription, Log weight and Log procedure now only appear if your cards let you do them. Before, a login that could only look at medical records was shown all four, and pressing one turned you away.", cards: ["view_medical"] },
      { text: "A login that can see Medical photos now sees them on the resident's Photos tab. Before, the tab said no photos had been uploaded. The Add medical photos page also now tells you correctly whether you can look at them again.", cards: ["view_medical", "add_medical_photos"] },
      "On the public Adopt page, every picture under Happy endings now opens that animal's journey: when they arrived, their story, any news their family has shared, and the day they went home.",
    ],
  },
  {
    version: "0.40.10",
    date: "2026-10-28",
    title: "Edit appears only if you can edit, and Medical folder photos need permission",
    major: false,
    notes: [
      { text: "On Upcoming visits, Edit now only appears if your cards let you change a visit. Before, it was shown to everyone who could see the list, and pressing it turned you away.", cards: ["view_medical", "dashboard"] },
      { text: "Looking at the photos in a resident's Medical folder now needs its own permission, given by the View medical, Manage medical, Book clinic visits and Run fundraising appeals cards. A login that holds View residents but none of those still sees the resident's other photo folders, and the Medical folder's photos are no longer shown to it. The check is in the database and not only on the page, so a medical photo cannot be reached by its web address either.", cards: ["view_residents", "residents", "add_medical_photos", "view_medical", "medical_records", "book_clinic_visits", "run_appeals"] },
      { text: "If your cards include Add medical photos, you can now look at the photos in a resident's Medical folder as well as add them. Before, a photo you filed there could not be opened again.", cards: ["add_medical_photos"] },
    ],
  },
  {
    version: "0.40.9",
    date: "2026-10-28",
    title: "Buttons match your cards, roles can be given again, and filters stick",
    major: false,
    notes: [
      { text: "Filter the Residents list, open a resident and press Back to residents: you now return to the same filtered list instead of the full one.", cards: ["residents"] },
      { text: "Filing a resident's photo into the Medical folder now needs its own permission, given by the Add medical photos and Manage medical cards. A login that only holds Add a photo to a resident (the Residents card) can still upload to Shelter and the other folders, but no longer sees Medical in the uploader or in Move.", cards: ["residents", "add_medical_photos", "medical_records"] },
      { text: "The Assistant page now only suggests the recording examples (such as sending a resident to hospital) to a login whose cards allow recording. Before, everyone was offered them and then told recording was not for them.", cards: ["assistant"] },
      { text: "Settings → Security can give people roles again, and Settings → Who does what can delete a role. Before, the list of roles on both screens was empty, so there was nothing to give and Delete refused every role.", cards: ["who_does_what"] },
      { text: "A maintenance job page now only offers Add photo and the photo Remove buttons to a login whose cards allow maintenance photos. Before, Remove followed the edit-jobs card and Add showed for everyone, and the ones without the card were turned away.", cards: ["do_maintenance"] },
      { text: "A clinic visit page now only offers Log blood test, Add prescription, Log weight and Log procedure to a login whose cards allow each one. Before, a login that could edit visits saw all four and was turned away from the ones it had no card for.", cards: ["medical_records"] },
      "Upcoming visits: Show cancelled and Show completed now show only those appointments, and ticking one unticks the other. The Residents list has a Deceased button to find only the residents who have died, and the buttons under Filter now clear any zone you had picked so the list matches what you tapped.",
    ],
  },
  {
    version: "0.40.8",
    date: "2026-10-27",
    title: "Appeals on the donation form, and the welcome-page photo",
    major: false,
    notes: [
      { text: "The Donations card can now pick an appeal when recording a gift. Before, the list said there was no appeal to choose, even when appeals were open.", cards: ["donations_receipts"] },
      { text: "The Website photo card can now replace or remove the big photo at the top of the welcome page, from the Gallery tab. Replace photo and Remove only show for a login whose cards allow it, and Replace photo no longer asks for a description it had no place to put.", cards: ["website_photos"] },
    ],
  },
  {
    version: "0.40.7",
    date: "2026-10-27",
    title: "Buttons follow your cards, website previews and a tidier Security page",
    major: false,
    notes: [
      "Settings → Website → Pages now shows a real preview of a page while you are still typing. Under each page, Preview shows the page exactly as visitors would see it, with your unsaved heading and text, in English or in Thai, and nothing is saved or published until you press Save changes. The photo, contact details, header and footer in the preview are the saved ones.",
      "A resident’s photos no longer offer Remove, Set as profile photo or Move to folder to someone whose cards do not allow it, and the Book a vet visit button only appears for a login that can book one. Previously the buttons showed and then refused.",
      "The user manual now shows each topic to the logins whose cards let them do that job, for the last fourteen topics too (scanning a microchip, placement history, adding photos and videos, the medication and feeding lists, Record Weight, Who does what). Before, those fourteen were shown to everyone and marked ‘Not yet assigned to a card’; now Settings topics such as Security and 2-step verification are shown only to Admin, and the name card topic to everyone.",
      { text: "Settings → Who does what now has a Delete this role button, for an Admin who has verified with the authenticator app. It asks you to confirm, saying how many cards and groups go with the role. A role cannot be deleted while any login still holds it: it names those logins so you can move them to another role first.", cards: ["who_does_what"] },
      "Settings → Security is easier to read: each person is one row with every role they hold shown as a chip (the main role marked, each extra role with its end date and a small ✕ to take it away). Add a role and Add person now open in a pop-up, a search box finds people by name or email, the less-used actions (edit name, temporary password, 2-step reset, archive, delete) are in a … menu on each row, and people who have left sit in a folded-away list at the bottom. A doctor record can now be linked from any login, whatever its role is called.",
      "Blood tests and procedures no longer offer Attach files or Remove file to someone whose cards only let them read medical history, and a resident’s edit page only links to Return from hospital or Return from carer for a login that can do it. Previously those buttons showed and then refused.",
    ],
  },
  {
    version: "0.40.6",
    date: "2026-10-26",
    title: "Photos save and approve, and a card shows only what it can do",
    major: false,
    notes: [
      { text: "Add Shelter Photos now saves a photo you tag to an animal (it used to answer Not authorized), and Approve and Wrong animal now work on the photos waiting under an animal. Approving a photo of an animal that is already shown on the website asks you to check first; other approvals do not. Run fundraising appeals can read the animal and its medical history (read only) and no longer warns that an animal is hidden from the website when it simply could not look. Send to hospital now belongs to the Manage medical card: it is no longer on Residents, so Management and the second-in-command lose it until they are given Manage medical in Who does what.", cards: ["add_photos", "approve_photos", "run_appeals", "residents", "medical_records"] },
      { text: "Cards on Who does what have changed. Medical records and Contacts each split into a view card and a manage card (Staff and Management keep everything they had), publishing Shelter Friends is its own card, and the Website photo strip has its own card. Book clinic visits can now change or cancel a visit and read the resident's medical history; Dashboard, Donations, Bills, Enclosures, Assistant, Meme library, Add Shelter Photos, Approve photos and Run appeals can read what they need to do their job; Who does what is read only. Operations and Management are no longer cards, only menu groupings.", cards: ["view_medical", "medical_records", "view_contacts", "contacts", "publish_shelter_friends", "website_photos", "book_clinic_visits", "who_does_what"] },
      "The Bills page now says what it has always accepted: you can add a PDF of a bill as well as a photo, in English and Thai. A long bill can be one PDF instead of several photos.",
      { text: "Buttons and menu entries a card cannot use are no longer shown. A card that only reads residents no longer shows the edit pencil, Send to hospital, Foster / adopt, Move enclosure, the photo drop zone or the Add buttons on a resident's medical pages, and a login with no read of residents no longer has Residents in its menu. Operations and Residents are left out of the menu where they would only repeat one tile or open an empty list, and the Purchasing page only offers the Stocktake link to someone who can use it.", cards: ["view_residents", "administer_medication", "record_weight", "add_medical_photos", "feed_special_diets", "do_maintenance", "do_stocktaking", "do_purchasing", "record_delivery"] },
      { text: "The Enclosures page no longer says 0 residents and 325 spaces free to a login that cannot read residents: the counts and the map are left out instead. The Add medical photos page now says plainly whether you can look at the photos again, and the Do maintenance card no longer says it can delete a job.", cards: ["do_maintenance", "add_medical_photos"] },
      { text: "If your card is Record weight or Feed special diets, the jobs given to you now appear in My tasks. Before, the card let you do the job but the job never reached your list. Separately, a photo you add to a resident's Medical folder is no longer used as that resident's profile picture: medical photos stay inside the record, and the profile picture is the one people outside the shelter can see. A photo added to the Shelter folder still becomes the profile picture when the resident does not have one yet, and an admin can still set it directly.", cards: ["record_weight", "feed_special_diets", "add_medical_photos"] },
      { text: "A login that is not a doctor now finds Appointments in the menu opening the shelter-wide list of booked visits, instead of a page saying its account is not linked to a clinic. View contacts and Publish Shelter Friends now open the page they are for. The Website photo card can open the Website page and manage the photo strip only, and every photo added to the strip now needs a description for visitors who cannot see it. Enclosure pages show each resident's photo and name to a login that can see who is where, and open the resident only if that login can read the record. Recurring jobs show names only, never email addresses. On the Dashboard, a figure or a name no longer links to a page that login cannot open.", cards: ["book_clinic_visits", "view_contacts", "publish_shelter_friends", "website_photos", "enclosures", "recurring_jobs", "dashboard"] },
    ],
  },
  {
    version: "0.40.5",
    date: "2026-10-26",
    title: "The manual, the resident hub and the release notes follow your cards",
    major: false,
    notes: [
      { text: "Recording a death is now its own card, Record a death, in the Medical group. Everyone who could record a death before has been given it, so nothing changes for them. The Residents card no longer includes it. On the Residents card, new photos now wait for approval instead of going straight to the website, and the Foster / adopt and Move forms can look up enclosures and carers (names only).", cards: ["residents"] },
      { text: "The Administer medication, Record weight, Add medical photos and Feed special diets cards now see only who each resident is and where they live, not the whole record, and the Do maintenance card no longer lists residents (the Enclosures page is what a maintenance job needs). The Residents list and its buttons can still be shown to these cards for now; they will show nothing or refuse. View residents keeps the full record and now shows the Enclosure column.", cards: ["administer_medication", "record_weight", "add_medical_photos", "feed_special_diets", "do_maintenance", "view_residents"] },
      { text: "Only an Admin can delete a delivery now. The Record a delivery card still records deliveries; the Delete button may still show for a while and will not work.", cards: ["record_delivery"] },
      "The Releases page now tags new notes by the cards you hold instead of by your role's name, so what you are shown no longer depends on what your shelter calls your role. A note for a card you do not hold is greyed under Show everything, and a note nobody has tagged is still shown to everyone. Notes from earlier releases read as they did.",
      "Who does what: the Features list (the areas the Available cards are grouped by) has moved to its own page, opened with the new Edit the features button at the top. The cards page is shorter, and the cards are still grouped the same way.",
      "A resident's hub now shows only the parts of the record your cards let you read. Someone who gives medication sees Prescriptions but no Blood tests, Procedures, Visits, Weight, Diet or Immunisations card, and no Medical heading if none of them is open to them. Before, a card they could not open still appeared and said \"0 · none\", which was untrue. If a part is missing that you need, ask an admin to give you the card for it.",
      "The manual now opens on the topics for the cards you hold, and each topic says which cards give it. A 2IC, Head of Medical or Head of Maintenance is no longer shown the volunteer's manual, and a role called anything else gets its own. Show everything still lists the rest, greyed. A few topics are marked as not yet assigned to a card; they are shown to everyone until they are linked.",
      { text: "System status: when the Pi's tile is grey, it now says that is also what the emergency switch looks like when the Pi is sick, and the Pi-down alert mail points at the written steps for getting sign-in back without the Pi.", admin: true },
    ],
  },
  {
    version: "0.40.4",
    date: "2026-10-25",
    title: "A card for Who does what, and jobs can go to anyone who signs in",
    major: false,
    notes: [
  "Seeing which cards each role holds on Settings → Who does what is now a card of its own, called Who does what. Management has it, so nothing changes for them; any other role can be given it, and a role without it no longer sees the page.",
  "Recurring jobs: the Assigned to list now shows everyone who can sign in, doctors included, instead of leaving them out by role name. A job that links to a page is still only offered to people whose role can open that page; a job with no link can be given to anyone.",
    ],
  },
  {
    version: "0.40.3",
    date: "2026-10-25",
    title: "Giving a role a card works again",
    major: false,
    notes: [
  { text: "Giving a role a card, taking one away, or moving one up or down on Settings → Who does what works again. Since 0.40.2 every one of those showed Something went wrong and saved nothing.", admin: true },
    ],
  },
  {
    version: "0.40.2",
    date: "2026-10-25",
    title: "Hide a public page, and a role is exactly its cards",
    major: false,
    notes: [
      "Settings → Website → Pages now has Pages on the website: a Hide / Show switch for each public page and for each menu section (Adopt, Get involved, Services). A hidden page leaves the menu, the footer, the home page and the sitemap, and its address shows Not found to visitors; you can still open it while signed in, under a bar saying it is hidden, to check it before you switch it on. Home and Privacy cannot be hidden. A change can take up to ten minutes to show for visitors, because the website keeps a copy of each page for a short while.",
      { text: "Admin: Settings → Who does what no longer has an Also allowed part. A role now does exactly what its cards give, so there is nothing left to list there. When a card is held but its tile cannot show, the warning now names the page and the fixed rule that stops it.", admin: true },
      "Admin → Recent changes now shows when someone shows or hides a public website page.",
    ],
  },
  {
    version: "0.40.1",
    date: "2026-10-24",
    title:
      "Two Stocktaking switches, and cards grouped by feature",
    major: false,
    notes: [
      "Settings → Stocktaking now has two switches, one for food and one for medicines and vaccines. While one is off, Purchasing shows the full need for the period for that area (nothing is assumed to be in stock, and no safety stock is added), \"Never counted\" is not shown for it, and the Stocktake page leaves it out. Switch it back on when the shelter is ready to count; nothing already counted is lost.",
      { text: "Settings → Who does what: the Add a card list is now grouped by feature (Resident information, Medical information and so on), each section opening and closing, with a Not yet sorted section for any card without a feature. A new Features panel lets Admin rename the features in English and Thai, reorder, add and delete them, and move a card to another feature, the same for every role. None of this changes what anyone can do.", admin: true },
    ],
  },
  {
    version: "0.40.0",
    date: "2026-10-24",
    title:
      "Units you keep yourself, and two pages that were slow",
    major: true,
    notes: [
      "Record a delivery no longer ignores your first taps while the page is still loading, and the page opens a little faster.",
      { text: "Units of measure are now a list you keep yourself, under Settings → Units. Add a unit (such as each, so an egg can be counted in eggs), give it a Thai name, and choose whether it is offered for ingredients, medicines or both. The ingredient and medicine forms offer exactly that list. A unit that an ingredient or medicine is already measured in can't be renamed or archived, and the page says which ones use it. Where a recipe counts things by the each, it now reads simply \"Egg 1\" rather than \"1 each Egg\".", admin: true },
      "The Recurring jobs page now opens in a few seconds instead of taking half a minute or more, and no longer shows \"Couldn't load recurring jobs: fetch failed\" above the list. Saving a job was slow for the same reason and is quicker too.",
    ],
  },
  {
    version: "0.39.5",
    date: "2026-10-23",
    title: "A role's home is only the cards it has been given",
    major: false,
    notes: [
      "A role's home screen now shows only the cards that role has actually been given in Settings → Who does what. Before, the app added the Operations, Management and My tasks tiles by itself, which is why a role could show an Operations tile nobody had granted it. The tiles people still need — My tasks, View residents, Bills, Feed special diets, Add medical photos and Record weight — are now ordinary cards on the roles that had them, so Who does what lists every tile on a home and can take any of them away. Operations and Management are no longer on any role's home. Nobody's access changed, only which shortcuts appear: a page a login could open before, it can still open from the menu.",
    ],
  },
  {
    version: "0.39.4",
    date: "2026-10-23",
    title:
      "A feeding list for the kitchen, diets by the serving, and the resident page for medical cards",
    major: false,
    notes: [
      "New page: Operations → Feeding list. Pick Morning or Evening and it adds up, for each zone, how much of every ingredient that meal needs, diet by diet (special diets are never mixed into the Standard batch), so the person cooking no longer adds it up by hand. A second tab, Plate by dog, shows what each dog gets, enclosure by enclosure. It is a list to read: nothing is ticked or saved.",
      "A login with the Medical records card (or a Head of Medical / second-in-command role) can now open a resident's whole page. The medical sections can be added to; the name, housing, intake and history show but cannot be changed. The Residents list also stops offering buttons a login cannot use.",
      "Diets are now written as one serving. In Settings → Diets, each ingredient has a single Amount per serving instead of three amounts, and each diet has a Servings by size row (Small 1, Medium 1.5, Large 2 to start with, changeable per diet). A serving is one day's food, so a Medium dog on a diet of 0.5 cup kibble gets 0.75 cup a day. The feeding list shows each meal's amount with the day's total beside it, and amounts such as 0.375 cup are shown in full instead of being rounded.",
    ],
  },
  {
    version: "0.39.3",
    date: "2026-10-23",
    title:
      "Registering a resident with only the Residents card, and two vet-visit fixes",
    major: false,
    notes: [
  "Registering a resident now works for a login that has only the Residents card. Before, the last step of Register resident stopped with \"Something went wrong\", and the Arrival step's list of zones was empty.",
  "Vet visits: the shelter calendar entry for a visit now shows the reason (a Reason line under the clinic and resident), so anyone reading the calendar can see why the dog is going. It appears within a minute of booking or editing, and entries already in the calendar gain it within 15 minutes after the update. The visit's notes are still never sent.",
  "Vet visits: booking from Vet visits (or Appointments, or a clinic's page) now brings you back to that page when you save, so you can book several in a row without going back through the resident. Booking from a resident still returns to that resident.",
    ],
  },
  {
    version: "0.39.2",
    date: "2026-10-22",
    title:
      "Visits from the shelter calendar, and the date button works on iPhone",
    major: false,
    notes: [
  "Vet visits: add an entry to the shelter Google Calendar titled like Novel - Blackie (or Novel - Blackie, Mom for two) and the visit appears in the app within about 15 minutes. Anything the app cannot read with certainty waits under Calendar entries to confirm on the Vet visits page, for one tap to book it or to dismiss it.",
  "Dates: the calendar button beside a date box now opens the date picker on an iPhone. It did nothing before. Typing a date still works as it did.",
  "Account → Home screen icons now has an icon for every tile on your home screen, including Bills, Assistant and My tasks, which were missing.",
  "Vet visits: the Add to Google Calendar link is gone. It made a separate copy in the calendar each time it was pressed, and that copy never followed the visit. Every booked visit already goes into the shelter calendar by itself.",
  "Clinic visits: each coming visit now says whether it is in the shelter calendar, still waiting (and when it will be sent), or whether the calendar is not switched on in this app.",
  { text: "Calendar: each entry now records which system made it, so a test system can never cancel or move a live visit by acting on the live calendar. The email sent when a visit is cancelled in Google Calendar now says which system it came from.", admin: true },
    ],
  },
  {
    version: "0.39.1",
    date: "2026-10-22",
    title:
      "Vet visits in Google Calendar, Diets as a recipe book, and more home tiles",
    major: false,
    notes: [
    "Home screens: Management and the 2IC now have tiles for Record Weight, Add Medical Photos and Feed Special Diets; Management has a Bills tile; the Head of Maintenance and Head of Medical have View residents.",
    { text: "Settings → Who does what: adding a group now needs only an English name (the Thai name is optional, and the English one shows in Thai until you add it). The result, \"Added: …\" or the reason it was refused, now appears right under the Add group button, and the button stays off until there is a name.", admin: true },
    "Clinic visits: vet visits are now written to the shelter's Google Calendar, \"Lanna Care: vet visits\", on the live site. Booking, moving or cancelling a visit updates the calendar, and moving or cancelling the event in Google Calendar updates the visit.",
    "Purchasing: on a laptop, the To buy list now comes first, straight under the period choice, and the working-out tables for medicines and food sit below it under \"How these were worked out\".",
    "Settings → Diets is now a recipe book. Diets and Ingredients are separate tabs; each diet is a card showing what goes in for a medium dog, and tapping it opens its own page, where Add ingredient is a small form and a total shows what one day's serve adds up to. Each ingredient has its own page too, with its measures (1 cup weighs about 120 g) and the diets that use it.",
    ],
  },
  {
    version: "0.39.0",
    date: "2026-10-21",
    title:
      "Diets are recipes, a Donors list, and role home screens in groups",
    major: true,
    notes: [
    "Donations: there is now a Donors list under Management → Donations → Donors. Add a donor there or straight from the donation form, and each donor's page shows every gift they have made and the total. Donors are kept apart from Contacts.",
    "Feed Special Diets and the diet sheet now show every ingredient in a diet at the dog's size, with the amount per meal, and a diet you made in Settings → Diets (such as Diabetic) appears there. When you take a new resident in, you can now choose any diet you have made.",
    "Diets are now recipes. Under Settings → Diets an admin can list the ingredients in a diet, with how much of each goes into one day's serve for a small, medium and large animal, measured in cups or any unit set up for that ingredient. Purchasing, the food forecast, Cashflow and stock usage then work from each ingredient (kibble, chicken, rice) instead of treating the whole diet as one product. A resident's diet form now has a Portion multiplier (0.75 for three-quarters) in place of a daily amount. Until a diet is given more than one ingredient, it behaves exactly as before.",
    "Assistant: you can now record a vaccination by typing it, for example \"Panda had rabies today\" or \"vaccinate Panda\". The assistant shows a card with the resident, the vaccines (tick more than one) and the date; press Confirm and it is saved the same way as on the Immunizations page.",
    "Clinic visits: cancelled visits are no longer counted in a resident's visit total, and now sit in their own folded Cancelled section at the bottom of the Clinic visits page, with the reason if one was given. The archive PDF lists them under Cancelled visits too.",
    { text: "Settings → Who does what: the separate Home screen panel is gone. A role's home screen is now set only by its cards: add, remove or reorder a card on the board and that role's home changes with it. To put a page on a role's home, give the role the card for that page.", admin: true },
    { text: "Settings → Who does what: Admin can now put a role's cards into groups, such as Operations or Management. A group is one tile on that role's home that opens a page of the cards inside it, so a crowded phone home becomes a few doorways. Drag a card into a group, or use the Where it shows list beside it on a phone. Nothing changes on anyone's home until a card is put in a group, and a group never gives anyone more than their cards already do.", admin: true },
    "Home screen: if you have recurring tasks, your home now has a My tasks tile showing how many are due today or overdue. If your role can open Operations or Management, those are tiles on your home too, so you no longer need the left-hand menu to reach them.",
    "Assistant: type \"Panda came back from foster\" (or \"back from Khun Noi\") to bring a fostered or adopted resident back into the shelter. The card asks which enclosure they come back to, and only a carer already on the list is recognised; nobody new is added. The Asking the assistant page of the manual now also explains the vaccination sentences.",
    ],
  },
  {
    version: "0.38.2",
    date: "2026-10-21",
    title:
      "The nightly clear-out is watched, scan card on the immunizations form, and home screen icons",
    major: false,
    notes: [
    { text: "System status has a new tile for the nightly database job that deletes old assistant requests. It goes red, and admins are emailed, if the job is missing, switched off or failing, and amber if it has not run for two days.", admin: true },
    "Recording immunizations: Scan card (Android) ticks a resident by holding the phone to their name card, and the search accepts the printed R-code or a card link.",
    "Home screen icons: tap your name, then Home screen icons, to save a picture for each page you can open, drawn like its card, to use on an iPhone Shortcut or the home screen. Every card's icon is also kept in a shared Google Drive folder.",
    ],
  },
  {
    version: "0.38.1",
    date: "2026-10-20",
    title:
      "Prescriptions set how often directly, desexing drives, and vet visits sync back from Google Calendar",
    major: false,
    notes: [
    "Prescriptions: choose how often directly (times a day, every so many days, weeks or months, or as needed) instead of picking from a list, and give each ticked time of day its own amount, such as 2 in the morning and 1 in the evening. Settings → Frequencies is now a read-only record.",
    "Desexing drives: a new Services menu on the website lists upcoming days when people can bring their own dog or cat to be desexed, with the date, place, cost and who can come, and a form to sign up. Add and open drives, and see who has signed up, under Management → Desexing drives.",
    "A name card opened while you are signed out now shows a large I work here: sign in button at the top of the dog's page; sign in and you come straight back to the card.",
    "Vet visits in the shelter calendar now sync back: move an entry to another time in Google Calendar and the visit moves with it within about 15 minutes; delete one and the visit is cancelled (kept, noted Cancelled from Google Calendar) and every admin is emailed.",
    ],
  },
  {
    version: "0.38.0",
    date: "2026-10-20",
    title:
      "Videos of residents, prescription times of day, and the visiting vet can record medical notes",
    major: true,
    notes: [
  "Adding or editing a prescription now has Morning, Lunch and Evening ticks under the frequency. Choosing a frequency ticks its usual rounds and you can change them; the medication list and pick list use what you tick. For a fourth dose a day, tick the three rounds and say in the notes when the extra one is given. The note now shows on the medication list.",
  "If you cover another role for a while, your Home screen now keeps each job's tiles together. On a phone, switch between My job and the role you are covering (it says when the cover ends); on a computer they sit one under the other.",
  "A fundraising appeal can now show a medical photo, chosen one by one. It is public on that appeal only, starts covered until a visitor taps it, and is never used as the picture in a shared link.",
  "Make a meme: the Residents tab now has a search box. Type part of a name, a Thai name or an R-code to find a resident; with nothing typed, residents with the newest photos come first.",
  "You can now add videos of a resident in the same Photos section as pictures: MP4 or MOV, up to 500 MB (about five minutes). They go straight from your phone to Google Drive and carry on if the signal drops, play right on the page, and follow the same Medical and approval rules as photos. Photos and Videos buttons filter the gallery, and System status shows how much Drive space is left.",
  "The visiting vet can now record prescriptions, diets, weights, visits and procedures for residents at their own clinic.",
    ],
  },
  {
    version: "0.37.2",
    date: "2026-10-19",
    title:
      "Words beside icons on a phone, memes from any photo, and home screen tiles you choose",
    major: false,
    notes: [
      "On a phone, the main buttons now have words beside their icons: the buttons above the residents list, Edit and Record death on a resident, the actions on each hub card, Edit, Pause and Delete on recurring jobs, and Up and Down on Shelter Friends.",
      { text: "The meme maker can now use photos from more places than residents. Tap Make a meme in the library and pick a tab: Residents, Outreach, Maintenance jobs, Projects, Website, or Upload a photo from your phone (used only for that meme). You see a tab only if you can already open that page, and medical photos are never offered. There is also a Make a meme button under each photo on an outreach note and on a maintenance job. The library now records where each meme came from, shows it on the meme's page, and has a Photo from filter.", admin: true },
      { text: "Home screen tiles are now chosen in Settings. Open Who does what, pick a role, and the new Home screen section lists that role's tiles in order: move them up or down, remove one, or add any page. If the role can't open the page yet, it says so and offers to give them the one permission it needs, for example giving the 2IC Enclosures and adding the tile in one tap. A tile whose permission is later taken away stays in the list greyed out, with the reason, and is hidden on the home. Only an Admin can choose tiles, for every role: no role edits its own, Management's included. The left-hand menu is unchanged.", admin: true },
      { text: "Settings → Who does what: a search box finds a card by name or what it gives, and the newest cards now come first in Available cards.", admin: true },
      { text: "On the Status page, Send a test alert now works. It queues the test and the email goes out on the next 15-minute run; until it does, the tile says Test mail waiting, up to 15 minutes. Waiting never turns the tile green, and a test that reached nobody shows as a red test run so you can ask again.", admin: true },
    ],
  },
  {
    version: "0.37.1",
    date: "2026-10-19",
    title:
      "Make a meme in the app, safer diets and clinic visits, and forms that wait on a slow phone",
    major: false,
    notes: [
  { text: "Meme library: you can now make a meme in the app. Tap Make a meme in the library, or open a resident's photo and tap it there. Add English or Thai words (they wrap to fit), pick a classic, caption-bar or speech-bubble style and a square or 4:5 crop, and save. The meme lands in the library with the resident tagged and the shelter logo in the corner. Medical photos cannot be made into memes.", admin: true },
  "Diets: a diet that looks like a typo (such as 22 meals a day, or far more food than the biggest default) is now held with a message and a tick box, so a slipped finger can no longer quietly inflate the food forecast, purchasing and cashflow. Clinic visits: a past time is no longer switched to Completed for you; the form tells you to pick Completed if the visit happened, and otherwise it shows as overdue. The medication list now opens on the by-resident list; the stock-room pick list is one tap away.",
  "Forms on a phone: if you tap Save (Return from hospital, Add zone, Move and the others) before the page has finished loading, the form now waits and saves once it is ready, instead of saving nothing. The date box now says when a day does not exist (31/04/2026) rather than blaming the format. The project folder shows Not on the website / On the website as soon as you flip the switch. The people ticked for maintenance and recurring jobs no longer include test logins.",
  "Bills: tapping Record a new delivery from this bill now carries the cost you typed into the delivery, and the bill is filed on the delivery when you save (before, the cost was dropped and the bill stayed waiting). Likely matches now always include a recent delivery when there is one. Starting an appeal lets you search for the animal, and no longer lists animals who have died, been adopted or are on outreach. Shelter Friends shows the word Publish or Unpublish beside its icon.",
  "Approving photos is now only the Approve photos card. Having Residents still lets you add photos that go straight onto the website, but it no longer lets you approve photos other people add through Add Shelter Photos. Management has been given Approve photos. The Second in command no longer sees Photos to approve; an Admin can give her the card on Who does what.",],
  },
  {
    version: "0.37.0",
    date: "2026-10-19",
    title:
      "A meme library, Posted labels on a resident's photos, and an Approve photos card",
    major: true,
    notes: [
  "A meme library, at Memes under Management and as a Meme library card in Settings → Who does what. It keeps the memes the shelter makes elsewhere, who is in each one, and a record of where and when each was posted (Facebook, Instagram, LINE, TikTok), so the next post is easy to pick and nothing goes out twice. Filter to Not shared yet, search the captions, download a meme to post it from your phone, and see a resident's memes on their page. Memes are never shown on the website. Admin ticks the card onto a role; until then only Admin can open the library.",
  "A resident's Photos now show which pictures have already been posted on social media. A posted photo carries a green Posted label with where it went (Facebook, Instagram, LINE, TikTok or Other), and the buttons above the gallery show just the photos not posted yet, so whoever makes the next post can pick one that has not been used. Open a photo and tap Mark as posted to record where and when it was posted, with a link to the post if you have one; Undo removes a record made by mistake. To record several at once, tap Select photos, tap each one, then Mark as posted. Admin and Management can mark photos; everyone who can see the photos sees the labels. Marking a photo never puts it on the website.",
  "Signing in now always lands on your home screen: the tiles your role has been given on Who does what. A doctor used to be sent straight to Appointments, which their role was not allowed to open, so they saw a refusal instead of their home. Now a doctor lands on their tiles like everyone else, and Appointments is one of them as soon as Admin gives the Doctor role the Book clinic visits card. Admin's home is unchanged.",
  "Settings → Who does what has a new Approve photos card. Whoever holds it can look at the resident photos waiting, approve them for the website, and remove one that should not be seen, without being able to change a resident's record. Add Shelter Photos now waits on it: its Add button is greyed out, with the reason, until some role can approve photos. A role that has been retired no longer counts as one that can approve. Admin ticks the card onto a role; nobody has it yet.",
    ],
  },
  {
    version: "0.36.1",
    date: "2026-10-18",
    title:
      "The clinic visit page, a cumulative dashboard view, and the Photos to approve buttons fixed",
    major: false,
    notes: [
  "Clinic visits now have their own page. On a resident's Clinic Visits list, tap anywhere on a visit to read its notes, bill photos and everything logged at it (blood tests, procedures, prescriptions, weight). It also opens for someone who can only look, and for a resident who has died. Appointments, Upcoming visits and each clinic's page have an Open button for the same page. You can also add the doctor's written report there: photograph the pages or choose a PDF. It is kept private in the animal's Medical folder, never shown on the website, and never counted as a bill.",
  "Dashboard: the last-12-months chart has a Cumulative view. A daily line shows how many residents are at the shelter (hospital counts; residents in foster care do not while they are away), over running totals of intakes, adoptions and deaths. Switch between Month by month and Cumulative above the chart; it remembers your choice, and Copy as text and Print follow it.",
  "Recent changes reads better on a phone: each entry is a card showing When, Who, What, Record and Fields in full, instead of a table you scroll sideways. On Appeals, the line under each progress bar is easier to read in dark mode.",
  "Resident page: tap the photo at the top to see it large and uncropped. Swipe or use the arrows to go through the other photos (medical ones are never shown), and \"See all photos\" takes you to the Photos tab.",
  "Appeals are easy to find: the public site now always links to Appeals in the footer and under Get involved, and the page explains itself when no appeal is open. In the app, Appeals is in the menu for anyone who may run them, and there is a new Run fundraising appeals card you can give a role in Settings → Who does what. On Settings → Website there is a line pointing to Appeals.",
  "Photos to approve: Discard and Remove now show their \"Are you sure?\" box, and the app no longer locks up when you press them.",
  "Who does what: if you have not yet verified with your authenticator app, the cards board now says so on the board itself, with a Verify now link, and shows greyed-out buttons instead of nothing. It used to look broken.",
    ],
  },
  {
    version: "0.36.0",
    date: "2026-10-17",
    title:
      "Volunteers can file photos, and Management approves them before the website shows them",
    major: true,
    notes: [
  "Photos filed by a volunteer now wait for Management before the website can show them. A new Photos to approve page (and a tile with the number waiting on Management's home screen) shows each waiting photo large, with the animal's name and who added it. Tap Approve, or tick several photos you have looked at and approve them together, or Remove one you do not want. Someone who has been given the Add Shelter Photos card can file photos; the card is given to people in Settings.",
  "If you took a photo but do not know which animal is in it, Add Shelter Photos now lets you tag the enclosure instead: tap I don't know, tag the enclosure, then the zone, then the enclosure. Management sees it on Photos to approve as taken in that enclosure, is shown the animals that were there that day with their own photos, and chooses one or several (or searches for another). A photo can be kept off the website when it is filed, and a photo filed under the wrong animal can be moved before it is approved. Photos left unchosen for more than 30 days are listed on System status.",
  "Management → Contacts now opens on the list of contacts, with a New contact button that opens the form on its own page; and each contact's phone, LINE, Messenger, WhatsApp and email show as small tap-to-use icons instead of written-out text, so a row fits on a phone.",
  "Add Medical Photos and Record Weight open again when you come in from the menu with no resident chosen. They had stopped opening at all; the Scan card button and the R-code box on them work.",
    ],
  },
  {
    version: "0.35.0",
    date: "2026-10-17",
    title:
      "Adoption success stories, name-card scanning, and the app on a phone",
    major: true,
    notes: [
  "The app now reads properly on a phone held upright, in English and Thai. Every screen was checked at phone width: nothing scrolls sideways any more. The pages that changed most are the resident actions (Send to hospital, Move, Rehome, Record death), where a long name no longer wraps one word per line; the maintenance edit page, whose due date and Clear button no longer push the page wide; the donation appeal pages; and the outreach forms. Nothing was removed from any screen.",
  "Adoption updates can now be published as success stories. When an adopter has told you we may show their photo and words, open the update, tick Publish to the website, type the words they agreed to share and, if you like, a first name. The animal then shows a Read their news link under its picture in Happy endings on the public adoption page, which opens a page with the photos and those words, and the same news appears on the animal's own card page. The staff note is never shown, and nothing is published unless you tick it: every existing update stays private. Untick and save to take one down.",
  "Add Medical Photos and Record Weight can now pick the resident from their name card. In the resident list, type the code printed on the card (R-0042) or paste the card's link and only that resident is shown. On an Android phone, tap Scan card and hold the phone to the card. On an iPhone, tap Scan card, then hold the phone to the card within 5 minutes: the card opens in Safari and takes you straight to the job for that resident, so you need to be signed in in Safari. The page always shows the resident's name and code, so check them against the card before you save.",
  { text: "System status: when the Status alert mail tile is red because the last alert mail reached nobody, it now says what to do. Press Send a test alert; when that mail reaches an admin the tile turns green. If the page was drawn by the Pi, where the buttons are off, it says the test has to be sent from the Cloudflare Worker page.", admin: true },
  "The assistant can now record a death and place a resident with a foster carer or an adopter. Type, for example, \"Bella died yesterday, lung problems\" or \"Panda goes to foster with Khun Noi\". Nothing is recorded until you press Confirm: the card shows the resident's photo, code and where they are now, leaves the date blank unless you typed one (\"last night\" is left for you to pick), and a death asks once more in the same words as the Record death page. If a name could mean two residents, it asks which one. In English or Thai.",
    ],
  },
  {
    version: "0.34.0",
    date: "2026-10-16",
    title:
      "Fundraising appeals, and food and medicine in more than one size",
    major: true,
    notes: [
  "Fundraising appeals can now be run from the app. On a resident's page, an Admin taps Start an appeal, writes what is wrong and what it costs, picks a bar, thermometer or gauge for progress, chooses photos (never Medical ones, with a blur option for distressing ones), previews the page exactly as visitors will see it, then publishes. Gifts are recorded against the appeal from the donation form, gifts already recorded for the resident can be moved onto it without ever counting twice, and closing the appeal with how it went stops it asking. Management can be given this in Settings.",
  "Food and medicine that come in more than one size are now easier. Record a delivery: tap Add another size to put 2 bags of 20 kg and 1 bag of 14 kg in one delivery, each with its own cost. Stocktake: an item with several sizes shows a row for each size with a big plus and minus, so you count bags and never work out kilos; there is a choice for a bag that is already open (about full, half, a quarter, nearly empty), and the total is written out for you. Purchasing: next to the usual bag size it now shows the same need in the other sizes, rounded up so it is never short, cheapest first.",
  "If Management is given the Book clinic visits card, its home screen now shows the tile and it opens the list of upcoming vet visits. Before, the card was given but no tile appeared. A clinic login with the same card still opens its own appointments. On Settings → Who does what, a card that would show no tile now says so, and View residents says it is shown as part of Residents.",
  "Status page, Release tile: when the website's engine has no release tag, the tile now says so plainly (it is expected right after a setting is changed by hand, and clears at the next release) instead of claiming someone deployed the wrong way. If the engine is tagged as a different release, the tile says that separately.",
    ],
  },
  {
    version: "0.33.0",
    date: "2026-10-16",
    title:
      "Weigh the animals the vet has just seen, and the website speaks more Thai",
    major: true,
    notes: [
  "Settings → Website → impact figures: each figure has a new optional \"Counting since (year)\" box. Once a year is typed, the home page reads, for example, \"Animals rehomed since 2019\" (in Thai too). With the box empty nothing changes.",
  "Residents: the edit page has new optional boxes for the breed and the colour in Thai. A Thai reader of the website sees the Thai where it has been typed and the English where it has not, never a blank.",
  "On the Enclosures and Residents lists, the \"All zones\" button now shows as chosen in plain white (or black) instead of orange, so it no longer looks like the Orange zone is picked.",
  "Registering a resident: the Review step shows the intake date again (it had been reading \"NaN undefined NaN\"). The date saved was always right.",
  "Record Weight now opens on \"Weigh these first\": every animal the vet saw yesterday or today that has had no weight recorded since, with its photo, where it lives, and which clinic and what time. Each one leaves the list the moment you save its weight, and if there is nobody waiting the page says so. Everyone else is below, grouped by zone and enclosure in the order you walk the site, with anyone in hospital, in foster or out in the community in one group at the end. The search box still jumps to a name or R-code.",
    ],
  },
  {
    version: "0.32.1",
    date: "2026-10-15",
    title:
      "Anyone with Enclosures sees the map, and items come in several sizes",
    major: false,
    notes: [
  "Anyone who can see the list of enclosures can now see the facility map too, with no separate permission to grant. Giving someone the Enclosures card now shows them the Map button.",
  "Settings → Website → Pages: you can now choose a photo for the Donate, Foster and Volunteer pages, with a description in English and Thai. It shows beside the page's heading on the public website; a page with no photo looks as it does today.",
  "A Book a vet appointment button now sits at the top of Upcoming visits and of each clinic's page, for anyone who can book visits. From a clinic's page it opens the form with that clinic already chosen, and you pick the residents on the form.",
  "An item can now be bought in several sizes — kibble in 20, 14 and 10 kg bags, tablets as singles, sleeves or boxes. In Settings → Medications or Diets, tick every size you buy and mark the one you usually buy; Record a delivery and Purchasing open on the usual one, and every size can still be chosen.",
  "Diet stock and Medication stock now work out the cost per unit from what you actually paid on the latest delivery (a donated delivery with no cost is ignored), and say so on the card. An item with no priced delivery still uses its typed price.",
    ],
  },
  {
    version: "0.32.0",
    date: "2026-10-15",
    title:
      "A room can sit on several plans, and vet visits go in your calendar",
    major: true,
    notes: [
    "Settings → Facility map: one room, such as the Medical room or the Kitchen, can now be drawn on several plans. Add room has a new choice, Place a room already on another plan, and each room lists the plans it is on. Remove from this plan takes it off one plan only; Delete room removes it from every plan, and the question names each one. Renaming a room or changing what it is for now changes it on every plan, and tapping the room on the map shows the same details wherever it is.",
    "The Donate page now shows the ways to give straight under its opening paragraph, with the explanation below. Buttons say what they do, for example \"Give by card or PayPal (DonorBox)\", and while no way is set up the page says so and points to the contact details.",
    "Each booked vet visit now has an Add to Google Calendar link, on the Vet visits page and on the resident's Clinic visits list (where booking takes you). It fills in the title, the time and a link back to the app. It adds the visit once: if the visit is rescheduled or cancelled later, your calendar does not change, so update it there.",
    "The User manual and Release notes are now in the menu under your name at the top of every page (tap your name), so you can reach them without the left-hand menu.",
    "Settings → Website → Donate: after you tap Add, a message now names the way you added and says it is in the list above. If the Donate page cannot load its ways to give, it now shows an error instead of looking empty.",
    "The public website loads a little faster: photos arrive about a third smaller on phones and browsers that can read the newer image format, and the logo in the header is a much smaller file.",
    ],
  },
  {
    version: "0.31.0",
    date: "2026-10-15",
    title:
      "One person can now cover two roles, and the map opens the zone you tap",
    major: true,
    notes: [
    "One person can now do two jobs for a while on the one login. Admin: on Settings → Security, under a person's role, tap Add a role, pick the second role and, if you know it, the last day. That person then sees both roles' tiles on their home, both roles' menus and manual topics, and is offered both roles' recurring jobs on the rota and in My tasks, for example the Head of Medical covering the Head of Maintenance. The role stops by itself the day after its last day, covers ending within the week are listed on Security, and Remove ends one early. Admin can't be given as a second role.",
    "On the facility map, tapping a zone on the Shelter overview now opens that zone's plan straight away (a zone with no plan yet opens its list of enclosures), and a ‘← Shelter overview’ link above a zone's plan takes you back. The zone's resident count is on its shape on the overview and above its plan.",
    "The public website is friendlier to a visitor who lands in the wrong place or on a Thai phone. A link that goes nowhere now shows a proper page with the header, a kind message, links to the animals, Our work and the home page, and the recent happy endings. A phone set to Thai opens the site in Thai the first time, and the language button still wins afterwards. The adoption list now says ‘Dogs and cats looking for a home’ with a short invitation to message or call, and the menu calls it ‘Meet the animals’. Pages that are still only in English now say so in Thai on the home page story and the ‘How adoption works’ box.",
    "Admin: on Settings → Who does what the Move up and Move down buttons are readable again in every theme, the cards are smaller so more fit, Also allowed sits under the cards, and on a laptop you can drag a card from Available cards to give it, back to take it away, or onto another to move it. The buttons on each card still do the same, and are all a phone shows.",
    "The Maintenance tile on your home screen now shows how many of your maintenance jobs are due today or overdue, the number the My tasks menu entry already showed.",
    ],
  },
  {
    version: "0.30.0",
    date: "2026-10-14",
    title:
      "Your home screen is now your cards, and Who does what gives them out",
    major: true,
    notes: [
      "Your home screen is now your cards. Each tile on Home is one of the cards your role has been given, in the order chosen for your role, and every tile opens a page you can use. Which tiles a role gets is now chosen per role by Admin under Settings → Who does what. Roles with no cards yet keep the home they had.",
      "The public website is easier to use on a phone. The menu now keeps ‘Talk to us’ on the screen while the pages scroll above it, and Language and Staff login share a row. Links and buttons inside the pages (Get in touch, See also, a Shelter Friend’s contact buttons, ‘Open in Google Maps’, the story category) are big enough to tap. Every ‘available for adoption’ label now looks the same, an animal with no photo shows the puppy instead of a blank box, a home-page story photo that will not load is left out, and on a laptop ‘Ask on LINE’ and ‘Book a visit’ sit beside the animal instead of in a band across the bottom.",
      "Who does what is now cards. Give a role a card, such as View residents or Residents, and it puts that tile on their home screen and gives them what they need to use it, so a tile can never open a page they cannot use. Tap a card to see exactly what it gives before you add it. A card can include another: Residents includes View residents. The long grid of every activity is one tap away under See every activity (Details), and is now read-only. Anything a role can do that no card gives is listed under Also allowed. Nobody’s access changes on the day this arrives.",
      "The public website now tells search engines and chat apps what it is: the home page's title reads ‘Lanna Care for Animals — dog and cat rescue, Mae Wang, Chiang Mai’, a link to any public page previews with the hero photo (or the logo) when the page has no picture of its own, and the Our work page previews properly when shared. The adoption list's heading is now ‘Meet our residents’.",
      "The public website now promises only what the Donate page offers. The home page's second button says ‘Help feed them’ and opens the ways to give; ‘Sponsor a resident’ in the menu and on the home page has become ‘Help with their care’; and an animal's page asks for a gift towards that animal's food and care instead of a monthly gift, because there is no monthly or sponsorship option yet. Every story under Our work now ends with ‘Help us do more of this’ and a Donate link, and so does the list. On the home page's big numbers, the lifetime totals (animals rehomed, sterilisations, outreach) now come first, and a today's-count of 0 or 1 is left off the band rather than printed.",
      "Photos of bills now show. A bill’s photo or PDF was saved but never appeared — the bill kept saying ‘Add a photo of the bill’. They now show on a maintenance job’s bills, on deliveries and vet visits, and on the cards in the Bills inbox. If a photo ever cannot be loaded, the page now says so instead of quietly showing none.",
      "Every date box now reads day first, DD/MM/YYYY, on every phone and computer — it no longer follows the language the device is set to, so a date like 13/10/2026 can no longer be shown or typed as month first. Type the numbers (the slashes appear on their own) or tap the calendar button to pick the day. Times are 24-hour, like 14:30.",
      "New Vet visits page under Shelter Operations: every visit booked at every clinic in one place, with the resident's photo and name, the clinic, the doctor and the time. On a phone it is a list by day, with Today and Tomorrow first and visits that are past but still marked Scheduled in their own Overdue group. Tap Hide overdue to put that group away; the page tells you how many are hidden and your choice is remembered on your phone. On a computer you can also switch to a week or month calendar. Pick one clinic if you only want to see its visits. Completed and cancelled visits are hidden unless you ask for them.",
    ],
  },
  {
    version: "0.29.0",
    date: "2026-10-13",
    title:
      "Bills: photograph a receipt, type what it cost, and say what it was for",
    major: true,
    notes: [
      "Admin and Management can now pick a resident on Add Medical Photos and Record Weight. The list was coming up empty for them.",
      "The shelter's database is now backed up every night instead of once a week, so if anything ever goes wrong at most a day of work can be lost.",
      "New Bills page for photos of receipts. Take a photo of a bill when you record a delivery or finish a clinic visit, and type what it cost. Or take photos of all the day's bills and add them together at night on the Bills page, then tap which delivery or clinic visit each one belongs to. Bills waiting to be matched are counted on the page, and on the Home screen where your role has a Bills tile.",
      "Maintenance jobs now take bills. On a job, tap Add a bill, type the amount and a note such as \"paint, Thai Watsadu\", and photograph the receipt; add as many bills as the job has. The job's actual cost becomes the total of its bills, and if someone had typed an actual cost by hand the job shows both and says the bills are the ones used. Receipts waiting on the Bills page can be matched to a job too. Only Management and Admin see bills and their amounts.",
    ],
  },
  {
    version: "0.28.0",
    date: "2026-10-13",
    title:
      "Add photos from the home screen: your photos first, then tap who is in them",
    major: true,
    notes: [
      "New Add photos button on the home screen: take or choose your photos first, then tap which resident is in each one. Search by name, R-code or enclosure, or use the quick choices for the residents you tagged last and the others in the same enclosure. Five photos of one dog can be filed in one tap, and a photo with two dogs can be tagged to both. The old way, from the resident's Photos tab, still works.",
    ],
  },
  {
    version: "0.27.1",
    date: "2026-10-12",
    title:
      "Role names stay in view on Who does what, and a clearer \"not allowed\" message",
    major: false,
    notes: [
    "On Who does what, the role names now stay in view as you scroll down the list of activities.",
    "If your role is not allowed to add or change a maintenance job or a project folder, you now get the usual \"not allowed\" message instead of a line of database wording.",
    ],
  },
  {
    version: "0.27.0",
    date: "2026-10-11",
    title:
      "A new Vaccines section shows what you are short of, and the residents list sorts by any heading",
    major: true,
    notes: [
      "Vaccines: Management → Medications now has a Vaccines section showing how many doses of each vaccine are due in the next 7 days, 30 days or any dates you pick, beside how many you hold, with a red \"Short by\" where you will need more than you have. Doses already overdue are counted in every window. Enter what is on the shelf for each vaccine on Settings → Immunization types.",
      "Residents: tap a heading on the list (ID, Resident, Enclosure, Zone, Status, On-site / Off-site) to sort by it, and tap again to reverse. Zone and Enclosure follow the shelter's own order from Settings, not the alphabet. On a phone there is a Sort by choice above the list. The order stays when you refresh or share the link, and Download spreadsheet comes out in the same order.",
      "Cashflow forecast: vaccinations now count every dose that falls due in the window, not just the next one for each animal, so a 90-day forecast shows more for vaccines given monthly. Clinic visits are also placed in the right month by Thai date. The totals can look higher than before; the old ones were too low.",
      "Facility map: if a room's description has been translated into Thai, everyone who can see the room now sees it in Thai on the room's card, not only people who manage translations.",
      "If a list cannot load (the residents list and its zone filters, the spreadsheet download, an enclosure's residents, the website editor), the page now says something went wrong instead of looking empty or handing you a spreadsheet with blank columns.",
    ],
  },
  {
    version: "0.26.0",
    date: "2026-10-11",
    title:
      "Who does what is now a page, and the 2IC and the two Heads get their own names and powers",
    major: true,
    notes: [
      "A 2IC can now delete a maintenance job, as Management and Admin can. Deleting a job is now its own box in Settings → Who does what.",
      "Maintenance: when you choose who a job is for, a 2IC, Head of Maintenance or Head of Medical now shows under their own role name (in Thai in Thai), not as Volunteer. The same names now show when you give someone a recurring job.",
      "When a 2IC records a death, the resident's record is now filed in the Deceased folder on Google Drive, as it is for Management. Until now the filing was refused for a 2IC, and the resident's page kept offering a Retry button that failed the same way.",
      "The Head of Maintenance can no longer delete a maintenance job, only log, change, assign and complete one. The Head of Maintenance's role showed Edit on maintenance jobs, which reads as including delete, but the system already refused the delete; the Delete button was on the page and pressing it only showed an error. It is now hidden for that role, so nobody taps it by mistake and loses the record of what was repaired.",
      "New: Settings → Who does what, also on the Management page. One grid shows what every role can do, every activity down the side and every role across the top, read live from the roles' settings. A box the system does not yet follow exactly carries a small number that leads to the reason under the grid. Print it, or download it as a spreadsheet, to show someone how the work is shared out. It shows the settings.",
      { text: "Settings → Who does what: an Admin can now change who does what. Open the grid, pick a new answer in any box and it is saved at once and listed in Recent changes; the role feels it the next time it opens a page. It asks for the authenticator app first. A box that depends on another refuses with the reason (correcting a stock figure needs Edit on the medication or diet list; marking anyone's recurring job needs your own). A doctor's clinic boxes follow the clinic rule and stay fixed. Who may write outreach notes moved here from Settings → Security, as the Outreach notes row, and the Director's draft page now leads to this grid.", admin: true },
      { text: "Settings → Security: you can now give someone the 2IC, Head of Maintenance or Head of Medical role. They are in the role dropdown when you create a user, in the users table and under Access requests, with their Thai names in Thai, and the table shows each person's own role instead of Volunteer.", admin: true },
      "Settings → Who does what no longer offers the 2IC and the two Heads boxes the system refused: for the 2IC, changing a resident's record, adopter news, moving, hospital, rehoming and recording a death, and changing or adding a contact; for both Heads, moving a resident. These roles see who a resident is and where they live, and the 2IC reads a contact's name and phone. Nothing anyone could do has changed; the grid now says what the system already did.",
      { text: "System status: the Pi origin tile no longer says \"Not in use yet\" when the Pi is the one showing you the page. That wording was wrong exactly when everything was working; it now says the page was drawn by the Pi. On the Pi, the two alert buttons are switched off with a sentence saying why (the Pi cannot send mail), and a test pressed there no longer turns the Status alert mail tile red.", admin: true },
    ],
  },
  {
    version: "0.25.0",
    date: "2026-10-10",
    title:
      "Choose how the app looks, rooms on the map say what they are for, and a better donation form",
    major: true,
    notes: [
      "Choose how the app looks. Tap your name at the top right and pick Dark, Light, High contrast or Magenta. Your choice is saved to your login, so it follows you to your phone and any computer you sign in on. The public website and printed PDFs are not affected.",
      "Rooms on the facility map now say what they are for. Tap the Medical room, the Kitchen or any other room on the Map and its card shows a few lines about it under its name, in Thai once it has been translated. In Settings → Facility map, rooms are no longer a fixed three: add a new one, rename one in English and Thai, write what it is for, or delete one.",
      "On the facility map, the zoom buttons (+, − and fit) now sit in a row under the plan instead of on top of it. On a phone they used to cover most of the bottom-right enclosure in Main Zone, so tapping it pressed a button instead.",
      "Record a donation: when a gift is for a resident, Choose a resident now finds them again, by English or Thai name. Residents who have died are in the list too, marked Deceased, so a gift in memory of one can be recorded. If the list ever fails to load, the form now says so instead of looking as if nobody matched.",
      { text: "Settings → System status: the Website visitors tile now shows how many people visited the website, instead of saying Not set up.", admin: true },
    ],
  },
  {
    version: "0.24.0",
    date: "2026-10-10",
    title:
      "Vets are now Clinics, tap an enclosure on the map to see inside it, and Staff is no longer a role",
    major: true,
    notes: [
      "\"Vets\" is now \"Clinics\" everywhere, in English and Thai: in the menu, on Management, and on the booking form, which now asks for a clinic and offers its doctors. A vet visit is now a clinic visit. A clinic is the place an animal is taken to; a doctor is a person who works at one or more clinics. A doctor who visits without premises is entered as a clinic with no address, and nothing shows for the missing address. Old links and bookmarks still open the right page.",
      "Tap an enclosure on the map to see its details straight away under the plan: the residents in it with their photos, diets and medication, its notes and its open maintenance jobs. Tap another to switch, or Open full page for moving residents and logging maintenance.",
      "On a computer, the Residents list has a Select all box at the top of the tick column: pick a zone, tick it, and every resident listed is ticked for Book clinic visit, Log immunizations or Download. Adopted and deceased residents are left out. Changing a filter unticks anyone who is no longer listed, and says so.",
      "The facility map is easier to read: the 3/4 counts and the room names are gone from the zone plans, so the enclosure numbers on the drawing show through, and each enclosure carries only small icons for medication, a special diet or open maintenance.",
      "The vet login is now called a Doctor login. A doctor now also sees every animal they were the doctor for at a clinic they have since left. They can still only add or change records at the clinics they work at now.",
      "Staff is no longer a role, because it confused things: the roles are Admin, Management, 2IC, Head of Maintenance, Head of Medical, Doctor and Volunteer. Settings → Security no longer offers Staff when you create a user, approve a request or change a role, and the manual no longer has a Staff view. Nobody signing in today holds Staff. An archived login that did still shows it; give it another role before you Restore it.",
      "The Management dashboard's month section has Copy as text, for pasting the month straight into the monthly report or a LINE message, and Print, which prints that section on its own. It also has two new cards: Vaccinations given, by vaccine, and Clinic spend, from the invoice amounts on the month's visits, with how many visits have no amount yet.",
      "Dashboard months now run on Thai time. Something recorded between midnight and 7 am on the 1st used to count in the previous month; it now counts in the month it happened. The same applies to the visits-per-month chart on a clinic's page.",
    ],
  },
  {
    version: "0.23.0",
    date: "2026-10-09",
    title:
      "Donation receipts, one place to translate everything, and outreach visits recorded on a phone",
    major: true,
    notes: [
      "New: Management → Donations. Record a gift (who gave, when, how, what it is for, and one line per item with its amount in baht, or a description for a gift in kind) and the app issues its receipt straight away, numbered from LCA0009000 and never repeated or skipped, in the same layout as the receipts made by hand. Choose a Thai or a US receipt; today they differ only in the date order. Thai donor names print correctly. Each receipt is saved on Google Drive under Admin → Donations → Receipts. On a phone, Share sends the PDF through Gmail, LINE or any other app; on a PC, Download and Email draft. A wrong receipt is voided, keeping its number, and a new one issued. The list shows every gift between two dates with its total. For Admin and Management.",
      "Management → Translations is now the one place to translate everything. Besides the long text it always had, it lists every short name a Thai reader sees — diets, medicines, vaccines, procedures, blood tests, how-often labels, stock units, clinics, places, project folders, fixed outgoings and the website's captions — grouped by kind, with a count of what is missing at the top and Missing, Out of date and All buttons. Type the Thai in the box and press Save; you can translate a list here even if you cannot open the list itself. Medicine and clinic names left empty say Shown as typed: that is fine when the name reads the same in Thai. Each of those lists also has a Thai name box of its own, so a new diet or vaccine can be given its Thai as it is added, and every screen that shows these names now shows the Thai to someone reading in Thai.",
      "New: Operations → Outreach visits. After helping dogs at a temple or in a village, record it on your phone in about 30 seconds: the date and place, what you did (fed, treated, sterilised, vaccinated, rehomed from a temple), how many dogs, and photos if you like. A new temple or village can be added as you go. The visits add up to \"Dogs helped at our outreach visits\" on the home page, and the sterilised dogs also count in \"Sterilisations in local villages\". The home page shows the outreach figure once its starting number and date are entered on Settings → Website. Management can record visits today; Admin can change who may on Settings → Security. Photos are never shown on the website. In Thai too.",
      "The menu's Shelter Operations is now called Operations. On the Residents list, the Status zone chip is replaced by Unallocated, which lists only residents waiting for an enclosure (it used to list the adopted too), and Fostered and Hospitalised chips now sit beside Adopted. On a computer the cursor starts in the Search box, and a chip reader works there too. Enclosure cards show the maintenance spanner only when there is open work, with just the number. In Thai too.",
      "Enclosures and Residents now have one row of zone chips instead of two. The Everywhere / On-site / Off-site buttons are gone: the shelter's own zones each have a chip as before, and every off-site zone is now under one Off-site chip, which also takes in any off-site zone you add later under Settings → Zones. Pick no chip to see everything. Old links and bookmarks still open the matching chips.",
      "On a vet's page, every card now opens what it counts. Tap Scheduled for a list of the clinic's overdue visits — in red, oldest first — then the upcoming ones, each with the resident's photo and an Edit button to mark it done or cancelled. Visits and Residents seen open their lists; Spend, Procedures, Blood tests and Prescriptions show just the visits with a cost or with those records. On a doctor's Appointments page, the visits still to write up now have their count and dates in red.",
      "Contacts now have two boxes, Address and Map link, instead of one. The address is printed as words on the contact's page, the contact list and the Shelter Friends card — never as a long web link — and the map comes from the Map link, which you get in Google Maps with Share, then Copy link. Both are on Management → Contacts (add and edit) and the Add a Shelter Friend wizard. A link pasted into Address by mistake moves to Map link when you save. In Thai too.",
      "When you foster or rehome a resident, the carer list now shows each carer's name only, without their phone number. Management still sees carers' phone numbers and addresses on the Contacts page.",
      "Settings → Recent changes now names every kind of change it lists: impact figures, facility plans, roles and permissions no longer show a blank, and you can pick them in Kind of record. Adding or replacing a facility plan now appears there too. An impact figure edit can be undone from the list; a plan change is undone with Undo the replace on Settings → Facility map; roles and permissions are never undone from the list, and the line says why instead of wrongly blaming files. In Thai too.",
      "Recurring job titles and descriptions now wait on Management → Translations with the rest of the text that needs translating, so they can be given their Thai there.",
      "The deceased-resident summary PDF and the printable manual no longer drop the last letter or bracket from a line with ำ in it (for example a Thai name ending in จำกัด (…)), and Thai text copied out of either PDF now comes out right.",
    ],
  },
  {
    version: "0.22.0",
    date: "2026-10-08",
    title:
      "Medication and Diet lists move to Settings, Management runs the website, and zones have their own colours",
    major: true,
    notes: [
      "Medications and Diets are each now two pages. The lists themselves (names, units, the daily amount for each size, merging duplicates, the units things are bought and counted in) are under Settings → Medications and Settings → Diets, for an admin. Management → Medication stock and Diet stock keep what changes day to day: how much is in the cupboard, the price, when to reorder, label photos and the forecast, laid out as cards that fit a phone. A price can now have up to 4 decimal places, so food bought by the sack can be priced per gram. In Thai too.",
      "Management can now edit the public website: Management → Website opens for a Management login, on a phone or a computer, and every save works — the home page, the information pages, the gallery, the contact details and the impact figures. Until now only Admin could.",
      "Each zone can now have a colour, so the blue zone is blue in the app too. The Director picks it under Settings → Zones from twelve named colours (or No colour), and it shows as a small dot beside the zone's name on the residents list, a resident's page, the Enclosures page, the maintenance board, every zone picker and the medical and diet lists. The zone filter chips are filled with their zone's colour, with a tick on the ones chosen. Zone names no longer need the colour typed into them. In Thai too.",
      "Zones and enclosures now appear in the shelter's own order instead of A-Z, everywhere they are listed: the Enclosures page, every zone and enclosure picker, the residents list and the medical and diet lists. The Director sets the order under Settings → Zones and Settings → Enclosures with up and down arrows that work on a phone, and a new zone or enclosure goes last. Numbers are now read as numbers, so Enclosure 2 comes before Enclosure 10. In Thai too.",
      "The stocktake now lists medicines and food in the order they sit in the cupboard, so whoever counts walks the shelves once. Management sets the order with up and down arrows under Cupboard order on Medication stock and Diet stock, on a phone. A price per gram or per ml now shows the pack price beside it (฿0.035 per g, ฿35 per kg). Medication stock, Diet stock, Vets, Contacts and Stock between counts in Management no longer show the 'Best on a larger screen' note: they work on a phone.",
      "Facility map plans are now added and replaced in the app, with no developer needed. Under Settings → Facility map, take a photo of the drawing or choose a picture file, on a phone or a computer. Replacing a plan shows the new picture with everything already placed drawn over it, and asks whether to keep those shapes (the same drawing, a sharper copy) or clear them to place again (a new layout). A replace can be undone, and the page says who last replaced each plan and when. Plan pictures can only be seen by people signed in to the app. In Thai too.",
      "Tapping the map on a contact's page, or on a Shelter Friend's card, now opens the place in Google Maps every time, instead of sometimes landing on a Google 'not found' page. A map link that no longer works shows no map rather than a broken one, and the contact's page says so. The address boxes now explain, in English and Thai, how to get a link that pins the exact place: in Google Maps, find the place, tap Share, copy the link and paste it in. Management → Website no longer accepts a map link that Google says doesn't exist.",
      "On a phone, your name and role at the top of the screen are a proper button again for vets and the head of medical. It had been squeezed to a sliver beside the logo; it now sits on its own line, so you can tap it to see which account you are on.",
    ],
  },
  {
    version: "0.21.0",
    date: "2026-10-08",
    title:
      "Shelter Operations: the daily work in one menu entry, and more buttons you can tap on a phone",
    major: true,
    notes: [
      "The menu has a new entry, Shelter Operations, for the daily work: Enclosures, the Medication list, Maintenance, Stocktake, Deliveries, Projects, Vets and Contacts are now tiles inside it instead of separate menu entries. You see only the tiles you can use. Staff and volunteers will see Shelter Operations in their menu for the first time. The pages themselves have not changed, and links to them still work. The Website page is now a tile on Management instead of Settings. In Thai too.",
      "Home page: the rehomed and village sterilisation figures now show just the number, without \"About\" in front or the note underneath about earlier work being estimated. In Thai too.",
      "Enclosures: each zone now shows how many residents are in it and how many spaces are free, with a total for all zones above. A full or over-capacity enclosure never takes spaces away from the others.",
      "Web addresses on the public pages are now links you can tap, such as the DonorBox address on the Donate page. Staff can also put words on a link, for example [Give monthly](https://…), and add email and phone links. This works on the information pages and on project stories.",
      "More buttons are now big enough to tap with a thumb on a phone: Undo, Skip, Add note and Done on My tasks, the buttons in the photo viewer (close, Remove photo, Set as profile, Move, Show all), the Units buttons, and the account menu at the top. On a computer they look as before.",
      "The rest of the small buttons are now big enough to tap on a phone: Save and Cancel when editing, Retry and Remove on uploads, Confirm and Cancel in the assistant, and the setup tables in Management and Admin. The × that removes a file from a blood test or procedure now shows on a phone (before, it only appeared under a mouse), and it asks before deleting the file.",
    ],
  },
  {
    version: "0.20.1",
    date: "2026-10-07",
    title:
      "Phones stop zooming in when you tap a box, the menu stays put on a computer, and the map shows three more rooms",
    major: false,
    notes: [
      "Tapping a text box or a drop-down on a phone no longer zooms the page in on an iPhone. Every box on every form now uses a size Safari leaves alone, so the page stays put and does not slide sideways after you tap.",
      "Enclosures → Map now shows the Medical room, the Kitchen and Storage as blue dashed shapes with their names, so you can see where they are; tapping one shows its name and opens nothing. The Director places them under Settings → Facility map.",
      { text: "Settings → Website → Home page now has Impact figures: enter how many animals were rehomed, and how many village sterilisations were done, before the system began, with the date that is true up to. The home page then shows that number plus every adoption recorded since, marked \"About\" with a note that the early part is an estimate. A figure with nothing entered is not shown, and every change is kept in Recent changes.", admin: true },
      "The Notes boxes on the resident forms (Rehome / foster, Return to shelter, Move, Send to hospital, Return from hospital, Record a death, Undo a death, Adoption updates, Edit a resident and Add a resident) are now taller on a phone, so they look like somewhere to write a sentence, and tapping into one no longer zooms the page in and lets it scroll sideways on an iPhone.",
      { text: "Settings → Recent changes now fits on a phone. The filter row (table, person, dates) used to push the page sideways because the person list was wider than the screen; it now stays inside it, so the audit log reads without side-scrolling.", admin: true },
      "On a computer, the top bar and the menu on the left now stay in place while the page scrolls, so you can reach any other page without scrolling back to the top first. A long menu scrolls by itself inside its own column. On a phone nothing changes.",
      "Tapping a resident's name card with your phone now always shows at least what a visitor would see. Before, the 2IC, the Heads of Medical and Maintenance and volunteers saw less than a stranger (just the name and where the resident lives), and a vet saw an error for a resident their clinic does not treat. Now they see the resident's card with photo, age and temperament, plus where the resident lives and buttons for the jobs they can do. Whether these roles also read the medical record from a card is the Director's choice and has not changed.",
    ],
  },
  {
    version: "0.20.0",
    date: "2026-10-07",
    title:
      "Your name and role instead of your email, the Director’s answers on who sees what, and full-size buttons on a phone",
    major: true,
    notes: [
      "The Contacts page (the list of carers, volunteers and suppliers with their phone numbers and addresses) is now for Management and the 2IC only, as the Director decided. The 2IC sees each person's name and phone number, no address. Staff and volunteers no longer see Contacts in the menu: if you need a carer's number, ask Management. Choosing a carer when you take in or rehome a resident works as before.",
      "The top of every screen now shows your name and role (for example \"Lutan · Admin\") instead of your email address. Tap it to see which account you are signed in to, change your name, or sign out. You can set your own name under Change password, and an admin can set anyone's under Settings → Security. Everyone with a name set is shown by it wherever people are picked or listed, in English and Thai.",
      "On a phone, the buttons across the top of every screen are now full-size: Sign out (it was the smallest button in the app, easy to miss and easy to hit by accident), the menu button and the Assistant button. The top bar now takes two lines on a phone so everything fits, and your full name and role show in Thai as well as English. On a computer nothing changes.",
      "On a phone, the small controls that were easy to mis-tap are now full-size buttons: the cross that removes a resident from a vet visit or immunization (it was 7 pixels wide), Record chip, Add a new carer, Select residents, Add more, Change, and Show anyway. The Cancel and Done buttons in the resident picker and in every confirmation box are bigger too.",
      "The Save, Filter, Send, Move and Book buttons on resident, medical and account forms are now big enough to tap reliably on a phone, in English and Thai.",
      "Management can now record or correct a resident's microchip number, as the handbook always said they could. Before, the chip form was refused for Management.",
      "The vaccine list on the Log immunizations form no longer shows what a vaccine costs to anyone: the 2IC can record vaccinations without seeing the price, and prices stay under Settings → Immunization Types.",
      "Staff keep seeing a Shelter Friend's card; the Director agreed there is nothing to hide, since the Friends band is public on the website.",
      "Choosing a folder when you add resident photos now says whether the photo will appear on the public website (every folder except Medical) or never will (Medical). Only people allowed to publish photos can file one outside the Medical folder, and that is checked in the database as well as on the page.",
      "When a resident who has died has a profile photo that could not be put in their summary PDF, the page now says so as soon as you choose or save it, instead of leaving a PDF with no picture and no word. Phone (HEIC) photos are handled by Drive.",
    ],
  },
  {
    version: "0.19.3",
    date: "2026-10-06",
    title:
      "Download the residents you are looking at, and a Thai project title where you cannot miss it",
    major: false,
    notes: [
      "On the Residents list, a new Download spreadsheet button saves the residents you are looking at (the same place, zone, search and Show all as the list) as a file for Excel or Google Sheets, with more than the list shows: sex, age and estimated birth year, size, colour, whether chipped, prescriptions running today, the next vet visit, diet and latest weight. On a computer, tick residents first to save only those. The page says where the file went, and a volunteer's file holds only who and where.",
      "A project's Thai title is now easy to find and hard to forget. It shows under About this project (with the Thai title field in Edit details), and a published folder with no Thai title says that Thai visitors see the English title. Settings → Website marks those projects with an Add Thai title link, and Management → Translations lists them at the top, so visitors reading Thai see Thai project titles on Our work.",
      "On Management → Purchasing, the medicines and food that need nothing for the period are now folded into one line under each table (\"12 items need nothing for this period\"), so the page shows what to buy. Tap the line to see them, with the working that shows why. An item that has never been counted, or was counted long ago, is never folded, even when the sum says nothing to buy.",
      "On the Purchasing screen on a phone, the \"Not counted yet\" box now also names items nobody has ever counted that show nothing to buy. Before, they were left out, so \"nothing to buy\" looked safe when it was only a guess. The same items are now counted in the banner on the computer page.",
      "On a computer, the map under a contact's address is now a sensible size instead of stretching across the whole page.",
    ],
  },
  {
    version: "0.19.2",
    date: "2026-10-05",
    title:
      "Phones get bigger buttons and stop sliding sideways, and a weekly job can go to the 2IC",
    major: false,
    notes: [
      "A weekly job that links to a page, such as the stocktake, can now be given to the 2IC from Recurring jobs, and it keeps its link on her My tasks. The same goes for the Head of Medical and the Head of Maintenance: they are judged by what their own role may open, not by the plain Volunteer role they share a login type with.",
      "The English / Thai switch at the top of every page, and the sign-in screens, is now a full-size button on a phone (it was only 24 px tall), and so are the numbered step buttons when logging a maintenance job, registering a resident or adding a Shelter Friend. On a computer they are slightly smaller than on a phone.",
      "On Maintenance, Projects, Deliveries, Contacts, Vets and Enclosures, the actions that were plain words are now buttons with an icon beside the word, at least 44 px tall on a phone: Edit details, Delete job, Rename, Move, Delete folder, the Manage links to Management and Settings, Log a job on an enclosure, the Friend profile's Publish, Edit, Remove and logo buttons, and the Back links on pages you cannot edit. Deleting a delivery is now a small bin button with the word showing when you hold over it, and on a project's photos the caption, cover and remove actions are icon buttons that are easy to tap. Adding or editing a translation is a button too. The sign-in page's links are easier to tap. Deleting still asks first.",
      "On a phone, the Rehome / foster form no longer slides sideways because of a long carer name, and the Medications and Diets pages no longer slide sideways because of the \"Stock between counts\" link, which now wraps onto a second line.",
      "On a phone, the Hand over section of Recurring jobs no longer makes the whole page scroll sideways when a person's name or email is long.",
    ],
  },
  {
    version: "0.19.1",
    date: "2026-10-05",
    title:
      "A facility map an admin can draw, a shorter Management home on a phone, and icon buttons across Management and Settings",
    major: false,
    notes: [
      { text: "Settings now has a Facility map page where an admin places the enclosures on the shelter's plans: pick an enclosure, click two corners (or each corner of an odd shape) on the plan, and it is saved and the next one is picked for you. Corners can be dragged to fix a shape, and a plan picture is added to a zone or to the overview from the same page. Everything placed shows at once on the Map under Enclosures, and the enclosures not yet drawn there are still listed beneath it. Best on a computer.", admin: true },
      "The Management home on a phone is now a short screen instead of every page: Recurring jobs, Intake and Residents, with My tasks after them. Booking a vet visit, a resident's medical records and their details are on the resident, one tap from Residents. Everything else is still in the menu.",
      "On the Management pages, the actions that repeat on every row (edit, count, merge, delete, archive, restore, make standard, pause, resume, publish, unpublish, move up and down, mark a doctor as left) are now small icon buttons, each at least 44 px square on a phone, with the word showing when you hold or hover over it. A delete that is not allowed says why when you hold over it. Add buttons carry a plus, the stock shortcuts at the top of Medications and Diets are real buttons, and Print and Download CSV are easier to tap. The phone screens for purchasing and the medication list were already big icon-and-word buttons and are unchanged.",
      { text: "On the Settings pages, the actions that repeat on every row (edit, delete, merge, archive, restore, move a photo earlier or later, take a project off the website) are now small icon buttons, each at least 44 px square on a phone, with the word showing when you hold or hover over it. Add buttons carry a plus; Replace photo, Issue temporary password, Approve and Deny, Check now, Send a test and Undo this change now show an icon beside the word, and Clear on Recent changes is easier to tap. Deleting a gallery photo, a user or a type still asks first.", admin: true },
    ],
  },
  {
    version: "0.19.0",
    date: "2026-10-04",
    title:
      "Two more logins with their own home screens, medicine rounds, a map of the site, and deliveries step by step",
    major: true,
    notes: [
      "A new kind of login now exists: 2IC. Her home has four big buttons: Do Stocktaking, Do the Purchasing, Record a Delivery and Do Maintenance. She can count the stock, see what to buy, record what arrived, and run the maintenance board and her own recurring tasks. She sees the stock figures but never the price of a medicine or a diet, and she cannot correct a stock figure, set up recurring tasks, see residents beyond who they are and where they live, or see medical records, contacts or money.",
      "A new kind of login now exists: Head of Maintenance. Her home is one big button, Do Maintenance, which opens the maintenance board. She can log a job, assign it, move it on and complete it, and mark her own recurring tasks done on My tasks. She sees who a resident is and where they live, and the enclosures, and nothing else: no medical records, stock, contacts or money. She cannot set up recurring tasks, add photos to a job or delete one.",
      "The Head of Medical now has three more jobs on her phone, each with pictures first. Record Weight: tap the resident's photo, type the weight on a big open keypad, save; weighing the same animal again the same day replaces the reading instead of adding a second. Add Medical Photos: tap the resident, then Take a photo or Choose from phone; the photos go in the Medical folder and never on the website. Feed Special Diets: a list, by zone and enclosure, of everyone on a non-standard diet, with the amount for one meal beside a bowl and the meals as sunrise and moon, for the Morning or Evening meal you pick. A page you are not allowed to open now shows the in-app \"You don't have access\" page for this role, instead of sending you out to the public website.",
      "The medication list now asks which round you are doing: Morning, Lunch or Evening. It starts on the one that suits the time of day, but you can tap another, so bagging up lunch at nine in the morning shows lunch, not the morning round. You see only the doses for that round, and a new Stock-room pick list adds up what each zone and enclosure needs, medicine by medicine, to bag before going out. Amounts are now pictures (tablets, capsules, a syringe filled to the mark, drops) and the rounds a medicine is given in show as sunrise, sun and moon, so the words are only there as backup.",
      "Recording a delivery is now a few short steps on a phone, one question at a time: what arrived, which one, how much, when, and who sent it. The last screen says in words what will be recorded, and Back never loses what you typed. After a save, Record another item keeps the day and supplier. Deliveries now has its own place in the menu, next to Stocktake, instead of being a small link at the top of Stocktake.",
      "Enclosures now has a Map next to the List, so you can find your way round the site and open an enclosure from the plan. It shows the shelter's hand-drawn plan, a zone at a time, with every enclosure coloured by how full it is, its count, a spanner for open maintenance and a bowl for special diets. Tap a shape to see it, then Open enclosure; pinch, double-tap or use + and − to zoom. Enclosures not yet drawn on the plan are listed beneath it. The Map button appears once a plan has been loaded.",
      "On a resident's page, the actions that repeat on every record (edit, remove, restore, end today, and log a blood test, prescription, weight, procedure or hospital stay against a vet visit) are now small icon buttons, each at least 44 px square on a phone, with the word showing when you hold or hover over it. The delete on an adoption update is red. 'Back to …' links have an arrow, and 'Register this chip as a new resident' and 'Edit that reading' are real buttons.",
      "When a save is refused (a date in the future, a move that starts before the last one), the form now keeps everything you chose and typed, so you fix the one thing and press Save again instead of starting over. On My tasks, a \"Done today\" list at the bottom shows what you marked done, skipped or completed today, still there after a reload, each with Undo. Marking a job done that is waiting for another job now asks first.",
    ],
  },
  {
    version: "0.18.0",
    date: "2026-10-04",
    title:
      "A Home screen for everyone, a Head of Medical login, and volunteers narrowed to what they need",
    major: true,
    notes: [
      "Signing in now lands on a Home screen: big buttons, an icon and a word each, one for every job you can do (My tasks, Residents, Stocktake and so on), and nothing you cannot. Home is also the first link in the menu. A vet still lands on their appointments.",
      "There is now a Head of Medical login. It opens to one big button, Administer Medication, which shows the medication list for today: who needs which medicine, how much and how often, enclosure by enclosure, with a photo of each animal and each medicine's label. It shows nothing else about an animal and nothing can be changed or ticked off. Managers see the same list, and so does Staff, who could not before.",
      { text: "For the Director, who signs in as Admin: on a phone, sign-in opens the Management home; on a larger screen it opens Settings. Across the top of both is a row of buttons to open any other home, Settings, Management, Staff, Vet or Volunteer, to see exactly what that role sees when they ring to say something is wrong. Only Admin has the row, and typing one of those addresses as anyone else is refused.", admin: true },
      "Search on the Residents list now finds a resident by their ID however it is typed: R-0055, R0055, r 0055 or just 0055. On a phone the search box has its own full-width row instead of squeezing in beside the buttons. The manual now writes IDs the way the app does (R-0042).",
      "The assistant now gets out of the way: tapping Open resident, Open enclosure or a resident in its answer closes the panel so you can see the page it opened. A new Confirm card scrolls into view instead of opening below the message box, and asking where a fostered animal is now answers with the foster carer rather than a place that does not exist.",
      "Once a resident is adopted they no longer show the green Ready for adoption badge or the microchip warning on their page, and they drop off the public Adopt page straight away.",
      "On the public website, a visitor reading in Thai who opens a page whose Thai text has not been written yet (Foster and Volunteer today) now sees a short Thai note saying the page is in English for now, instead of unexplained English. On a phone, the website's menu now has Staff login, just under the language switch, so staff no longer scroll to the very bottom of a page to sign in.",
    ],
  },
  {
    version: "0.17.0",
    date: "2026-10-04",
    title:
      "Counting and ordering on a phone, and the app speaking Thai where it still spoke English",
    major: true,
    notes: [
      "Counting medicines on a phone is now one card at a time. Each card shows a big photo of the box's label (or the name, if there isn't one), the last count, and a number keypad already open: type what's on the shelf and tap Save to move on, tap Same as last time to keep the old figure, or Skip to come back to it — skipped ones are offered again at the end. It tells you how far you are (23 of 100), and if you close the page, lock the phone or lose signal in the kennels, your counts are kept on the phone and it picks up where you left off. The computer's stocktake sheet is unchanged.",
      "Ordering medicine and food is now one simple screen on a phone instead of a table. Pick how long it should last, then open Medicines or Food (they are bought at different shops) to see what to buy from each supplier, how much of each. Tap an item to see how it was worked out. Print the list or save it from the bottom. Nothing is ordered or saved by the app. Anything nobody has counted yet is assumed to have none on the shelf, so a newly prescribed medicine still gets bought; it is shown in yellow with a button to count it. The computer table is unchanged.",
      "Release notes and the Manual now have their headings, buttons and intro in Thai when the app is in Thai, and the Manual says plainly that its text is still English. The Dev/UAT tag on each release is shown to admins only.",
      "On Intake, Change password and Deliveries, the \"please fill in this field\" style messages now follow the app's language (English or Thai) instead of the phone's.",
      "Signing in with a wrong password now says, in English or Thai, \"That email or password isn't right\" and keeps the email you typed, instead of the sign-in service's English message and two empty boxes.",
      "Wording fixes on staff screens: the blood-test notes hint no longer mentions a future feature, the zone named Lifecycle shows as Status (สถานะ), a placement with an adopter says Adopter instead of Carer, photo folders and dates read in the app's language, a medication whose name already says tablet no longer repeats it in brackets, and the Adopt page no longer tells a signed-in person they are browsing as a guest.",
      "Management → Translations: text waiting for its other-language version can now arrive with a machine-written draft already filled in, marked as machine-written, for a manager to read, correct and approve instead of writing from scratch. Nothing is shown to the public until a manager approves it. Drafts begin once the shelter's translation service is switched on, at about twenty a day.",
    ],
  },
  {
    version: "0.16.0",
    date: "2026-10-03",
    title:
      "Changing your password now needs your current one, a Medication list for the phone, maintenance by tap, and pages that fit a phone screen",
    major: true,
    notes: [
      "Changing your password now asks for your current password first, and signs you out everywhere else once it's changed. Before, anyone holding your phone while you were signed in could set a new password without knowing the old one and take over your account. If you've forgotten the current password, sign out and use Forgot password? on the sign-in page instead. If you still sign in with a temporary password, or arrive from a reset link, nothing changes: you just choose a new one.",
      "New Medication list under Management: open one page on your phone and see who needs medicine today, enclosure by enclosure in walking order. Each animal shows their photo and name, and each medicine shows a photo of its box, how much to give and how often, so you can match what's in your hand. A medicine given every other day, weekly or monthly appears only on the days it's due. It is a list to read: nothing is ticked off and the app does not record that a dose was given.",
      "Staff and managers can now record a blood test. Until now, tapping Save blood test on a resident (or the Log blood test link on a vet visit) answered \"You don't have permission to do that\" and nothing was saved, even though the form was offered. It now saves, with or without a lab scan attached.",
      "On a phone, a maintenance job can now be moved on with a tap: each job on the Maintenance list has a Move job on button, which asks where it goes, says in words what will happen, and moves it, including back a step and on to Completed. Logging a job is now a few short steps (what is wrong, where, who and when, then a check before it is saved), and going Back keeps everything you typed. Dragging a card still works on a computer.",
      "Pages now fit a phone screen instead of sliding sideways. On a resident's page the Edit pencil and the Record death heart are back on screen (they were cut off the right edge), and the Enclosures, Vets, Contacts, Deliveries, Book vet visit and Move/Return forms no longer push their buttons and boxes out of view; long enclosure and clinic names wrap instead of stretching the page. In Thai, Sign out no longer runs off the edge: on a phone it is a small door-and-arrow icon in the header (the words still show on a larger screen).",
      "Scan a chip on the Residents page now finds the animal: type or scan the 15 digits and you go straight to their page. Before, it always answered \"0 residents\" even for a chip you had just recorded.",
      "Logging an immunization, a blood test or a procedure is no longer refused as \"in the future\" for today's date between midnight and 7 am. A resident can also be moved, sent to hospital, brought back or recorded as deceased on the same day they arrived or were last moved, instead of having to wait until the next day. If you pick a date before the current placement began, the message now says so.",
    ],
  },
  {
    version: "0.15.1",
    date: "2026-10-03",
    title: "A photo of each medicine's label, on the stocktake sheet and the delivery form",
    major: false,
    notes: [
      "Each medication can now have a photo of its box or bottle label. A manager taps Upload label on Management → Medications (on a phone this opens the camera); the photo then shows beside the medicine on the Stocktake sheet and on the Record a delivery form, so whoever is holding the box can match it at a glance. It is only visible to people signed in to the app, never on the public website.",
    ],
  },
  {
    version: "0.15.0",
    date: "2026-10-02",
    title:
      "Undo a recent change, a Deny that cannot remove an approved person, and signing in that keeps working while the shelter server is down",
    major: true,
    notes: [
      { text: "Settings → Recent changes can now undo a mistake. Tap Undo this change on the newest change to a record and confirm: an edit puts the fields back as they were, and a deleted contact, prescription, vet visit, weight or vaccination is put back. If the record has been changed again since, or something has taken its place (a new weight for the same day, say), the page tells you instead of overwriting anything. The undo shows up in the list as a change of its own.", admin: true },
      { text: "Settings → Security: Deny on an access request now says plainly that the sign-in is deleted for good, and refuses if the person was given access in the meantime, so it can no longer remove someone who has just been approved. Requests are listed newest first.", admin: true },
      "If the shelter's main server is switched off or off the network, signing in and saving now keep working instead of showing \"The shelter's server did not answer in time\". Pages may be a little slower until it is back. If a page you already had open will not save, reload it and try again.",
    ],
  },
  {
    version: "0.14.0",
    date: "2026-10-02",
    title:
      "Encrypted backups and a one-off sign-out, a Purchasing page, a guided Shelter Friend path, and doctors across clinics",
    major: true,
    notes: [
      "Everyone was signed out on 2 October 2026 and has to sign in again once. A security review the shelter commissioned found that the database backups were not encrypted; they now are, and only the administrator can open them. Signing everyone out was a precaution taken at the same time — nothing was lost or changed, and every account and record is exactly as it was. Sign in as usual.",
      "New Management → Purchasing page works out how much of each medicine and food to buy, so whoever orders no longer does the arithmetic by hand. Pick 1 week, 2 weeks or 1 month and every item shows its working — what was last counted, roughly how much has been used since, what has been delivered since, and what the period needs — with the amount to buy rounded up to whole bags or boxes. An item nobody has counted is flagged instead of guessed, and a count more than three weeks old is marked as probably out of date. Items can now have a safety stock (a floor kept on the shelf whatever is prescribed): set it when adding or editing a medication or food, in the unit it is bought in if you like. The page ends with a list of just the items to buy, grouped by supplier, to print or download as a CSV. Days of stock on Medications and Diets now also counts deliveries recorded since the last count, which it had been ignoring, so it may read longer than before.",
      "Adding a Shelter Friend is now one guided path instead of five places. Tap Add a Shelter Friend on Management → Shelter Friends or Management → Contacts, then follow five short steps: who they are (pick a supplier you already have, or add a new business there and then), how they help, their logo and links, what the public may see, and a Review with a preview of their card exactly as the website will show it. Finish with Publish now or Save as a draft. Nothing is ticked for you in the what-the-public-may-see step: phone, email, LINE and address stay private unless you tick them, so ask the business first. Refreshing the page keeps your place and what you typed. If the logo cannot be uploaded the Friend is still saved and you are told to add the logo from their card.",
      "A doctor can now work at more than one clinic, and a vet can work at more than one too. A doctor is one person with a list of clinics: add a doctor from another clinic with Also works here on the clinic's Doctors page, or merge two entries for the same person, even from different clinics, with Merge. A vet login is linked to its doctor in Settings → Security, and sees and records for all of that doctor's clinics and no others. When a vet records a visit the Doctor is themselves, filled in and locked. A doctor needs only a name to be added: no email or account.",
      "Vets and volunteers now see less of the shelter’s address book, to protect people’s personal details. A volunteer sees each contact’s name and phone number, enough to ring a carer, but not their email, address, LINE or notes. A vet sees only the name behind a carer or sender, and no longer sees other people’s email addresses in the list of logins. Staff and above see everything, as before.",
    ],
  },
  {
    version: "0.13.0",
    date: "2026-10-02",
    title:
      "Records can be removed and put back, a Recent changes page, and the assistant keeps the doctor you name",
    major: true,
    notes: [
      "The Lanna Care for Animals logo is sharper: it has been replaced with a higher-quality copy of the same artwork, so it no longer looks blurry in the header, on the sign-in pages or on a high-resolution phone screen.",
      "Booking a vet visit through the assistant now keeps the doctor you name. Say \"book a vet visit for Panda with Dr Somchai on Friday at 10am\" (or \"หมอสมชาย\") and the card shows Somchai in an optional Doctor field, which you can change or clear. If the clinic's doctor list has a matching name, the card offers that spelling; if it has no such doctor yet, the card says the name will be added. The assistant never asks for a doctor.",
      "Weight readings, prescriptions, vet visits and immunizations can now be removed. If one was entered by mistake, tap Remove on its row on the resident's page and, if you like, say why. It leaves the list, the weight chart, the forecasts and the counts, but it is kept, not deleted. Under each list, Show removed brings the removed ones back into view, greyed out with the reason, and Restore puts one back. A removed weight or vaccination no longer blocks entering the correct one for that day. Remove is for admin, management and staff; vets and volunteers don't see it.",
      { text: "Settings now has a Recent changes page that shows who added, edited, archived or deleted a resident, contact, prescription, vet visit, weight, file or vaccination record, and when. You can filter by kind of record, person and date, and open one change to see the values before and after.", admin: true },
    ],
  },
  {
    version: "0.12.1",
    date: "2026-10-02",
    title:
      "A printable manual with its pictures back, safer confirmations, and a note when a stock figure was typed by hand",
    major: false,
    notes: [
      "The printable manual (Manual → Download PDF) has its screenshots again. For a short while after the app moved to its new server the PDF came out with text only; it now includes every picture, and builds faster.",
      "Deleting or removing something now opens a box that names exactly what you are about to lose, with Cancel selected so a stray Enter cannot confirm it. The Security page's archive, delete and reset actions work the same way. Buttons on the Settings tables are taller, so they are easier to tap on a phone. A red bar now warns you when the app is offline and changes will not save.",
      "If you are signed out because you have not used the app for a long time, the sign-in page now says so and takes you back to the page you were on once you sign in again.",
      "Management → Stock between counts now says when someone typed a figure by hand during the dates being compared. The row still shows the same used figure — a correction isn't counted as use, because fixing a typo would otherwise look like stock disappearing — but if an item is far off its plan and carries the note, the figure someone typed is the first thing to check. It appears in the downloaded CSV too.",
    ],
  },
  {
    version: "0.12.0",
    date: "2026-10-01",
    title:
      "2-step verification needs a second admin, faster photos on the website, and longer passwords",
    major: true,
    notes: [
      { text: "Admins are now reminded on My tasks to set up 2-step verification, and the Security page flags any admin who hasn't. Setting up the first authenticator app now needs another admin to allow it (press Allow set-up beside their name in the 2-step column; making someone an admin allows it for three days), so someone who has only a stolen password can no longer set up their own app and lock the real admin out. The Security page also now lists every login and every access request however many there are, where before a long list of junk sign-ups could push real people off it.", admin: true },
      "The public website now loads photos much faster. Project cards, resident cards, galleries, thumbnails and logos used to download the full-size photo straight off the phone, several megabytes each, which was slow on a phone connection; they now download a smaller copy sized for where it is shown, and the large photo is still sharp. Photos you view inside the app are unchanged.",
      "Passwords must now be at least 12 characters (it was 8), with no other rules about capitals or symbols. Existing passwords keep working; the longer minimum applies when you next choose one. Exported spreadsheets (Cashflow, Stock) no longer let a name that starts with = or @ run as a formula when opened in Excel, and the Website settings now check the map link is a real https address.",
      "The vet line on the Cashflow page now follows how often the shelter really goes. Each week it counts the larger of the typical number of visits (the last 90 days' completed visits, averaged) and the visits actually booked that week, so a quiet week still carries the usual cost and a busy one is not understated. A booked visit with its real cost recorded uses that cost; the rest use the average of recorded costs, or the typical-visit figure until enough are recorded. A line under the table says exactly which numbers were used.",
      "If something goes wrong while saving, moving, completing or deleting a maintenance job or its photos, the Maintenance pages now say so with a short reference you can quote, instead of a numbered error code. That finishes the same fix across the whole app: every page that saves something now explains a failure in words.",
    ],
  },
  {
    version: "0.11.0",
    date: "2026-10-01",
    title:
      "Sign-in and saving fixed, units of measure, and the website now runs on a Pi at the shelter",
    major: true,
    notes: [
      "Signing in on lannacare.org works again, and so does every other form on the site. Since the evening of 30 September, trying to sign in — or to save, add or change anything at all — answered \"A server error occurred\" and nothing was saved. Pages you were only reading were not affected.",
      "When you change the bio or photos of a resident who has died, and the copy in Google Drive couldn't be refreshed, you are now told straight away instead of it staying out of date silently. The resident's page has a Refresh archive button to try again.",
      "If something goes wrong while saving, renaming, moving or deleting a project folder or photo, the Projects pages now say so with a short reference you can quote, instead of showing a numbered error code.",
      "Food and medicines can now be bought, delivered and counted in a different unit from the one they are fed or dosed in. Under Management → Diets or → Medications, Units of measure lets you say that a bag (20 kg) is 200 cups, say, and which unit the item is bought and counted in. Record a delivery and the stocktake then let you pick that unit, show what it comes to in cups, and save the cups; In stock also shows it in bags. Enter the price per bag and the cost per cup is worked out for the forecasts. Correcting a bag's size later never changes deliveries and counts already saved.",
      "The website and the app are now prepared by a Raspberry Pi at the shelter instead of by Cloudflare's own servers, which should stop the \"Error 1102: Worker exceeded resource limits\" page that some heavier pages showed now and then. If a page ever does fail, the app falls back to the old way by itself, so you keep working. The weekly database backup also now runs on the Pi.",
    ],
  },
  {
    version: "0.10.1",
    date: "2026-09-30",
    title:
      "Website settings in tabs, a tidier Residents list, vets can record microchips, and clearer Management messages",
    major: false,
    notes: [
      { text: "Settings → Website is now split into tabs — Home page, Contact & settings, Pages, Gallery and Our work — instead of one long page. Under Pages, each information page is a row you open to edit, with when it was last edited and a Thai missing tag. Nothing has moved between sections or changed how it saves.", admin: true },
      "On a phone the Residents list now shows just the name, so long names (with Thai and other names) no longer wrap; the ID is still on the resident's page and on the computer list. The list search also finds a resident by their ID (for example R0042), and there is a new Adopted filter. If a search has adopted residents that On-site, Off-site, a zone or an enclosure is hiding, the list now says how many and links to them.",
      "Vets can now record or correct a resident's microchip themselves: tap Record chip (or Correct) under the name on the resident's page, or at the top of their Vet appointments and Procedures pages and a visit's Edit page, where the chip is now shown. After logging a Microchipping procedure you are asked for the chip number straight away. Staff and admins can use the same form.",
      "The public adoption page now says Microchipped for an animal with a chip on file, beside Desexed and Vaccinated. The number itself is never shown on the website.",
      "The Residents list has a No microchip filter, and the management dashboard counts the residents in care with no microchip; tap it to see who they are.",
      "The summary PDF and offline index filed when a resident dies now include their microchip number and implant date.",
      "On the Management pages (vets and their doctors, diets, medications, contacts, recurring jobs and translations), a refused save or delete now tells you why, in words, instead of showing a numbered error code.",
    ],
  },
  {
    version: "0.10.0",
    date: "2026-09-30",
    title:
      "Microchip numbers, an Appointments page for vets, fixed monthly costs in the forecast, and a printable manual",
    major: true,
    notes: [
      "The manual can now be printed. On the Manual page, tap Print this as a PDF for a paper copy of your own role's topics, or of the whole manual if you chose Show everything. Without screenshots gives a small, text-only file.",
      "The cashflow forecast now includes the shelter's fixed monthly costs. Under Management → Cashflow, Edit fixed outgoings lets you list rent, electricity, internet and salaries (as one total, never per person) with an amount in baht per month and an optional first and last month; they appear as a Fixed outgoings column in the chart, table and CSV.",
      "Vets now land on a new Appointments page instead of My tasks. It lists every visit booked with your clinic — ones still to write up, upcoming ones, and those finished in the last 30 days — and each one opens the resident and offers the procedure, blood test, prescription and weight forms already linked to that visit. Vets no longer have a My tasks page.",
      "Residents can now have a microchip number. Enter it (15 digits, spaces and dashes are fine) under Edit resident or on the Health step of intake; it shows under the name on the resident's page, and a resident marked ready for adoption with no chip gets a gentle reminder. On the Residents page, the new Scan a chip box takes a reader's 15 digits and opens that resident straight away; an unknown chip offers a new resident with the number filled in. The number is never shown on the public website.",
      "A Shelter Friend's profile now says what went wrong instead of showing a numbered code. Making a contact a Friend, saving, publishing or unpublishing a profile, moving one up or down the order, changing or removing its logo, and removing a profile all give a plain message, with a short reference to quote if it is something unexpected.",
    ],
  },
  {
    version: "0.9.1",
    date: "2026-09-29",
    title:
      "Preferred contact channels, clearer messages on resident pages, and a way to ask for an account",
    major: false,
    notes: [
      "Settings → Website has a new Preferred way to contact us: put LINE, Messenger, WhatsApp, Instagram, phone and email in the order you want. The public website follows it: the button at the bottom of each animal's page (Ask on LINE, Ask on Messenger and so on), the Get in touch card on the information pages, the footer, and the Talk to us buttons in the phone menu all lead with your first choice. Only channels you have filled in are offered, and if the first is cleared the next takes its place. Nothing changes until you choose: LINE still leads.",
      "The public website now makes the way back obvious. The phone menu starts with Home and the footer has a Home link. Every page below the home page shows a Home › Adopt › Panda style trail under the header (on tablets and computers). The link at the top of a resident or project page (All dogs and cats, All our work) takes you back to the list exactly as you left it, filters and scroll position kept, and if you arrived from Facebook or a search it still opens the list rather than leaving the site.",
      "Resident pages now show a real message when something goes wrong, instead of a numbered code. Recording an intake, editing a resident, moving or rehoming one, sending one to hospital, recording or undoing a death, and deleting or refiling a photo, blood-test file or procedure file all say what happened, with a short reference to quote if it is something unexpected.",
      "A vet can now change only their own clinic's records. Another clinic's vet visits, prescriptions, procedures, blood tests and their files stay visible on a resident's page but are read-only, and a vet can no longer record a visit for a clinic other than their own. Opening Edit on another clinic's visit now says it is read-only.",
      "The sign-in page now has a Request access link that explains how to ask for an account: continue with Google, and an administrator will see the request and approve it. The message a new Google account gets afterwards now says it has been told, instead of sounding like a dead end, and people with no Google account are pointed to the shelter's email.",
    ],
  },
  {
    version: "0.9.0",
    date: "2026-09-28",
    title:
      "Vets see only their own clinic's residents, access requests at a glance, and refiling photos",
    major: true,
    notes: [
      "A vet now sees only the residents their own clinic treats: any resident the clinic has a vet visit, prescription, procedure or blood test for, with that resident's whole history, other clinics' visits included. Other residents no longer appear anywhere a vet can look, including by typing a resident's address. The Residents list names the clinic, and a vet account with no clinic set sees no residents until an admin sets one under Security.",
      { text: "Admins can now see whether anyone is waiting for access without signing in with the authenticator app. Settings → System status has an Access requests card saying how many are waiting and how long the oldest has waited, and while anyone waits every admin has a Review access requests task at the top of My tasks. Neither says who is asking — names and email addresses are still only on Settings → Security, which both link to.", admin: true },
      "A prescription or diet that ended yesterday no longer shows as current on a resident's page between midnight and 7 in the morning. It used to stay listed as current until 7. The date on Return from hospital, Rehome and Return to shelter also no longer offers the day before a move made in those hours, which the save then refused.",
      { text: "Admin pages (Zones, Enclosures, Frequencies, Immunization types, Procedure types, Blood test types, Website, System status) now show the real reason an action was refused, instead of a generic error.", admin: true },
      "Going from the home page to the dogs up for adoption now shows our puppy-at-a-laptop loading animation for a moment before the list appears. Changing a filter or the ready-only toggle on that page stays instant.",
      "A resident photo filed under the wrong folder can now be refiled without deleting and re-uploading it — open it in the photo viewer and choose Move to folder. Its date taken and caption stay; only its folder, in Drive and in the app, changes. A vet can move a photo into Medical but not out of it, and a photo can't be moved into Medical while it's the resident's profile photo.",
    ],
  },
  {
    version: "0.8.1",
    date: "2026-09-28",
    title:
      "Vets record to their own clinic, one weight per visit, and International adoption",
    major: false,
    notes: [
      "Each vet or clinic now has a list of its doctors, which you can see and correct. It fills itself from the doctors' names typed on visits, and the visit forms suggest from it. Under Management → Vets, a new Doctors column opens a clinic's list, where you can rename a misspelt doctor, merge two spellings of one person (\"Somchai\" and \"Dr Somchai\" — the page points out names that look alike), and mark a doctor who has left so they are no longer suggested. A rename or merge also corrects the name on that doctor's past visits, and the page says how many before it does. A vet's hub now shows the clinic's doctors with how many visits each saw.",
      "A vet booking or editing a vet visit now records it for their own clinic, shown by name, instead of choosing from every clinic the shelter uses. An admin sets which clinic a vet account belongs to under Security, where a Clinic choice now appears under the role of every vet account; until it is set, the vet-visit form tells the vet to ask for it. The Status choices on the vet-visit forms also say what they mean — Scheduled is a visit not yet confirmed as done, which is why a past one shows as overdue.",
      "A vet visit now holds one weight, and a resident one weight per day. When logging a weight, the linked-visit list leaves out visits that already have one (and visits still to come), and choosing a day that already has a reading turns the save into a correction of that reading — so a vet weighing an animal on its intake day updates the intake weight rather than adding a second. Any reading can now be corrected with Edit on the Weight page, or Edit weight on its vet visit.",
      "The Pet relocation page is gone from the website — moving pets is not a service the shelter offers — and an International adoption page has taken its place, for people abroad who would like to adopt one of the animals. It is under Adopt in the menu and the footer (Adopt now opens to Meet our residents and International adoption), with a caped puppy flying over the globe at the top, and the adoption listing's line for adopters abroad now points to it. Anyone following an old link to the relocation page lands on the new one. The Services menu is hidden while it has nothing in it. The page starts with standard text in English and Thai; admins can rewrite it under Settings → Website, where it is already filled in to edit.",
      "A date you don't have to fill in can now be emptied again once it has been set: a Clear button appears beside it. On a phone, tapping the date could fill it in with no way back to blank, so an optional date became one you had to keep. It is on a diet's and a medication's end date, a maintenance job's due date, a recurring job's end date, a shelter friend's Friend since and a project folder's date.",
      "The user manual now opens on what your own role does: a vet sees sign-in, residents, medical records and photos rather than intake, stocktake and Settings. Show everything, at the top of the manual, brings back the rest, greyed where it isn't part of your role — and Find on page still finds a topic that is tucked away, so you can check whether something is yours to do.",
      "A prescription can only be linked to a vet visit that has already happened. The linked-visit list on the prescription form leaves out visits still to come, a visit still to come no longer has an Add prescription link on the Vet Appointments page, and a visit that has prescriptions linked to it can no longer be moved to a later day than today. A prescription already linked to a visit keeps its link when it is edited.",
      "Release notes now open on what changed for your own role, like the manual: a vet no longer reads about stocktake or the website. Every release stays in the list with its number, and one with nothing for you says so. Show everything, at the top of the page, brings back the rest, greyed where it isn't for your role. Changes from before this release are shown to everyone, as they always were.",
      "A blood test or procedure logged from a vet visit between midnight and 7 in the morning now takes that visit's date. It used to fill in the day before. Sending a resident to hospital from such a visit also starts on the visit's own day.",
    ],
  },
  {
    version: "0.8.0",
    date: "2026-09-27",
    title:
      "2-step verification, medical photos off the website, and two new website pages",
    major: true,
    notes: [
      "A vet's menu is now just My tasks and Residents. Enclosures, Maintenance, Vets, Contacts and Projects are the shelter's own pages, and opening one by its address now says You don't have access to this page instead of showing it — or, for Maintenance, an empty board. A vet who scans a kennel's QR code sees who lives there, each opening their resident page.",
      "Recurring jobs now only offer people who can actually do them. Vets are no longer offered at all — their work comes from their vet appointments — a maintenance job lists admin, management and staff, and a job on a Management or Settings page lists only those who can open it. A job already given to someone who can't have it is marked in red on Management → Recurring jobs until it is reassigned, and on that person's My tasks it says so instead of linking to a page that may turn them away.",
      "Booking a vet visit now takes you back to the resident's Vet Appointments page (or the Residents list, when you booked for several) instead of the public website. And opening a page your role doesn't include — Stocktake, Deliveries, Management or Settings — now says You don't have access to this page, inside the app with a button back to My tasks, instead of dropping you on the public website.",
      "Admins now get an email when something behind the app stops working — the database, photo storage, backups and the other System status tiles — and another when it is working again, so nobody has to open the page to find out. Settings → System status has a new Alerts tile showing that the checks are running and who the last mail reached, with a button to send yourself a test.",
      "Photos filed under Medical when they were added to an animal no longer appear on the public adoption page, and their links no longer open for someone who is not signed in.",
      "A Medical photo can no longer be chosen as an animal's main photo, since the main photo is what the website shows — the photo viewer and the Edit page say why instead of offering it. A vet adding photos no longer picks a folder: their photos go straight into Medical. When an animal's first photo is a Medical one it still becomes the main photo on its own, as the first photo always has — but the website now shows no photo for that animal rather than the Medical one, until someone chooses a photo from another folder.",
      "Settings → Security now asks admins for a 6-digit code from an authenticator app on their phone (2-step verification), once per sign-in. The first visit walks you through setting the app up. The rest of the app signs in as before. A lost phone is reset by another admin from Security.",
      "New on the website: a Pet relocation page, under a new Services menu and in the footer, saying the shelter can help move a dog or cat within Thailand or abroad — with a flying puppy in a cape at the top. The adoption listing now points adopters from abroad to it. It starts with standard text in English and Thai; admins can rewrite it under Settings → Website, where it is already filled in to edit.",
      "New on the website: a Become a Shelter Friend page for local businesses, saying what a Shelter Friend is, how a business can help, what it gets in return and that its contact details only show with its agreement. The home page's Become a Shelter Friend button and Your business here? tile now open it instead of jumping to the footer, and it is under Get involved in the menu. Its email and LINE buttons start the message for them. It starts with standard text in English and Thai, which admins can rewrite under Settings → Website.",
    ],
  },
  {
    version: "0.7.0",
    date: "2026-09-27",
    title:
      "Adoption updates, recurring jobs, and recording deliveries",
    major: true,
    notes: [
      "New: adoption updates. When an adopter sends news about an animal — on LINE, Facebook, by email or on a visit — add it from the Adoption updates card on the animal's page: the date, who sent it (the adopter is filled in for you), how it came in, what they said, and their photos. Those photos always say who sent them, when and how, on the Photos page too, where you can now show just the shelter's photos or just the adopters'. An animal returned to the shelter keeps the updates from their time away.",
      "Settings → Security now says what went wrong when an action on a login fails, instead of showing an error code. Deleting someone who has records in the system is refused with a note to archive them instead.",
      "New: recurring jobs. Managers set up the routine that comes round every week or month — the Monday stocktake, ordering medication after it, the monthly worming — under Management → Recurring jobs, with who does it and a preview of the next dates. Each date then appears on that person's My tasks with Done and Skip buttons, stays there as overdue (with how many days late) until someone marks it, and can link straight to the screen it's done on. When someone is off, their dates can be handed to someone else for just those days; when someone leaves, their jobs can be moved in one go. The page also keeps the record of who did each one and when.",
      "New: record deliveries. Staff and managers can record each medication or food as it arrives — quantity, supplier, cost and a note — from Record a delivery on the Stocktake page or Management → Medications / Diets. Management → Stock between counts now uses them to show what was actually used between two stocktakes, instead of only how the count changed. It is only as good as the delivery records: a delivery nobody recorded makes usage look lower than it was, and the page says so.",
      "Management → Stock between counts: a Difference column shows how far each item's use was from the plan, also as a percentage, and Download CSV saves the table for a spreadsheet. Small items no longer stand out over a miscount — a row is only marked when the gap is bigger than two counts of that item could be off by. On Deliveries, a delivery on a stocktake day now says whether it came before or after that day's count.",
      "The Pet of the week card on the home page now shows the animal's hook line — the one-line introduction written on Edit resident, in Thai too once its translation is approved. An animal without one still shows the start of their bio, as before.",
    ],
  },
  {
    version: "0.6.1",
    date: "2026-09-26",
    title:
      "More ways to get in touch, a new look for each resident, and System status",
    major: false,
    notes: [
      "The website can now show Facebook Messenger, WhatsApp and X (Twitter) as well as Facebook, Instagram and LINE. An admin adds them under Labels and contact details on the Website page; Messenger and WhatsApp then appear under Contact us in the footer and as chat buttons in the phone menu, and Facebook, Instagram and X appear under Follow us in both. Anything left blank doesn't show.",
      "A photo or document that is empty, damaged or not really the kind of file its name says is now refused when you upload it, with a message saying so, instead of being saved and showing as a broken picture. And when you replace or remove the website's hero photo, a gallery photo or a Shelter Friend logo, the old file now goes to the shelter's Google Drive trash for 30 days instead of being deleted, so it can be put back.",
      "While a page is loading, the website now shows a puppy typing on a laptop instead of a blank screen, and the staff app shows a small version beside “Loading…”. It only appears when a page takes more than a moment, and it stays still if your device is set to reduce motion. It also appears on the website photo and Shelter Friend logo upload buttons when an upload is slow.",
      "Each resident's page on the website has the new look: a large photo, their name with a one-line hook, quick facts, who they get along with, their story and ideal home, how to meet them, and a bar along the bottom with Ask on LINE and Book a visit. Edit resident has two new boxes under Adoption for the hook line and the ideal home; until they are filled in, the page leaves them out.",
      "New for managers: Management → Stock between counts. It sets how much each medication and food count went down or up between two stocktakes beside what the prescriptions and diets planned for the same dates, and marks the big gaps. It can't show what was actually used, because deliveries aren't recorded yet: a count that went up means stock arrived, and a smaller fall than planned may be a delivery nobody logged. Pick any two stocktakes to compare, or leave it on each item's last two counts.",
      "New for admins: Settings → System status. A green, amber or red tile each for the database, photo storage, database updates, the running release, release mail, the weekly backup and the Pi, each saying when it was checked and, when something is wrong, why. Below them, how much the app was used over the last 7, 30 or 90 days: people signing in, records added, uploads, assistant requests and website visitors. The privacy page now also says that Cloudflare gives the shelter daily visit totals — numbers only, never who visited.",
      "The website feels a little more alive: headings, text and cards now rise gently into place with a slight spring as you scroll down to them, and cards and buttons lift a touch when you point at or press them. Each part moves only once, nothing on the page jumps around, and nothing moves at all if your device is set to reduce motion. The staff app is unchanged.",
    ],
  },
  {
    version: "0.6.0",
    date: "2026-09-26",
    title:
      "A new public website, My tasks as your home page, and Stocktake",
    major: true,
    notes: [
      "The public website has a new look — cream pages, warmer type and a new menu: Adopt, Get involved (Foster, Volunteer, Sponsor a resident, Shelter Friends), Our work, and About & contact, with the language switch and Donate beside it. On a phone the menu fills the screen and ends with LINE and Call buttons. The footer now has four columns, with Staff login at the very bottom.",
      "The website's home page is redesigned to match: a new welcome with Meet the animals and Give monthly, the shelter's live numbers on a green band, a thank-you band for Shelter Friends with room for the next business, four ways to help, and the Pet of the week beside Our story. The home page now shows the first three gallery photos, and recent Our work stories are reached from the link under Our story.",
      "When photo storage is not connected, uploads now say so in plain words (“Photo storage is not connected — tell an admin”) instead of Google's error text, and Settings shows whether photo storage is connected, so an admin sees it before anyone's upload fails.",
      "A Shelter Friend logo's upload message now appears next to the logo instead of below the Save button.",
      "A new Public viewer account type, for testing the website as a visitor while the testing sites are closed: it signs in, sees every public page, and never opens the app. Admins give it under Settings → Security.",
      "Archived accounts, and accounts that were never given a role, can no longer sign in with a password — they are turned away as Google sign-in already turned them away.",
      "A new resident now always gets a starting diet: intake picks the standard diet for you, and you change it only if they need something else. Enclosure cards show how many residents there are on a special diet (tap to see who), the enclosure page shows each one's diet under their photo, and Management → Diets marks which diet is the standard and lets management choose a different one.",
      "New: My tasks, at the top of the menu, lists the maintenance jobs assigned to you that aren't finished — overdue, due today, coming up and undated — with who else is on each job and buttons to change its status there and then. The number beside it in the menu is how many are due today or overdue. It is now the app's home page: signing in, or tapping Open the app on the public website, takes you there instead of the Residents list.",
      "New: Stocktake, in the menu for staff, volunteers and management. Count every medication and diet on one sheet — built for a phone, so you can walk the shelves and press Enter to move down the list — then check a summary of what changed (big differences are highlighted) and save it all at once. Leave a row blank if you didn't count it and it stays as it was; tap Same as last time to confirm an unchanged figure.",
    ],
  },
  {
    version: "0.5.0",
    date: "2026-09-25",
    title:
      "The testing sites ask you to sign in, stock on hand, and bigger photo uploads",
    major: true,
    notes: [
      "Four topics in the user manual showed a broken picture — adding a diet, Management → Diets, Management → Cashflow and Settings → Blood test types. Each now shows its screenshot.",
      "Uploading a photo or logo larger than 1 MB — a Shelter Friend logo, or the Website page's hero and gallery photos — failed with a “Minified React error” code. Files up to 15 MB now upload, a larger file is refused straight away with a message saying so, and if the server ever can't process an upload you are told in words, with the suggestion to try a smaller image.",
      "The testing sites (lannacare.org and test.lannacare.org) are closed to the public until go-live. Visitors see a Staff testing site page with a Sign in button; once you sign in, everything — public pages included — works as before. Scanning a resident card or enclosure QR code asks you to sign in first, then opens what you scanned.",
      "Management → Medications and → Diets now keep track of what's in the cupboard. Tap Count after a stocktake to record how much is left; the table shows how long ago it was counted and roughly how many days it will last at the next 30 days' rate. Give an item its supplier's lead time and it is flagged Reorder when stock gets that low.",
      "A Shelter Friend profile that has been saved but not published now says so: its badge reads “Draft — not on the website”, the card reminds you that saving keeps it a draft until you tap Publish, and signed-in staff looking at the Shelter Friends page see a note when drafts are waiting.",
      "The Residents list has the same On-site / Off-site choice and zone chips as the Enclosures page, on phones too. Pick one or more zones, or none to see the whole place. Residents waiting for an enclosure count as on site; residents in hospital or with a foster carer count as off site. The Location column now shows On-site or Off-site to match.",
    ],
  },
  {
    version: "0.4.0",
    date: "2026-09-25",
    title:
      "Social links on the website, on-site and off-site enclosures, and one way into Assistant",
    major: true,
    notes: [
      "The public website can link to the shelter's Facebook page and Instagram. An admin pastes the links under Settings → Website, and each appears as a small icon in the footer of every public page — Facebook also at the top of the page on a computer. Until a link is added, nothing shows.",
      "Shelter Friends: \"Remove profile\" is now \"Remove Shelter Friend status\", and it has moved out of Edit profile onto the card, next to Unpublish. A short line under the buttons says which is which: Unpublish hides the card for now, and Remove Shelter Friend status means the business is no longer a Friend. Removing never deletes the contact, and the confirmation now says that first.",
      "A link to a topic in the user manual now opens on that topic. Before, the pictures above it could load after the page had jumped there and push the topic off the screen — most often on an iPhone or iPad.",
      "Enclosures: choose Everywhere, On-site or Off-site above the zone chips to see just the enclosures at the shelter or just those away from it, and the zone chips narrow to match. You can now pick more than one zone — tap a chip to add it, tap again to take it off. Hospital, Unassigned and Fostered show only under Everywhere.",
      "Assistant is no longer in the menu on the left — it was the same as the Assistant button at the top of every screen. Press that button to open it over the page you are on. For the full-page version, press Open full page just under the title in the panel that slides in.",
    ],
  },
  {
    version: "0.3.0",
    date: "2026-09-24",
    title: "Shelter Friends, public kennel QR codes, and phone-friendly setup pages",
    major: true,
    notes: [
      "On a phone, the setup pages made for a computer — Zones, Enclosures, Immunization Types, and Management's Contacts, Vets, Medications and Diets — now say \"Best on a larger screen\" instead of opening as a table you have to scroll sideways, and their tiles are marked Larger screen. Tap Show anyway if it can't wait.",
      "Shelter Friends: thank the local businesses that help the shelter on the public website. Open a supplier under Contacts and tap Make a Shelter Friend, write what they do for the shelter and any offer for supporters, add their logo, website and Facebook page, tick only the contact details they agreed to show, and Publish. Their card appears on a new Shelter Friends page — linked from the website's menu, with a thank-you strip of logos on the home page and a mention on Donate — and Management → Shelter Friends sets the order. Nothing shows on the website until you publish, and archiving the contact takes their card down.",
      "Visitors who scan the QR code on a kennel now see who lives there instead of a sign-in page: the enclosure's name and zone, and a card for each resident that opens their public card. Nothing about capacity, notes or repairs is shown, and Hospital, Fostered and the other status buckets have no public page. Signed in, the code still opens the enclosure page as before.",
      "Frequency options — the \"how often\" choices on a prescription, like Twice daily or Weekly — have moved off Management → Medications to their own page, Settings → Frequencies, beside the other lists the app picks from. Only an admin can rename, merge or delete one there. Staff and vets can still add a new one while writing a prescription, as before.",
    ],
  },
  {
    version: "0.2.2",
    date: "2026-09-24",
    title: "The manual's Contents list stays put",
    major: false,
    notes: [
      "In the user manual on a computer, the Contents list beside the text now stays in place with its own scroll bar, so you can reach any topic without scrolling back to the top of the page. Opening a link to a particular topic highlights it in the list and scrolls the list to show it.",
    ],
  },
  {
    version: "0.2.1",
    date: "2026-09-24",
    title: "Archiving contacts, and a tidier release list",
    major: false,
    notes: [
      "Contacts can now be archived instead of deleted. Archive a carer, volunteer or supplier the shelter no longer works with, from Management → Contacts or their own page, and add a reason if you like. They leave the contact lists and the carer picker but keep their history: a resident's housing history still names them, with an Archived badge. Show archived lists them again, a search still finds them, and Restore brings them back. A resident can't be placed with an archived carer until they're restored.",
      "The Enclosures page has a new Has open maintenance tick that shows only the enclosures with a repair job still outstanding. It works with the zone buttons and the search, and a filtered page can be bookmarked. Vets don't see it, because maintenance isn't part of their access.",
      "Release notes now show each release as a single line — its number, title and date — so older releases are no longer buried under the newer ones. Click a release to see what changed; the newest opens by itself.",
    ],
  },
  {
    version: "0.2.0",
    date: "2026-09-24",
    title: "Cashflow CSV, clearer PDFs, capacity warnings and doctor names",
    major: true,
    notes: [
      "On the Cashflow page, the \"Not priced yet\" card now takes you to the prices that are missing: straight to the right page when they are all in one category, or to the row that links each category when they are spread out.",
      "The Cashflow table can be downloaded as a CSV file for the monthly report.",
      "The summary PDF kept for a resident who has died is easier to read: the name no longer prints on top of the line beneath it, and every page now has a footer with the resident's name and ID, the date the PDF was made, and the page number.",
      "That PDF now shows the resident's profile photo much more reliably. Photos taken on iPhones, and large photos, used to be left out without any warning.",
      "In that PDF, a long name followed by a Thai name no longer gets a stray hyphen where it wraps onto a second line.",
      "Registering a new resident now warns you when the enclosure you've chosen is nearly full or full, just like moving a resident does. The enclosure list shows how many residents each one holds, and Register asks you to confirm before putting one more into a full enclosure — you can still go ahead.",
      "A vet visit can now record which doctor saw the resident. It is optional: fill it in when booking the visit, or later with Edit on the resident's Vet Appointments tab. The name shows on that tab and on the vet's page.",
    ],
  },
  {
    version: "0.1.0",
    date: "2026-09-24",
    title: "Dates, navigation and the cashflow forecast",
    major: true,
    notes: [
      "Dates now follow Thailand's clock. Anything dated \"today\" between midnight and 7am used to record the day before, and an animal taken in overnight could not be dated today at all.",
      "The menu has been reworked: links are grouped with icons, and the Admin section is now called Settings.",
      "New Cashflow page under Management: what the shelter is about to spend on food, medication, immunizations and vet visits, in one place. Anything nobody has priced yet shows as a gap rather than as zero.",
    ],
  },
  {
    version: "0.0.1",
    date: "2026-09-23",
    title: "Current Baseline Build",
    major: false,
    notes: [
      "The starting point of this register: everything the system does as of 23 September 2026.",
      "From here on, every release lists what changed for you, newest at the top.",
    ],
  },
];

export const latestRelease: Release = releases[0];

/** -1, 0 or 1, comparing "a.b.c" version strings numerically. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return Math.sign(d);
  }
  return 0;
}

/**
 * The major releases a deploy brings to a site that was running `since`
 * (null when the site didn't say — then only the newest release counts,
 * so a first deploy can't mail the whole history).
 */
export function majorReleasesSince(since: string | null): Release[] {
  const newer = since
    ? releases.filter((r) => compareVersions(r.version, since) > 0)
    : releases.slice(0, 1);
  return newer.filter((r) => r.major);
}
