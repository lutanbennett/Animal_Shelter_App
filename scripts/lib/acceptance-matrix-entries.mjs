// The words of the acceptance matrix: one entry per manual topic, one boundary
// per "must not" line of docs/role-walkthrough.md. scripts/acceptance-matrix.mjs
// reads the manual for WHICH activities exist and WHICH roles do them, and reads
// this file for what a shelter worker is told to do and what they should see.
//
// It is the half that cannot be generated, and it is meant to be edited: when a
// PR adds a manual topic, the generator stops until the topic has an entry here.
// Write for the person holding the phone — plain activity names, one line each,
// no file paths, no jargon. The Director reads this.
//
// ── An activity ─────────────────────────────────────────────────────────────
//   activity   what the row is called, as a shelter worker would say it
//   device     "phone" | "desktop" | "both" — where it is really done. Field work
//              is phone; setup and reporting are desktop; "both" where the
//              2026-09-24 admin-on-mobile decision calls a page nice-to-have or
//              where the work is genuinely done either way
//   do         the one-line instruction
//   expect     what the tester should see, in plain words
//   needs      (optional) the catalogue activity the row exercises, e.g. "placement.move", with
//              ":read" for a read level ("resident.record:read"). The does / must-not cells then
//              come from who holds it by default, and the generator fails if the roles above it
//              (this entry's or the manual topic's) say something else. The residents area
//              names its rows this way; the other areas follow as their sweeps land.
//   roles      (optional) narrows the manual's roles, where the topic mixes
//              activities — e.g. everyone may read the maintenance board, only
//              management and up may change a job's status
//   who        (optional) explicit list of roles that do it, instead of the
//              manual's — for the public site and for signing in
//   audience   (optional) "five" (default: the manual's roles; the name is older than
//              Staff's retirement, which left four), "signedin" (those
//              plus public viewer), "all" (every column, signed out included)
//   na         (optional) roles for which the row simply does not apply, rather
//              than "must not": e.g. a doctor has no My tasks
//   naRest     (optional) every role not in `does` is n/a, not "must not"
//   notes      (optional) { role: "what is different for that role" }, appended
//              to the expected result in that role's sheet
//
// A role outside the activity's roles is "must not" unless `na`/`naRest` says
// otherwise: the app both hides the button and refuses the request, and the
// tester tries both.

const MENU = {
  doctor: "The menu shows only Appointments and Residents, then User manual and Release notes. No Operations.",
  volunteer: "The menu is Home, Residents and Operations, then User manual and Release notes. Operations has one tile, Enclosures: no Stocktake, no Maintenance, Projects, Contacts or Clinics. No Assistant button, no Management and no Settings.",
  management: "The menu has Operations and Management, but no Settings and no Security. Website is a tile on Management.",
  admin: "The menu has Operations and Management, with Settings and then Security at the bottom.",
};

export const ENTRIES = {
  // ── Getting started ──────────────────────────────────────────────────────
  "sign-in": [
    {
      activity: "Sign in and sign out",
      device: "both",
      audience: "all",
      do: "Open the app's address, tap Staff login, sign in with your own email and password, then sign out.",
      expect: "You land on your home page — Appointments for a doctor, a screen of big job tiles for most other roles — and Sign out lands you on the sign-in page.",
      notes: { management: "On a phone your home has four tiles: Recurring jobs, Intake, Residents and My tasks. Every other page is in the menu. If a tile is missing, the role no longer holds what it needs; it should never be a tile that refuses.", public_viewer: "You land on the public home page; there is no app menu.", visitor: "Signing in is how a visitor becomes one of the roles; test it with any account." },
    },
    {
      activity: "Choose a new password after forgetting the old one",
      device: "phone",
      audience: "all",
      do: "On the sign-in page tap Forgot password?, enter your email and follow the link in the message.",
      expect: "You can choose a new password and sign in with it.",
    },
    {
      activity: "Change your password",
      device: "both",
      audience: "signedin",
      do: "Tap your name at the top, choose Your name and password, change it, sign out and sign in again with the new one.",
      expect: "The new password works and the old one does not.",
    },
    {
      activity: "Ask for access with a Google account",
      device: "phone",
      who: ["visitor"],
      naRest: true,
      do: "On the sign-in page tap Request access, then Continue with Google and choose a Google account that has no access yet.",
      expect: "You are told your request has been noted, and nothing else in the app opens.",
    },
  ],
  "confirm-and-offline": [
    {
      activity: "Be asked before something that cannot be taken back",
      device: "both",
      do: "Start an action that cannot be undone (for example removing a record, or deleting a job), then cancel at the question.",
      expect: "The app asks first, and cancelling changes nothing.",
    },
    {
      activity: "See the offline warning",
      device: "phone",
      do: "Turn the phone's internet off while a page is open.",
      expect: "A red bar says \"You're offline, changes will not save\", and goes away when the internet is back.",
    },
  ],
  language: [
    {
      activity: "Switch between English and Thai",
      device: "both",
      audience: "all",
      do: "Tap EN / ไทย in the header, open three different pages — one with a form — then switch back.",
      expect: "Every label, button and message changes language; nothing is left in the other language and no Thai text is cut off or overlaps.",
    },
  ],
  "entering-dates": [
    {
      activity: "Type a date day first",
      device: "both",
      audience: "all",
      do: "Open Record death (or any form with a date), clear the date box and type 13092026 using the number pad.",
      expect: "The box reads 13/09/2026 with the slashes added for you, and after saving the page shows 13 Sep 2026. A date such as 31/04/2026 is refused with a message.",
    },
  ],
  colours: [
    {
      activity: "Choose the app's colours",
      device: "both",
      audience: "all",
      do: "Tap your name at the top right, pick Light under Colours, open two other pages, then sign in on a second device.",
      expect: "The screen turns light at once and stays light on every page and on the second device; all text is easy to read. Pick Dark to go back.",
    },
  ],
  "subject-pages": [
    {
      activity: "Find a page by its subject",
      device: "both",
      audience: "signedin",
      do: "In the left-hand menu open a subject heading, then choose Open the page for this subject.",
      expect: "A page of tiles for that subject, each with a sentence on what it is for. Residents has a Medical tile and The shelter has a Set up tile. Only pages your cards open are shown.",
    },
  ],
  "home-screen-icons": [
    {
      activity: "Put a card on your phone's home screen",
      device: "phone",
      audience: "signedin",
      do: "Tap your name at the top right, then Home screen icons. Tap Save 1024 px under Residents, then make an iPhone Shortcut that opens the page address shown there and use the saved picture as its icon.",
      expect: "Each page you can open has an icon drawn like its card, with its address beside it. The saved picture matches the card, and the shortcut opens that page. Pages you cannot open are not listed.",
    },
  ],
  "print-manual": [
    {
      activity: "Print the manual as a PDF",
      device: "both",
      do: "Open the User manual and tap Print this as a PDF.",
      expect: "A PDF opens holding the topics for your role, and it can be saved or printed.",
    },
  ],
  "add-a-file": [
    {
      activity: "Add a bill with the Add a file button",
      device: "phone",
      do: "Tap the round Add a file button, choose a photo of a bill, pick the kind of bill and tap Add file.",
      expect: "The sheet says it was added to the Bills inbox and links to it. A login whose cards let it file nothing sees no button at all.",
      audience: "signedin",
      naRest: true,
    },
    {
      activity: "Add a photo of a resident with the Add a file button",
      device: "phone",
      do: "Open a resident, tap Add a file, choose a photo, pick A photo of this resident, choose the folder and date and tap Add file.",
      expect: "The sheet says the photo was added, and it shows in that resident's photos.",
      audience: "signedin",
      naRest: true,
    },
  ],
  "home-screen": [
    {
      activity: "Start from the home screen",
      device: "both",
      do: "Look at the home screen and the header, then read the Your home screen and the header topic in the manual.",
      expect: "The home screen has a tile for each card held, and the User manual last. A login with no menu also finds Release notes as a tile. The header shows the logo, email, Assistant, language switch and Sign out.",
    },
  ],
  navigation: [
    {
      activity: "Find your way around with the menu",
      device: "both",
      do: "If the login has a menu, open it (the ☰ button on a phone) and read it item by item. A login with no menu does not see this topic in the manual.",
      expect: "A login with a menu sees only the pages its cards open, with User manual and Release notes last, under a dividing line.",
      notes: MENU,
    },
  ],
  "shelter-operations": [
    {
      activity: "Open Operations and its tiles",
      device: "phone",
      do: "Open the menu (the ☰ button), tap Operations, then tap each tile and come back.",
      expect: "Only the tiles for pages your role can open are shown, each opens its page, and Operations stays lit in the menu while you are on one. A role that opens none of them has no Operations in its menu. The page does not slide sideways at 375 px.",
      notes: MENU,
    },
  ],
  "residents-list-who-and-where": [
    {
      activity: "Find a resident by name or ID",
      device: "both",
      do: "Open Residents and search by name or an ID such as R-0042, then try a zone chip.",
      expect: "The list narrows each time and shows only name, ID, enclosure, zone and status. There is no microchip search, no ticking residents, no New resident and no pencil.",
    },
  ],
  "hub-who-and-where": [
    {
      activity: "Open a resident's page and see who and where",
      device: "both",
      do: "Open a resident from the list.",
      expect: "The page shows photo, name, ID, species, sex, status, enclosure and zone, with a link to the enclosure. There are no medical cards, no housing buttons and no pencil.",
    },
  ],
  "reels-add": [
    {
      activity: "Add a reel and record where it was posted",
      device: "phone",
      do: "Tap Reels on the home screen, tap Add a reel, choose a video, type a description with a # and an animal's name, check the date and tap Save reel. Then open the reel and tap Record where it was posted.",
      expect: "The reel opens with its description and the animal tagged, and the post is listed with its date. Archive is offered only to a login that holds the full Reels library card.",
    },
  ],
  "sign-in-buttons": [
    {
      activity: "Choose which sign-in buttons the login page shows",
      device: "both",
      do: "Open Settings, tap Sign-in buttons, untick a button you did not sign in with and tap Save, then sign out.",
      expect: "Saved shows, and the login page no longer shows that button.",
    },
    {
      activity: "Try to hide every button, or your own",
      device: "both",
      do: "On Settings, Sign-in buttons, untick every box and tap Save; then untick only the button you signed in with and tap Save.",
      expect: "Each save is refused with a sentence saying why, and the login page is unchanged.",
    },
  ],
  "diet-settings": [
    {
      activity: "Add a diet and its ingredients",
      device: "desktop",
      do: "Open Settings, tap Diets, tap Add a diet, name it and add an ingredient.",
      expect: "The diet has its own page listing the ingredient and the amount a dog or cat gets in a day.",
    },
  ],
  "bill-sites": [
    {
      activity: "Add a place, an account and a kind of bill",
      device: "both",
      do: "Open Bills settings and add a place, then an account at a supplier tied to it, then a kind of bill.",
      expect: "Each appears in its list and is offered when a new bill is filed. Archiving one hides it from new bills but keeps bills already filed.",
    },
  ],
  "translations-product-site": [
    {
      activity: "Approve the Thai of a product site line",
      device: "desktop",
      do: "Open Translations, find the Product site section, read the Thai under a line, correct it if needed and tap Approve.",
      expect: "The line shows Approved with your Thai. The product site shows that Thai to Thai readers; before, they saw the English.",
    },
  ],
  "translations-propose": [
    {
      activity: "Propose Thai for a short name",
      device: "desktop",
      do: "Open Translations, type the Thai for a name that is missing it and tap Propose.",
      expect: "The button reads Proposed. The Thai is not shown anywhere in the app or on the website until someone approves it.",
    },
  ],
  "translations-view": [
    {
      activity: "Read the translations",
      device: "desktop",
      do: "Open Translations and tap a section's name in the box at the top.",
      expect: "The page lists what is missing, out of date and waiting. There is no Save or Propose button.",
    },
  ],
  "translations-interpreter-login": [
    {
      activity: "Set up an interpreter login",
      device: "desktop",
      do: "In Settings → Who does what, make a role that holds only one translation card, then give a test person that role.",
      expect: "That person sees Home and Management, Management shows only Translations, and Contacts and Who does what say they have no access.",
    },
  ],
  "website-gallery": [
    {
      activity: "Add, reorder and remove a gallery photo",
      device: "desktop",
      do: "Open Management, then Website, then the Gallery tab. Add a photo with a description, move it earlier, then remove it.",
      expect: "The photo needs a description before it will save, the order changes, and Remove asks first.",
    },
  ],
  "website-propose": [
    {
      activity: "Draft a change to the website settings",
      device: "desktop",
      do: "Open Management, then Website, change a setting and save.",
      expect: "It says it was saved as a draft and will appear once someone approves it. The live site does not change.",
    },
  ],
  "approve-text": [
    {
      activity: "Approve or keep private a piece of public text",
      device: "both",
      do: "Open Public text to approve and tap Approve on one piece and Keep private on another.",
      expect: "Each says what happened and leaves the list. The website shows only the approved one.",
    },
  ],
  "foundation-papers": [
    {
      activity: "File and open one of the foundation's papers",
      device: "desktop",
      do: "Open Foundation papers, choose a kind of paper, give it a title, choose a made-up PDF and tap File it. For a bank statement also choose the month. Then tap Open on it.",
      expect: "It says Filed and the paper is listed, newest first. Open shows it. Before anything is filed the page says nothing has been filed yet. Board members' ID copies are not here.",
    },
    {
      activity: "Remove a paper filed by mistake",
      device: "desktop",
      do: "Tap Remove on a made-up paper and agree when asked.",
      expect: "The paper leaves the list and cannot be got back. Someone without the card sees no Remove and no page.",
    },
  ],
  "foundation-id-copies": [
    {
      activity: "File and open a copy of a board member's ID",
      device: "desktop",
      do: "Open Board ID copies, give the copy a title, choose a made-up file and tap File it. Then tap Open on it.",
      expect: "It says Filed and the copy is listed. Someone holding only Foundation papers cannot see this page or the copy.",
    },
  ],
  "release-notes": [
    {
      activity: "Read the release notes",
      device: "both",
      do: "Open Release notes and open the newest release.",
      expect: "It shows the current version and the changes that affect your role, in plain words.",
    },
  ],
  assistant: [
    {
      activity: "Ask the assistant a question",
      needs: "assistant.ask",
      device: "both",
      do: "Tap Assistant in the header and ask \"Where is <a resident's name>?\"",
      expect: "It answers straight away with no card to confirm, and the screen behind it stays where it was.",
    },
    {
      activity: "Record something with the assistant",
      needs: "assistant.record",
      device: "both",
      roles: ["admin", "management"],
      do: "Ask the assistant to record a weight for a resident, check the card, and press Confirm.",
      expect: "The weight really appears on that resident's Weight page. Cancel writes nothing.",
    },
  ],
  roles: [
    {
      activity: "Read what your role can and cannot do",
      device: "both",
      do: "Open the User manual and read \"Roles — who can do what\".",
      expect: "The manual opens on your own role's view, and topics your role cannot do carry the right role labels.",
    },
  ],

  // ── Doctors ───────────────────────────────────────────────────────────────
  "appointments-vet": [
    {
      activity: "See your clinic's appointments",
      device: "both",
      do: "Open Appointments (the first item in a doctor's menu).",
      expect: "Visits are in three groups — To write up, Upcoming, Recently done — each with a count, and only this clinic's visits show. A clinic with none reads as empty, not broken.",
    },
  ],

  // ── My tasks ─────────────────────────────────────────────────────────────
  "my-tasks-page": [
    {
      activity: "See the maintenance jobs assigned to you",
      needs: "maintenance.jobs:read",
      device: "phone",
      na: ["doctor"],
      do: "Open My tasks and look at the list.",
      expect: "Jobs assigned to you are listed by due date with their place, and the number beside My tasks in the menu counts those due today or overdue.",
      notes: { doctor: "A doctor has no My tasks: typing its address sends the doctor to Appointments." },
    },
    {
      activity: "Change a maintenance job's status from My tasks",
      needs: "maintenance.jobs",
      device: "phone",
      roles: ["admin", "management"],
      na: ["doctor"],
      do: "Tap In progress, then Completed on one of your jobs, then tap Undo.",
      expect: "The status changes each time, and the completed job comes back with Undo.",
    },
  ],
  "waiting-graph": [
    {
      activity: "See how much is waiting over the last month",
      device: "both",
      naRest: true,
      do: "Open Settings, then System status, and look under Waiting over time.",
      expect: "A small graph with how many are waiting now, an arrow with More waiting, Less waiting or No change, and a percentage over how many days. With fewer than two days it says Not enough days yet and shows no arrow.",
    },
  ],
  "my-access-requests": [
    {
      activity: "See the access-requests task on My tasks",
      device: "both",
      naRest: true,
      do: "While someone is waiting for a role, open My tasks.",
      expect: "A Review access requests task shows how many are waiting, and it disappears by itself once nobody is waiting.",
    },
  ],
  "asking-to-join-a-shelter": [
    {
      activity: "Ask to join another shelter",
      device: "both",
      naRest: true,
      do: "Signed in at one shelter, open the sign-in page of another shelter you work at and press Ask to join this shelter.",
      expect: "The page says your request is waiting, and nothing changes at your first shelter.",
    },
    {
      activity: "See a request to join counted",
      device: "both",
      naRest: true,
      do: "As an admin of the shelter that was asked, open System status and My tasks.",
      expect: "The waiting count includes the request, with how long the oldest has waited and never who; on Security, Deny removes the request without touching the person’s login.",
    },
  ],
  "home-covering-another-role": [
    {
      activity: "Switch between my job and the role I am covering",
      device: "phone",
      naRest: true,
      audience: "signedin",
      do: "While you hold a second role, open Home and tap the other role at the top.",
      expect: "Two buttons, My job first; the other role shows its own tiles and Covering until with the last day. The day after that date only your own job remains.",
    },
  ],
  "my-recurring-jobs": [
    {
      activity: "Mark a recurring job done or skipped",
      needs: "recurring.do_own",
      device: "phone",
      na: ["doctor"],
      do: "On My tasks tap Done on a recurring job due today, and Skip with a note on another.",
      expect: "Each leaves the list and the note is kept. A job that waits for another shows \"Waiting for …\" until that one is done.",
    },
  ],

  // ── Residents ────────────────────────────────────────────────────────────
  "residents-list": [
    {
      activity: "Find a resident",
      needs: "resident.record:read",
      device: "both",
      do: "Open Residents and search by name (English or Thai), by ID such as R-0042, then try a zone chip and the Off-site chip.",
      expect: "The list narrows each time and a name opens that resident's hub. Residents who have died are hidden, with a count.",
      notes: {
        doctor: "A doctor's list names the clinic at the top and shows only that clinic's residents; any other resident is absent.",
        volunteer: "A volunteer's list is name, ID, enclosure, zone and status only: no No microchip chip, no ticking residents, no New resident and no pencil; searching by another name finds nothing.",
      },
    },
  ],
  "name-card": [
    {
      activity: "Tap a resident's name card with your phone",
      device: "phone",
      do: "Hold the top of your phone to a resident's name card.",
      expect: "The resident's page opens. Admin, Management, Staff and a doctor whose clinic treats that resident see the full page; everyone else signed in sees the public card (photo, name, age, temperament) plus where the resident lives and a button for each job they can do. Nobody sees an error or a page with less than a visitor sees.",
    },
  ],
  microchip: [
    {
      activity: "Find a resident by their microchip number",
      device: "both",
      do: "On Residents, scan or type a 15-digit chip number in the Search box and press Enter.",
      expect: "The resident with that chip opens. A number nobody has says so.",
    },
    {
      activity: "Record or correct a microchip number",
      device: "both",
      do: "On a resident, tap Record chip (or Correct), type 15 digits and Save.",
      expect: "The number shows under the resident's name. Fewer than 15 digits, or a number another resident has, is refused.",
    },
  ],
  "correct-intake-date": [
    {
      activity: "Correct a resident's intake date",
      needs: "resident.correct_intake_date",
      device: "desktop",
      do: "In Settings tap Correct an intake date, find a test resident, pick an earlier date and tap Save the corrected date.",
      expect: "The page confirms the move, and the resident's intake date, first place, starting diet and intake weight all show the new date. A date after a later move, diet, weight or clinic visit is refused and names it.",
    },
  ],
  intake: [
    {
      activity: "Register a new resident (intake)",
      needs: "resident.register",
      device: "phone",
      do: "Tap New resident (intake) and go through the steps with an obviously made-up name, then tap Register resident.",
      expect: "You are taken to the new resident's hub, which shows the name, enclosure and intake date you entered.",
    },
  ],
  hub: [
    {
      activity: "Open a resident's hub and read its cards",
      needs: "resident.record:read",
      device: "both",
      do: "Open a resident and look at every card; on a phone, switch between Overview and Medical.",
      expect: "Photo, details, housing, adoption updates and the medical cards all load, and nothing says an error.",
      notes: {
        doctor: "The doctor sees the info, medical and placement parts, but no New resident, Edit, Move, Hospital, Foster, Adopt or Record a death controls.",
        volunteer: "A volunteer's page for a resident is smaller: photo, name, ID, species, sex, status, enclosure and zone, and a link to the enclosure. There are no cards, no tabs and no medical part.",
      },
    },
  ],
  "website-updates": [
    {
      activity: "Read news a visitor sent through the website and attach it to an animal",
      needs: "resident.adoption_news",
      device: "both",
      do: "Open Operations → Updates from the website, read a message, choose which animal it is about, and tap Attach to this animal.",
      expect:
        "The message leaves this screen and the news is on that animal’s hub under Adoption updates, reading “Sent through the website”. Ticking Put it on the website in the same press also puts the words you type on the animal’s public page, and that tick box is offered only to a login that may approve public text.",
    },
    {
      activity: "Set aside news that is not for the shelter",
      needs: "resident.adoption_news",
      device: "both",
      do: "On a message, tap Not news for us.",
      expect: "It leaves the screen and nothing is written to any animal’s record.",
    },
  ],
  "adoption-updates": [
    {
      activity: "Record news from an adopter, with a photo",
      needs: "resident.adoption_news",
      device: "both",
      do: "On an adopted resident tap Add update, fill in who sent it and how, choose a photo, and Save update.",
      expect: "The update shows with its date, how it came in, the note and the photo.",
    },
  ],
  edit: [
    {
      activity: "Edit a resident's details",
      needs: "resident.record",
      device: "phone",
      do: "Tap the pencil next to a resident's name, change the bio, and Save changes.",
      expect: "The hub and the resident's page show the change.",
    },
  ],

  // ── Housing ──────────────────────────────────────────────────────────────
  move: [
    {
      activity: "Move a resident to another enclosure",
      needs: "placement.move",
      device: "phone",
      do: "Tap Move enclosure, pick a zone and enclosure, and tap Move resident.",
      expect: "The hub shows the new enclosure and Placement history records the move. A nearly full enclosure asks you to confirm first.",
    },
  ],
  hospital: [
    {
      activity: "Send a resident to hospital",
      needs: "placement.hospital",
      device: "phone",
      do: "Tap Send to hospital, enter the date and reason, and confirm.",
      expect: "The housing card reads \"In hospital\" and Move enclosure is hidden.",
    },
    {
      activity: "Bring a resident back from hospital",
      needs: "placement.hospital",
      device: "phone",
      do: "Tap Return from hospital and choose the enclosure.",
      expect: "The resident is back in that enclosure and both steps show in Placement history.",
    },
  ],
  "foster-adopt": [
    {
      activity: "Record a foster placement",
      needs: "placement.rehome",
      device: "phone",
      do: "Tap Foster / adopt, choose Foster, pick a carer, and Record foster.",
      expect: "The housing card shows the carer and the placement is in the history.",
    },
    {
      activity: "Record an adoption",
      needs: "placement.rehome",
      device: "phone",
      do: "Tap Foster / adopt, choose Adopt, pick the adopter, and Record adoption.",
      expect: "The resident is shown as adopted and no longer appears on the public Adopt page.",
    },
    {
      activity: "Bring a fostered or adopted resident back to the shelter",
      needs: "placement.rehome",
      device: "phone",
      do: "Tap Return to shelter and choose the enclosure.",
      expect: "The resident is in that enclosure again, and the history shows it.",
    },
  ],
  deceased: [
    {
      activity: "Record a death",
      needs: "placement.death",
      device: "phone",
      do: "Tap Record death (the broken-heart button in the resident's details at the top), enter the date and cause, and confirm. Use a made-up resident.",
      expect: "The status becomes Deceased, the resident leaves the public pages, and only the bio and photos can still be changed.",
    },
  ],
  "undo-deceased": [
    {
      activity: "Withdraw a death recorded in error",
      needs: "placement.death_withdraw",
      device: "both",
      do: "On the deceased resident, tap Withdraw this death, give the reason, and confirm.",
      expect: "The resident is back where they were and reappears on the public Adopt page if they were listed.",
    },
  ],
  "placement-history": [
    {
      activity: "Read a resident's placement history",
      device: "both",
      do: "Tap the Housing & Status title on a resident's hub.",
      expect: "Every placement is listed newest first with its type, dates, carer and notes.",
    },
  ],

  // ── Medical ──────────────────────────────────────────────────────────────
  immunizations: [
    {
      activity: "Log immunizations for one or several residents",
      needs: "medical.immunizations",
      device: "both",
      do: "Open Log immunization, choose residents (or Add all in enclosure), tick the vaccines given, enter the date, and tap the button.",
      expect: "A table shows each resident, vaccine and next-due date, and the records appear on each resident's Immunizations page.",
    },
  ],
  "vet-visit-record": [
    {
      activity: "Open a clinic visit and read it",
      needs: "medical.visits",
      device: "both",
      do: "On a resident's Clinic visits list, tap anywhere on a visit's card.",
      expect: "The visit's page opens with its notes, bill photos, doctor's report and the records made at it. Edit and the log buttons show only if you may change visits and the resident is alive.",
      notes: { doctor: "A doctor sees only their own clinic's visits; another clinic's says so and shows nothing." },
    },
  ],
  "vet-visit-report": [
    {
      activity: "Add the doctor's written report to a visit",
      needs: "medical.visits",
      device: "both",
      do: "Open the visit, tap Add report, photograph each page or choose a PDF, and wait for it to save.",
      expect: "Each page shows as a picture or PDF card on the visit, and the resident's Clinic visits list says how many pages the visit has. It is not in the Bills inbox.",
    },
    {
      activity: "Remove a page of the report",
      needs: "medical.visits",
      device: "both",
      do: "Tap Remove under a report page and confirm.",
      expect: "The page disappears from the visit.",
    },
  ],
  "vet-visits": [
    {
      activity: "Book a clinic visit",
      needs: "visit.book",
      device: "both",
      do: "On a resident tap Book clinic visit, choose the clinic, date and reason, and save.",
      expect: "The visit is listed on the resident's Clinic visits page.",
      notes: { doctor: "A doctor is offered only their own clinic, and picks the doctor from the clinic's list." },
    },
    {
      activity: "Record how a visit went",
      needs: "medical.visits",
      device: "both",
      do: "Tap Edit on the visit, mark it Completed, add the doctor and the cost, and save.",
      expect: "The visit shows as Completed with the doctor's name.",
    },
  ],
  prescriptions: [
    {
      activity: "Add a prescription",
      needs: "medical.prescriptions",
      device: "phone",
      do: "Open Prescriptions on a resident, tap Add prescription, pick the medication, dose, frequency and start date, and save.",
      expect: "It appears under Current. Linking it to a visit in the future is refused.",
    },
    {
      activity: "Stop a prescription early",
      needs: "medical.prescriptions",
      device: "phone",
      do: "On a current prescription tap the End today button (the stop icon beside Edit).",
      expect: "It stays under Current for the rest of today with today as its end date. It moves to Expired, and drops out of the medication forecast, from tomorrow.",
    },
  ],
  diet: [
    {
      activity: "Record a resident's diet",
      needs: "medical.diet",
      device: "both",
      do: "Open Diet on a resident, tap Add diet, pick the diet and meals a day, and save. Then clear the end date on a phone.",
      expect: "The diet shows as Current; the end date can be emptied on a phone and stays empty.",
    },
  ],
  weight: [
    {
      activity: "Log a resident's weight",
      needs: "medical.weight",
      device: "phone",
      do: "Open Weight on a resident, tap Log weight, enter kg and the date, and save.",
      expect: "The new weight shows as Latest; the chart appears from the second reading. Weighing the same resident twice on one day corrects the first reading instead of adding a second.",
    },
  ],
  "record-weight": [
    {
      activity: "Weigh the animals the vet has just seen",
      device: "phone",
      do: "Open Record Weight and look at Weigh these first, then weigh one of them. Record Weight is a tile on the Head of Medical's Home; Admin and Management have no such tile, so add /medical/weight to the address.",
      expect:
        "Every animal the vet saw yesterday or today with no weight since is at the top, with its clinic and time, and drops off the list as soon as its weight is saved. Everyone else is below, by enclosure, with those away from the shelter in one group at the end.",
    },
  ],
  procedures: [
    {
      activity: "Log a procedure",
      needs: "medical.procedures",
      device: "both",
      do: "Open Procedures on a resident, tap Log procedure, pick the type and date, drop in a file, and save.",
      expect: "The procedure appears with its file.",
    },
  ],
  "blood-tests": [
    {
      activity: "Log a blood test with its report",
      needs: "medical.blood_tests",
      device: "both",
      do: "Open Blood Tests on a resident, tap Log blood test, pick the type, and attach a PDF report.",
      expect: "The test is listed and the PDF shows a file icon, not a broken picture.",
    },
  ],
  "archive-records": [
    {
      activity: "Remove a medical record entered by mistake, then bring it back",
      needs: "medical.archive",
      device: "both",
      do: "Tap Remove on a weight reading, then Show removed, then Restore.",
      expect: "The record leaves the list and charts when removed and returns when restored. Doctors are not offered Remove.",
    },
  ],

  // ── Photos ───────────────────────────────────────────────────────────────
  "resident-videos": [
    {
      activity: "Add a video to a resident",
      needs: "photos.resident_add",
      device: "phone",
      do: "Open Photos on a resident, choose a folder, and add a short MP4 or MOV video from the phone.",
      expect: "It shows Uploading, then Done, and the video appears in the gallery with a play button and its length. Tapping it plays it on the page.",
      notes: { doctor: "A doctor has no folder choice: videos go into Medical, and never to the website." },
    },
    {
      activity: "Try a video that is too big",
      needs: "photos.resident_add",
      device: "phone",
      do: "Try to add a video larger than 500 MB.",
      expect: "It is refused with a message saying the limit is 500 MB (about 5 minutes), and nothing is uploaded.",
    },
  ],
  "resident-photos": [
    {
      activity: "Add photos to a resident",
      needs: "photos.resident_add",
      device: "phone",
      do: "Open Photos on a resident, choose a folder, and add a photo from the phone.",
      expect: "The photo appears in the gallery under the folder you chose.",
      notes: { doctor: "A doctor has no folder choice: photos go into Medical, and never to the website." },
    },
  ],

  "posted-on-social": [
    { activity: "photos.resident_manage", device: "phone", do: "Open a resident's Photos, tap a photo, tap Mark as posted, choose Facebook, keep today's date, tap the green button", expect: "The photo shows a green Posted FB label; the Not posted yet count drops by one" },
    { activity: "photos.resident_manage", device: "phone", do: "Tap Select photos, tap three photos, tap Mark as posted, choose Instagram, tap the green button", expect: "All three photos show Posted IG; the Posted count rises by three" },
    { activity: "photos.resident_manage", device: "phone", do: "Open a posted photo and tap Undo next to the post", expect: "The post record disappears and the photo loses its Posted label" },
    { activity: "resident.record", device: "both", do: "As a login that can see photos but not manage them, open the same resident's Photos", expect: "The Posted labels show; there is no Select photos, Mark as posted or Undo" },
  ],
  "approve-photos": [
    {
      activity: "Choose the animal for a photo tagged to an enclosure",
      needs: "photos.approve",
      device: "phone",
      do: "On Photos to approve, find a card that says Taken in an enclosure, resident not chosen, tap the animal in it (or search for another), and tap Assign and approve.",
      expect: "The card leaves the list and the photo is on that animal's Photos tab, approved. Choosing two animals puts it on both, each with its own copy.",
    },
    {
      activity: "Assign a photo but keep it off the website",
      needs: "photos.approve",
      device: "phone",
      do: "On a photo tagged to an enclosure, choose an animal, tick Keep it off the website, and tap Assign, keep private.",
      expect: "The photo is on the animal's Photos tab marked Waiting for approval and is not on the public page.",
    },
    {
      activity: "Move a waiting photo to the right animal",
      needs: "photos.resident_manage",
      device: "phone",
      do: "On a waiting photo of a resident, tap Wrong animal?, then tap the right animal.",
      expect: "The photo leaves the first animal's Photos tab, appears on the second's, and still waits for approval.",
    },
    {
      activity: "Discard a photo tagged to an enclosure",
      needs: "photos.approve",
      device: "phone",
      do: "On a photo tagged to an enclosure, tap Discard and confirm.",
      expect: "The card leaves the list and the number waiting goes down by one.",
    },
    {
      activity: "Approve a photo that is waiting",
      needs: "photos.approve",
      device: "phone",
      do: "Open Photos to approve, look at the first photo, and tap Approve. It is a tile on Home for a role that holds the Approve photos card; Admin has no tile: on Home choose Public face, then Photos to approve.",
      expect: "The photo leaves the list, the number waiting goes down by one, and the photo no longer says Waiting for approval on the resident's Photos tab.",
    },
    {
      activity: "Approve several photos at once",
      needs: "photos.approve",
      device: "phone",
      do: "On Photos to approve, tick the box under two photos you have looked at, tap the Approve button at the bottom and confirm.",
      expect: "It asks first and names the residents, there is no button that ticks everything, and both photos leave the list.",
    },
    {
      activity: "Remove a photo that is waiting",
      needs: "photos.resident_manage",
      device: "phone",
      do: "On Photos to approve, tap Remove under a photo you do not want and confirm.",
      expect: "It asks first and says the file is deleted from Google Drive, then the photo leaves the list.",
    },
  ],

  "add-photos-unknown": [
    {
      activity: "Tag a photo to an enclosure when you do not know the animal",
      needs: "photos.shelter_add",
      device: "phone",
      do: "Tap Add Shelter Photos, take a photo, tap it, tap I don't know, tag the enclosure, tap a zone, then tap an enclosure.",
      expect: "The photo shows a tick and the enclosure's name, and reads Saved, waiting for approval. It does not appear on any resident's page.",
    },
  ],

  "add-photos-quick": [
    {
      activity: "Add photos, then say who is in each",
      needs: "photos.resident_add",
      device: "phone",
      do: "Open Add Shelter Photos (a tile on Home for a role that holds the card; Admin and Management have no such tile, so add /photos/add to the address), take or choose two photos, tap one, then tap the resident in it, and do the same for the other.",
      expect: "The count reads 2 of 2 tagged, each photo shows a tick, and each appears on its resident's Photos tab.",
      notes: { doctor: "A doctor has no folder choice: photos go into Medical, and never to the website." },
    },
  ],

  "meme-maker": [
    {
      activity: "Make a meme from a resident's photo with English and Thai words",
      needs: "social.library",
      device: "phone",
      do: "Open a resident's Photos tab, open a photo and tap Make a meme. Type English top text and Thai bottom text, choose a style and a crop, and tap Save to the library.",
      expect: "The preview updates as you type, long text wraps instead of running off the picture, and Thai tone marks and ำ show correctly. The meme opens in the library tagged with that resident, with the logo in a corner and Download working. The original photo is unchanged.",
    },
    {
      activity: "Check that a Medical photo cannot be made into a meme",
      needs: "social.library",
      device: "phone",
      do: "Open a resident's photo filed under Medical and look for Make a meme. Then open Make a meme from the library and choose that resident.",
      expect: "The Medical photo has no Make a meme button and is not in the maker's photo choices.",
    },
  ],
  "memes": [
    {
      activity: "Add a meme featuring two residents",
      needs: "social.library",
      device: "phone",
      do: "Tap Meme library on the home screen, then Add a meme. Choose an image from the phone, give it a title and a caption, choose two residents, add a tag, and tap Save meme.",
      expect: "The meme's own page opens with the picture, the caption and both residents' names. In the library it is first, marked Not shared yet, and it is on both residents' pages under Memes.",
    },
    {
      activity: "Record where a meme was shared",
      needs: "social.library",
      device: "phone",
      do: "On a meme's page tap Record a share, choose Facebook, paste a link to the post, and tap Record share. Do it again for Instagram without a link.",
      expect: "Both shares are listed with their dates, the Facebook one with Open the post. In the library the meme shows the Facebook and Instagram marks, and it no longer appears under the Not shared yet filter.",
    },
    {
      activity: "Download a meme to post it",
      needs: "social.library:read",
      device: "phone",
      do: "On a meme's page tap Download.",
      expect: "The phone saves the image file; nothing else changes.",
    },
    {
      activity: "Archive a meme",
      needs: "social.library",
      device: "phone",
      do: "On a meme's page tap Archive and confirm.",
      expect: "The meme leaves the library and the residents' pages. Its page still opens, says it is archived, and Bring back restores it.",
    },
  ],

  // ── Enclosures ───────────────────────────────────────────────────────────
  "facility-setup": [
    {
      activity: "Check the facility set-up page",
      needs: "facility.enclosures:read",
      device: "both",
      do: "Open Place and things, tap Facility set-up, and look at the figures and the zones.",
      expect: "Zones, enclosures and spaces free match the Enclosures page, and the QR codes button opens the codes.",
    },
  ],
  "kennel-tags": [
    {
      activity: "Download the enclosure QR codes",
      needs: "facility.enclosures:read",
      device: "desktop",
      do: "Open Enclosures, tap QR codes, then tap Download sheet and Download everything.",
      expect: "A picture file with every tag and a zip arrive. Scanning a printed tag opens that enclosure.",
    },
  ],
  "playing-cards": [
    {
      activity: "Print a sheet of resident playing cards",
      needs: "facility.signage_print:read",
      device: "desktop",
      do: "Open Enclosures, tap Playing cards, tick three animals, change one photo, tap Print the sheet and then Download the chip list.",
      expect: "The print preview shows the three cards, and the chip list names them in the same order with a link each.",
    },
  ],
  "enclosure-map": [
    {
      activity: "Find an enclosure on the map",
      needs: "facility.enclosures:read",
      device: "phone",
      do: "Open Enclosures, tap Map, tap a zone and Open this zone, pinch to zoom, tap an enclosure and then Open enclosure.",
      expect: "The plan zooms and moves, the enclosure shows its count, and Open enclosure goes to its page. Enclosures not drawn yet are listed under the plan. The page does not scroll sideways.",
    },
  ],
  "browse-enclosures": [
    {
      activity: "Browse enclosures and see how full they are",
      needs: "facility.enclosures:read",
      device: "phone",
      do: "Open Enclosures, tap a zone chip, and tick Has open maintenance.",
      expect: "The cards narrow each time and show residents against capacity. The page does not scroll sideways.",
      notes: { volunteer: "A volunteer has no Has open maintenance tick: they cannot read maintenance." },
    },
  ],
  "enclosure-hub": [
    {
      activity: "Open an enclosure and see who lives in it",
      needs: "facility.enclosures:read",
      device: "phone",
      do: "Tap an enclosure card.",
      expect: "Its notes, its residents and its open maintenance jobs show, and a resident opens that resident's hub.",
      notes: { volunteer: "A volunteer sees the residents who live there and opens each one's who-and-where page; there is no maintenance part." },
    },
  ],

  // ── Maintenance ──────────────────────────────────────────────────────────
  "log-maintenance": [
    {
      activity: "Log a maintenance job with photos",
      needs: "maintenance.jobs",
      device: "phone",
      do: "Tap Log maintenance and go through the steps: what is wrong (title, photo), where, who and when (assign it), then check the Review and Save job.",
      expect: "The job is on the board and on the assignee's My tasks.",
    },
  ],
  "maintenance-board": [
    {
      activity: "See the maintenance board",
      needs: "maintenance.jobs:read",
      device: "both",
      do: "Open Maintenance and switch Assigned to between Me and Everyone.",
      expect: "On a desktop the jobs show in columns by status; on a phone they show as a list under status tabs. Overdue or blocked jobs are coloured.",
    },
  ],
  "maintenance-board-edit": [
    {
      activity: "Change a job's status on the board",
      needs: "maintenance.jobs",
      device: "both",
      roles: ["admin", "management"],
      do: "On a phone, tap Move job on under a job, choose Move to In progress, and confirm; then do the same to reach Completed and to go back a column. On a desktop, drag the card to another column.",
      expect: "The confirmation says in words what will happen; the status changes and stays after a refresh.",
    },
    {
      activity: "Edit a job, record its cost, add before and after photos",
      needs: "maintenance.jobs",
      device: "both",
      roles: ["admin", "management"],
      do: "Open a job, tap Edit and type the actual cost (the Actual cost box is on the Edit form, not on a new job), save, then add an After photo.",
      expect: "The cost and photo show on the job. Once the job has bills, their total is used as the actual cost instead and the page says so; a typed cost is kept but not used.",
    },
  ],

  // ── Projects ─────────────────────────────────────────────────────────────
  "browse-projects": [
    {
      activity: "Add photos to a project folder",
      needs: "projects.photos",
      device: "phone",
      do: "Open Projects, tap a category and a folder, and tap Add photos.",
      expect: "The photos appear in the folder.",
    },
  ],
  "outreach-visits": [
    {
      activity: "Record an outreach visit on a phone",
      needs: "community.outings",
      device: "phone",
      do: "Operations → Outreach visits → Record a visit. Pick or add the temple or village, tick what you did, type how many dogs, Save visit.",
      expect: "The visit is at the top of the list with its place, dogs and what was done.",
    },
    {
      activity: "Correct or delete an outreach visit",
      needs: "community.outings",
      device: "both",
      do: "Tap Edit beside a visit, change the number of dogs and save; then Edit again and Delete this visit.",
      expect: "The list shows the new number, then the visit is gone.",
    },
    {
      activity: "Change who may write outreach notes",
      needs: "community.outings",
      device: "desktop",
      do: "As Admin, verify with your authenticator app, then Settings → Who does what: choose Volunteer and give the Outreach notes card, then take it away again. (Staff is not a role: it was retired.)",
      expect: "Saved. While Volunteer holds the card, a volunteer login has an Outreach notes tile and can record a visit; after it is taken away, it does not.",
    },
  ],
  "manage-projects": [
    {
      activity: "Create a project folder and write its story",
      needs: "projects.folders",
      device: "both",
      do: "Tap New folder, give it a name, then Edit details and write the story.",
      expect: "The folder and its story are saved.",
    },
    {
      activity: "Put a project on the public website",
      needs: "projects.publish",
      device: "both",
      do: "Turn on Show on website for the folder, then open the public Our work page.",
      expect: "The folder's title, story and photos show there; turning it off removes them.",
    },
  ],

  // ── Clinics and contacts─────────────────────────────────────────────────
  vets: [
    {
      activity: "Look up a clinic",
      needs: "clinics.list:read",
      device: "both",
      do: "Open Clinics and tap a clinic.",
      expect: "Visit counts and the clinic's doctors show.",
    },
  ],
  contacts: [
    {
      activity: "Look up a contact and reach them",
      needs: "contacts.browse",
      device: "phone",
      do: "Open Contacts, search for a carer, and tap Call or LINE.",
      expect: "The right app opens with that person's number or LINE ID.",
    },
  ],

  // ── Management ───────────────────────────────────────────────────────────
  dashboard: [
    {
      activity: "Read the dashboard",
      needs: "reports.dashboard",
      device: "both",
      do: "Open Management, then Dashboard.",
      expect: "The counts for right now, this month and the last twelve months show, and they match what you know about the shelter.",
    },
  ],
  "manage-contacts": [
    {
      activity: "Add, edit, archive and restore a contact",
      needs: "contacts.directory",
      device: "desktop",
      do: "Add a contact, change its phone number, archive it, then Show archived and Restore it.",
      expect: "An archived contact drops out of the pickers; a restored one returns.",
    },
  ],
  "medical-emails": [
    {
      activity: "File an emailed medical document",
      needs: "medical.triage",
      device: "both",
      do: "Email a PDF to the medical address, open Medical emails, choose what it is and which resident, and press File it.",
      expect: "It leaves the list and appears as that resident's blood test, procedure or visit report, or in the Bills inbox for a vet bill.",
    },
    {
      activity: "Set aside a medical email that should not be filed",
      needs: "medical.triage",
      device: "both",
      do: "Open a waiting document, open Set aside, give a reason and press Set aside.",
      expect: "It leaves the list and nothing is added to any resident.",
    },
  ],
  "animal-reports": [
    {
      activity: "Read the animal reports from the public",
      needs: "animal_report.manage",
      device: "desktop",
      do: "Open Management, then Animal reports.",
      expect: "Reports sent in through the website are listed newest first, with what it is about, the animal, where, and how to reach the person.",
    },
    {
      activity: "Mark an animal report In progress, Resolved or Dismissed",
      needs: "animal_report.manage",
      device: "desktop",
      do: "On a report, choose a status and press Save.",
      expect: "The page says Saved and the report shows the new status.",
    },
  ],
  "merch-shop": [
    {
      activity: "Add a product with sizes, stock and both postage prices",
      needs: "merch.manage",
      device: "desktop",
      do: "On the Catalogue tab, add a product, then add a size and colour with a stock count, and press Show.",
      expect: "The product appears in the list, hidden until you press Show; once shown it appears on the public Merchandise page.",
    },
    {
      activity: "Find an order and press Mark paid",
      needs: "merch.manage",
      device: "desktop",
      do: "On the Orders tab, search for an order number, open it, type the bank or Wise reference and press Mark paid.",
      expect: "The order says Paid, with the date and the reference. An unpaid order can instead be cancelled.",
    },
    {
      activity: "Follow a part with its tracking number",
      needs: "merch.manage",
      device: "desktop",
      do: "On a paid order, type the carrier and tracking number on a part and set it to Shipped.",
      expect: "The part shows Shipped and keeps the tracking number.",
    },
    {
      activity: "See what is waiting for a supplier and what was sent",
      needs: "merch.manage",
      device: "desktop",
      do: "Open the Supplier email tab.",
      expect: "Paid parts not yet sent are listed under their supplier, a supplier with no email address is flagged, and sent emails are listed with their text.",
    },
  ],
  "manage-suppliers": [
    {
      activity: "Add, edit, archive and restore a supplier",
      needs: "suppliers.directory",
      device: "desktop",
      do: "Add a supplier, change its phone number, archive it, then Show archived and Restore it.",
      expect: "An archived supplier drops out of the supplier picker on the delivery form; a restored one returns. There is no Delete.",
    },
  ],
  "shelter-friends": [
    {
      activity: "Add a Shelter Friend and publish it",
      needs: "friends.manage",
      device: "desktop",
      do: "Tap Add a Shelter Friend, go through the steps with a made-up business, and publish.",
      expect: "The business's card appears on the public Shelter Friends page showing only the details you ticked.",
    },
    {
      activity: "Unpublish a Shelter Friend",
      needs: "friends.manage",
      device: "desktop",
      do: "On Management → Shelter Friends tap Unpublish on that card.",
      expect: "The card leaves the public page but the profile is kept.",
    },
  ],
  "desexing-drives": [
    {
      activity: "Add a desexing drive and open it to sign-ups",
      needs: "website.content",
      device: "both",
      do: "Open Management → Desexing drives, tap Add a drive, fill in the title, date, venue and which animals it takes (and cost and who can come if the shelter has decided them), save it, then set its status to Open and save again.",
      expect: "The drive is saved as a Draft and is not on the website; once Open it appears under Services → Desexing drives with a sign-up form, showing only the cost and eligibility you typed.",
    },
    {
      activity: "See who has signed up to a drive and mark them confirmed",
      needs: "website.content",
      device: "both",
      do: "Open the drive, find a sign-up in the list, and change its status to Confirmed; remove a sign-up that is junk.",
      expect: "The sign-up shows the owner's name and contact and the pet; the status change is kept after reloading, and a removed sign-up gives its place back on the public page.",
    },
  ],
  "running-a-fundraising-event": [
    {
      activity: "Plan a fundraising event, publish it and add photos",
      needs: "events.run",
      device: "both",
      do: "Open Management, Fundraising events, tap New event, fill in a title and a date, save, tick Published, then add a photo on the event's page.",
      expect: "The event appears on the website's Events page. Its photo shows there only after someone approves it on the Photos to approve page.",
    },
    {
      activity: "Cancel a fundraising event",
      needs: "events.run",
      device: "both",
      do: "Open a published event and tap Cancel.",
      expect: "The event is no longer published and disappears from the website's Events page in the same save.",
    },
  ],
  "running-an-appeal": [
    {
      activity: "Start an appeal for a sick resident, preview it and publish it",
      needs: "appeal.run",
      device: "both",
      do: "Open a resident, tap Start an appeal, fill in a title, what is wrong and a target, create the draft, choose a photo as the cover, tap Preview, then Publish.",
      expect: "The draft is saved, the preview shows the page as visitors will see it, and after Publish the appeal is on the website; before Publish its public address shows a not-found page.",
    },
    {
      activity: "Record a gift for an appeal and move earlier gifts onto it",
      needs: "appeal.run",
      device: "both",
      do: "On the appeal, tap Record a gift for this appeal and save one; then tick a gift recorded for the resident and tap Move gifts to the appeal.",
      expect: "The raised figure goes up by exactly the gift moved, the gift now appears under Counted on the appeal, and it no longer shows under gifts for the resident.",
    },
    {
      activity: "Close an appeal with how it went",
      needs: "appeal.run",
      device: "both",
      do: "On a live appeal, write how it went and tap Close the appeal, then confirm.",
      expect: "The public page says the appeal has finished and shows your words, with no ways to give, and the donation form no longer offers that appeal.",
    },
  ],
  "donation-receipts": [
    {
      activity: "Record a donation and issue its receipt",
      needs: "donation.receipt",
      device: "both",
      do: "Record a donation from a made-up donor with a Thai name and two lines, then Share it from a phone (or Download it on a PC).",
      expect: "A receipt numbered LCA… opens with the Thai name in full, both lines and the total; it is saved on Drive under Admin, Donations, Receipts.",
    },
    {
      activity: "Void a receipt and issue a new one",
      needs: "donation.receipt",
      device: "both",
      do: "Open that donation, Void this receipt with a reason, then Issue a new receipt.",
      expect: "The old receipt stays on the list marked Void with its number; the new one has the next number.",
    },
  ],
  "manage-vets": [
    {
      activity: "Add a clinic",
      needs: "clinics.list",
      device: "desktop",
      do: "Management → Clinics: add a clinic by its name (a mobile doctor is a clinic with no address).",
      expect: "It is offered in the clinic visit form.",
    },
  ],
  "vet-doctors": [
    {
      activity: "Manage a clinic's doctors",
      needs: "clinics.doctors",
      device: "desktop",
      do: "Open a clinic's Doctors list, add a doctor, then rename or merge one.",
      expect: "The doctor is suggested on the visit form; renaming or merging also changes past visits and says so first.",
    },
  ],
  "manage-medications": [
    {
      activity: "Add a medication and set its stock",
      needs: "stock.medications",
      device: "desktop",
      do: "Settings → Medications: add one with its unit. Then open Medication stock (Management → Medication stock), tap Count and enter what is in the cupboard.",
      expect: "It is offered on the prescription form and the stock figure shows. A blank count means \"not counted\".",
      notes: { management: "Management has no Settings, so it cannot add the medication itself: it counts and labels one an Admin added." },
    },
    {
      activity: "Add a label photo to a medication",
      needs: "stock.medications",
      device: "both",
      do: "Tap Upload label on a medication and take or choose a picture.",
      expect: "The picture shows beside its name here and on the stocktake sheet.",
    },
  ],
  "medication-list": [
    {
      activity: "Read today's medication list",
      device: "phone",
      do: "Operations → Medication list (the Head of Medical: Home → Administer Medication), then scroll down the page.",
      expect: "Animals with medicine due in the chosen round (Morning, Lunch or Evening) are grouped by zone and enclosure, each with a photo, name, the medicine's label photo, the amount drawn as tablets or a syringe, and the day's rounds as sunrise, sun and moon. Nothing is ticked off and the page does not slide sideways.",
    },
    {
      activity: "Choose the round, then read the stock-room pick list",
      device: "phone",
      do: "Open the medication list at a time that is not the round you are preparing, tap the round you are doing (for example Lunch in the morning), then tap Stock-room pick list.",
      expect: "The round you tapped stays selected whatever the clock says. The list shows, per zone and then per enclosure, each medicine and how many doses to bag, and anything with no round set is called out rather than left out.",
    },
  ],
  "feeding-list": [
    {
      activity: "Read how much food each zone needs for a meal",
      device: "phone",
      do: "Operations → Feeding list. Tap Morning or Evening for the meal you are making, then scroll down the page.",
      expect: "Each zone shows one block per diet, the Standard diet first and each special diet in its own block, with how many dogs it is for and the total of every ingredient for that one meal. The meal you tapped stays selected whatever the clock says. Nothing is ticked off and the page does not slide sideways.",
    },
    {
      activity: "Plate each dog's meal",
      device: "phone",
      do: "Open the Feeding list, pick the meal, then tap Plate by dog.",
      expect: "Enclosure by enclosure, each dog shows its photo, name and exactly what it gets in this one meal; a dog with a portion other than 1 says so.",
    },
  ],
  "manage-diets": [
    {
      activity: "Add a diet and read the food forecast",
      needs: "stock.diets",
      device: "desktop",
      do: "Settings → Diets: add a diet with its portions. Then open Diet stock (Management → Diet stock), give it its cost, and read the Next 30 days forecast.",
      expect: "The forecast shows how much food and money the residents will need.",
    },
  ],
  stocktake: [
    {
      activity: "Count the stock and save the count",
      needs: "stock.count",
      device: "phone",
      do: "Open Stocktake (the 2IC: tap Do Stocktaking on Home), type what is on the shelf for several items, tap Review and save, and save.",
      expect: "Big changes are listed first for checking; after saving, the counts show as new.",
    },
    {
      activity: "Count the medicines one card at a time",
      needs: "stock.count",
      device: "phone",
      do: "Open Stocktake on a phone. On each medicine card type what is on the shelf and tap Save; tap Same as last time on one and Skip on another. At the end choose Count them now for the skipped one, then Review and save.",
      expect: "Each card shows the box's photo (or the name), the keypad is open, the top says how far you are, and nothing is saved until Review and save.",
    },
    {
      activity: "Close the page half-way and come back",
      needs: "stock.count",
      device: "phone",
      do: "Count a few medicines on the cards, close the tab, then open Stocktake again.",
      expect: "It says it picked up where you left off, with the same counts and the same card.",
    },
    {
      activity: "Skip an item, or keep its figure with \"Same as last time\"",
      needs: "stock.count",
      device: "phone",
      do: "Leave one row blank and tick Same as last time on another, then save.",
      expect: "The blank one is left exactly as it was; the ticked one is recorded as counted now.",
    },
  ],
  "stock-usage": [
    {
      activity: "Compare stock used with what was planned",
      needs: "stock.usage",
      device: "desktop",
      do: "Open Stock between counts and tap Download CSV.",
      expect: "Used, Planned and Difference add up for each item, and the CSV opens in a spreadsheet.",
    },
  ],
  purchasing: [
    {
      activity: "Work out what to buy",
      needs: "stock.purchasing",
      device: "phone",
      do: "Open Purchasing (the 2IC: tap Do the Purchasing on Home), pick 2 weeks, open the Medicines fold, tap an item to open its working, and tap Download CSV.",
      expect: "One screen: Medicines and Food in separate folds, each grouped by supplier, each item opens to show its working.",
    },
  ],
  deliveries: [
    {
      activity: "Record a delivery",
      needs: "stock.delivery",
      device: "phone",
      do: "Open Deliveries from the menu (the 2IC: tap Record a Delivery on Home), tap Medicine, pick a medication, type the amount, tap Next three times, and tap Record this delivery. Then tap Back from the last screen to check the amount is still there.",
      expect: "One question per screen, each with a Back button that keeps what you typed; the last screen says in words what will be recorded. It appears under Recent deliveries with your name. A delivery dated in the future cannot be chosen.",
    },
  ],
  "maintenance-bills": [
    {
      activity: "Add a bill to a maintenance job",
      needs: "bills.all",
      device: "phone",
      do: "Open a job, tap Add a bill, type the amount and a note such as paint, take a photo of the receipt, and tap Save bill. Add a second bill the same way.",
      expect: "Both bills show in a list with a small picture each, and the job's Actual cost on the page is the total of the two. Both are also on All bills.",
    },
    {
      activity: "Finalise a receipt recorded on a maintenance job",
      needs: "bills.all",
      device: "phone",
      do: "With a receipt waiting from a job, open Bills, tap its picture and save it as a bill.",
      expect: "The job is already named on the line. The card disappears, and the job now shows that bill and the new total.",
    },
  ],
  bills: [
    { activity: "Record a receipt for checking", needs: "bills.record", device: "phone", do: "Open Bills from Home, tap Add bills and take a photo. Tap the picture, type the amount and a short note, and tap Save details.", expect: "The photo waits on the Bills page with the amount and note. Nothing appears in the expense figures." },
  ],
  "bills-review": [
    { activity: "Turn a recorded receipt into a bill", needs: "bills.all", device: "both", do: "Open Bills, tap a waiting picture, choose what it was for and tap Save as a bill.", expect: "The receipt leaves the list and the bill, with its photo, is on All bills." },
    { activity: "Reject a recorded receipt", needs: "bills.all", device: "both", do: "Open Bills, tap a waiting picture, type why and tap Reject.", expect: "It leaves the list and is kept under Rejected with the reason." },
  ],
  "bills-import": [
    {
      activity: "Add many bills at once from a spreadsheet",
      needs: "bills.all",
      device: "desktop",
      do: "Open Bills, tap Add many bills from a spreadsheet, download the template, fill it in, choose the file and tap Check the file, then tap the Add button.",
      expect: "The preview lists the rows that will be added and the rows that cannot, with a reason each. After the Add button the good rows appear under Utility bills and Other bills, and the rows that were not added can be downloaded.",
    },
  ],
  "bills-list": [
    { activity: "Enter a bill with its lines", needs: "bills.all", device: "both", do: "Open Bills, then All bills. Choose a supplier, type the total and what it was for, and tap Save the bill.", expect: "The bill appears in the list below with its line and total." },
    { activity: "Enter a bill that covers more than one thing, with VAT", needs: "bills.all", device: "desktop", do: "Type the total and the receipt's VAT, add a second line, give each a price, and save.", expect: "Each line shows with its price. Lines over the total cannot be saved; a shortfall shows as Unallocated." },
    { activity: "Change or void a bill", needs: "bills.correct", device: "desktop", do: "On All bills tap Change on a bill, edit it, say why and save. Tap Void on another and say why.", expect: "The change shows with its reason. The voided bill stays listed, greyed out, and leaves the totals." },
  ],
  "review-hub": [
    { activity: "See how many things are waiting in every queue", needs: "hub.waiting", device: "both", do: "Open Operations, then What is waiting.", expect: "A tile for each queue shows its number. A queue with nothing says Nothing waiting. A padlock shows where your cards do not open that list, with the number still shown." },
    { activity: "Open a queue from its tile", needs: "hub.waiting", device: "both", do: "Tap a line with no padlock.", expect: "That queue's own page opens and shows the same number waiting." },
  ],
  "uploads-waiting": [
    { activity: "See the uploaded documents not yet filed", needs: "bills.record", device: "both", do: "Open What is waiting and tap Uploaded documents not yet filed.", expect: "Each document shows what it is, when and by whom it was uploaded. If other documents are waiting for people whose access covers them, the page says so in words." },
    { activity: "File an uploaded bill", needs: "bills.record", device: "both", do: "Choose the bill date and tap File it.", expect: "The bill goes to the Bills inbox and the document leaves the list." },
    { activity: "Discard a wrong upload", needs: "bills.record", device: "both", do: "Tap Discard and confirm.", expect: "The document leaves the list. The file stays in Drive." },
  ],
  "bills-awaiting": [
    { activity: "See every record waiting for its document", needs: "bills.all", device: "both", do: "Open All bills and tap Awaiting a document. Pick a type or dates, or type a supplier, an animal or an amount in Search, and tap Filter.", expect: "The list shows only matching records, oldest first, and the address keeps the filter." },
    { activity: "Add a missing file from the list", needs: "bills.correct", device: "both", do: "Tap Add the file on a row and add the file on the record that opens.", expect: "The record leaves the list by itself once the file is there." },
  ],
  "bills-repay": [
    { activity: "See what each person is owed and record a repayment", needs: "bills.reimburse", device: "both", do: "Open Repay people. In a person's box choose the transfer slip, tick the bills the transfer covers and tap Record repayment.", expect: "Those bills leave what is owed and the repayment is listed underneath with its slip. Expense totals do not change." },
    { activity: "Undo a repayment", needs: "bills.reimburse", device: "both", do: "Under Past repayments, type why and tap Undo repayment.", expect: "Its bills are owed again and the undone entry stays listed with the reason." },
  ],
  "bills-utility": [
    {
      activity: "File a utility bill by the month it covers",
      needs: "bills.all",
      device: "phone",
      do: "Open Bills from Home, tap a waiting bill, choose a utility type, fill in the property and month, and tap Save as a bill.",
      expect: "The card disappears and the waiting count goes down. Utility bills by month shows the bill under that month.",
    },
  ],
  "recurring-jobs": [
    {
      activity: "Set up a recurring job for a person or a team",
      needs: "recurring.manage",
      device: "desktop",
      do: "Tap New recurring job, set a weekly rule, tick who does it, and check Next dates before saving.",
      expect: "The job lists its next dates and shows on the assignees' My tasks on those days. A doctor is not offered as an assignee.",
    },
    {
      activity: "Hand a date over to someone else",
      needs: "recurring.manage",
      device: "desktop",
      do: "Use Hand over, choose these dates only, who covers, and a reason.",
      expect: "The covering person sees the job marked \"handed to you\" with the reason, and only for those dates.",
    },
  ],
  cashflow: [
    {
      activity: "Read the cashflow forecast",
      needs: "reports.cashflow:read",
      device: "both",
      do: "Open Cashflow, pick Next 90 days, and tap Download CSV.",
      expect: "Totals, the monthly chart and the table show; items with no price read \"not priced yet\".",
    },
  ],
  expenses: [
    {
      activity: "Read the expense report",
      needs: "reports.expenses:read",
      device: "both",
      do: "Open Expenses from the View expenses tile and open one Receipt link.",
      expect: "Expenses show by type and by month, the waiting-bills note is at the top, the receipt opens, and nothing on the page can be changed.",
    },
  ],
  "tax-pack": [
    {
      activity: "Read the tax pack",
      needs: "reports.finance:read",
      device: "both",
      do: "Open Tax pack from the Management page, pick a range of months, open one receipt and one donation receipt, and tap both CSV downloads.",
      expect: "Expenses show by type with receipt links, donation receipts for the same months are listed, the waiting-bills note is at the top, and nothing can be changed.",
    },
  ],
  "health-schedule": [
    {
      activity: "See which animals are due a blood test or vaccination",
      needs: "reports.health_schedule:read",
      device: "both",
      do: "Open Health schedule from the Management page, then pick 60 days and tap Download CSV.",
      expect: "Overdue is listed first, animals that arrived in the last 14 days are under New arrivals, upcoming doses follow, and nothing on the page can be changed.",
    },
  ],
  "drive-links": [

    { activity: "files.dead_links", device: "both", do: "Open Drive links from the home screen.", expect: "The page opens and says no check has run yet, or lists what the last check could not find." },

  ],

  "unplaced-documents": [
    {
      activity: "See what is known and missing on an unplaced document",
      needs: "documents.unplaced:read",
      device: "both",
      do: "Open Unplaced documents and read a waiting charge list.",
      expect: "Each line shows the name as written, the date, the amount, and what is still missing; no button to make a bill.",
    },
    {
      activity: "Join a line to a visit already recorded",
      needs: "documents.unplaced:edit",
      device: "both",
      do: "Holding a card that records visits too, choose a visit on a line and press Join to this visit, then reload.",
      expect: "The line says Joined to a visit and offers no second join.",
    },
    {
      activity: "Set a paper aside",
      needs: "documents.unplaced:edit",
      device: "both",
      do: "Type why a paper is not ours to place and press Set aside.",
      expect: "The paper leaves the list.",
    },
  ],
  "vet-patients": [
    {
      activity: "A visiting vet sees their own clinic's animals and nothing else",
      needs: "vet.patients:read",
      device: "both",
      do: "Signed in as a vet linked to a doctor with a clinic, open My patients and open an animal with a visit at that clinic.",
      expect: "Only animals with a booked or completed visit at your clinic are listed; no money, contacts or enclosure appears, and nothing can be changed.",
    },
  ],
  files: [
    {
      activity: "Browse the shelter's files",
      needs: "files.browse:read",
      device: "both",
      do: "Open Files, pick Residents, an animal, then one file.",
      expect: "Only files the other cards allow are listed, the file opens, and nothing can be changed.",
    },
  ],
  translations: [
    {
      activity: "Translate a public text and see it on the website",
      needs: "translations.manage",
      device: "both",
      do: "Open Translations, write and approve a translation, then open the public site in that language.",
      expect: "The approved text shows to visitors in that language; until approved they see the original.",
    },
  ],

  // ── Settings (admin) ─────────────────────────────────────────────────────
  "stocktaking-switches": [
    {
      activity: "Switch stocktaking off or on for food, or for medicines and vaccines",
      device: "desktop",
      do: "Open Settings, then Stocktaking, and sign in with your authenticator app if asked. Switch food off, then look at Purchasing, then switch it back on.",
      expect: "While food is off, food lines on Purchasing show the whole need for the period with no safety stock and no Never counted tag, and Stocktake leaves food out. Medicines are unchanged. Switching food on brings the old counts back.",
    },
  ],
  security: [
    {
      activity: "Create a user and pass on the temporary password",
      device: "both",
      do: "Open Security, create a made-up user with a role, and read the temporary password.",
      expect: "The password is shown once and the new person can sign in with it, then must choose their own.",
    },
    {
      activity: "Approve a person waiting for access",
      device: "both",
      do: "Under Access requests, give a waiting person a role.",
      expect: "They can sign in and see the menu for that role.",
    },
    {
      activity: "Change a person's role",
      device: "desktop",
      do: "Change a made-up user's role in the table.",
      expect: "After a hard refresh they see the menu for the new role. You cannot remove the last admin.",
    },
    {
      activity: "Archive a person who has left",
      device: "desktop",
      do: "Archive the made-up user.",
      expect: "They can no longer sign in and no longer appear in the maintenance Assigned to list.",
    },
  ],
  "recent-changes": [
    {
      activity: "Find who changed a record, and undo the change",
      device: "desktop",
      do: "Open Recent changes, filter by who and date, open a line and tap Undo this change.",
      expect: "The record goes back to its old values. Undo is offered only on the newest change to a record.",
    },
  ],
  "who-does-what": [
    {
      activity: "See what every role can do",
      device: "desktop",
      do: "Open Settings → Who does what, tap See every activity (Details), find one box with a small number in a circle, and press the number.",
      expect: "Every activity is listed against every role with Edit, Read, None, Yes or No. Admin is a line above the grid, not a column. The number takes you to the reason under the grid, which says which roles it affects.",
      notes: { management: "Open it from the Who does what tile on Management: there is no Settings in the menu. The grid is under See every activity (Details)." },
    },
    {
      activity: "Print the grid, or download it as a spreadsheet",
      device: "desktop",
      do: "On Who does what → Details (See every activity), press Print, then press Download CSV and open the file.",
      expect: "The printout is the grid alone, sideways, without the menu. The spreadsheet has one row per activity, and a numbered box says \"fixed for now\" with its reason.",
    },
  ],
  "two-step": [
    {
      activity: "Set up and use 2-step verification",
      device: "both",
      do: "Open Security, set up an authenticator app, then sign out and open Security again.",
      expect: "The page asks for the 6-digit code and opens when it is right.",
    },
  ],
  website: [
    {
      activity: "Change something on the public website",
      needs: "website.content",
      device: "both",
      do: "Open Settings → Website, change the tagline or add a gallery photo, and save.",
      expect: "The change shows on the public site straight away.",
    },
    {
      activity: "Choose the Pet of the week",
      needs: "website.content",
      device: "desktop",
      do: "On the Home page tab choose a resident who is on the Adopt page.",
      expect: "That resident is featured on the home page.",
    },
  ],
  "website-hide-pages": [
    {
      activity: "Hide a public page, then show it again",
      needs: "website.content",
      device: "desktop",
      do: "Open Settings → Website → Pages, press Hide on the Desexing drives card, wait up to ten minutes, then open the public site signed out. Press Show to bring it back.",
      expect: "The page is gone from the menu, the footer and the sitemap, and its address shows Not found. After Show it is all back. Home and Privacy are listed as always on, with no switch.",
    },
    {
      activity: "Check a hidden page before switching it on",
      needs: "website.content",
      device: "desktop",
      do: "While signed in as someone who can edit the website, open the address of a hidden page.",
      expect: "The page opens with a bar saying This page is hidden from the public. A volunteer's login sees Not found at the same address.",
    },
  ],
  shop: [
    {
      activity: "Add a shop to Shop for the shelter and show it",
      needs: "shop.manage",
      device: "desktop",
      do: "Open Settings → Shop for the shelter, add a shop with a name and an https:// link, press Show, then open the public site signed out.",
      expect: "Shop for the shelter is in the Get involved menu and the footer, the shop is on the page marked as a paid link, and the Donate page has a line pointing to it. An http:// link is refused.",
    },
  ],
  "zones-enclosures": [
    {
      activity: "Add a zone and an enclosure",
      needs: "facility.enclosures",
      device: "desktop",
      do: "Settings → Zones: add a zone; Settings → Enclosures: add an enclosure with a capacity.",
      expect: "The enclosure is on the Enclosures page and offered when moving a resident.",
    },
  ],
  "facility-map-editor": [
    {
      activity: "Place an enclosure on the facility map",
      needs: "facility.enclosures",
      device: "desktop",
      do: "Settings → Facility map: pick a plan, pick an enclosure, click two opposite corners on the plan, then drag a corner to adjust it.",
      expect: "The shape is saved at once and the next unplaced enclosure is picked. It shows on the Map under Enclosures, and the Not on this plan yet list there is one shorter.",
    },
    {
      activity: "Add a plan to the facility map",
      needs: "facility.enclosures",
      device: "desktop",
      do: "Settings → Facility map → Add a plan: choose the zone or the overview, take a photo of the drawing or choose a picture file (WebP, PNG or JPEG, up to about 5 MB), check the preview, tap Add this plan.",
      expect: "The plan is offered in the buttons above the editor and the Map button appears on Enclosures. A file that is not a picture, or is too big, is refused.",
    },
  ],
  "immunization-types": [
    {
      activity: "Add an immunization type",
      needs: "reference.types",
      device: "desktop",
      do: "Add a vaccine with a repeat interval and tick Mandatory.",
      expect: "It is offered on the immunization form and counted in the \"missing\" check on the hub.",
    },
  ],
  "origins": [
    {
      activity: "Fix an origin's name, date or story",
      needs: "reference.origins:edit",
      device: "both",
      do: "Open Origins from Settings, open one, change the name, date or story and press Save.",
      expect: "The page says Saved, and after a reload the new name, date and story are still there.",
    },
    {
      activity: "Add or remove an origin's photos and videos",
      needs: "reference.origins:edit",
      device: "both",
      do: "On an origin's page press Add a photo, choose a picture, then press Remove under it.",
      expect: "The picture shows on that origin's page only and is gone after Remove; it never appears on an animal's own photos.",
    },
  ],
  "explorer-views": [
    {
      activity: "Share a Report explorer view with the shelter",
      needs: "reports.explorer_share",
      device: "desktop",
      do: "In the Report explorer choose a chart, type a name under Saved views, choose Everyone in the shelter and press Save this view.",
      expect: "The view is listed under its name marked for the shelter, and after a reload pressing its name opens the same chart.",
    },
  ],
  "procedure-types": [
    {
      activity: "Add or merge a procedure type",
      needs: "reference.types",
      device: "both",
      do: "Add a type, then merge a duplicate into it.",
      expect: "The type is offered on the procedure form; a type with logged procedures cannot be deleted, only merged.",
    },
  ],
  "blood-test-types": [
    {
      activity: "Add or merge a blood test type",
      needs: "reference.types",
      device: "both",
      do: "Add a type, then merge a duplicate into it.",
      expect: "The type is offered on the blood test form; a type with logged tests cannot be deleted, only merged.",
    },
  ],
  "system-status": [
    {
      activity: "Read the system status",
      device: "desktop",
      do: "Open Settings → System status and tap Check now.",
      expect: "Every health tile is green or says plainly what is wrong, and the Usage numbers are plausible.",
    },
  ],

  // ── The public website ───────────────────────────────────────────────────
  "public-pages": [
    {
      activity: "Read the public home page and menu",
      device: "both",
      audience: "all",
      do: "Open the shelter's public address and tap through Adopt, Our work, Foster, Volunteer and Donate.",
      expect: "Every page opens and reads well, with no staff-only information on any of them.",
    },
    {
      activity: "Browse the animals for adoption and open one",
      device: "both",
      audience: "all",
      do: "Open Adopt and tap an animal.",
      expect: "Its public profile opens. No animal that has been adopted or has died is listed, and no microchip number is shown.",
    },
    {
      activity: "Read the Shelter Friends pages",
      device: "both",
      audience: "all",
      do: "Open Shelter Friends and Become a Shelter Friend.",
      expect: "Each published friend shows only the contact details they agreed to show.",
    },
    {
      activity: "Scan an animal's tag or an enclosure's QR code",
      device: "phone",
      audience: "all",
      do: "Open a resident's tag address (or scan a kennel QR code) without signing in.",
      expect: "The public card opens, not the staff page. Signed in, the QR code opens the enclosure page.",
    },
  ],
  "getting-help": [
    {
      activity: "Find out who to tell when something looks wrong",
      device: "both",
      do: "Read the Getting help note at the end of the User manual.",
      expect: "It says whom to tell and it is clear what to do.",
    },
  ],
};

// ── The "must not" lines of docs/role-walkthrough.md ─────────────────────────
// One per bullet under each pass's "Must not be able to" (Pass 6 has no such
// heading; all its bullets are here). `starts` is the beginning of the bullet
// with asterisks and backticks removed — the generator prints the exact text
// to paste when one has no entry or has been reworded. `text` is what the
// tester is told, in plain words. These stay in a separate list because they
// are about a role, not an activity: they are what a role must NOT be able to
// do, tried by typing the address as well as by looking for a button.
export const BOUNDARIES = [
  // Pass 1 — Doctor
  { role: "doctor", starts: "/my — redirects", text: "Type the address of My tasks: you are sent to Appointments (a doctor has no My tasks)." },
  { role: "doctor", starts: "/clinics and a clinic page", text: "Type the address of the Clinics list and of a clinic page: refused, with the \"no access\" page inside the app." },
  { role: "doctor", starts: "/contacts — refused", text: "Type the address of Contacts: refused." },
  { role: "doctor", starts: "/enclosures, and a zone", text: "Type the address of Enclosures, a zone and an enclosure: refused." },
  { role: "doctor", starts: "/projects — refused", text: "Type the address of Projects: refused." },
  { role: "doctor", starts: "/maintenance — refused", text: "Type the address of Maintenance: refused; a doctor gets no board at all." },
  { role: "doctor", starts: "/stocktake — refused", text: "Type the address of Stocktake: refused." },
  { role: "doctor", starts: "/management and /management/dashboard", text: "Type the address of Management and of its Dashboard: refused." },
  { role: "doctor", starts: "/management/clinics/<id>/doctors", text: "Type the address of a clinic's Doctors list in Management: refused; a doctor cannot rename, merge or mark doctors as left." },
  { role: "doctor", starts: "/admin, /admin/security", text: "Type the address of Settings, Security and Recent changes: refused." },
  { role: "doctor", starts: "/deliveries — refused", text: "Type the address of Deliveries: refused." },
  { role: "doctor", starts: "Resident hub shows no New resident", text: "On a resident's hub there is no New resident, Edit, Move, Hospital, Foster, Adopt or Record a death control." },
  { role: "doctor", starts: "/residents/<id>/edit, /move", text: "Type the address of a resident's Edit, Move, Hospital, Rehome and Deceased pages: all refused." },
  { role: "doctor", starts: "No Remove control on a weight", text: "There is no Remove button on a weight, prescription, clinic visit or immunization." },
  { role: "doctor", starts: "A resident whose only record", text: "After admin or management remove the only record from this clinic, the resident has left the doctor's list and its address is refused (it reads as absent, not broken)." },
  { role: "doctor", starts: "A resident outside the clinic's scope", text: "Type the address of a resident this clinic has no record for: refused, nothing is shown." },
  { role: "doctor", starts: "Photo upload to any folder but Medical", text: "A doctor's photo upload to any folder other than Medical is refused. Needs the browser's developer tools; write \"not run\" if you cannot." },
  { role: "doctor", starts: "The Assistant slide-over", text: "There is no Assistant button, and no address that opens it." },
  { role: "doctor", starts: "The doctor is not offered when a recurring job", text: "When a recurring job is assigned, the doctor is not in the list of people to choose." },
  // Pass 2 — Staff
  // Pass 3 — Admin
  { role: "admin", starts: "Deleting a reference type that is in use", text: "Delete an immunization, procedure, blood-test or other type that is in use: refused or handled, never leaving records pointing at nothing." },
  { role: "admin", starts: "Removing the last admin", text: "Try to remove or demote the last admin: refused." },
  // Pass 4 — Management
  { role: "management", starts: "/admin and /admin/ — redirected", text: "Type the address of Settings and any page under it: refused." },
  { role: "management", starts: "/admin/security — redirected", text: "Type the address of Security: refused." },
  { role: "management", starts: "Cannot withdraw a death", text: "On a deceased resident there is no Withdraw this death. Only admin can." },
  // Pass 5 — Volunteer (rewritten for R1, 2026-10-04)
  { role: "volunteer", starts: "Anything else on a resident", text: "Look for a resident's breed, age, bio, notes, microchip, carer or dates, on the page or in the list, or find one by a chip number: none of it is shown, and a chip search finds nothing." },
  { role: "volunteer", starts: "Intake, edit, move, hospital", text: "Register, edit, move, send to hospital, foster, adopt or record a death: controls absent, and the pages refused when typed." },
  { role: "volunteer", starts: "Any medical page", text: "Open a medical tab of a resident, or any of the seven new-record pages (immunization, clinic visit, prescription, diet, weight, procedure, blood test): all refused. A volunteer neither reads nor writes medical records." },
  { role: "volunteer", starts: "Add or set a photo", text: "Add or set a photo on a resident, a project or a maintenance job, or attach a file to a record: no control, and the upload is refused." },
  { role: "volunteer", starts: "/stocktake and /deliveries", text: "Type the address of Stocktake and of Deliveries: refused. A volunteer does not count stock." },
  { role: "volunteer", starts: "/maintenance, /projects", text: "Type the address of Maintenance, Projects, Contacts and Clinics: each refused, and none is a tile on Operations or on Home." },
  { role: "volunteer", starts: "Assistant", text: "Look for the Assistant button in the header, and open the assistant's page by its address: no button, and no answers." },
  { role: "volunteer", starts: "/management/, /admin/", text: "Type the address of any Management or Settings page: refused." },
  // Pass 6 — Public viewer
  { role: "public_viewer", starts: "No app menu at all", text: "After signing in there is no app menu at all." },
  { role: "public_viewer", starts: "Lands on the public home page", text: "Signing in lands on the public home page, not My tasks." },
  { role: "public_viewer", starts: "/my, /residents, /enclosures", text: "Type the address of My tasks, Residents, Enclosures, Maintenance, Stocktake, Clinics, Contacts, Projects, Deliveries, Management and Settings, one by one: every one is refused or redirected." },
  { role: "public_viewer", starts: "Public pages all open", text: "These all open: the home page, Adopt, one animal's page, Donate, Foster, Volunteer and Our work." },
  { role: "public_viewer", starts: "A resident QR link", text: "A resident's tag address opens the public profile, not the staff page." },
  { role: "public_viewer", starts: "/account/password still opens", text: "Change password still opens — the one staff-style page a public viewer needs." },
  { role: "public_viewer", starts: "No deceased or adopted animal", text: "No animal that has died or been adopted is listed on Adopt." },
];

// The signed-out visitor has no pass in the walkthrough (Pass 6 is the signed-in
// public viewer). These come from what the manual promises about the public site.
export const VISITOR_BOUNDARIES = [
  { role: "visitor", text: "Type the address of any staff page — Residents, My tasks, Management, Settings: you are asked to sign in and nothing from the shelter's records is shown." },
  { role: "visitor", text: "Look through every public page and a resident's public profile: no microchip number, medical record, clinic visit, medication, adopter or carer contact, or internal note appears anywhere." },
  { role: "visitor", text: "Open a resident's public profile for an animal that has since been adopted or has died: it does not show as available." },
];
