import {
  BookOpen,
  CalendarClock,
  Camera,
  ClipboardList,
  Fence,
  FolderOpen,
  Globe,
  HeartPulse,
  House,
  ListTodo,
  PawPrint,
  Receipt,
  Settings,
  Users,
  Wrench,
} from "lucide-react";
import { manualFilter } from "./filter.ts";
import type { Manual } from "./types";

/**
 * The English user manual, rendered at /manual. Content only — the page
 * layout lives in src/app/manual/. Screenshots are written by
 * scripts/manual-screenshots.mjs into public/manual/, so after a screen
 * changes, re-run that script rather than editing images by hand.
 */
/**
 * Who to tell when the app or this manual is wrong (dry run 2026-10-03, F-17).
 * Set to null to fall back to the general wording; otherwise the topic names
 * them with whichever of phone and LINE are given.
 */
const SUPPORT_CONTACT: { name: string; phone?: string; line?: string } | null = {
  name: "Lutan Bennett",
  line: "lutan1",
};

function supportContactLine(c: NonNullable<typeof SUPPORT_CONTACT>): string {
  const reach = [c.phone && `phone ${c.phone}`, c.line && `LINE ${c.line}`].filter(Boolean);
  return reach.length ? `${c.name} (${reach.join(", ")})` : c.name;
}

const manual: Manual = {
  title: "User manual",
  subtitle:
    "How to use the Lanna Care for Animals app day to day — finding a resident, recording what happens to them, keeping the shelter's enclosures, contacts and website up to date.",
  version: "Draft 1 · September 2026 · English only for now",


  filter: manualFilter,

  sections: [
    // ------------------------------------------------------------------
    {
      id: "getting-started",
      title: "Getting started",
      icon: BookOpen,
      intro:
        "The app runs in a web browser on a phone, tablet or computer — nothing to install. On a phone it works as a field tool: find a resident, log what you did, add photos. On a computer you get the extra columns, filters and the Management and Settings sections. Settings' setup pages — zones, enclosures, immunization types, frequencies, the facility map, and the medication and diet lists — are wide tables made for a computer, so on a phone they show a \"Best on a larger screen\" note first, and their tiles say \"Larger screen\". If it can't wait, tap Show anyway and the page is all there. Management's pages work on a phone with no note, so the day's work can be done from a phone.",
      topics: [
        {
          id: "sign-in",
          everyone: true,
          title: "Signing in",
          path: "Home page → Staff & Volunteer Login",
          steps: [
            "Open the app's address in your browser and tap Staff & Volunteer Login — or, once the website is open to the public, Staff login at the very bottom of any public page, or in the menu on a phone (or go straight to /login). Already signed in? The public pages have Open the app at the top instead, which takes you to the same place.",
            "Tap Continue with Google at the top if your account was set up with Google. Where your shelter has switched it on, Continue with Microsoft does the same for an Outlook, Hotmail or work Microsoft 365 account. If you sign in with an email and password, enter them below that and tap Sign in.",
            "You land on your home screen: one tile for each card you have been given on Who does what. Sign out any time with the Sign out button at the top right.",
            "When you press a menu entry, a button or a card that opens another page, it lights up and shows a small spinner until the page arrives, so there is no need to press twice. A link inside a sentence lights up without the spinner. A resident's row, a zone on the shelter map and the sort and home-screen drop-downs do the same. After a save that takes you to another page, a spinner shows at the top of the screen until it arrives.",
            "After those tiles come up to three more, for the pages the menu used to be the only way into: My tasks (with how many are due today or overdue) if you have recurring tasks, and Operations and Management if your cards open a page in them. A set of cards that opens none of these shows none of them. The last tile is always User manual, which opens this manual whatever cards you hold, so it can be found even on a home with no menu.",
            "Forgotten your password? Tap Forgot password? under the Sign in button, enter your email, and follow the link in the message to choose a new one — it's valid for an hour. If you were given a temporary password and it's lost, ask an admin to issue another instead.",
            "To change your password at any time, tap your name at the top of the screen and choose Your name and password. You'll be asked for your current password first, and once it's changed every other phone or computer signed in as you is signed out — you stay signed in on this one. If you've forgotten the current one, sign out and use Forgot password? instead.",
            "The top of every screen shows who is signed in — your name and your role, such as \"Noi · Volunteer\". Tap it to see the email address of the account, change your name (under Your name and password), or sign out. If your account has no name yet, the email is shown instead; add one under Your name and password so people can tell you from someone with the same first name.",
            "New here and don't have an account? Tap Request access, then Continue with Google and choose your account. Your request is logged and an administrator approves or denies it. Once approved, sign in again. No Google account? Email the shelter at the address on that page and an administrator can create a login for you.",
          ],
          screenshot: {
            src: "/manual/login.png",
            alt: "The sign-in page with email, password, Sign in and Continue with Google",
            caption: "The sign-in page. The EN / ไทย switch at the top changes the app's language.",
          },
          callouts: [
            {
              kind: "note",
              text: "If sign-in says your account doesn't have access, an admin needs to give you a role on the Security page first. With Google, a new account saying so is then listed under Access requests; with an email and password it isn't, because admins create those logins. No mail is sent either way. An archived account is turned away the same way, with a password or with Google.",
            },
            {
              kind: "note",
              text: "On the testing sites (lannacare.org and test.lannacare.org) the public website is closed until the shelter goes live: the home page shows an \"Our site is under construction\" page, in the website's colours, with a Sign in button instead. Once you've signed in you see everything as normal, public pages included. Someone testing the website as a visitor signs in with a Public viewer account: it opens the public pages and nothing else, and lands on the home page. A resident card or enclosure QR code scanned there asks you to sign in first, then opens what you scanned.",
            },
          ],
        },
        {
          id: "confirm-and-offline",
          everyone: true,
          title: "Confirming a delete, and when the shelter's server is offline",
          steps: [
            "Anything that can't be taken back — deleting a photo, a note or a record, say, or removing something you added — asks first, in a box that names exactly what you're about to lose. The Cancel button is the one selected, so pressing Enter by accident cancels; tap the red button, or Delete, to go ahead. Esc or tapping outside the box also cancels.",
            "If the app loses its connection to the shelter's own server, a red bar says \"Offline, read only\". You can still read what is on the screen, but nothing can be pressed or typed, so nothing can be saved. The bar goes by itself when the server is back. If you pressed Save just as the connection dropped, the bar says so: note what you typed, reload the page and check or enter it again. The bar is not about your own phone's signal, and the public website carries on as usual.",
          ],
        },
        {
          id: "language",
          everyone: true,
          title: "Switching language",
          steps: [
            "Use the EN / ไทย switch in the header (or on the sign-in page).",
            "The choice is remembered on that device. Free-text notes stay in whatever language they were typed in; the ones the public reads (a resident's bio, a project's story) get a translation written by a manager — see the Translations page.",
          ],
        },
        {
          id: "entering-dates",
          everyone: true,
          title: "Typing a date",
          steps: [
            "Every date box reads day first: DD/MM/YYYY, for example 13/10/2026 is 13 October. It looks the same on every phone and computer, whatever language the device is set to.",
            "Type the numbers and the slashes appear on their own, or tap the calendar button beside the box and pick the day. A date that does not exist (such as 31/04/2026) is refused with a message instead of being saved.",
            "A date and time box takes the time as 24-hour HH:MM, for example 14:30. Years are always the western (Gregorian) year, even when the app is in Thai.",
          ],
        },
        {
          id: "colours",
          everyone: true,
          title: "Choosing the app's colours",
          steps: [
            "Tap your name at the top right. Under Colours, pick Dark (the usual look), Light, High contrast or Magenta. The screen changes straight away.",
            "Your choice is saved to your login, not to the phone, so it follows you to every phone and computer you sign in on. Light is easier to read in bright sunlight; High contrast has the strongest difference between text and background.",
            "The public website and printed PDFs always keep their own look. On the test site, a striped teal bar across the top and a DEV label stay whatever colours you choose, so you can always tell it is not the real one.",
          ],
        },
        {
          id: "home-screen-icons",
          everyone: true,
          title: "Putting a card on your phone's home screen",
          steps: [
            "Tap your name at the top right, then Home screen icons. You see one picture for each page you can open, drawn the same as its card.",
            "Choose Dark or Light, and With name or Icon only, to suit your home screen. The pictures change straight away.",
            "Tap Save picture under the card you want. On an iPhone choose Save Image to put it in Photos.",
            "On the iPhone, open the Shortcuts app, tap + to make a shortcut, add Open URLs, and paste the page link (tap Copy page link on the icon's card). Tap the shortcut's name, then Add to Home Screen. Tap the small icon beside the name, choose Choose Photo, and pick the picture you saved. Tap Add.",
            "Icons for every card are also kept in a shared Google Drive folder (Open the shared folder in Google Drive, at the top of the page). It is refreshed at each release, so a new card's icon appears there once the card does.",
          ],
        },
        {
          id: "subject-pages",
          everyone: true,
          title: "Finding a page by its subject",
          path: "Menu \u2192 a subject heading \u2192 Open the page for this subject",
          steps: [
            "In the left-hand menu each heading is a subject: Residents, Money, Place and things, People, Public face, The shelter. Open one and choose Open the page for this subject.",
            "The page shows a tile for every page you may open under that subject, with a sentence on what it is for. Use it when you do not know what a page is called.",
            "Residents has a Medical tile and The shelter has a Set up tile. Each opens a page of its own, and that is as deep as it goes.",
            "You only see tiles for pages your cards open, and a subject you have no pages in shows no page at all.",
          ],
        },
        {
          id: "print-manual",
          everyone: true,
          title: "Printing this manual",
          path: "Manual → Print this as a PDF",
          steps: [
            "Open the Manual and tap Print this as a PDF, just under the line about your cards. The PDF opens in a new page of your browser; use its Save or Print button to keep a paper or file copy.",
            "The PDF holds the same topics you are looking at: the ones for the cards you hold, or the whole manual if you chose Show everything first. Without screenshots gives a much smaller, text-only file that prints quickly.",
            "The copy is a snapshot of today's manual. Print it again after the manual changes.",
          ],
          callouts: [
            {
              kind: "note",
              text: "You need to be signed in to get the PDF, like the manual itself. To give a volunteer who has no login a paper copy, print one for them.",
            },
          ],
        },
        {
          id: "home-screen",
          everyone: true,
          title: "Your home screen and the header",
          intro:
            "Your home screen is where you start: one tile for each card you hold, and the User manual last. Tap a tile to open that page. Whatever your login can open, the tiles are a way in to it.",
          steps: [
            "Release notes and this manual are tiles on the home screen for a login with no menu, and sit at the bottom of the menu for a login that has one. Your password is under your name at the top of the screen.",
            "Operations, Management and Settings, where your cards open pages in them, each open a front page of tiles, one for each page inside that you can open. Resident care, directly under Residents in the menu, does the same for a resident's record; the Residents page itself is only the list, its search and filters.",
            "An Admin\u0027s home screen is a page of its own: the assistant ready to type into, your pinned cards and the last five pages you opened, the total waiting for review, which opens What is waiting, and, on a phone or a narrow screen, a link to each subject. Settings, behind the sidebar, is only settings. A Google Drive or calendar problem shows on Home as well as in Settings.",
            "The LCA logo and your email are in the header, with the Assistant button, the language switch and Sign out. Tap the logo to see the public website as a visitor does — it opens in a new tab so you don't lose your place.",
            "Open a page your cards don't include — a link someone sent you, say — and you see You don't have access to this page, still inside the app, with a button back to a page you can use. If you need that page for your work, ask a manager or an admin to give you the card for it.",
          ],
        },
        {
          id: "add-a-file",
          everyone: true,
          title: "Add a file: one button for bills and photos",
          intro:
            "If your cards let you file a bill or a photo, an Add a file button sits at the top of every screen, beside the Assistant button (on a narrow screen it shows as a page with a plus sign). On a phone, scroll back to the top to reach it. You do not need to know which screen to start from. If your cards let you file nothing, the button is not there.",
          steps: [
            "Tap Add a file, choose the file (on a phone this can open the camera), and answer What is it? The list only shows what your cards let you file.",
            "A bill or receipt: it goes to the Bills page to wait for someone with the Bills card to check it, and the sheet gives you a link to it.",
            "A photo of a resident: open that resident first, then tap Add a file. The sheet offers the photo types your cards allow, and the resident is already chosen. Pick the folder and the date taken.",
            "Chose the wrong type? Tap That was the wrong type on the confirmation. The mistake is kept on record (nothing is deleted), but the file stays where it was added: remove it there if it is not wanted.",
          ],
          callouts: [
            {
              kind: "note",
              text: "Blood-work reports and clinic visit reports still go in from the resident's Medical tab; they are not on this button yet.",
            },
          ],
        },
        {
          id: "navigation",
          everyone: true,
          needsMenu: true,
          title: "Finding your way around: the menu",
          intro:
            "Some logins also have a menu beside the home screen. It lists the same pages the tiles open.",
          steps: [
            "The menu is down the left on a computer, or behind the ☰ button at the top left on a phone (tap outside it to close). Each entry has the same icon as its tile, and the entry stays lit while you are on a page inside it.",
            "The things you only need now and then sit at the bottom of the menu, under a dividing line: this manual, Release notes, then Settings (if your cards open a Settings page) and, for a login that manages accounts, Security.",
          ],
          screenshot: {
            src: "/manual/nav-mobile.png",
            alt: "The phone menu drawer open over the residents list",
            caption: "The menu on a phone, for a login that has one. On a computer the same links sit in a sidebar.",
            mobile: true,
          },
        },
        {
          id: "home-covering-another-role",
          everyone: true,
          title: "Home screen: if you cover another role",
          path: "Home",
          intro:
            "If you have been given a second role for a while (the Head of Medical covering the Head of Maintenance, say), your home keeps each job's tiles together instead of mixing them.",
          steps: [
            "On a phone, buttons across the top switch between My job and the other role. The home opens on My job. Tap the other role to see its tiles; the app remembers your choice for the rest of the day.",
            "On a computer the two sets of tiles sit one under the other, each under its role's name.",
            "The role you are covering says Covering until, with the last day. The day after that the second set is gone and you see only your own job.",
            "A tile both roles give appears in each set, because it is the same page. Counts (My tasks, Maintenance, photos waiting) stay on their tiles.",
          ],
          callouts: [
            {
              kind: "note",
              text: "This only changes how the home is laid out. What you may open is the same as before: both roles' access together.",
            },
          ],
        },
        {
          id: "shelter-operations",
          opensSection: "operations",
          needsMenu: true,
          title: "Operations: the daily work",
          path: "Operations (in the menu)",
          intro:
            "One place for the jobs that keep the shelter running day to day. You only see the tiles for the pages your role can open, and if your role opens none of them the section is not in your menu.",
          steps: [
            "Open the Operations page. Its tiles are Enclosures (who is where), Medication list (today's round), Maintenance, Stocktake, Deliveries, Projects, Clinics and Contacts.",
            "Clinics and Contacts here are the lookups: find a clinic or a person and call or message them. Changing their records — adding a contact, archiving one, a clinic's doctors — is on the Contacts page and the Clinics page.",
            "Every page kept its web address, so links in notifications, emails and your bookmarks still open it. Only the medication list has a new address, and its old one still takes you there.",
          ],
          callouts: [
            {
              kind: "note",
              text: "Before 8 October 2026 these pages were separate entries in the menu, and the medication list was under Management. The pages themselves have not changed, and nobody can open a page they could not open before.",
            },
          ],
        },
        {
          id: "release-notes",
          everyone: true,
          needsMenu: true,
          title: "What changed: release notes",
          path: "Release notes",
          intro:
            "Every update to the system is listed on the Release notes page, newest at the top, in plain words: what you will notice, not how it was built. Everyone who can sign in can read it, and it opens on the changes that are for you.",
          steps: [
            "Open Release notes. In the menu it is at the bottom, under the dividing line.",
            "Each release shows its number, the date it was prepared and the environment you are looking at. A Major badge marks a release worth reading before you carry on working.",
            "Click a release to see what changed in it, and click it again to fold it away. The newest release is already open.",
            "The page lists the changes for you and the ones for everyone. Every release stays in the list, so the numbers run in order; one with nothing for you carries a badge saying so, and opening it says its changes are for others. Show everything, at the top, lists every change, greyed where it isn't for you.",
            "Admins also get each major release by email. The subject starts with [UAT] or [Production], so a test release is never mistaken for a live one.",
          ],
          callouts: [
            {
              kind: "note",
              text: "The first entry, 0.0.1 “Current Baseline Build”, is where the record starts: it stands for everything the system did on 23 September 2026. Changes are listed from there on.",
            },
          ],
        },
        {
          id: "assistant",
          title: "Asking the assistant",
          activity: "assistant.ask",
          path: "Assistant button in the header (any screen)",
          intro:
            "The assistant turns one typed sentence into a filled-in form, shows it to you, and writes nothing until you press Confirm — except for a weight and a vaccination, which go in as soon as you press Send when your sentence said everything needed, and tell you what went in. It is not a chatbot and it does not guess: it recognises the requests listed below, in English or Thai, and leaves blank whatever your sentence didn't say. Anything else gets a polite \"I didn't understand that one\" — so the list below is the whole of what it knows.",
          steps: [
            "Open it with the Assistant button in the header, at the top of every screen — it slides in over whatever you were looking at, so you don't lose your place. On a phone the button shows just its speech-bubble icon. For more room, press Open full page under the panel's title: the same assistant fills a page of its own.",
            "To add a file, tap the paperclip beside the box and take a photo or choose files. A short form shows: say what they are and, for a blood test, clinic report or photo, which animal, then press Save. Nothing is stored before Save, and the kinds listed are the ones Add a file offers you. The paperclip is not there if your cards let you file nothing.",
            "Words typed in the box before you attach, or in the form's own Words about these files box, fill in what they can without AI: the animal, the date (28/10/26 is read day first), the clinic or supplier and the amount (write it with baht). Each is marked Read from your words and you can change it. If more than one animal fits, the form asks which.",
            "Type one request and press Send. Most requests come back as a card: check it, fill in or correct anything on it, then press Confirm. Cancel writes nothing. A question is answered straight away with no card, and a weight or a vaccination is recorded straight away. If your sentence left out something it can't do without, it asks you for that one thing in a small \"A bit more, please\" box — answer it, or press Skip and fill it in on the card instead.",
            "To record something: \"Send Panda to hospital today\" · \"Panda is back from hospital\" · \"Panda weighs 12.4 kg\" (or \"log weight 12.4 for Panda\") · \"Panda had rabies today\" (or \"vaccinate Panda for rabies\") · \"Move Panda to B1 today\" · \"Book a clinic visit for Panda with Dr Somchai on Friday at 10am\" (\"vet\" works too) · \"Bella died yesterday, lung problems\" · \"Panda goes to foster with Khun Noi\" · \"Panda has been adopted by Khun Noi\" · \"Panda came back from foster\" · \"Put Panda on AMC 500 twice a day\" (or \"start Panda on AMC 500\"). Those are the ten things it can write; anything else is a job for the ordinary page.",
            "Two of them don't wait for a Confirm button. Type \"Panda weighs 12.4 kg\" or \"Panda had rabies today\" and it is written the moment you press Send, with the reply saying what went in and on which day — \"Done — Panda (R-0002) recorded at 12.4 kg on 31 Oct 2026.\" or \"Recorded Rabies for Panda (R-0002) on 31 Oct 2026.\" Read that line instead of checking a card. They skip the card because each is one fact about one animal on one day: it shows on the resident's record, and a wrong one is put right by recording the right one. You still get a card if your sentence left out the weight itself, named no vaccine, or named an animal that more than one resident answers to. Everything else — a move, a clinic booking, a death, a foster or adoption, a return, a medicine — always shows you a card first, however complete your sentence was.",
            "To ask something: \"Where is Panda?\" · \"Who is in B1?\" · \"What is due this week?\" · \"Which enclosure has space?\" (or \"room for 2 dogs in the cat zone\") · \"Tell me about Panda\" (or \"how is Panda?\"). These are answered straight away, with no card and nothing to confirm.",
            "\"Which enclosure has space?\" lists the enclosures with places free, emptiest first, each with how many are free out of how many it holds. Add a zone to look in one part of the shelter, or a number (\"room for 2 dogs\") to see only the enclosures that can take them all — as a figure or in words, up to twenty (\"room for two dogs\"); a number it cannot read, such as \"a few\", is not guessed at. Only the first eight are listed, with a line saying how many more have room; any enclosure with no capacity recorded is counted on a line of its own rather than left out, so a short list never has to be read as a full shelter.",
            "\"Tell me about Panda\" gathers where she is and how she is: her last weight, the medicines she is on, her clinic visits and her vaccinations. It shows you only the parts your own access lets you see — the same as opening her tabs yourself — and a part you can't open is left out rather than shown empty.",
            "Medicines: \"put Panda on AMC 500 twice a day\" starts a course. Only a medicine already on the list can be named; to use a new one, add it on the resident's prescriptions page first. \"Twice a day\" ticks that many rounds on the card, in the order the prescription form shows them, and which days the dose falls on is picked on the card — that is not something a sentence says reliably, so it is never guessed. This is the one request that needs \"Prescriptions: what should be given\" as well as permission to record through the assistant, so it is offered only where both are held.",
            "Booking a clinic visit: if you name the doctor (\"with Dr Somchai\", \"หมอสมชาย\") the card keeps the name in an optional Doctor field you can change or clear; it never asks for one. A name the clinic's doctor list doesn't have yet is added when you confirm, and the card says so first.",
            "Recording a death or a foster / adoption takes the resident off the list of animals the shelter is looking after, so those two cards are stricter. The card shows the resident's photo, code and where they are now, so you can check it against the animal in front of you; the date is never filled in for you unless you typed one (\"last night\" is left blank, because it could be either day); and a death asks you once more, in the same words as the resident's own Record death page, before anything is written. A foster or adoption can only name a carer who is already on the list; to use someone new, add them on the resident's foster / adopt page first. \"Came back from foster\" (or \"back from Khun Noi\") brings a fostered or adopted resident back into the shelter, the same as the resident's Return to shelter page. The card asks which enclosure they come back to, unless your sentence named one (\"… back from foster to B1\"), and Confirm stays greyed out until you pick it. If you name the carer, the card shows them; a name that is not on the carer list is shown as not found, and nobody is added. The return ends whoever is caring for the resident now either way.",
            "Vaccines: name the vaccine as it is written on the Immunization types page (\"Panda had rabies today\", \"vaccinate Panda for rabies\"). Every vaccine you name is recorded; if you only say \"vaccinated\", none is, and you get the card to tick them yourself. The date is today unless you typed another. One resident at a time: for a litter or a whole enclosure, use the Log immunizations form. Batch numbers and dates in words (\"the 3rd\") are not understood yet.",
            "Names: use the name as it is written on the resident's record, or their code (R-0042). If more than one resident has that name, the assistant shows you their photos, codes and enclosures and asks which one you meant — it never picks one for you.",
            "Dates: today, tomorrow, yesterday, a weekday name (Friday means the next Friday), or a full date such as 2026-09-30. Times: 10am, 2.30pm, 14:30. Leave the date out of a weight or a vaccination and today is used; the reply says which day it wrote, so you can still check it.",
            "Thai works the same way: ส่ง … ไปโรงพยาบาล · … กลับจากโรงพยาบาล · … น้ำหนัก 12.4 กก. · ฉีดวัคซีน … ให้ … · ย้าย … ไป … · นัดหมอให้ … · … ตาย / … เสียชีวิต · … ฝากเลี้ยงกับ … · … รับเลี้ยงโดย … · … กลับจากฝากเลี้ยง · … อยู่ไหน · ใครอยู่ใน … · สัปดาห์นี้มีอะไรครบกำหนด · คอกไหนว่าง · สรุป … / … เป็นอย่างไร. Starting a medicine has no Thai sentence yet — type that one in English, or use the resident's prescriptions page.",
          ],
          callouts: [
            {
              kind: "note",
              text: "The assistant can't do anything you couldn't do yourself on the page it stands in for. It runs the same checks, and the database refuses the change even if a request is reached another way. Asking it questions and recording through it are two separate permissions, so an account may be able to ask where a resident is and still not be able to record that she has moved; starting a medicine needs the prescriptions permission on top of both. A request your access doesn't cover is turned down in words, with nothing written, and the reply tells you to use the resident's own page or to ask someone who can.",
            },
            {
              kind: "note",
              text: "Every sentence above is understood by the assistant's own word-matching, which needs nothing switched on — except starting a medicine, which is read only when a model has been set up for the shelter, and until then says it didn't understand. The Assistant log page shows which of the two read each sentence.",
            },
            {
              kind: "tip",
              text: "Everything it records carries a note saying it came from the assistant, together with the sentence you typed, so the resident's history shows where the entry came from.",
            },
            {
              kind: "warning",
              text: "If it says it didn't understand, it has written nothing — use the ordinary page instead. It is worth typing the request anyway: the sentences it can't place are kept for 90 days, and they are what the next version is taught on. Everything else you type is deleted after 2 days, and only an Admin can read other people's requests.",
            },
          ],
        },
        {
          id: "roles",
          everyone: true,
          title: "Roles and cards — who can do what",
          intro:
            "Every account has a role, and a role is exactly the cards it has been given on Who does what. The app hides buttons you can't use, and the database refuses the change even if a button is reached another way. Under each task the manual names the cards that give it. The manual opens on the topics for the cards you hold; Show everything, above Cards at a glance, brings back the rest, greyed where they aren't part of a card you hold. A topic marked as not yet assigned to a card is shown to everyone until it has been linked.",
        },
      ],
    },

    // ------------------------------------------------------------------
    {
      id: "appointments",
      title: "Vet visits",
      icon: CalendarClock,
      intro:
        "The visits booked with your clinics. Vet visits is in the menu (Residents → Medical) wherever your cards include \"Vet visits and how they went\" at Read; on a login that works by its own clinic it opens that clinic's visits, and on any other it opens the shelter-wide list instead. My tasks is its own card: tasks are the shelter's own routine work, and a login that works only its own clinic is not usually given them.",
      topics: [
        {
          id: "appointments-vet",
          title: "Your clinic's appointments",
          activity: "medical.visits",
          activityLevel: "read",
          path: "Residents → Medical → Vet visits",
          intro:
            "Tap Vet visits under Medical. Old links to Appointments still open it. It lists every visit booked with your clinic — not just your own patients' — in three groups: To write up (the visit date has passed and it is not marked done — oldest first, its count and dates in red), Upcoming (today or later) and Recently done (marked done in the last 30 days). Each row names the resident, which opens their page, and offers Log procedure, Log blood test, Add prescription, Log weight and Edit, all already linked to that visit; prescription and weight appear once the visit has started. Marking a visit done does not lock it: you can still add records to it, and anything you were typing when someone marked it done is saved as normal. A cancelled visit is not listed. The visits of all your clinics are listed together. If the page says your account is not linked to a clinic, ask an admin to link it to your doctor entry (Accounts and roles).",
        },
      ],
    },

    // ------------------------------------------------------------------
    {
      id: "my-tasks",
      title: "My tasks",
      icon: ListTodo,
      intro:
        "What you need to do today: the work assigned to you, in one place. For now that is your recurring jobs (the routine that comes round every week or month, like the Monday stocktake) and your maintenance jobs; other kinds of work will appear here as further sections as they are added.",
      topics: [
        {
          id: "my-tasks-page",
          title: "Seeing what's assigned to you",
          activity: "recurring.do_own",
          path: "My tasks (first in the menu)",
          steps: [
            "My tasks is the page you land on when you sign in or tap Open the app on the public website; get back to it any time from the top of the menu. Every maintenance job you are on that isn't Completed is listed, grouped as Overdue, Due today, Coming up and No due date — most urgent first.",
            "On a phone or iPad, Coming up starts folded away; tap its heading to open it. On a computer it is always shown.",
            "Each job shows its place, its due date and, when it went to a team, who else is on it. Tap the title to open the job with its photos and details.",
            "Change a job's status with the buttons beside it: Not started, In progress, Blocked or Completed. A job marked Completed leaves the list, with Undo in case you tapped the wrong one.",
            "The number beside My tasks in the menu is how many of your jobs are due today or overdue. It disappears when there are none. On your home screen the My tasks tile shows the same number, and the Maintenance tile shows the share that is maintenance jobs.",
            "Open the board takes you to the maintenance board showing only your jobs.",
            "Done today, at the bottom, lists what you marked done, skipped or completed today. It is still there after you reload the page, and Undo on a row puts the job back. If a job says Waiting for another job, Done asks you to confirm before it goes through.",
          ],
          callouts: [
            {
              kind: "note",
              text: "A maintenance job is listed here only while your cards let you read the maintenance board. Assigned to a login without that, it never appears.",
            },
          ],
        },
        {
          id: "my-access-requests",
          title: "Access requests on My tasks",
          adminOnly: true,
          path: "My tasks → Access requests",
          intro:
            "While anyone who has signed in is waiting for a role, every admin has one Review access requests task at the top of My tasks. It says how many are waiting, is dated the day the oldest one arrived, and counts towards the number beside My tasks in the menu. It names nobody: who is asking is shown only on the Security page, after your authenticator app.",
          steps: [
            "Tap the title to go to the Security page. Sign in with your authenticator app when asked, then give each person a role or leave them waiting.",
            "The task has no Done button. It goes from every admin's list on its own once nobody is waiting, whichever admin dealt with them.",
          ],
        },
        {
          id: "asking-to-join-a-shelter",
          title: "Asking to join another shelter",
          path: "Sign-in page",
          intro:
            "If you already have a login at one shelter and also work at another, you do not need a second account. Open the other shelter’s sign-in page, and sign in as you always do. Signing in there logs your request to join. Nothing changes at your first shelter. If an admin denies the request, signing in again does not send it: press Ask again on that page (up to three times a day).",
          steps: [
            "Open the sign-in page of the shelter you want to join and sign in.",
            "The page thanks you and says your request has been logged. There is nothing to press.",
            "An admin at that shelter sees it on the System status page and as the Review access requests task on My tasks, counted with anyone else waiting. The count says how many and since when, never who. Who is asking (name, email and how they sign in) is shown only on the Security page, after the admin’s authenticator app.",
            "On Security the admin presses Approve and picks a role for that shelter only, or Deny. Denying a request to join never touches your login or your other shelter.",
          ],
        },
        {
          id: "my-recurring-jobs",
          title: "Doing your recurring jobs",
          activity: "recurring.do_own",
          path: "My tasks → Recurring jobs",
          intro:
            "Recurring jobs are the routine management has set to come round on a calendar — the Monday stocktake, ordering medication after it, the monthly worming. Each date appears on your list for its day. Only people whose cards let them open the screen the job is done on are offered it, so a login that cannot open that screen is never given the job.",
          steps: [
            "Recurring jobs are listed first on My tasks, grouped like the rest: Overdue, Due today and Coming up (the next seven days). Each shows its time of day (morning, afternoon, evening or any time), its date, and who else is on it.",
            "When the job is done on a particular screen, tap its title to go there — a stocktake job opens the Stocktake page, on the right tab.",
            "If a job says “your role isn't given this job”, it was given to you by mistake — the screen it is done on is not one your cards open. Its title doesn't link anywhere, because the page may only refuse you. Ask whoever sets up recurring jobs to give it to someone else; you can still skip a date meanwhile.",
            "Tap Done when you have done it, or Skip when it isn't happening this time (for example the shelter is closed). To leave a note with it — what was short, why it was skipped — tap Add a note first. Either way the row leaves the list, with Undo in case it was the wrong one.",
            "A job that is waiting for another one shows “Waiting for …”, for example ordering medication waiting for the stocktake the same morning. It goes away as soon as that job is marked done or skipped. You can still mark it done if you have done it anyway.",
            "A date nobody marked stays on the list as overdue, with how many days late it is, until someone marks it done or skipped. If you do a job before its day, tap Done early on its next date: it is recorded as done today and leaves the list, and the following date comes up as usual. Only the next date of a job can be done early; any date ahead can be skipped.",
            "If a date was handed to you because someone is off, it says “handed to you”, with the reason. It is only that date; the job goes back to its usual person afterwards.",
          ],
          callouts: [
            {
              kind: "tip",
              text: "When a job is with a team, any one of you can mark it done — it then leaves everyone's list, and the record says who did it.",
            },
          ],
        },
      ],
    },

    // ------------------------------------------------------------------
    {
      id: "residents",
      title: "Residents",
      icon: PawPrint,
      intro:
        "Residents are the dogs and cats in the shelter's care — including those in hospital, with foster carers, or adopted. Everything about a resident hangs off their hub page.",
      topics: [
        {
          id: "residents-list",
          activity: "resident.record",
          activityLevel: "read",
          title: "Finding a resident",
          path: "Residents",
          steps: [
            "Open Residents from the menu. Every resident is listed by name with their ID, enclosure, zone and status, and a small profile photo (a paw outline when they have none). An upright iPad leaves out the Zone column. To see who is away from the shelter, use the Off-site chip under Advanced filters.",
            "The Search box is always at the top. The filter chips described below are under the Advanced filters bar; it starts closed on every device, so tap it to open or close it. The number on the bar says how many filters are on, and each one also shows as a small tag you can tap to remove. Download spreadsheet, Log immunizations, Book clinic visit and New resident are under the Actions bar below it, which opens by itself when you tick residents and says how many are ticked. You only see the ones your cards allow.",
            "The list shows 50 residents at a time. Previous and Next are under the table, and the line under the heading says which ones you are looking at — \"showing 51–100 of 212\". Your search, filters and sort stay when you change page, and changing any of them takes you back to page 1. Sorting by Zone, Enclosure or Location orders every resident, across all the pages. Ticks apply to the page in front of you and are cleared when you change page. Download spreadsheet always gives every resident that matches, not just the page.",
            "Residents who have died are left out. The line under the heading says how many are hidden — \"212 residents · 38 deceased hidden\" — and Show all brings them back, dimmed, with Deceased in the Status column. Tap Hide deceased to put them away again.",
            "Type part of a name (English, Thai or an \"also known as\" name) or an ID such as R-0042 in Search and tap Filter. On a computer the cursor is already in Search when the page opens, so you can just start typing; on a phone, tap the box first (so the keyboard does not cover the list until you want it).",
            "The row of zone chips works as on the Enclosures page: one chip for each zone at the shelter, then one Off-site chip for every zone away from it. Tap a chip to add it, tap it again to take it off; All zones clears them. Picking no chip shows everyone. After Off-site comes Unallocated: residents at the shelter who have not been given an enclosure yet. It works like a zone chip, and picked with zones it adds those residents to them. The Location column shows whether each resident is On-site or Off-site.",
            "Off-site is the residents in off-site zones. Residents in hospital or with a foster carer have chips of their own, Hospitalised and Fostered, further along.",
            "Show all and Hide deceased bring residents who have died back into the list, and put them away again.",
            "On a computer you can also narrow the list to one Enclosure. Tap Clear to see everyone again.",
            "Beside Show all are three chips, Adopted, Fostered and Hospitalised, offered when no zone chip, Unallocated or enclosure is picked. Each lists only the residents with that status (Hospitalised: in hospital now), one chip at a time; tap the one that is on to take it off. Picking one clears the zones and enclosure, because these residents are not in an enclosure.",
            "Adopted, fostered and hospitalised residents are not in a zone or enclosure, so any zone chip (Off-site too) leaves them out. If your search matches any of them that a filter is hiding, the line under the heading says so (\"2 fostered residents match — show\"), with a link that shows them.",
            "Tap a resident's name to open their hub.",
            "The Search box also takes a sentence, in English or Thai, such as \"show me all residents in the middle zone\" or \"residents with no microchip\". It reads zones (part of a zone's name is enough), enclosures, Adopted, Fostered, Hospitalised, Deceased, Unallocated and no microchip, and turns them into the filters you can see and remove. It also finds residents by their records: vaccinations due or overdue (\"residents who need a rabies shot\" lists what the Health schedule lists, with its default 30 days ahead), blood tests due, medication, weight (\"over 20 kg\", \"not weighed in the last 3 months\") and clinic visits. Each of these works only if your cards let you see that record, and it says so if not. What it cannot read is listed as not understood and is not used. It does not read ages or kinds of animal. No AI is involved. Your next sentence then narrows or changes the list you are looking at, keeping the rest (start it with \"only\" if it is a single word); type \"start again\" to clear it.",
            "Tap No microchip to list only residents with no chip number recorded; tap it again to show everyone. It works alongside the search and the other filters. To find one animal by their chip, see Scanning a microchip.",
            "Tap a heading (ID, Resident, Enclosure, Zone or Status) to sort the list by it; tap the same heading again to reverse it. A small arrow shows which column the list is in and which way. Zone and Enclosure follow the shelter's own order from the Zones page and Enclosures, not the alphabet, and residents with the same value stay in name order. On a phone, use Sort by above the list, and Reverse beside it. The order is kept in the address, so it survives a refresh and a shared link, and Download spreadsheet saves the list in the order you see.",
            "Tap Download spreadsheet (the arrow beside the buttons above the list) to save the residents you are looking at as a spreadsheet: the same zone, Off-site, Unallocated, enclosure, search, Show all, Adopted, Fostered or Hospitalised choices as the list on screen, nothing more and nothing less. On a computer, tick some residents first and the button becomes Download spreadsheet (3) and saves only those. It is a CSV file, one row per resident, that opens in Excel or Google Sheets and sorts and filters there. It goes to your Downloads folder (on an iPhone, the Files app, under Downloads), and the page says the file name when it starts.",
            "The spreadsheet has more than the list shows: R-code, name, Thai name, other names, species, breed, sex, age (worded as on the resident's hub) and the estimated birth year so it sorts, size, colour, microchipped (Yes or No, never the number), zone, enclosure, status, place (On-site or Off-site), intake date, ready for adoption, and, if your role can read them, the prescriptions running today, the next clinic visit and its clinic, the current diet, and the latest weight with its date. Headings are in English for everyone. A column your role cannot read is left out of the file rather than left blank.",
          ],
          screenshot: {
            src: "/manual/residents-list.png",
            alt: "The residents list with search, zone and enclosure filters",
            caption: "The residents list on a computer. Phones show just the name — browse by enclosure instead (see Enclosures).",
          },
          callouts: [
            {
              kind: "tip",
              text: "Tick several residents (computer only) to log immunizations or book one clinic visit for all of them at once — the buttons appear above the table.",
            },
            {
              kind: "tip",
              text: "To tick every resident in a zone, pick the zone chip, then tick the box at the top of the tick column: every resident listed is ticked in one go. Tick it again to untick them all. A dash in the box means only some are ticked. Adopted and deceased residents are left out (the line above the table says how many); tick one by hand if you really mean them. If you change the zone, search or any other filter, ticked residents that are no longer listed are unticked and the page says how many, so nothing is booked for an animal you cannot see.",
            },
            {
              kind: "tip",
              text: "Searching for an animal who has died still finds them: the count line says \"1 deceased resident matches — show\", and show adds them to the list.",
            },
            {
              kind: "note",
              text: "On a login that works by its own clinic, the list is your clinics': every resident your clinics have a clinic visit, prescription, procedure or blood test for — a cancelled visit included — plus every resident you were the doctor for at a clinic you have since left, and no one else. You can read those but not change them: you add and change records only at the clinics you work at now. The line under the heading names the clinic. A resident appears once the shelter books them a visit with you, and their hub shows all of their history, other clinics' visits included. A login whose doctor works at more than one clinic sees the residents of all of them; the line under the heading names the clinics. A clinic login not linked to a doctor record sees no residents until an admin links it (Accounts and roles).",
            },
          ],
        },
        {
          id: "residents-list-who-and-where",
          title: "Finding a resident: who and where",
          cards: ["enclosures"],
          path: "Residents",
          intro:
            "With \"Who a resident is and where they are, nothing more\" instead of the full record, the list is who and where only: name, ID, enclosure, zone and status.",
          steps: [
            "Open Residents. Every resident is listed by name with their ID, enclosure, zone and status. Residents who have died are left out; Show all brings them back, dimmed.",
            "Type part of a name (English or Thai) or an ID such as R-0042 in Search and tap Filter. Searching by an \"also known as\" name finds nothing.",
            "Tap a zone chip to add that zone, tap it again to take it off; All zones clears them. Picking no chip shows everyone. Tap a heading to sort by it, and again to reverse it.",
            "Tap a resident's name to open their page.",
            "Download spreadsheet saves the residents you are looking at as a CSV file for Excel or Google Sheets. It holds only the columns you can see, plus species and sex.",
            "There is no microchip search or No microchip filter, no ticking residents, no new resident and no pencil.",
          ],
        },
        {
          id: "name-card",
          title: "Scanning a name card",
          cards: ["enclosures"],
          path: "Hold your phone to a resident's name card",
          intro:
            "Every resident has a name card with an NFC chip. Hold the top of your phone to it (an iPhone XS or later, or an Android phone with NFC on) and the resident's page opens. What you see depends on who you are, but never less than a visitor sees.",
          steps: [
            "Signed out, or signed in only to test the public website: you see the resident's public card, the same as any visitor: photo, name, age, temperament and the rest of what the website shows.",
            "If your cards include \"A resident's details, housing and history\" — or the resident is one your own clinic treats — the tap opens the resident's full page, with as much of the record as your cards let you read.",
            "Without that card, you see the public card, plus where the resident lives and a button for each job your own cards let you do for that resident (for example Add Medical Photos or Record Weight). The medical record itself is not shown.",
            "A clinic login looking at a resident its clinics do not treat sees the public card instead of an error.",
            "If you are signed in on another browser, the card opens the public page in the one your phone uses. Sign in there once and stay signed in.",
            "Picking a resident for Add Medical Photos or Record Weight with a card. Whatever the phone, you can type the code printed on the card (R-0042) in the search box, or paste the card's link, and only that resident is shown. If no resident you can pick has that code, the page says so and shows nobody.",
            "Android phone (Chrome, NFC on): tap Scan card, then hold the back of the phone to the card. The job opens for that resident. A card that is not for a resident you can pick here, or cannot be read, says so and picks nobody.",
            "iPhone: Safari cannot read the card from inside a page, so tap Scan card, then hold the top of the phone to the card within 5 minutes. The card opens in Safari and takes you straight to the job for that resident. You must be signed in in Safari, the browser the card opens. If you wait too long, tap Scan card again. Tap Stop waiting for a card if you change your mind.",
            "Always check the name and code shown at the top of the job against the card in your hand before you save a photo or a weight. A scan only chooses the resident; it never saves anything.",
          ],
        },
        {
          id: "correct-intake-date",
          title: "Correcting a resident's intake date",
          activity: "resident.correct_intake_date",
          path: "Correct an intake date",
          intro:
            "If an intake date was typed wrongly, this page fixes it everywhere at once. The date moves on the resident, on the first place they lived, on the starting diet, on the intake weight and on the date the age was estimated, in one go, so the record never shows a resident living somewhere or eating something before they arrived.",
          steps: [
            "Open Settings and tap Correct an intake date. It needs the card \"Correct an intake date\".",
            "Type the resident's name or code (R-0042) and tap Find, then tap the right resident.",
            "The page shows the intake date now, and a list of the records that will move with it. Check it is the resident you mean.",
            "Choose the corrected date and tap Save the corrected date. The page confirms the old and new date.",
          ],
          callouts: [
            {
              kind: "note",
              text: "Only the records the intake made move: the first place, and the diet and weight still dated the old intake date. A later diet change, move, weighing or clinic visit is never touched.",
            },
            {
              kind: "note",
              text: "If the new date would fall after a later move, diet, weight or clinic visit, the save is refused and the message names that record. Correct or remove it first, or choose an earlier date. A date in the future is refused too.",
            },
            {
              kind: "note",
              text: "The place the resident came from keeps its own date, because other residents can share it.",
            },
          ],
        },
        {
          id: "microchip",
          title: "Scanning a microchip",
          activity: "resident.microchip",
          path: "Residents → Search, or a resident's hub",
          intro:
            "A microchip number is exactly 15 digits, and no two residents can share one. The number shows wherever a resident's record is open to you; the public website says only whether an animal is microchipped, never the number.",
          steps: [
            "To find an animal by their chip, open Residents. A USB or Bluetooth chip reader types the 15 digits and presses Enter, so scan straight into the Search box. On a computer the cursor is already there when the list opens; otherwise tap the box first, and clear it if it already holds something. A known chip opens that resident straight away, whatever the place, zone or deceased filters say. An unknown chip says so and, where your cards include \"Register a new resident (intake)\", offers New resident with this chip, which starts intake with the number filled in. Typing the 15 digits works just as well, spaces and dashes included. Phones cannot read the usual 134.2 kHz chips, so use a reader.",
            "The chip shows under the resident's name on their hub, and at the top of their Clinic visits and Procedures pages and a visit's Edit page, so it is in front of a doctor wherever they work. It is also in the summary PDF and offline index filed when a resident dies.",
            "To record or correct a chip with the full record at Edit, open Edit resident details (or use the Health step of intake), scan or type the number, add the date it was implanted if you know it, and save. A login that records chips but does not edit animals has Record chip (or Correct) on the resident's page: it needs \"Record or correct a microchip number\", and a login that works by its own clinic can do it for any resident its clinics treat.",
            "After you log a Microchipping procedure, you are asked Record the chip number? straight away, with the implant date set to the procedure's date. Scan the chip and tap Save chip, or tap Not now to do it later from the hub.",
            "To remove a number recorded in error, open the form, clear the number and tap Save chip. The implant date is removed with it.",
          ],
          callouts: [
            {
              kind: "note",
              text: "Saving the chip always saves the implant date shown in the form too, so if you correct only the number, check the date is still right before you save.",
            },
            {
              kind: "note",
              text: "A chip number that is already recorded is refused, since one of the two records must be wrong: check the number you typed. A resident who has died can have their chip changed, but not dated after their death.",
            },
            {
              kind: "tip",
              text: "Management's dashboard counts the residents in care with no microchip, and tapping it opens the Residents list with No microchip on.",
            },
          ],
        },
        {
          id: "intake",
          title: "Registering a new resident (intake)",
          activity: "resident.register",
          path: "Residents → New resident (intake)",
          intro:
            "Intake creates the resident record and their first placement in one go. The questions come a few at a time over five short steps and a final review, so it fits on a phone at the gate — and the whole record is written when you tap Register resident, never before.",
          steps: [
            "On the Residents list tap New resident (intake).",
            "Step 1, Who: name (required), Thai name, other names, species, breed, sex and size (optional — small, medium or large, which sets their default meal size; left blank, they are fed as medium until someone sets it). Tap Next.",
            "Step 2, Arrival: the intake date (required), where they came from (pick an existing origin or add a new one), the zone and enclosure they're going into, intake notes, and the Ready for adoption tick. Each enclosure in the list shows how many residents it holds against its capacity, and the one you pick shows it again underneath — green for space, orange for nearly full or full, red for over. Leave the enclosure blank and they're recorded as Unassigned until you move them; tick Ready for adoption only if they should appear on the public adoption page straight away.",
            "Step 3, Health: an estimated age in years, a weight at intake (it becomes their first weight reading) and how often they need routine blood work, all optional; and a starting diet, which is also optional (an animal with no diet shows as \"No diet set\" at the top of the Feed Special Diets list until someone adds one). The diet list is the one kept on the Diets page by whoever holds the Set up diets card, and it starts on the shelter's standard diet — change it only if the resident needs something else. The diet is recorded from the intake date and can be adjusted on the hub's Diet page.",
            "Step 4, For adopters — all optional: colour, sterilised, good with dogs / cats / children, and energy level. These fill the quick facts and \"Gets along with\" on the public profile.",
            "Step 5, Story — all optional: bio, temperament, past story and behaviour notes. These are the ones most often written later, from Edit resident.",
            "Step 6, Review: every answer on one page, with an Edit link beside each group to go back and change something. Tap Register resident and you're taken to their new hub. If the enclosure you chose is nearly full or full, you're shown its current and new occupancy first and asked to confirm — Register anyway still takes them in, because the animal at the gate has to go somewhere; Cancel lets you pick another.",
          ],
          screenshot: {
            src: "/manual/resident-intake.png",
            alt: "The first step of the resident intake form, with the step numbers along the top",
            caption: "Step 1 of the intake form. Only the name and the intake date are required — everything else can be added later.",
          },
          callouts: [
            {
              kind: "tip",
              text: "Next won't move on while a required field on the step is empty — it highlights the box to fill in. The numbered steps along the top go back to anything you've already been through, and so does Edit on the review.",
            },
            {
              kind: "note",
              text: "Nothing is saved until Register resident, so walking away part-way through leaves no half-made resident. Refreshing the page keeps your place in the steps but empties the answers.",
            },
          ],
        },
        {
          id: "hub",
          activity: "resident.record",
          activityLevel: "read",
          title: "The resident hub",
          path: "Residents → (a resident)",
          intro:
            "The hub is the resident's front page: who they are, where they are, and a card for each part of their record that your cards let you read. Every card is a link to the full list behind it.",
          steps: [
            "Top: profile photo, name, ID, species, sex, age, status, and Since with the date they arrived (the date of each move is on the Housing page). The microchip number shows when one is recorded. The pencil opens Edit resident details.",
            "Share: passes on the link to this resident's public card — photo, name, age, sex, temperament and bio, with a link to the adoption profile when the resident is shown on the public site. The addresses for the RFID cards are in the chip list you download from the Playing cards page, for the animals you choose there.",
            "Housing & Status: current enclosure (or hospital / carer) and the actions that apply right now — Move enclosure, Send to hospital, Foster / adopt, and so on.",
            "Photos: the Google Drive gallery for this resident.",
            "Adoption updates: news from the adopter — how many updates there are and the latest. It appears on any resident who has been adopted, including one since returned to the shelter. See Adoption updates below.",
            "Medical cards: Immunizations, Clinic Visits, Prescriptions, Weight, Procedures and Blood Tests (Diet sits with the general cards). Each shows the latest state (for example \"2 missing\" mandatory vaccines, or the next clinic visit) and a quick link to add a record. The Blood Tests card also carries one label: Never done or Overdue in amber (Overdue gives the date the CBC was due, or says there has never been a CBC), Out of range in red when any value on the latest test day is outside the range printed beside it, or In range in green with a tick. Overdue is shown before the results, because results that old no longer count. A test in date with no values typed in shows no label, and neither does a deceased or adopted animal.",
            "You see the parts of the record your cards cover. A card for a part you cannot read — Blood Tests, say, when you hold only Administer medication — is not drawn at all, rather than shown as empty; the page behind it refuses you too. If none of the medical parts is open to you, the Medical heading goes as well. Admin sees everything.",
            "On a phone the hub is split into two tabs — Overview and Medical. Someone with no medical part open sees no Medical tab.",
          ],
          screenshot: {
            src: "/manual/resident-hub.png",
            alt: "A resident hub with the details card, housing card and medical cards",
            caption: "A resident hub. Green, orange and red card colours mean fine, needs attention soon, and overdue or missing.",
          },
        },
        {
          id: "hub-who-and-where",
          title: "A resident's page: who and where",
          cards: ["enclosures"],
          path: "Residents → (a resident)",
          intro:
            "With \"Who a resident is and where they are, nothing more\" instead of the full record, a resident's page is small. It is there to tell you who the animal is and where to find them.",
          steps: [
            "Top: the profile photo, name, ID, species, sex and status.",
            "Below it, the enclosure and zone the resident is in, with a link to the enclosure.",
            "That is all of it. There is no pencil, no housing actions and no medical cards, and nothing the page would link to is opened.",
          ],
        },
        {
          id: "adoption-updates",
          title: "Adoption updates",
          activity: "resident.adoption_news",
          path: "Resident hub → Adoption updates",
          intro:
            "When an adopter sends news — a message on LINE or Facebook, an email, or on a visit — record it on the animal's hub so it stays on their record, photos and all.",
          steps: [
            "Find the resident: on the Residents list search for their name with no zone chip picked, as adopted residents are not in a zone (or tap Adopted).",
            "On the hub, tap Add update on the Adoption updates card.",
            "Date received: the day the news arrived. Sent by: the adopter from their adoption is already chosen — change it if a partner or someone else in the family sent it, or choose Not recorded.",
            "Private note: the message, in your words or theirs — staff only, and optional when there are only photos.",
            "Photos and videos: choose any photos or videos they sent — several at once is fine (photos up to 15 MB; videos MP4 or MOV up to 500 MB). A file the form cannot take stays in the list with the reason, so nothing disappears unseen. Tap Save update. The update is saved first, then each file uploads with a progress bar (a video carries on if the connection drops), and you're taken to the list of updates. The Photos and videos choice only shows for a login that may add resident photos.",
            "Optional, and only if the adopter has agreed: tick Show on website, type the words for the website (or leave them out if the picture says it all: an update may be words, a picture or video, or both, but never nothing), and a first name if you like (one word, never a surname). A picture still needs its own approval before it shows. Nothing is published unless you tick it, and the private note is never shown.",
            "Each update shows one label — On website, Waiting for approval or Private — then the date, how it came in and who sent it, the note and its photos. Edit / add photos corrects any of it or adds more photos; Delete removes the update and says how many photos go with it. Marking photos as posted on social media is done from the resident's Photos page.",
          ],
          callouts: [
            {
              kind: "note",
              text: "Every photo or video an adopter sent stays labelled with who sent it, when and how — on the update, and on the resident's Photos page too. In Drive they are kept apart from the shelter's own, under Adoption updates in the resident's folder.",
            },
            {
              kind: "tip",
              text: "A ticked update makes the animal's picture under Happy endings on the public adoption page a link to a page with its photos and words (shown while it is among the recent adoptions), and the same news appears on the animal's own card page once adopted. That Happy endings page also shows where the animal came from: the origin's approved story, photos and videos. Any photo or video on the update can show, except one filed under Medical, so delete a photo or video you do not want shown. A video shows with a still picture first and plays only when the visitor presses play, never on its own. To take one down, edit it, untick Show on website and save: it leaves those pages at once. A copy of a photo that someone already loaded can stay visible to a person who saved its direct link for up to a day.",
            },
            {
              kind: "tip",
              text: "If a photo doesn't upload, the update itself is already saved: the form stays open and Save again retries just the photos that failed.",
            },
            {
              kind: "note",
              text: "A resident returned to the shelter keeps the updates from their time away, and the card stays on their hub. \"News from an adopter\" at Read lets you read updates without adding them.",
            },
          ],
        },
        {
          id: "website-updates",
          title: "Updates sent through your website",
          activity: "resident.adoption_news",
          path: "Updates from the website",
          intro:
            "Anyone who adopted or fosters one of your animals can send you news from your own website, with photos, and without an account — the form sits on the Adopt page and on each animal's own page. What they send does not go anywhere near the animal's record, or your website, until somebody here reads it. This screen is where it waits.",
          steps: [
            "Open this screen from What is waiting, on the Updates from the website line, if you can open What is waiting. Each message shows the day it was sent, which animal the sender says it is about, their words, their name and email if they gave any, and the photos that came with it. The form is anonymous on purpose, so \"no name given\" and \"no email given\" are normal.",
            "Which animal is it about? Choose the animal. The list is every resident that has been adopted at some point, including one since returned. The sender's words are only a description, so it is your choice, not theirs — and if they pressed the form on one animal's own page, that animal is already chosen for you.",
            "Put it on the website: tick it to show the news on the animal's public page, and type the words you want shown. What the sender wrote is kept on the record either way and is never published as they typed it — you write what goes public. A first name is optional, one word, never a surname.",
            "Tap Attach to this animal. That one press records the news on the animal, files the photos on their record, and publishes it if you ticked the box. There is no second approval step to find.",
            "Not news for us sets the message aside without putting anything on any animal's record. It stays recorded, so nothing is lost.",
            "The message leaves this screen as soon as you have dealt with it. News you have attached is on the animal's hub under Adoption updates, where it reads as \"Sent through the website\".",
          ],
          callouts: [
            {
              kind: "note",
              text:
                "\"Email did not match anyone\" means the address the message came from is not one of your contacts, so it may not be from the adopter at all. Nothing is wrong with the message — it is a flag to read it carefully before you attach it. A message with no email address is not flagged, because there was nothing to check.",
            },
            {
              kind: "note",
              text:
                "What you can press depends on your cards. Putting news on the website needs the card that approves public text; filing a photo onto an animal needs the card that publishes resident photos, and the button says so rather than failing when you press it. If you can publish text but not approve photos, the words go up straight away and the photos wait for you on Approve photos.",
            },
            {
              kind: "tip",
              text:
                "One sender can send a handful of messages in a few minutes and then has to wait, so nobody can flood this screen. Photos sent through the form are kept apart in Drive, under Website updates, until you attach them — then they move into the animal's own folder.",
            },
            {
              kind: "note",
              text:
                "The signed-in portal an adopter can use at Send us news is still there and still works. Both ways reach you; this screen is only for the ones sent through the public form.",
            },
          ],
        },
        {
          id: "edit",
          title: "Editing a resident's details",
          activity: "resident.record",
          path: "Resident hub → pencil icon",
          steps: [
            "Tap the pencil next to the resident's name.",
            "Change identity fields, adoption flags, bio and background, or press Change picture to choose a different profile photo from their gallery. Nothing changes until you save the form.",
            "The Adoption section also has the two lines written for their public page: the Hook line, one sentence shown under their name (up to 120 characters), and Ideal home, a short paragraph on the home they would thrive in (up to 600). Both are optional — until they are filled in the page simply leaves them out — and both go to Translations like the bio.",
            "Housing on this form lets you record a move at the same time as saving; the dedicated actions on the hub do the same thing with more guidance.",
            "Tap Save changes.",
          ],
          callouts: [
            {
              kind: "note",
              text: "\"Estimated age now\" is the age as of today. Only change it when you have a better estimate — the record keeps ageing from the date you set it.",
            },
          ],
        },
      ],
    },

    // ------------------------------------------------------------------
    {
      id: "housing",
      title: "Housing and where a resident is",
      icon: House,
      intro:
        "A resident is always somewhere: in an enclosure, in hospital, with a foster carer, adopted, or (sadly) deceased. Each change is recorded as a placement with a date, and the full history is on the Housing & Placement History page. Which buttons you see depends on where they are now.",
      topics: [
        {
          id: "move",
          title: "Moving between enclosures",
          activity: "placement.move",
          path: "Resident hub → Housing & Status → Move enclosure",
          steps: [
            "Tap Move enclosure on the hub.",
            "Pick the zone, then the enclosure. Lifecycle statuses (hospital, foster, adoption) are not in this list — they have their own actions.",
            "Enter the move date (today by default) and a note if useful, e.g. \"kennel being repaired\".",
            "Tap Move resident. If the enclosure is nearly full or full you're shown its current and new occupancy and asked to confirm.",
          ],
          screenshot: {
            src: "/manual/resident-move.png",
            alt: "The move resident form with zone and enclosure pickers",
            caption: "Moving a resident. The current location is shown above the picker.",
          },
        },
        {
          id: "hospital",
          title: "Sending to hospital and bringing them back",
          activity: "placement.hospital",
          path: "Resident hub → Housing & Status → Send to hospital",
          steps: [
            "Tap Send to hospital, enter the date admitted and the reason, and tap Send to hospital. Their enclosure is remembered.",
            "You can also start this from a clinic visit on the Clinic Visits page — the date and notes are pre-filled from the visit.",
            "While they're away the Housing card reads \"In hospital · Returns to …\" and Move enclosure is hidden.",
            "When they're back, tap Return from hospital. The enclosure they left from is pre-selected; choose a different one if they need to go into isolation first. Enter the date returned and tap Return from hospital.",
          ],
          screenshot: {
            src: "/manual/resident-hospital.png",
            alt: "The send to hospital form",
          },
        },
        {
          id: "foster-adopt",
          title: "Foster and adoption",
          activity: "placement.rehome",
          path: "Resident hub → Housing & Status → Foster / adopt",
          steps: [
            "Tap Foster / adopt on the hub and choose what's happening: Foster (the shelter stays responsible for medical care) or Adopt (they leave the shelter's care for good).",
            "Pick the carer from the list. Only contacts of type Carer are shown — if the person isn't there yet, tap Add a new carer and enter their name, phone, email and LINE ID. They're saved to Contacts so they can be picked next time.",
            "Enter the date and any notes, then tap Record foster or Record adoption.",
            "A fostered resident can later be adopted (by the same or a different carer), moved to another carer, or sent to hospital. An adopted resident can only be returned.",
            "If a resident comes back, tap Return to shelter and choose the enclosure they're going into.",
          ],
          screenshot: {
            src: "/manual/resident-rehome.png",
            alt: "The foster or adopt form with the carer picker",
            caption: "Foster or adopt. The hint under each option explains the difference.",
          },
          callouts: [
            {
              kind: "note",
              text: "Adopted residents disappear from the public adoption page automatically. Fostered residents stay listed, because foster-to-adopt is common.",
            },
          ],
        },
        {
          id: "deceased",
          title: "Recording a death",
          activity: "placement.death",
          path: "Resident hub → broken-heart icon next to the pencil",
          steps: [
            "Tap the broken-heart icon beside the pencil on the hub.",
            "Enter the date of death, the cause and any notes. The page lists exactly what will happen.",
            "Tap Record death and confirm.",
            "The resident's status becomes Deceased; future clinic visits are cancelled, prescriptions ended, and they leave the public pages. Their record can still be added to and changed with the same buttons and cards as before, for example to record a weight or a visit from old paperwork, but nothing can be dated after the day they died (bills are the exception) and they cannot be moved. If you record a death on a date earlier than an entry already on the record, the system refuses and names the entries. Changes to their details or photos refresh the archive files below. Their Drive folder moves to Residents/Deceased/ with a summary PDF and an offline index page — the hub shows links to these, and a Retry button if Drive was unavailable. If you change the bio or photos afterwards and Drive can't be updated, the page warns you that the PDF and index are out of date; tap Refresh archive on the banner to try again.",
            "Checked end to end on 2 October 2026: after a death, adding a photo, changing the bio, choosing a different profile photo and removing a photo each updated both the summary PDF and the offline index in Drive within a few seconds. The out-of-date warning only shows at the moment you make the change and is gone once the page is reloaded, so if you see it, press Refresh archive before leaving. A phone photo (HEIC) chosen as the profile is turned into a picture for the PDF by Drive; if the PDF still could not get the picture, the page says so at the moment you choose it — pick a JPEG or PNG photo instead, or press Refresh archive. A resident whose first archive never finished is not archived by a later edit — use Retry archiving on the hub, which includes everything saved so far.",
          ],
          screenshot: {
            src: "/manual/resident-deceased.png",
            alt: "The record death form listing what recording a death does",
          },
          callouts: [
            {
              kind: "warning",
              text: "Double-check you have the right resident before confirming. Withdrawing a recorded death afterwards needs \"Withdraw a death recorded in error\", and the mistake stays in the resident's history.",
            },
          ],
        },
        {
          id: "undo-deceased",
          title: "Withdrawing a death recorded in error",
          activity: "placement.death_withdraw",
          path: "Resident hub → deceased banner → Withdraw this death",
          steps: [
            "On the hub of the resident recorded as deceased, tap Withdraw this death at the bottom of the banner.",
            "Check where they'll go back to — the enclosure or carer they were with when the death was recorded — and say why it was recorded in error. The reason is required.",
            "Tap Withdraw death and confirm.",
            "The resident is back where they were, the clinic visits the death cancelled are scheduled again, the prescriptions it ended get their old end dates back, and their record can be edited again. The Drive folder moves back under Residents/ and the generated summary PDF and index page are deleted — a Retry appears on the hub if Drive was unavailable.",
          ],
          callouts: [
            {
              kind: "note",
              text: "This is for a death that didn't happen — the wrong resident, or a slip. Both the death and the withdrawal stay in the Housing & Placement History, dated when they were made. If the death did happen but a detail is wrong, this isn't the tool. To add a bill or a note after a death, open the record instead — undo is only for a death recorded in error.",
            },
          ],
        },
        {
          id: "placement-history",
          title: "Placement history",
          activity: "resident.record",
          activityLevel: "read",
          path: "Resident hub → Housing & Status card",
          steps: [
            "Tap the Housing & Status card title to open Housing & Placement History.",
            "Every placement is listed newest first with its type (intake, moved enclosure, sent to hospital, fostered…), dates, carer and notes.",
          ],
          screenshot: {
            src: "/manual/resident-housing.png",
            alt: "The housing and placement history page",
          },
        },
      ],
    },

    // ------------------------------------------------------------------
    {
      id: "medical",
      title: "Medical records",
      icon: HeartPulse,
      intro:
        "Six kinds of medical record hang off each resident. All of them are reached from the resident hub's medical cards, or from a clinic visit so the record is linked to that visit. Each kind is its own card: reading it and adding to it are the Read and Edit of that card, as noted under each one.",
      topics: [
        {
          id: "immunizations",
          title: "Logging immunizations",
          activity: "medical.immunizations",
          path: "Resident hub → Immunizations → Log immunization, or tick residents on the list",
          intro:
            "One form records any number of vaccines for any number of residents — a litter's first shots, or a whole enclosure's rabies boosters.",
          steps: [
            "Choose the residents: pick them individually, or use Add all in zone / Add all in enclosure.",
            "Tick the immunization types given. Mandatory ones are marked; each type's repeat interval is set on the Immunization Types page. The list shows names only — what a vaccine costs is kept on that page and is not shown on this form, even to people who can log immunizations.",
            "Enter the date administered, who gave it, and any notes. The notes apply to every record in the batch.",
            "The button tells you how many records will be created. Tap it, and a table shows each resident, vaccine, and its next-due date.",
          ],
          screenshot: {
            src: "/manual/immunizations-new.png",
            alt: "The log immunizations form",
            caption: "Log immunizations. The count on the button is residents × immunization types.",
          },
          callouts: [
            {
              kind: "tip",
              text: "A resident's Immunizations card goes red when a mandatory vaccine hasn't been recorded, and names what's missing.",
            },
            {
              kind: "tip",
              text: "For one resident, the assistant is quicker: type \"Panda had rabies today\" and it is recorded as you press Send, with a reply saying which vaccine went in and on which day. Say only \"vaccinated\" and you get a card to tick the vaccines on. See Asking the assistant.",
            },
          ],
        },
        {
          id: "vet-visit-record",
          title: "Clinic visits: opening a visit",
          activity: "medical.visits",
          activityLevel: "read",
          path: "Resident hub → Clinic Visits → tap a visit (also Appointments, Upcoming visits and a clinic's page → Open)",
          intro:
            "Every clinic visit has its own page. Tap anywhere on a visit's card on the resident's Clinic Visits list, or Open on Appointments, Upcoming visits or a clinic's page, and you see the whole visit in one place. It opens for anyone who may look at clinic visits, including for a resident who has died.",
          steps: [
            "The top shows the resident (tap them to go to their hub), then the clinic, doctor, date and time, status, reason, notes and cost.",
            "Bill photos and the doctor's report come next. Tap a photo to see it large; a PDF opens in its own tab.",
            "Under Recorded at this visit are the blood tests, procedures, prescriptions and weight that were logged against the visit. Tap one to open that part of the resident's record.",
            "At the bottom are the buttons you may use: Edit, Log blood test, Add prescription, Log weight and Log procedure. They are not shown if your cards only let you look.",
            "A vet sees only their own clinic's visits. Another clinic's visit says so and shows nothing else.",
          ],
        },
        {
          id: "vet-visit-report",
          title: "Clinic visits: adding the doctor's report",
          activity: "medical.visits",
          path: "Resident hub → Clinic Visits → tap a visit → Doctor's report",
          steps: [
            "Open the visit, find Doctor's report and tap Add report.",
            "On a phone the camera opens: photograph each page of the paper report. You can also choose several photos at once, or a PDF.",
            "If you want, change the report's date (it starts as the visit's date) and type a short note before you tap Add report. They apply to the pages you add next.",
            "Each page shows as a small picture or a PDF card. Tap a picture to see it large; a PDF opens in its own tab. Remove asks you first.",
            "The report is filed in the animal's own Medical folder in Google Drive, named with the date, so it can be found without the app, and the resident's Clinic Visits list says how many pages the visit has.",
          ],
          callouts: [
            {
              kind: "note",
              text: "The report is private. It is never on the public website or in a campaign, and it is not a bill: it does not appear in the Bills inbox. If one booking covered two animals, they are two visits, so add the report to each visit.",
            },
          ],
        },
        {
          id: "vet-visits",
          title: "Booking and recording clinic visits",
          activity: "medical.visits",
          path: "Resident hub → Clinic Visits → Book clinic visit, or the Book a vet appointment button on Upcoming visits, Appointments and a clinic's page",
          steps: [
            "You can start a booking from the resident, or without one: the Book a vet appointment button at the top of Upcoming visits, Appointments and each clinic's page opens the same form with no resident chosen (from a clinic's page, with that clinic already chosen). The button shows only if you are allowed to book visits.",
            "Choose one or more residents and the clinic (clinics are set up on the Clinics page). If you know which doctor will see them, type their name in Doctor — it is optional. The doctors on that clinic's list are offered as you type, so pick one rather than spelling it a new way. A name that isn't offered is added to the clinic's list when you book.",
            "Enter the date and time. Use a past date to record a visit that already happened, including emergencies.",
            "Give the reason, set the status and add notes. The status follows the date you enter — a past date sets Completed, a future one Scheduled — but it is yours to change: choose Scheduled for a past visit you can't yet confirm took place.",
            "Tap Book clinic visit. With one resident you go straight to their Clinic Visits page, where the new visit is listed; with several, back to the Residents list.",
            "On the resident's Clinic Visits page each visit has three buttons. Records shows everything recorded at that visit: blood tests, prescriptions, procedures, weight, the doctor's report and bills. Attach document takes a photo or PDF: you say whether it is the doctor's report, a prescription, a procedure or a blood test. Actions lists what else you can do (edit the visit, add or correct the weight, send the resident to hospital, add a blood test, prescription or procedure), and each opens as a pop-up. You only see what your cards allow. A visit still to come offers no prescription or weight — those are recorded once the visit has happened.",
            "After the visit, tap Edit on its row to mark it Completed (or Cancelled), fix the date or clinic, add the doctor who saw them. The visit's cost is not typed here: it comes from the bill, when someone enters it on the Bills page with a vet treatment line naming the animal and this visit. If you can enter bills, open the visit and tap Add a bill: the form arrives with the animal, the visit and its date filled in, and takes the invoice photo or PDF. The clinic's hub totals those costs for the period shown.",
          ],
          screenshot: {
            src: "/manual/vet-visit-new.png",
            alt: "The book clinic visit form",
          },
          callouts: [
            {
              kind: "tip",
              text: "To see every coming visit at every clinic in one place, open the Vet visits page. It is a list by day (Today, Tomorrow, then each date) with the resident's photo, the clinic, the doctor and the time; on a computer you can switch to a week or month calendar. Visits that are past but still Scheduled sit in an Overdue group at the top. Tap Hide overdue to put that group away — the page says how many are hidden, and your choice is remembered on that device only. Use the clinic list to look at one clinic, and the Show completed and Show cancelled buttons to include those. There is no Add to Google Calendar button any more: every booked visit goes into the shelter calendar by itself, so a button only made a second, unconnected copy. The shelter calendar is one the app makes itself in your shelter's Google account when an admin connects Calendar in Settings; it is listed on the left of Google Calendar under My calendars, and visits do not go on the account's main calendar, so look there if they seem to be missing. To see visits in your own calendar, ask an admin to share the shelter calendar with you. On the resident's Clinic visits list (where booking takes you) each Scheduled visit says where it stands: In the shelter calendar, Not in the shelter calendar yet (it is sent again within 15 minutes; Retry tries now), or that the calendar is not switched on in this app, in which case tell an admin. Once the shelter calendar is connected, every booked visit goes into it by itself, titled with the clinic and the resident (for example Novel - Blackie), starting at the visit time and lasting an hour; moving or cancelling the visit changes or removes that entry within seconds, and nobody has to press anything. The entry holds the resident's name, the clinic, the reason for the visit (a Reason line, only when one was written; the visit's notes are never sent) and two links: one to the visit and one to the resident's record, which opens only for someone signed in who may see it. Anyone who can open the shelter calendar can read the reason, on their phone too, so write it for them. A new booking or an edit usually shows in the calendar within a minute, and at the latest within 15 minutes; changing only the reason in the app updates the entry the same way. A reason typed into Google Calendar is not copied back into the app, and the app puts the entry back as it was. If the calendar cannot be reached, the visit is still saved; it shows Not in the shelter calendar yet with a Retry, and the app tries again by itself every 15 minutes. It works the other way too: drag one of these entries to another time in Google Calendar and the visit moves to that time within about 15 minutes; delete one and the visit is cancelled (it is kept, with the note Cancelled from Google Calendar, so it can be set back to Scheduled) and every admin is emailed so a slip is noticed. Changing an entry's length, title or description does nothing and is put back. You can also book a visit from Google Calendar: add an entry to the shelter calendar titled with the clinic, a dash and the resident, for example Novel - Blackie (the clinic can be one word of its name; a resident can be named by name, Thai name or R-code). Several residents at one time go after the dash, separated by commas: Novel - Blackie, Mom makes two visits. Give the entry a start time; the visit appears in the app within about 15 minutes, noted Created from Google Calendar, and the entry is renamed to the usual form and from then on moves and cancels with the visit. The app never guesses: if the clinic or a resident is not found, a name fits two residents, a resident has passed away or been adopted, the entry is all-day, or the title has no dash, nothing is booked. The entry waits under Calendar entries to confirm at the top of Vet visits (for whoever books visits): pick the clinic and the resident from the choices and press Create visit, or press Dismiss to leave the entry alone and hide it. Entries already in the calendar before this was switched on, and any other entry that is not a visit (a staff meeting, say), also show there until dismissed; they are never booked on their own. If a visit was changed in the app and in the calendar at once, the app's version wins.",
            },
            {
              kind: "note",
              text: "A visit whose date has passed but is still Scheduled shows as overdue on the hub and the Clinics pages until its status is updated. That is why the status is a choice and not worked out from the date: Scheduled means nobody has confirmed the visit happened, Completed that it did, and Cancelled that it didn't.",
            },
            {
              kind: "note",
              text: "On a login that works by its own clinic, the form offers only your own clinics: one clinic is shown by name, two or more are a short list to choose from. The Doctor field is you — filled in and locked, because a visit you record is yours; every other login still chooses any doctor at the clinic. If your account hasn't been linked to a doctor yet the form says so — ask a shelter admin to link it (Accounts and roles).",
            },
          ],
        },
        {
          id: "prescriptions",
          title: "Adding a prescription",
          activity: "medical.prescriptions",
          path: "Resident hub → Prescriptions → Add prescription",
          steps: [
            "Pick the medication from the list (adding a new one here, with what one unit is — tablet, ml, drop… — needs the card for the medication list). The list is kept tidy on the Medications page, by a login whose cards include the setup lists.",
            "Enter the dose per administration and choose which days it is given: every day or every few days, on chosen days of the week (for example Monday and Thursday), on chosen days of the month (for example the 1st and the 15th; a month without that day uses its last day), or as needed. For every few days, weeks or months, type how many in the Every box: 2 weeks on Monday is every other Monday.",
            "Under it, tick the times of day the dose is given: Morning, Lunch, Evening and Night (about 10 pm). Each ticked time is one dose on every day you chose, so four times a day is the most. Each ticked time gets its own amount box, so two in the morning and one in the evening is fine; leave a box blank to use the Dose above. If a dose is needed more often than four times a day, write it in the notes: staff give it, but the medicine forecast does not count it. An as-needed prescription shows no times and is not counted in the forecast.",
            "If the doctor wrote a dose per kilogram, type it under Dose by body weight: the app works out the dose from the latest weight on file (shown with its date) and the medicine's strength, and puts it in the Dose box for you to check. Without a weight or a strength it says which is missing, and you type the dose.",
            "Set the start date, and an end date if it's a course; leave the end blank if ongoing.",
            "If the animal is already on that medicine, the form says so. Tick Replace to end the old course the day before the new one starts, or tap Cancel. Tick The owner supplies this medicine when the shelter does not buy it.",
            "To copy a prescription from a doctor's report, open the clinic visit and tap Add prescription from this report under it. The same form opens, already linked to the report and the visit.",
            "Optionally link the clinic visit that prescribed it and add notes such as \"give with food\". Only visits up to today are offered: a prescription belongs to a visit that has happened, and one still to come can be linked once it has.",
            "Tap Save prescription. The resident's Prescriptions page separates Current from Expired.",
            "To change one later, tap Edit on its row — same form, prefilled. To stop a course early, tap End today on a current row; it sets the end date to today and the medication drops out of the forecast from tomorrow.",
          ],
          screenshot: {
            src: "/manual/prescription-new.png",
            alt: "The add prescription form",
          },
        },
        {
          id: "diet",
          title: "Recording a resident's diet",
          activity: "medical.diet",
          path: "Resident hub → Diet → Add diet",
          steps: [
            "Pick the diet from the list (Standard, Diabetic, a prescription diet…). A diet is a recipe of ingredients, and once you pick one the hint under Portion lists what goes in the bowl for this resident's size. The diets and their amounts are kept on the Diets page, by whoever holds the Set up diets card; Management sets the costs on the Diet stock page.",
            "Enter the meals a day. Leave Portion blank to feed the full recipe, or enter a multiplier for this resident — 0.75 for three-quarters, 1.25 for a quarter more. It applies to every ingredient in the diet. Meals a day only says how the day's amount is split at the bowl; it does not change the total.",
            "Set the start date, and an end date if it's for a fixed period; leave the end blank if ongoing. Add notes such as allergies or \"soak before serving\". A resident can have several diets running at once.",
            "Tap Save diet. The resident's Diet page separates Current from Past, and the hub's Diet card shows what they're on now.",
            "To change one later, tap Edit on its row. To stop one, tap End today on a current row — it drops out of the food forecast from tomorrow.",
          ],
          screenshot: {
            src: "/manual/diet-new.png",
            alt: "The add diet form",
          },
        },
        {
          id: "weight",
          title: "Logging weight",
          activity: "medical.weight",
          path: "Resident hub → Weight → Log weight",
          steps: [
            "Enter the weight in kg and the date weighed. The last reading is shown for comparison.",
            "If the weighing happened at a clinic visit, link it so the reading stays with that visit. A visit holds one weight, so visits that already have one aren't offered, and nor are visits still to come.",
            "Tap Save weight. The Weight page charts every reading and shows the change since the previous and first readings.",
            "A resident has one weight per day. If the day you pick already has a reading, the form says so and saving corrects that reading instead of adding a second — this is how a doctor's weight on an animal's intake day replaces the intake weight and links it to the visit. Blank notes and visit keep the reading's own.",
            "To fix a mistyped reading, tap Edit on it on the Weight page (or Edit weight on its clinic visit). Corrections always change the reading itself.",
          ],
          screenshot: {
            src: "/manual/weight-history.png",
            alt: "The weight history page with its trend chart",
            caption: "Weight history. Weigh at intake, at each clinic visit, and whenever condition changes.",
          },
        },
        {
          id: "record-weight",
          title: "Record Weight on a phone",
          activity: "medical.weight",
          path: "Home → Record Weight",
          intro:
            "The weighing page behind the Record Weight tile, built for a phone with the scales in front of you. It shows who to weigh and takes the reading, and nothing else: it does not open the animal's medical record.",
          steps: [
            "Tap Record Weight on your home screen. At the top is Weigh these first.",
            "Weigh these first is everyone the vet saw yesterday or today who has had no weight recorded since that visit. Each one shows its photo, name, R-code, where it lives, and which clinic and what time (\"Novel, yesterday 09:30\"), so you know why it is on the list. The ones waiting longest are first.",
            "Weigh an animal and it leaves the list as soon as you save the reading — the list is what is still outstanding, not a record of the visits. If there is nobody to weigh, the page says so in one line.",
            "Below that, Everyone by enclosure lists every resident in the order you would walk the site, zone by zone and enclosure by enclosure. Anyone in hospital, with a foster carer or out in the community is in one group at the end, under Away from the shelter.",
            "Use the search box at the top to jump to a name or an R-code at any time. While you are searching, Weigh these first shows only the animals that match.",
            "Tap an animal, from either list, and the number keypad opens for its weight. Save, and you are back on the list with a line confirming what was recorded.",
          ],
          callouts: [
            {
              kind: "note",
              text: "A cancelled clinic visit never puts an animal on Weigh these first, and the days are counted on the shelter's clock, so a visit at one in the morning still counts as today. The page shows the visit's clinic and time but cannot open the visit or the animal's medical record — the Head of Medical does not have access to those, and this page does not change that.",
            },
          ],
        },
        {
          id: "procedures",
          title: "Logging a procedure",
          activity: "medical.procedures",
          path: "Resident hub → Procedures → Log procedure",
          steps: [
            "Pick the procedure type — X-ray, ultrasound, spay/neuter, dental… — or add a new type.",
            "Enter the date, link the clinic visit if there was one (leave unlinked for things done on site, like nail clipping), and add notes.",
            "Drop in any X-rays, scans or paperwork, then tap Save procedure — the files upload as part of the save. Files that arrive later go in from the row's Attach files link on the Procedures page.",
          ],
          screenshot: {
            src: "/manual/procedure-new.png",
            alt: "The log procedure form",
          },
        },
        {
          id: "medical-emails",
          title: "Sorting emailed medical documents",
          activity: "medical.triage",
          path: "Home → Medical emails",
          intro:
            "Vet bills, blood tests, procedure results and vet reports can be emailed to the shelter's medical address. They wait here until a person says what each one is. Nothing is read off the document for you yet: you type it.",
          steps: [
            "Open Medical emails. The oldest is first, with how long it has waited. Tap one and use Open the document to read it.",
            "Choose what it is and which resident it is about. A vet bill that covers several animals can be marked Not about one animal.",
            "A vet bill goes to the Bills inbox, where someone with the Bills card adds the price and saves it. No bill is made from this page.",
            "A blood test or procedure result needs its date and type, and can be linked to a clinic visit. A vet report goes on the visit for that date, or on a new visit with its clinic and time.",
            "Tap File it. Use Set aside for junk or a copy. Emails that could not be filed are listed at the bottom: ask the sender to send them again.",
          ],
        },
        {
          id: "blood-tests",
          title: "Logging a blood test",
          activity: "medical.blood_tests",
          path: "Resident hub → Blood Tests → Log blood test",
          steps: [
            "Pick the test type — CBC is preselected as the routine panel; the list (chemistry, thyroid, heartworm, tick-borne, cortisol, urinalysis) is kept on the Blood Test Types page.",
            "Enter the date of the test and, if it was done at a clinic visit, link the visit.",
            "For a CBC or a Blood Chemistry Panel (kidney, liver, protein, sugar and salts), type each value from the report with its unit and normal range. A value outside its range is marked Below range or Above range as you type. Leave anything you cannot read empty; Add another value takes anything else the report prints.",
            "Type the results or the doctor's summary in the notes (optional — you can just attach the scan).",
            "Drop in the lab scan or PDF (several files can go on one test), then tap Save blood test — the files upload as part of the save. A report that arrives later goes in on the Blood Tests page: tap the test to open it, then Attach files.",
            "To follow a value over time, open the resident's Blood Tests page: Results over time has a column for each test date, newest first, with More for the values beyond the standard CBC and chemistry ones. Tap a value's name for its chart, with the normal range shaded.",
          ],
          screenshot: {
            src: "/manual/blood-test-new.png",
            alt: "The log blood test form",
          },
        },
        {
          id: "archive-records",
          title: "Removing a medical record",
          activity: "medical.archive",
          path: "Resident hub → Weight, Prescriptions, Clinic visits or Immunizations",
          steps: [
            "A weight reading, a prescription, a clinic visit or an immunization that was entered by mistake is removed rather than deleted. Tap Remove on its row and, if you like, say why — for example that it was entered on the wrong resident.",
            "A removed record leaves the list and everything built from it: the weight chart, the medication and cost forecasts, stock usage, the vaccinated and in-treatment counts, and the public website. It is not gone. If you remove the newest dose of a vaccine, the resident's next-due date goes back to the dose before it.",
            "Under each list, 'N removed hidden' appears when something has been removed. Tap Show removed to see those records below the live ones, greyed out with the reason, and Restore to bring one back. Hide removed puts the list back as it was.",
            "A removed weight or immunization no longer holds its day, so you can enter the correct one straight away. If you then restore the old one while a new one has taken its day, Restore says so and does nothing; remove or correct the new one first.",
            "Remove is shown only where your cards include \"Remove a medical record entered by mistake, and restore it\". Without it, something entered by mistake is removed by asking someone who holds that card.",
            "Photos and other attachments are not removed this way — they are still deleted from their own row.",
          ],
        },
      ],
    },

    // ------------------------------------------------------------------
    {
      id: "photos",
      title: "Photos",
      icon: Camera,
      intro:
        "Photos live in the shelter's Google Drive, in a folder per resident — the app shows them and uploads into the right place. In Drive a file is named by date and kind (261216 - Shelter photo - IMG_0042.jpg), with the name it arrived with at the end. Adding photos needs \"Add a photo to a resident\", or \"Add a resident's photo to the Shelter folder only\" for the Shelter folder alone. If an upload says photo storage is not connected, nothing is wrong with the photo: the app has lost its link to Drive, so tell an admin.",
      topics: [
        {
          id: "resident-photos",
          title: "Adding resident photos",
          activity: "photos.resident_add",
          path: "Resident hub → Photos",
          steps: [
            "Open the Photos card on the hub.",
            "Choose the Drive folder the batch belongs in and, optionally, the date taken. Where the only photo card held is \"Add a resident's photo to the Medical folder\", photos always go in Medical and there is no folder choice.",
            "Medical photos never appear on the website — use Medical for operations, teeth, wounds and anything else that should stay inside the shelter. Photos in the other folders show on the resident's public page once they are on the website.",
            "Drop photos on the upload area or tap it to choose from your phone. You can select several at once.",
            "If Google Drive is not connected, a photo you add to a resident is held, not lost: it says it is held until Drive is connected, and then it is filed in its place (a Shelter photo still waits for approval). The same applies in Add photos and the Add a file button. A photo with no resident, and a video, need Drive and cannot be held.",
            "A photo with no resident, a place or Don't know either: save for later, is held too while Google Drive is not connected. The screen says Held, not saved. When Google Drive works again it is filed to be named later, and shows under Who's in the photo on Photos to approve. An Admin can see everything that is waiting under System status, Files held for Google Drive, with the reason the last try failed and a Try again now button.",
            "The New blood test, New procedure and New maintenance job forms also take a file while Google Drive is not connected. The record saves, each file is marked Kept, and the page stays open to say the files will be filed when Drive is connected again. If the kept-files area is full or has expired, that file reads as not kept and you can add it later from the record's tab.",
            "The first photo ever uploaded becomes the profile photo. To change it, hover or tap a photo and choose Set as profile photo, or pick one on the Edit page. A Medical photo can't be chosen as the profile photo, because the profile photo is what the website shows. If the first photo was a Medical one, it stays the profile photo inside the app but the website shows no photo — choose one from another folder to give the resident a picture there.",
            "Photos an adopter sent carry a coloured label with who sent them, the date and how they came in, and opening one links back to its update. Once a resident has both kinds, the buttons above the gallery show just the shelter's photos or just the adopters'. Adopters' photos are added from Adoption updates, not here.",
            "Filed a photo under the wrong folder — a Medical photo recorded as Shelter, say? Open it and use Move to folder to refile it, in Drive and in the app together, without losing its date taken or caption. A doctor can only move a photo into Medical, not out of it. Moving the profile photo into Medical is refused — choose a different profile photo first.",
          ],
          screenshot: {
            src: "/manual/resident-photos.png",
            alt: "A resident's photo gallery with the uploader",
          },
        },
        {
          id: "resident-videos",
          title: "Adding resident videos",
          activity: "photos.resident_add",
          path: "Resident hub → Photos",
          intro:
            "Videos live in the same Photos section as pictures, in the same Drive folders, with the same rules. There is no separate place to look.",
          steps: [
            "Open the Photos card on the hub and choose the folder and date, exactly as for photos. Then drop a video on the upload area or tap it and choose one from your phone. You can mix photos and videos in one batch.",
            "Videos can be MP4 or MOV (what an iPhone or Android records), up to 500 MB each, which is about five minutes. A longer or bigger clip is refused with a message before anything is sent. Trim it on the phone, or record two shorter ones.",
            "A video goes straight from your phone to Google Drive in pieces, so it does not have to fit through the app. If the connection drops, the upload says Connection lost and carries on from where it got to when the signal returns; you do not start again. Keep the page open until it says Done.",
            "On the gallery a video shows a play button and its length. Above the gallery, the buttons Photos, Videos and Photos and videos show only the one kind. Tap a video to play it where it is, with the phone's own controls (full screen, pause, skip).",
            "Videos follow the photo rules. A video filed under Medical is never shown outside the shelter. A video added by a login that may not publish waits in Photos to approve until Management approves it. Marking it as posted on social media, moving it to another folder and removing it work as they do for a photo. A video cannot be the profile photo and is not offered for a meme.",
            "Videos are not shown on the public website yet; only photos are.",
          ],
          callouts: [
            {
              kind: "note",
              text: "Videos take a lot of room. System status (Admin) has a Drive space tile showing how much of the shelter's Google storage is used; it turns amber at 80% and red at 95%. A shelter using the CooperJaidee storage sees its own files against its own allocation instead; that figure is corrected every night from the Drive folder, so files added or removed outside the app are included, and it shows the date of the last count. Going over it stops nothing.",
            },
          ],
        },
        {
          id: "posted-on-social",
          title: "Marking a photo as posted on social media",
          activity: "photos.resident_manage",
          path: "Resident hub → Photos",
          intro:
            "Whoever makes the shelter's next Facebook, Instagram, LINE or TikTok post can see at a glance which of a resident's photos have already been used, so nobody posts the same picture twice and a photo that has never been shown gets its turn.",
          steps: [
            "Open the Photos card on the hub. A photo that has been posted carries a green Posted label with where it went (FB, IG, LINE, TT or Other). The buttons above the gallery show just the photos not posted yet, just the posted ones, or all of them. Start from Not posted yet when you are choosing a picture for a new post.",
            "Posted one photo? Tap it to open it, then tap Mark as posted. Choose where it was posted, check the date (it starts on today), paste a link to the post if you have one, add a note if it helps (\"boosted\", \"campaign for Chao Guay 2\"), and tap the green button. The photo gets its label straight away.",
            "Posted several at once? Tap Select photos above the gallery, tap each photo you posted (Select all shown picks every photo on screen), then tap Mark as posted and fill in the same details once. Every selected photo is recorded with them. Tap Done to leave selecting.",
            "Opening a posted photo lists each time it was posted, with Open post where a link was saved. Posted the same photo twice, on two platforms or on two days? Mark it again: each post is kept, and the label shows every place it went.",
            "Marked the wrong photo? Open it and tap Undo next to that post. The record is removed; the photo itself is untouched.",
            "Medical photos can be marked too, for the times a campaign's photo goes out. Marking only records where a photo went: it never puts a photo on the website. A Medical photo stays off the website whatever is recorded here.",
          ],
          callouts: [
            {
              kind: "note",
              text: "Mark as posted and Undo are shown only where your cards include \"Refile or remove a photo, choose the profile photo\". Everyone who can see the photos sees the Posted labels, so anyone can tell which pictures have been used.",
            },
          ],
        },
        {
          id: "approve-photos",
          title: "Approving photos",
          activity: "photos.resident_publish",
          path: "Home → Photos to approve",
          intro:
            "A photo filed by someone who may not publish waits here until you have looked at it. Nothing waiting is shown on the website.",
          steps: [
            "Tap Photos to approve on your home screen. The number on it is how many photos are waiting. You can also reach it from a resident's Photos section, which says when that resident has photos waiting. If you can open What is waiting, open it and tap a photo line; Public face then has no separate Photos to approve tile.",
            "The page shows 20 photos at a time, the ones that have waited longest first. Use Next and Previous, above and below the photos, to see the rest.",
            "Each photo is shown large, with the resident's name and code, who added it and when. Look at the picture: is it the right animal, and is there anything in it the shelter would not want to show?",
            "Tap Approve to approve that one photo. It can then be shown on the website, and can be chosen as the resident's profile photo.",
            "To approve several at once, tick the box under each photo you have looked at, then tap the Approve button at the bottom. It asks you to confirm and names the residents. There is no tick-everything button on purpose.",
            "Tap Remove to delete a photo you do not want. It asks first, then deletes the file from the shelter's Google Drive (it stays in Drive's bin for 30 days).",
            "Filed under the wrong animal? Tap Wrong animal? on that photo, then tap the right one. The photo moves and keeps waiting for approval.",
            "Photos tagged to an enclosure, because the person did not know which animal it was, are listed first. See Adding photos: if you don't know the resident, below.",
            "The screen has tabs: Resident photos, Who's in the photo (the enclosure photos), Event photos and Page changes. You only see the tabs your cards let you decide. Page changes are edits to the website's pages drafted by someone who may not publish: read what they changed, then tap Publish to put it on the website, or Discard to throw it away. The website does not change until you publish.",
          ],
          callouts: [
            {
              kind: "note",
              text: "Approving is recorded with your name and the time. Approving needs \"Approve or remove the photos waiting in Photos to approve\". Without it you can see your photo is waiting, but not approve it.",
            },
          ],
        },
        {
          id: "add-photos-quick",
          title: "Adding photos: the quick way",
          activity: "photos.resident_add",
          path: "Home → Add Shelter Photos",
          intro:
            "Photo first, then the resident: you do not have to find the resident before you take the picture. The hub's Photos card still works the same.",
          steps: [
            "Tap Add Shelter Photos on your home screen, then Take a photo, or Choose from phone to pick several at once.",
            "Your photos appear as small pictures with \"Not tagged yet\" on them. The count above them (for example \"3 of 5 tagged\") tells you how many are done.",
            "Tap a photo, then tap who is in it. Search by name, R-code or enclosure, or tap one of the quick choices: the residents you tagged last, and the others in the same enclosure. The photo is saved to that resident straight away, and the next photo is picked for you.",
            "Five photos of one dog? Tap All to the same resident, then tap the dog once. Tap One photo at a time to go back.",
            "Two dogs in one picture? Tap the photo again and tap the second dog. The photo is saved once for each of them.",
            "Check the Folder above the photos. It starts on Shelter. Medical photos never go on the website. If your cards let you file only in Medical, that is the only choice.",
            "A photo that says Not saved has a Try again button. Leave the page only when every photo is tagged and saved: if you try to leave with photos still waiting, the app asks first.",
          ],
          callouts: [
            {
              kind: "note",
              text: "You only see Add Shelter Photos where your cards let you add a resident's photos. Opening the address without that card is refused.",
            },
            {
              kind: "note",
              text: "If your cards include \"Add a resident's photo to the Shelter folder only\" but not approving, there is no Folder choice: every photo goes in Shelter, and it waits for someone holding \"Approve or remove the photos waiting in Photos to approve\" before the website can show it. Anyone who can read the resident's Photos tab sees it marked Waiting for approval; it cannot be the profile photo until it is approved.",
            },
          ],
        },
        {
          id: "add-photos-unknown",
          title: "Adding a photo",
          activity: "photos.shelter_add",
          path: "Home → Add Shelter Photos",
          intro:
            "Take a photo at the shelter and say who is in it. If you know the animal, name them; if you do not, say where you were standing (an enclosure, or only a zone) and whoever approves photos chooses the animal. Either way the photo is not shown to anyone outside the shelter until it has been approved.",
          steps: [
            "Tap Add Shelter Photos, then take or choose the photo, and tap it.",
            "If you know who it is, tap I know who it is, then tap the resident in the photo. The photo is saved against that animal and the next photo is picked for you.",
            "If you do not know who it is, tap I don't know who it is. Tap the zone, then tap the enclosure you were in, or Somewhere in this zone if you know only the zone. The enclosures you tagged last are at the top, so a walk round one zone is quick. The photo is saved at once, and the next photo is picked for you.",
            "If your cards give you the Foster or Adoption folder, choose it before you tap the place: I don't know who it is is offered there too, and the photo is filed in that folder once the animal is chosen. Medical photos always need the animal's name.",
            "Choose from phone also takes videos (MP4 or MOV). A video with no name is saved the same way, and needs Google Drive to be connected.",
            "Many photos from one enclosure? Tap All to the same resident, then tap the enclosure once.",
            "A photo you gave a place appears for approval as Taken in that enclosure or zone, resident not chosen, with its folder type and any note on it. Whoever approves photos is shown the animals that were recorded there that day, each with their own photo, or can search for anyone else. A zone can have many animals: type in Find a name in this list to shorten it. One photo can be given to several animals.",
            "When they choose, the photo is filed in each animal's folder of that type (Shelter, Foster or Adoption) and approved. They can instead choose Keep it off the website: the photo is still filed, but it is not approved. They can also discard a photo.",
          ],
          callouts: [
            {
              kind: "note",
              text: "The list of enclosures shows the places where an animal is living now. If the enclosure you were in is empty, it may not be in the list: ask whoever approves photos to add the photo to the animal instead.",
            },
            {
              kind: "note",
              text: "A photo not assigned to an animal within 30 days appears on the System status page under Photos with no resident.",
            },
          ],
        },
        {
          id: "memes",
          title: "Memes: adding one and recording where it went",
          activity: "social.library",
          activityLevel: "read",
          path: "Home → Meme library (or the Memes page)",
          intro:
            "The meme library keeps the memes the shelter makes elsewhere (a phone app, Canva) and a record of where each one has been posted, so nobody posts the same joke twice and the next post is easy to pick. Memes are never shown on the website: they can be made from medical or sad photos, and a joke needs its context.",
          steps: [
            "Tap Meme library on your home screen. The newest memes are first. Under each one you see the places it has been shared (the Facebook, Instagram, LINE or TikTok mark) or Not shared yet.",
            "To find one, type a word from its caption in the search box, or filter by the resident in it, a tag, or where it was shared. Choose Not shared yet under Shared on to see what is still waiting to be posted. Clear filters takes the filters off.",
            "To add a meme, tap Add a meme, then Choose from phone or photo library and pick the image you saved from the app you made it in. Give it a title, the caption you post with it (English and Thai are separate boxes, both optional), the residents who are in it (none, one or several) and some tags separated by commas. Tap Save meme.",
            "Tap a meme to open it. Download saves the image to your phone so you can post it. Each resident's name is a link to their page, and the resident's page has a short Memes list of its own.",
            "When you have posted it, tap Record a share, choose where, check the date (it starts on today), paste the link to the post if you have it, add a note such as \"boosted\" if you like, and tap Record share. The meme now shows that place in the library.",
            "Edit changes the title, captions, residents and tags; the picture itself cannot be changed, so a new version is a new meme. Archive takes a meme out of the library and off the residents' pages without deleting it; its page still opens and Bring back restores it.",
          ],
          callouts: [
            {
              kind: "note",
              text: "Making a meme: Make a meme in the library opens tabs for where the photo comes from: Residents, Outreach, Maintenance jobs, Projects, Website, or Upload a photo from your phone. You only see the tabs for pages you can already open, and medical photos are never offered. Each meme remembers where its photo came from; the library has a Photo from filter, and Make a meme also sits under photos on an outreach note and a maintenance job. An uploaded photo is used only for that meme.",
            },
            {
              kind: "note",
              text: "Who can see the library is a Settings choice: the Meme library card under Who does what gives a role the whole library (browse, add, record shares, archive). Until Admin ticks it onto a role, only Admin can open it. A role that only needs to browse and download gets the activity at Read.",
            },
            {
              kind: "warning",
              text: "A meme can only ever be seen by a signed-in login that holds the library. It is never on the website, and a link to a meme image does not work for anyone else.",
            },
          ],
        },
        {
          id: "meme-maker",
          title: "Memes: making one",
          activity: "social.library",
          path: "Meme library → Make a meme (or a resident's Photos → open a photo → Make a meme)",
          intro:
            "Make a meme puts words on a resident's photo and saves it straight into the meme library with that resident already tagged. The original photo is never changed. Medical photos are never offered, and the app refuses them even if one is chosen another way.",
          steps: [
            "Start from a photo: on a resident's Photos tab, open a photo and tap Make a meme. Or tap Make a meme in the Meme library, choose the resident, then one of their photos.",
            "Type the Top text and the Bottom text. English and Thai both work, and the picture updates as you type. Long text wraps onto more lines and shrinks to fit instead of running off the edge.",
            "Choose a Text style: Classic (white letters with a black outline), Caption bar (the words in a white bar under the photo) or Speech bubble (the top text in a bubble above the animal).",
            "Choose a Crop: Square (for Instagram), 4:5 or Original. The photo is cropped from the middle.",
            "Leave Put the shelter logo in a corner ticked so the shelter's name goes with the meme wherever it is shared. Untick it only when you have a reason.",
            "Tap Save to the library. The meme opens in the library, ready for Download and Record a share.",
          ],
          callouts: [
            {
              kind: "warning",
              text: "Think before you post. A joke made from a sad or sick animal reaches the internet under the shelter's name. Photos filed under Medical cannot be made into memes, and neither can photos still waiting for approval.",
            },
          ],
        },
        {
          id: "reels-add",
          title: "Reels: adding one and recording where it went",
          activity: "social.reels",
          activityLevel: "read",
          path: "Home → Reels",
          intro:
            "The reels library keeps the shelter's short videos to post on Facebook, each with a description whose #tags name the animals in it. Reels are never shown on the website. A card that only browses can look through the reels, play and download one, and sees none of the buttons below that change anything.",
          steps: [
            "Tap Reels on your home screen. The reels are listed with a Play button, their description and where each has been posted, or Not posted yet.",
            "To add one, tap Add a reel, then Choose from phone or photo library and pick the video (an MP4 or iPhone video up to 500 MB). It goes straight to Google Drive, so a long clip can take a few minutes; if the connection drops it tries again by itself.",
            "Write the Description, the words you post with it. Type # and an animal's name to tag that animal; any other #word is kept as a hashtag.",
            "Check the Date taken. It is not read from the file, so it is whatever you enter. Tap Save reel.",
            "Tap a reel to open it. Download saves the video to your phone so you can post it. When you have posted it, tap Record where it was posted.",
            "Edit changes the description, the date and the animals in it.",
          ],
          callouts: [
            {
              kind: "note",
              text: "Archiving a reel, bringing one back and taking a post record off need the Reels library card, which does everything. A card that only adds and changes reels does not show those buttons.",
            },
          ],
        },
      ],
    },

    // ------------------------------------------------------------------
    {
      id: "enclosures",
      title: "Enclosures",
      icon: Fence,
      intro:
        "Enclosures are the kennels, catteries and runs, grouped into zones. This is the quickest way to find who's where on a phone, and where enclosure repairs are logged.",
      topics: [
        {
          id: "browse-enclosures",
          title: "Browsing by zone and enclosure",
          activity: "facility.enclosures",
          activityLevel: "read",
          path: "Enclosures",
          steps: [
            "Open the Enclosures page. Tap a zone chip to show only that zone, search by enclosure name, or sort by zone, name or Fullest first. The search box is at the top; the zone chips, the sort and Has open maintenance are under Advanced filters, which starts closed, and what is narrowing the list shows as small tags you can remove. QR codes is under Actions. Zone shows the zones and their enclosures in the shelter's own order, set on the Zones page and the Enclosures page; Name is A-Z with numbers in order (2 before 10).",
            "The zone chips are one row: a chip for each zone at the shelter, in the shelter's order, then one Off-site chip for every zone away from it. You can pick more than one — tap a chip to add it and tap it again to take it off; All zones clears them and shows everything. Off-site takes in every zone not ticked Internal on the Zones page, so a new off-site zone is under it as soon as it is added. Hospital, Unassigned and Fostered are statuses rather than places, so they are not shown here; find those residents with the chips on the Residents list.",
            "Under each zone's name is a line of figures: On-site or Off-site, how many enclosures, how many residents, and how many spaces are free. \"All zones\" above the list gives the same totals. Spaces free adds up capacity minus residents for each enclosure that has a capacity; a full or over-capacity enclosure counts as none, and enclosures with no capacity set are left out and mentioned. Hospital, Unassigned and Fostered are not counted. When a search, zone chip or the open-maintenance tick narrows the list, the figures cover only what is shown and the line says \"showing 4 of 12 enclosures\".",
            "Each card shows how many residents are in the enclosure against its capacity — green for space available, orange for nearly full or full, red for over capacity.",
            "Tick Has open maintenance to show only enclosures with a job that isn't Completed; it works alongside the zone chips, search and sort, and the address keeps it, so a filtered view can be bookmarked or shared. It counts jobs logged on the enclosure itself — a zone-wide job doesn't put every enclosure in that zone on the list; it stays as the zone-wide count beside the zone's name. Hospital, Unassigned and Fostered are hidden while it's ticked.",
            "A card with residents on a special diet — any current diet other than the shelter's standard one — shows a bowl-and-cutlery icon with how many, such as \"2 special diets\". Tap it (or hover on a computer) to see who. The card's colour is left to capacity.",
            "An enclosure with open maintenance shows a spanner and the number of open jobs in the corner of its card (hold the pointer over it, on a computer, for \"3 open maintenance jobs\"); an enclosure with none shows nothing there.",
            "Tap a card to open the enclosure: its notes, every resident in it with a thumbnail, and its open maintenance jobs. A resident on a special diet has the diet's name under their thumbnail.",
          ],
          screenshot: {
            src: "/manual/enclosures.png",
            alt: "The enclosures browser with zone chips and occupancy bars",
          },
        },
        {
          id: "facility-setup",
          title: "Facility set-up on one page",
          activity: "facility.enclosures",
          activityLevel: "read",
          path: "Place and things → Facility set-up",
          steps: [
            "Facility set-up shows your zones with their enclosures, how many spaces are free, and buttons to print the QR codes and playing cards. It shows only the parts your cards allow.",
            "If your cards let you change enclosures, it also shows which enclosures are on the map, with buttons to add or edit zones and enclosures and to edit the map. Tap an enclosure to open it.",
          ],
        },
        {
          id: "kennel-tags",
          title: "Printing enclosure QR codes",
          activity: "facility.enclosures",
          activityLevel: "read",
          path: "Enclosures → QR codes",
          steps: [
            "Open Enclosures, tap Actions, then QR codes (or open Facility set-up and tap QR codes). It makes a square tag for every enclosure, with its name above a QR code that opens that enclosure.",
            "Download sheet saves one picture file (SVG) with every tag laid out four across, for printing. Download everything saves a zip with that sheet, one file per tag, a spreadsheet (tags.csv) and a numbered list of the links (typing-list.txt) for whoever makes the plates.",
            "Print at actual size (100%): each plate is 100 mm square. Scan one with a phone before printing or making the rest. A large shelter's sheet is very tall, so a print shop or one file per tag may be easier than a home printer.",
            "Renaming an enclosure changes the name on its next tag, not its link: a tag already on the wall still opens the same enclosure.",
          ],
        },
        {
          id: "playing-cards",
          title: "Printing the residents' playing cards",
          activity: "facility.signage_print",
          activityLevel: "read",
          path: "Residents → Actions → Playing cards, or Facility set-up → Playing cards",
          steps: [
            "Open Residents, tap Actions, then Playing cards (or open Facility set-up and tap Playing cards). Tick the animals you want. The search box finds them by name or code.",
            "Only animals with a photo approved for the website are listed, because a card needs one. A line under the list says how many are not shown. If you search for one of them, the page tells you it has no photo.",
            "Each chosen animal shows its card as it will print: photo, name and Thai name, sex, year of birth (Western and Thai, marked ~ because it is worked out from an estimated age) and the temperament note. Tap another picture to change the photo. Only photos approved for the website are offered.",
            "Read the notes under each card. A description with no approved translation yet prints in the one language it has, and a note too long for the card is cut off.",
            "Tap Print the sheet. Choose A4, scale 100% and no headers or footers. There are ten cards to a sheet.",
            "Tap Download the chip list. It has the link to write onto each card's chip, in the same order as the sheet: left to right, then down. Write one chip, tap it with a phone and check the right animal opens before doing the rest.",
          ],
        },
        {
          id: "enclosure-map",
          title: "Finding your way round on the map",
          activity: "facility.enclosures",
          activityLevel: "read",
          path: "Enclosures → Map",
          steps: [
            "Open Enclosures and tap Map, next to List at the top. The Map button only appears once the shelter's hand-drawn plan has been loaded for at least one zone. Plans are added and replaced on the Facility map page, and a new or replaced plan shows here the next time you open the map.",
            "The first plan is the whole shelter, with each zone outlined. Tap a zone to open that zone's own plan straight away; each zone shows how many residents it has. On a zone's plan, tap ← Shelter overview above it to go back, or use the buttons to go across to another zone. A zone with no plan yet opens its list of enclosures instead.",
            "On a zone's plan, each enclosure is a coloured shape, with nothing written over it so the numbers on the drawing stay readable. The colour is how full it is — green for space available, orange for nearly full or full, red for over capacity. Small icons inside the shape show what needs attention: the pill a resident on medication (staff and managers only), the bowl-and-cutlery icon a resident on a special diet, and a spanner an open maintenance job. An enclosure with none of these has no icons.",
            "Tap an enclosure to see its details under the plan straight away: how full it is, the residents in it with their photos (tap one to open them), who is on a special diet or medication, its notes and its open maintenance jobs. On a phone the page scrolls down to them. Tap another enclosure to switch, or ✕ to close. Tapping never takes you away from the plan; to move a resident, log maintenance or copy the tag link, tap Open full page.",
            "To zoom, pinch with two fingers, double-tap, or use the + and − buttons under the plan; drag to move round when zoomed in, and the button with the arrows fits the whole plan again. On a computer, hold Ctrl and scroll to zoom.",
            "Rooms that are not enclosures — the Medical room, the Kitchen, Storage and any others the shelter has added — are drawn too, as blue dashed shapes. Their names are not written on the plan; tap one to see its name and, under it, what the room is for, in your language once it has been translated. A room nobody has described yet just says it is a room. Rooms open nothing.",
            "Enclosures that have not been placed on a plan yet are listed under it as \"Not on this plan yet\", each one a link to its page, so nothing is lost while the plans are being filled in. The List view is always there too, with its search, zone filters and sorting.",
            "Anyone who can see the list of enclosures can see the map too; it is not a separate permission. Visitors never see it: the QR code on each enclosure already shows them who lives there.",
          ],
        },
        {
          id: "enclosure-hub",
          title: "The enclosure page",
          activity: "facility.enclosures",
          activityLevel: "read",
          path: "Enclosures → (an enclosure)",
          steps: [
            "The occupancy bar and notes are at the top; tap a resident to jump to their hub. Under each resident's name are their special diets, if any, and On medication with the pill if they are on a prescription today (staff and managers only).",
            "Link for this enclosure's QR code: the address to program into the QR code on the enclosure. Tap Copy link, or select the address by hand. The enclosure browser has the same copy icon on every card, for doing a batch.",
            "Someone who scans the QR code while signed in lands on this page. A visitor sees a public page instead: the enclosure's name and Thai name, its zone, and a card for each resident living there — tap one for that resident's public card, the same page their RFID card opens. Nothing else is shown: no capacity, notes or maintenance. An empty enclosure says nobody is living there at the moment. Hospital, Fostered and the other Lifecycle statuses have no public page.",
            "The Maintenance card shows open jobs on this enclosure, with Log maintenance to add one already pointed at this enclosure.",
            "With \"Enclosures, zones and the facility map\" at Edit you can change the name, Thai name, capacity and notes on the Enclosures page.",
          ],
          screenshot: {
            src: "/manual/enclosure-hub.png",
            alt: "An enclosure page listing its residents and maintenance",
          },
        },
      ],
    },

    // ------------------------------------------------------------------
    {
      id: "maintenance",
      title: "Maintenance",
      icon: Wrench,
      intro:
        "Repairs and jobs around the shelter, on a board with a column per status: Not started, In progress, Blocked and Completed. Photos of the problem and of the finished work are filed in Drive alongside the job.",
      topics: [
        {
          id: "log-maintenance",
          title: "Logging a job",
          activity: "maintenance.jobs",
          path: "Maintenance → Log maintenance (or from an enclosure page)",
          steps: [
            "Step 1, What is wrong: give the job a title, e.g. \"Gate latch broken\", describe what needs doing, and add photos of the problem as it is now. They upload when you save.",
            "Step 2, Where: pick the zone and enclosure, or tick Zone-wide for something like a fence line or drainage. For something that is not in an enclosure or a zone, like the truck, the front gate or the water pump, tick Somewhere else and type the place. Those jobs show as Elsewhere on the board.",
            "Step 3, Who and when: set the status, a due date and an estimated cost in baht if known, and tick everyone it's assigned to — any login that has not been archived is offered. A big job can go to a team.",
            "Step 4, Review: check everything, use Edit to change a step, then tap Save job. Back never loses what you typed, and nothing is saved until this last step.",
          ],
          screenshot: {
            src: "/manual/maintenance-new.png",
            alt: "The log maintenance form",
          },
        },
        {
          id: "maintenance-board",
          title: "Tracking jobs on the board",
          activity: "maintenance.jobs",
          activityLevel: "read",
          path: "Maintenance",
          steps: [
            "The board opens on the jobs assigned to you, unless your cards include \"Mark anyone's recurring job done or skipped\", which starts it on Everyone. Switch Assigned to between Me and Everyone at any time. Filter by zone or enclosure. Completed jobs from the last 30 days are shown; tick Show all completed jobs for older ones.",
            "Use the status chips at the top to look at one status, such as Completed. Cards are coloured when a job is overdue, due soon, or blocked.",
            "Tap a card to open the job and read it: its details, cost and photos. Who it's assigned to is shown under the title and on the card. Changing a job is under Changing jobs on the board.",
          ],
          screenshot: {
            src: "/manual/maintenance-board.png",
            alt: "The maintenance board with its four status columns",
          },
          callouts: [
            {
              kind: "note",
              text: "The board, its jobs and their photos need \"Maintenance jobs: log, change, assign, cost\" at Read. Without it the board is not opened at all.",
            },
          ],
        },
        {
          id: "maintenance-board-edit",
          title: "Changing jobs on the board",
          activity: "maintenance.jobs",
          path: "Maintenance",
          steps: [
            "On a computer, drag a job card to another column to change its status. On a phone, tap Move job on under the job, choose where it goes (Move to In progress, Blocked, Completed or Not started), and confirm — the question says in words what will happen. Use the status chips at the top to look at one status, such as Completed, and move a job back from there.",
            "Tap a card to open the job: edit its details, record the actual cost, and add Before and After photos.",
            "A job logged by mistake can be deleted from its page (Delete job, bottom right) where your cards include \"Delete a maintenance job for good\". \"Move a job on: in progress, blocked, completed\" completes jobs but does not delete them. Its photos and Drive folder go with it and it can't be undone — for a job that was real but is finished, mark it Completed instead.",
          ],
          callouts: [
            {
              kind: "note",
              text: "Changing a job needs \"Maintenance jobs: log, change, assign, cost\" at Edit. A card that only reads jobs shows the board but none of this.",
            },
          ],
        },
      ],
    },

    // ------------------------------------------------------------------
    {
      id: "projects",
      title: "Projects",
      icon: FolderOpen,
      intro:
        "Photos and stories from the shelter's work — sterilisation drives, rescues, events, fundraising — filed in a folder tree that mirrors the Projects folder in Google Drive. Twelve fixed categories sit at the top; staff create folders under them.",
      topics: [
        {
          id: "browse-projects",
          title: "Browsing and adding photos",
          activity: "projects.folders",
          activityLevel: "read",
          path: "Projects",
          steps: [
            "Open the Projects page, then a category, then a folder. Search folders by name from any level, and sort by name, newest or project date.",
            "Inside a folder, tap Add photos or videos and drop in photos, PDFs or videos (MP4 or MOV, up to 500 MB). They go straight into that folder in Drive.",
            "A new photo or video says Waiting for approval until somebody approves it in Photos to approve. A video plays in the folder and is never shown on the public website.",
            "Give a photo or video a caption (English and Thai) or remove it. A photo can also be the folder's cover; a video cannot.",
          ],
          screenshot: {
            src: "/manual/project-folder.png",
            alt: "A project folder with its story, details and photos",
          },
        },
        {
          id: "manage-projects",
          title: "Creating folders and writing the story",
          activity: "projects.folders",
          path: "Projects → (a category or folder)",
          steps: [
            "Tap New folder, give it a name, a date and, optionally, a Thai name. The Drive folder is named from the two, for example 2026-12-17 Temple sterilisation; changing the date later renames it.",
            "Use Rename, Move or Delete on a folder's page. Only an empty folder can be deleted; the twelve categories can't be changed.",
            "Under About this project tap Edit details to write the story, set the date and location, and type the Thai title. If you only know the month, tick I only know the month and year. A folder's name starts with its year and month, here, on the Files page and in Google Drive. The Thai title is also under Rename and in the New folder form.",
            "Turn on Show on website to publish the folder's title, story and photos on the public Our work page. Turn it off — or use the Website page — to take it down.",
            "A published folder with no Thai title is still shown; visitors reading Thai simply see the English title. The folder says so under About this project, the Website page lists it with an Add Thai title link, and the Translations page lists the published projects still missing one at the top.",
          ],
          screenshot: {
            src: "/manual/projects.png",
            alt: "The projects page showing the category folders",
          },
        },
        {
          id: "outreach-visits",
          title: "Recording an outreach visit",
          activity: "community.outings",
          path: "Outreach visits",
          intro:
            "Dogs the shelter helps without taking in — fed, treated, sterilised or vaccinated at a temple or in a village, or rehomed from a temple — are recorded as one short note after each visit. The notes add up to \"Dogs helped at our outreach visits\" on the home page.",
          steps: [
            "Open the Outreach visits page, then Record a visit.",
            "Check the date, then pick the place. A temple or village not in the list yet: pick + A new place, type its name and say whether it is a temple or a village. Next.",
            "Tick everything you did. Next.",
            "Type how many dogs you helped. If you ticked Sterilised, also type how many of them were sterilised. Add a note or photos if you like, then Save visit.",
            "To correct a visit, tap Edit beside it. The same page adds or removes photos, and deletes the visit.",
          ],
          callouts: [
            {
              kind: "note",
              text: "Count every dog you helped at that visit, even one you helped last time. The figure counts help given, not different dogs, which is why the website says \"dogs helped at our outreach visits\".",
            },
            {
              kind: "tip",
              text: "Sterilised dogs count twice on the website: in the dogs helped, and in \"Sterilisations in local villages\". That is what the Director asked for.",
            },
            {
              kind: "note",
              text: "Photos stay inside the app. Ticking May be shown on the website records that a photo may be used, but nothing on the website shows outreach photos yet.",
            },
            {
              kind: "note",
              text: "Who may record visits is set by Admin on the Who does what page, in the row Outreach notes. Today it is Management. The home page shows the figure only once Admin has entered its starting number and date on the Website page.",
            },
          ],
        },
      ],
    },

    // ------------------------------------------------------------------
    {
      id: "vets-contacts",
      title: "Clinics and contacts",
      icon: Users,
      intro:
        "Two read-only directories for everyday use. The lists themselves are edited under Management.",
      topics: [
        {
          id: "vets",
          title: "Clinics",
          activity: "clinics.list",
          activityLevel: "read",
          path: "Clinics",
          intro:
            "A clinic is the place a resident is taken to, and the place a visit is booked with. A doctor is a person who works at one or more clinics, and a doctor may have their own login to the app. A doctor who comes to the shelter instead (a mobile doctor) is entered as a clinic with no address: only the name is needed, and nothing is shown for the details left out.",
          steps: [
            "Open the Clinics to see every clinic with its visit count page, residents seen, last visit and what's upcoming or overdue.",
            "Tap a clinic for its hub: contact details and notes, visits per month, the clinic's doctors with how many visits each saw, the residents seen there, spend on visits with a recorded cost, and the procedures, blood tests and prescriptions logged against its visits. Change the period (3, 6, 12 months or all time) at the top.",
            "Tap any card to see what it counts. Scheduled opens the Scheduled list: overdue visits first, in red and oldest first, then upcoming ones, soonest first, whatever period is chosen. Each row shows the resident, the date, the reason and the doctor; tap Edit to mark an overdue visit Completed or Cancelled. Visits and Residents seen open their lists for the period. Spend, Procedures, Blood tests and Prescriptions open the Visits list showing only the visits with a cost or with those records — tap a visit to go to that tab of the resident's record, or tap Visits above the list to see them all again. A card with nothing to show cannot be tapped.",
          ],
          screenshot: {
            src: "/manual/vet-hub.png",
            alt: "A clinic's hub with visit statistics",
          },
        },
        {
          id: "contacts",
          title: "Contacts",
          activity: "contacts.browse",
          path: "Contacts",
          steps: [
            "Open the Contacts to find carers page, volunteers and partners. Search by name, phone, email or chat ID, and filter by type. The page needs \"Browse the contacts book\". On that card alone you see each person's name and phone number and nothing else — no address, email or notes; the full record, and adding or archiving a contact, come with \"Contacts\" under Management. Without either card the page is not opened: ask someone who holds one for a carer's number. (Choosing a carer on intake or rehoming does not need it.)",
            "Each contact has one-tap buttons: Call, LINE, Messenger, WhatsApp, Email and Map — handy on a phone.",
            "A contact's page shows their written address with a small map under it. The map comes from their Map link; tap it to open the place in Google Maps — the Maps app on a phone. If the Map link no longer leads anywhere, there is no map and no Map button, and the page says so: paste a fresh link into Map link on the Contacts page.",
            "Tap a contact for their page, including the residents currently fostered or adopted with them and past placements.",
            "Contacts the shelter no longer works with are archived rather than deleted. They're hidden from the list; tap Show archived under the search box to see them, greyed out with an Archived badge and the reason. A search always finds them, so you can still look up an old number.",
          ],
          screenshot: {
            src: "/manual/contacts.png",
            alt: "The contacts list with call and chat buttons",
          },
          callouts: [
            {
              kind: "note",
              text: "To place a resident with a carer, go to the resident's hub and use Foster / adopt — not the contact's page.",
            },
          ],
        },
      ],
    },

    // ------------------------------------------------------------------
    {
      id: "bills",
      title: "Bills",
      icon: Receipt,
      intro:
        "Bills are the paper from a shop, a clinic, a tradesman or a utility company, kept as a photo with what it cost. They have their own tile on Home and are not part of Deliveries: a bill arrives with a delivery, at a clinic visit, against a maintenance job, or as a utility bill, and one place files all four.",
      topics: [
        {
          id: "bills",
          title: "Bills: recording a receipt",
          activity: "bills.record",
          path: "Home → Bills (the Bills tile, with the Record a receipt card)",
          intro:
            "Photograph the paper from a shop, a clinic, a tradesman or a utility company, type what it cost and a few words, and someone with the Bills card checks it and saves it as a bill. (Donation receipts are something else: the shelter's own receipts to donors.)",
          steps: [
            "Open Bills and tap Add bills. Take or choose one photo or many at once; each becomes a small picture on the page. You can also use Add a file at the top of any screen.",
            "Tap a picture, type the amount and a short note, and tap Save details. Add another page for a long receipt.",
            "You see only your own receipts. One disappears once it is saved as a bill. A rejected one is listed under Rejected, with the reason.",
          ],
          callouts: [{ kind: "note", text: "A receipt waiting here counts in no expense figure until it is saved as a bill. Receipt photos are never shown on the public website." }],
        },
        {
          id: "bills-review",
          title: "Bills: checking recorded receipts",
          activity: "bills.all",
          path: "Home → Bills",
          intro: "Every receipt waiting to be checked, from everyone who records them, and your own photos too.",
          steps: [
            "Tap a picture. The bill form opens under the photo, starting with the amount, note and date already given.",
            "Fill in the supplier and what it was for, as on All bills, and tap Save as a bill. The photos move onto the bill and the receipt leaves the list.",
            "If it should not become a bill, type why and tap Reject. It is kept, with its photo, under Rejected.",
            "A photo of a bank or PromptPay payment slip is not a bill. Open it and tap Mark as a payment slip (the payee is optional). It moves to Payment slips waiting for a bill, where you choose a bill that already exists and tap Attach to bill. When the slip has an amount and the day of the payment, the bill with the same amount on the same day is suggested first, with the reason; a bill from the same supplier that day with a different amount is suggested with the difference shown, and when two bills or slips fit equally well they are only listed for you to check, with each other competing slip shown beside the bills by its date, payee and amount (only slips you can already see). Nothing is attached until you press Attach. A slip that looks like staff pay, a personal payment, a lump reimbursement or a gateway payment says so beside Make a new bill. It never makes a bill by itself; one that matches nothing stays listed so you can chase the receipt. If you are sure there is no bill and none will come, tap Make a new bill from this slip: the bill form opens with the slip\u2019s amount and date, and saving keeps the slip on the new bill, which then waits for its invoice. If a bill of the same amount is dated within a week of the slip you are shown it first and can attach to it instead. Leave alone slips for staff pay, personal payments and lump reimbursements: those are not bills. A slip emailed to the bills address with the word slip in the subject (or สลิป) arrives already marked as a slip; it still waits for a person to attach it, and Not a slip puts it back among the bills. The Transaction ID printed on the slip (Transaction ID on K+, Transaction reference on Bangkok Bank) can be typed too, and the same box appears when you add a payment slip to a bill or record a repayment. It is optional. If another slip already has that ID, the screen says the payment is already recorded, before anything is saved, and you choose Stop or Keep both. Keeping both is on purpose and is noted on both slips. You are only shown which bill holds it if you can open that bill.",
            "A bill you enter yourself on All bills is final at once and needs no checking.",
          ],
          callouts: [{ kind: "tip", text: "Reading the details off the photo automatically is not part of this yet." }],
        },
        {
          id: "bills-list",
          title: "Bills: entering a bill and its lines",
          activity: "bills.all",
          path: "Home → Bills → All bills",
          intro:
            "Every kind of bill is entered and listed on one page. A bill has a supplier, a date and a total, and one or more lines that say what it was for.",
          steps: [
            "All bills shows one row for each bill: its date, supplier, what it was for and the amount, with a mark if there is no receipt, a bank slip is attached or it is voided. Tap a row to open the bill and see its receipts or change it.",
            "Open All bills from the Bills page. Choose the supplier, type the total as printed (VAT included) and, if the receipt shows one, the VAT figure.",
            "Choose what the bill is for. A supplier with types ticked on the Suppliers page offers only those types. For an ordinary bill that is all: tap Save the bill, and the one line takes the whole total.",
            "For a bill that covers several things, tap Add a line and give each its price. A vet treatment line (Vet appointment) names the animal, and may name the visit it was for, which then shows that cost. A utility line names the property, and may carry the account, the month it covers and the meter reading. A maintenance line may name the job.",
            "A line left with no price is not priced; 0 means free. If the lines add up to less than the bill, the rest is saved as an Unallocated line. Lines adding up to more than the bill cannot be saved.",
            "Has VAT is ticked for you from the type and can be changed on any line. If the lines' VAT does not match the receipt's, check them one by one. If the prices were typed without VAT, the page offers to add it.",
            "If someone paid with their own money, choose them under Who paid. They are then owed that amount until it is repaid. Leave it as The shelter for everything else.",
            "Before saving a bill that looks like one already entered (same supplier, total and date), the page asks whether it is a second one.",
            "If the paper has an invoice number, type it in Invoice number; a handwritten receipt with none is saved as it is. If the same supplier already has a bill with that number, the page says so and asks whether to save anyway. To find a bill, type part of its invoice number, supplier, animal, category or words on a line in Search bills and tap Find. You can also ask in English or Thai, for example \"fuel bills between 1 Oct and 31 Dec\" or \"show bills over 1,000 from last month\". What it understood is shown above the list; tap a part to take it off. Anything it could not read is listed as not understood and is not used. Under Actions are Download, which gives the bills being shown, Awaiting documents and adding a bill. Tap Advanced filters to narrow the list by category, supplier, dates, amount, animal or words in a line description; the page says how many bills match and Next bills shows the rest. The number shows on the bill's own page. Your next sentence then narrows or changes the list you are looking at, keeping the rest (start it with \"only\" if it is a single word); type \"start again\" to clear it.",
          ],
          callouts: [
            {
              kind: "note",
              text: "With the Correct bills card you can also Change a bill (which includes naming its supplier) or Void it. A voided bill stays on the list, marked Voided, and drops out of the totals; open it to see the reason.",
            },
          ],
        },
        {
          id: "review-hub",
          title: "What is waiting",
          opensRoute: "/review",
          path: "What is waiting",
          intro:
            "One page that counts everything in the shelter that is waiting for a person: photos to approve, website changes, public text, medical emails, bills, bills with no supplier, files held for Drive, uploads not yet filed, receipts not on Drive, news from the website, reports of animals from the public, records awaiting a document and translations. It shows how many are waiting, never what is in them.",
          steps: [
            "Tap What is waiting in the left menu, under My tasks. You see it when your role holds the What is waiting card.",
            "Each tile lists its queues with a number. Tiles with nothing in them are gathered into one Nothing waiting box below the others; they are never hidden.",
            "A queue with no padlock is a link: tap it to open that queue, and the number there is the same one. A padlock means your cards do not open that list. You still see the number, so you can tell the person who can clear it when a queue is growing.",
            "If a number cannot be counted the line shows a dash, and a message at the top says it could not count. That is never a zero: tap Try again.",
            "This is where those lists are opened: if you can open What is waiting, the menu pages do not repeat them as separate tiles. An empty list is still listed, under Nothing waiting, and can be opened.",
            "Each photo line opens its own tab on the approval page (the address ends in ?tab=who and so on), so Refresh and Back keep the tab. Bills with no supplier opens All bills already filtered to those bills. Payment slips opens the slips on Bills. Receipts not yet saved to Drive opens a list on Donations with a Save to Drive now button on each. Uploaded documents not yet filed opens Documents not yet filed.",
          ],
        },
        {
          id: "waiting-graph",
          title: "Waiting over time",
          adminOnly: true,
          path: "System status → Waiting over time",
          intro:
            "A small graph of how much has been waiting in the shelter over the last month, with an arrow and a percentage. It is for Admin, and it adds up the same lists that What is waiting shows.",
          steps: [
            "Open the System status page. The graph is under Waiting over time, with a link to What is waiting.",
            "The line goes up when more is waiting and down when less is. The arrow and the words say the same thing, and the percentage compares the first and last day shown. A rise is not a fault: it shows where help may be needed.",
            "The graph fills in one day at a time. Until there are two days it says there are not enough days yet and shows no arrow. A day with no number is a gap in the line; it is never read as nothing waiting.",
            "If the numbers cannot be read the page says so; that is not the same as nothing waiting. Tap Try again by reloading the page.",
          ],
        },
        {
          id: "uploads-waiting",
          title: "Documents not yet filed",
          opensRoute: "/uploads/waiting",
          path: "What is waiting → Uploaded documents not yet filed",
          intro:
            "A file that was uploaded and stored but not yet put on a record waits here. You see the kinds of upload your own cards read, and if some kinds are for someone else the page says so in words.",
          steps: [
            "Open What is waiting and tap Uploaded documents not yet filed. It opens for anyone whose cards read one of the kinds of upload.",
            "Each row says what the document is, when it was uploaded and by whom. Tap File it to finish: a bill asks for its date, a photo for its folder and date, a clinic report for the visit, and a blood work report opens the blood test form with the file on it.",
            "Tap Discard if it was a mistake. Nothing is deleted: the file stays in Drive and the row stays on record, it just leaves this list.",
            "An empty list says nothing is waiting. A list that could not load says so and is never shown as empty.",
          ],
        },
        {
          id: "bills-awaiting",
          title: "Records waiting for their document",
          opensRoute: "/awaiting-documents",
          path: "Awaiting a document",
          intro:
            "A bill, a blood test or a resident with no profile photo can be saved before its file exists. This page lists all of them in one place, oldest first, so you can chase the missing files. Clinic visits are not listed: the appointment notes are optional, and can still be added on the visit.",
          steps: [
            "Open the Awaiting a document page, from What is waiting if you can open it. It is there for anyone whose access reads bills, blood tests or residents, and you only see the kinds of record your own access lets you read. If you have Bills, the Awaiting a document button under Actions on All bills opens the same list.",
            "Type a supplier, an animal's name or an amount in Search and tap Filter. The type and date range are under Advanced filters; what is narrowing the list shows as small tags you can remove. The address keeps your filter, so you can share the link.",
            "Tap Add the file on a row to open that record. The button only appears where you may add the file.",
            "Once the file is added the record leaves the list by itself. A file held while Google Drive is disconnected is not counted as missing.",
            "If a bill's invoice will never come and the bill has a payment slip, open that bill from All bills, tap The invoice will never come, choose Lost, Damaged beyond use or Never issued, and tap Declare it. The bill leaves this list. It is not hidden: the filters on All bills (No invoice by reason, Imported, Declared) still find it, and Take this off puts it back. Bills imported from old paperwork are marked as imported and are not chased.",
          ],
        },
        {
          id: "bills-repay",
          title: "Bills: repaying people who paid",
          activity: "bills.reimburse",
          path: "Home → Repay people",
          intro:
            "When someone pays for something with their own money, the bill says who paid. This page lists what each person is owed and records the transfer that repays them. A repayment is not an expense: the bill already counted.",
          steps: [
            "Each person owed has their own box with their unpaid bills and the total.",
            "Make the bank transfer. In the person's box choose the transfer slip, tick the bills the transfer covers, check the date, and tap Record repayment. Whole bills only: what you leave unticked stays owed.",
            "Past repayments are listed underneath, each with its bills and slip. You can add a slip there if it was missed.",
            "Made a mistake? Type why and tap Undo repayment. Its bills are owed again, and the undone entry stays on the list.",
          ],
          callouts: [{ kind: "note", text: "While a bill is repaid, its total and who paid cannot be changed and it cannot be voided. Undo the repayment first." }],
        },
        {
          id: "bills-utility",
          title: "Bills: utility bills by month",
          activity: "bills.all",
          path: "Home → Bills → Utility bills by month",
          intro:
            "Water, electricity, internet and the like, by the month each one covers, with the units used on each meter. This page only shows them; bills are entered and changed on All bills.",
          steps: [
            "To enter a photographed utility bill: open Bills, tap the picture, choose the utility type, fill in the property and the month, and tap Save as a bill.",
            "To type one in with no photo, use All bills, choose the utility type and fill in the property and the month.",
          ],
        },
        {
          id: "bill-sites",
          title: "Bills settings: places, accounts and kinds",
          activity: "bills.sites",
          path: "Home → Bills → Bills settings",
          intro:
            "The lists a bill is filed against: the places the shelter pays bills for, the accounts at suppliers, and what a bill can be for. Nothing is set up in advance, so the shelter types its own in.",
          steps: [
            "Open Bills settings from the Bills page. It has three tabs: Places, Accounts and Kinds of bill.",
            "Places: type the name of a place the shelter pays bills for, such as the shelter itself or another property, and tap Add place.",
            "Accounts: type the supplier, the account number if there is one, and tie it to a place and a kind of bill if it belongs to them. Tap Add account.",
            "Kinds of bill: add a kind, say where it sits, what its bills ask for and what VAT it has. Groups can go as deep as you like. The VAT setting of an existing kind can be changed here too; it only ticks Has VAT on new bill lines.",
            "To group kinds, or take one out of a group, change Where it sits on that kind. No bill is changed and you can move it back. Expenses subtotals each group, including past bills. What a kind’s bills ask for is chosen when it is added and does not change when it moves.",
            "Nothing is deleted. A place, account or kind that is no longer used is archived, so bills already filed keep their label, and Restore brings it back.",
          ],
        },
        {
          id: "bills-import",
          title: "Bills: adding many at once from a spreadsheet",
          activity: "bills.all",
          path: "Home → Bills → Add many bills from a spreadsheet",
          intro:
            "For a stack of receipts typed up away from the app. Each row becomes one bill with one line, and appears on All bills.",
          steps: [
            "Open Add many bills from a spreadsheet and tap Download the template. It has the right columns and one example of each kind. Delete the examples.",
            "Fill one bill on each row and save the file as CSV UTF-8. Dates are written 2026-11-11. A utility bill also needs the month it covers, written 2026-11. Kind, place and account must be spelled exactly as they are listed at the bottom of the page.",
            "To join a row to a receipt photo already added in Bills, put the photo’s filename in the last column. Leave it empty for a bill with no photo. If no photo, or more than one photo, has that name, the row is not added and says why.",
            "Choose the file and tap Check the file. Nothing is saved yet: you see which rows will be added and which cannot be, with the reason for each.",
            "Tap the Add button to save the good rows. Rows that could not be added can be downloaded as a spreadsheet with a reason on each line; fix them and bring that file in again.",
            "A vet treatment bill has to name the animal and a utility bill its place, so a row that cannot is refused with a reason: enter it on the Bills screen. (A supplier set up to supply only vet treatment is the exception: its row is added without an animal.)",
            "A meter reading written in the description of a utility bill (for example meter 3884 to 3898, or 52 units) is saved as a reading when the row names an account.",
          ],
        },
      ],
    },

    // ------------------------------------------------------------------
    {
      id: "management",
      title: "Management",
      icon: ClipboardList,
      intro:
        "The monthly reporting dashboard and the reference lists the rest of the app picks from. Stocktake and recording deliveries are reached from here too. You see a tile only for the pages your own cards open.",
      topics: [
        {
          id: "dashboard",
          title: "The dashboard",
          activity: "reports.dashboard",
          path: "Dashboard",
          steps: [
            "Right now: residents in care (in the shelter, in hospital, fostered), ready for adoption, clinic visits in the next 7 days, and open maintenance jobs.",
            "The month at a glance: intakes, adoptions, fosters, deaths, hospital stays, returns, blood work, initial and follow-up clinic visits, procedures and vaccinations given — with the residents' names under each. Use Previous month / Next month to move around. Months run on Thai time, so something recorded just after midnight on the 1st counts in the new month.",
            "Clinic spend adds up the invoice amounts entered on the month's clinic visits. It also says how many visits have no amount yet: until those are filled in, the figure is not the whole bill.",
            "Copy as text puts the whole month on the clipboard, one line per heading with the names, ready to paste into the monthly report or a LINE message. Print prints the month section on its own, in black on white.",
            "Last 12 months: intakes, adoptions and deaths by month.",
          ],
          screenshot: {
            src: "/manual/management-dashboard.png",
            alt: "The management dashboard",
            caption: "Every figure the monthly report asks for. Click a name to open the resident.",
          },
        },
        {
          id: "manage-contacts",
          title: "Managing contacts",
          activity: "contacts.directory",
          path: "Contacts",
          steps: [
            "The page opens on the list of contacts. To add one, tap New contact: the form opens on its own page, with their type (Carer, Volunteer or Partner), phone, email, LINE ID, Messenger, WhatsApp, address and notes — when a volunteer is free, a carer's home set-up. Suppliers are not here: they have their own page, the Suppliers page. Save returns you to the list with Added: and their name; Cancel (or your phone's back button) returns without adding. Notes show on the contact's page and are searched from the contact list.",
            "In the list, each contact's phone, LINE, Messenger, WhatsApp and email show as small round buttons — only the ones that contact has. Tap one to call, chat or email; press and hold (or hover) to read the number or ID. The details are written out in full on the contact's page, and in the boxes when you tap Edit.",
            "Edit details in the table. A contact who has fostered or adopted must stay a Carer.",
            "Address and Map link are two boxes. Address is the written address, as you would put it on an envelope — words only. Map link is for the map: in Google Maps, find the place, tap Share, copy the link and paste it there. Google often puts a typed Thai address in the wrong spot, or on another business; a shared link is the exact place. If a link is pasted into Address by mistake, saving moves it to Map link and keeps any words after it as the address. Contacts from before the two boxes, with the link at the start of the address, open already split when you tap Edit — Save once and they are stored the new way.",
            "When the shelter stops working with someone — a carer who no longer fosters, a volunteer who has moved on — tap Archive on their row or on their page and, if you like, say why. They leave the lists and the carer picker but keep their history: a resident's housing history still names them, with an Archived badge.",
            "Show archived lists them again, and Restore brings one back. A resident can't be placed with an archived carer until they're restored, and a carer with a resident living with them now can't be archived until that resident has been returned or moved — the Archive button says who, with a link to each one's Return to shelter form.",
            "Delete is only for a contact with no placements at all, such as a duplicate or a typo. Anyone with history is archived instead.",
          ],
          screenshot: {
            src: "/manual/management-contacts.png",
            alt: "The contacts management table",
          },
        },
        {
          id: "manage-suppliers",
          title: "Managing suppliers",
          activity: "suppliers.directory",
          path: "Suppliers",
          steps: [
            "Suppliers are the businesses the shelter buys from. They are kept apart from Contacts, which holds only people. Deliveries, bills and the shopping list name them.",
            "The page opens on the list of suppliers. Tap New supplier to add one: name, phone, email, LINE ID, Messenger, WhatsApp, address, Map link and notes (what they sell, opening hours). Save returns you to the list with Added: and the name.",
            "To find a supplier, type in Search above the list: it looks at names, contact details, addresses, notes and every branch's name, suburb, address and receipt code, and every word you type has to be found. Kinds of bill narrows the list to suppliers of that kind; a supplier with no kinds ticked stays listed under every kind.",
            "Edit a supplier's details in the table and tap Save. Tap a supplier's name to open its own page, with its contact buttons and, if it is a Shelter Friend, a tag saying so.",
            "The supplier's page also gathers what is recorded elsewhere about them: what has been spent this year and last (Expenses), bills someone paid and has not been paid back for (Repay people), the latest deliveries, and for a vet the clinic visits. Each part has a link to the full list, and you only see the parts your cards open.",
            "Kinds of bill, on the new supplier form and in the table when you edit one, takes as many as the supplier sells. A bill of one of those kinds lists that supplier's accounts first; other accounts are still there, under Set up for another kind of bill. Tick nothing and the supplier is listed on every kind of bill, as before. An account only follows its supplier once it has been matched to one of the supplier's branches (Bills settings).",
            "Email domains, when you edit a supplier, is the part after @ in their email address (vetclinic.co.th). When a bill arrives by email and is signed by that domain, the Bills inbox fills in the supplier; emailed bills from anyone else wait under Held: sender not recognised. Free providers such as gmail.com are refused, because anyone can send from them.",
            "Remembered names, the button at the top of Suppliers, lists the names a bill slip carries for each supplier: the name, the supplier, how it got there and when. Attaching a slip to a bill saves its payee name here by itself; there is nothing to tick. To make the system forget a name, tap Forget beside it (this needs the Suppliers card; a login that can only read the list does not see the button).",
            "Tap the star beside a supplier, here or in any supplier list, to make it a favourite for the whole shelter (this needs the Suppliers card). Wherever you pick a supplier, favourites are listed first under their kind of bill; Show more opens everyone, with a search box. Until there is a favourite, the whole list shows.",
            "Delete is for a supplier entered in error that nothing uses: it asks first and removes it completely. If bills, deliveries, visits or other records use it, you are told which and offered Archive instead. When the shelter stops buying from one, tap Archive and, if you like, say why: it leaves the lists and the supplier pickers on the delivery forms but keeps every delivery that names it. Show archived lists them again and Restore brings one back.",
            "To thank a supplier on the public website, tap Add a Shelter Friend (this needs the Publish Shelter Friends card as well). From Suppliers it opens showing suppliers. It works the same as for a contact.",
          ],
        },
        {
          id: "merch-shop",
          title: "Running the merchandise shop",
          activity: "merch.manage",
          path: "Merchandise shop",
          intro:
            "The shelter's own goods (T-shirts and the like) sold from the website. There is no card payment: a buyer pays by PromptPay (Thailand) or Wise (overseas) and you match the money, then press Mark paid. Only paid orders ever go to a supplier.",
          steps: [
            "Catalogue tab: Add a product with its name, price and both postage prices (Thailand and overseas, for one item). A new product is hidden until you press Show. Under each product add its sizes and colours and type how many the shelter holds on its own shelf. Archive retires a product but keeps it on past orders.",
            "Every new product needs a photo (use Add a photo): a product with no picture does not sell. The form will not save without one, and a product with no photo cannot be shown. A product that already had no photo stays as it is, and you can still change its price or stock, but please add one. If photo storage is not connected, the Add a product form is switched off and tells you where to connect it. The same applies to a new shop on the Shop page.",
            "A product with no supplier can only be sold from the shelf. Choose a supplier and anything the shelf cannot cover is made and posted by that supplier.",
            "Orders tab: every order, newest first. Search by order number or buyer name; pick a state under Advanced filters. Open an order to see who it is for, what was ordered and how it is split: one part per supplier and one for the shelter's own shelf.",
            "When the money arrives (your bank statement for PromptPay, Wise for overseas), open the order, type the reference and press Mark paid. An order that has not been paid can be cancelled; what it took from the shelf goes back.",
            "On each part, type the carrier and tracking number and set it to Shipped, then Delivered. Sent to supplier is set only by the daily email, never by hand.",
            "Supplier email tab: shows the paid parts still waiting to go, and every email sent. Each supplier gets one email a day listing only paid, not-yet-sent parts, with the buyer's delivery name and address and no prices. A supplier with no email address is flagged here: add one on the Suppliers page. The delivery method is set on the same screen. A lost email is handled by reading the log; there is no re-send.",
            "Prices for overseas buyers use an exchange rate that is, for now, set by a developer and always shown to the buyer with its date.",
          ],
        },
        {
          id: "animal-reports",
          title: "Handling animal reports from the public",
          activity: "animal_report.manage",
          path: "Animal reports",
          intro:
            "Anyone can use the website's Report an animal page to tell the shelter about a stray, an injured animal, a welfare concern or a lost pet. Each report lands here for you to read and deal with. The page has no photo upload yet.",
          steps: [
            "Open this from What is waiting, on the Reports of animals to look at line, if you can open What is waiting; the line counts reports still marked New, and the All button shows the rest. Otherwise use the Animal reports tile.",
            "The list shows newest first: what it is about, the kind of animal, when it came in, what the person wrote, where the animal is and how to reach them. The buttons along the top show only one status at a time.",
            "Every report starts as New. Ring or write to the person yourself using the phone or email they gave: there is no reply button here.",
            "Set the status to In progress while someone is dealing with it, Resolved when it is finished, or Dismissed for a report that is a mistake or a repeat, then press Save. Nothing is ever deleted from this screen.",
            "The reporter's name and contact are personal details. Do not copy them anywhere else.",
          ],
        },
        {
          id: "shelter-friends",
          title: "Shelter Friends — thanking the businesses that help",
          activity: "friends.manage",
          path: "Shelter Friends → Add a Shelter Friend",
          intro:
            "Local businesses and groups that donate goods or give a discount to the shelter's supporters can be thanked on the public website's Shelter Friends page — a card each, with what they do for the shelter and how to find them. Add one with the Add a Shelter Friend wizard: it takes a business from nothing to a published card in five short steps. Everyone who signs in sees the Shelter Friend badge on a contact; only admin and management can add or change a profile.",
          steps: [
            "Tap Add a Shelter Friend, at the top of the Shelter Friends page (or of the Contacts page or Suppliers, where it starts by showing partners or suppliers; tap the lit button to show both). The wizard has five steps, shown along the top, and nothing is saved until the last one. The step number is in the page address and what you have typed is kept in this browser tab, so a refresh — or a phone locking itself — brings you back to the same step with your answers still there. The one thing a refresh cannot keep is a logo you had chosen; the wizard tells you to choose it again.",
            "Who: search for a supplier or partner you already have, by name or phone, and pick them — or choose Add a new business and enter its name and, if you have them, its phone, LINE, email, written address and Map link (the Google Maps Share link — see Managing contacts). A new business is added for you when you save: to Suppliers if you choose Supplier, or to Contacts if you choose Partner. Supplier is offered only if you also hold the Suppliers card, because adding a supplier is that card's job. Only suppliers and partners can be Shelter Friends; a business or group that helps the shelter without selling it anything is a partner. A supplier or partner that is already a Friend is not offered.",
            "How they help: Kind of help (a short line such as \"Donates cat litter every month\"), What they do for the shelter (a sentence or two) and an Offer for supporters if they give one (\"10% off for adopters — show your adoption card\"). All optional. You do not need to write a Thai version: it goes to the translation queue by itself when you save.",
            "Logo and links: a logo picture, their website and their Facebook page, all optional. Links must be secure (start with https://), and the Facebook page must be a facebook.com or fb.com link — the wizard says so if one isn't. The logo is uploaded when you save.",
            "What the public may see: phone, email, LINE, the address as text, and a map. Every box starts off, and the wizard ticks nothing for you. Ask the business first and tick only what they said yes to; each ticked box shows exactly that one detail on their card — the map can be shown without printing the address, or the other way round. Details the contact doesn't have are marked \"not recorded\". If you go back and pick a different business, the boxes are cleared again, because the earlier yes was not theirs.",
            "The map comes from the contact's Map link (a Google Maps Share link — see Managing contacts); a business with no Map link yet gets a map searched from its written address. Ticking Address shows only the words, never the map link; ticking Map shows the map without printing the address. Tapping the map on their card opens the place in Google Maps.",
            "Review: every answer, grouped by step, with an Edit link on each to jump back — then their card exactly as visitors will see it, drawn from your answers. Choose Publish now to put the card on the website straight away, or Save as a draft to keep it private. A draft is marked Draft on the card and on the Shelter Friends page, and you can publish it later from either place. If you are signed in and look at the Shelter Friends page while a draft is waiting, a note at the top says so.",
            "If the logo can't be uploaded — most often because photo storage isn't connected — the Friend is still saved, and the last screen says it was saved without a logo. Open their card from that screen (or from the contact) and add the logo there. If the profile itself can't be saved, nothing is left behind: a business you were adding in step 1 is not kept in Contacts either, and you can fix what the message says and save again.",
            "Once a Friend is published the card goes on the Shelter Friends page, which from then on is linked from the website's menu and footer, gets a thank-you band on the home page (the first five in your order, then a Your business here? tile) and a mention on the Donate page. View on the website opens their card.",
            "To change a profile later, go to the Shelter Friends page and tap the name: that page is where you edit it, preview it, add Friend since, replace the logo, Publish or Unpublish, and remove it. A contact's or supplier's own page only shows a Shelter Friend tag, which opens the profile if you hold the Publish Shelter Friends card.",
            "the Shelter Friends page lists every profile in the order the website shows them: use the arrows to move one up or down, and Publish / Unpublish from the list. Tap a name to edit that profile.",
            "Archiving the contact takes their card off the website straight away and keeps the profile; restoring the contact brings the card back.",
            "Unpublish and Remove Shelter Friend status sit side by side on the card and do different things. Unpublish hides the card for now and keeps everything, ready to publish again. Remove Shelter Friend status is for a business that is no longer a Friend: the profile, its logo and its translations are deleted, and the contact itself stays exactly as it was — it can be made a Shelter Friend again later, starting from an empty profile.",
            "What they do, Kind of help and the Offer are translated like other public text: they appear on the Translations page, and the translation box sits under each one on the contact's page.",
          ],
          callouts: [
            {
              kind: "warning",
              text: "Ask the business before you tick anything under What they agreed to show, and tick only what they said yes to. Their name, the text you write and their links are public as soon as you publish — their phone, email, LINE and address never are unless ticked.",
            },
            {
              kind: "note",
              text: "The Shelter Friends link, the home-page strip and the Donate mention only appear once at least one friend is published, so the website looks exactly as before until then. The Become a Shelter Friend page is always in the menu — it is how a business finds out about joining — and its wording is on the Website page.",
            },
          ],
        },
        {
          id: "donation-receipts",
          title: "Recording a donation and sending its receipt",
          activity: "donation.receipt",
          path: "Donations → Record a donation",
          intro:
            "When a gift arrives, record it here and the app issues the receipt: numbered LCA0009000, LCA0009001 and so on, never repeated or skipped, in the same layout as the receipts the Director made by hand, saved on Google Drive and ready for you to send. Admin and Management can do it, on a phone as well as a PC.",
          steps: [
            "Tap Record a donation. Who gave: type the donor's name exactly as it should appear on the receipt (Thai is fine), or pick them from your contacts to fill in their name, email, phone and LINE. Fill in at least one way to reach them.",
            "The gift: the date it was received (never a future date), how it was given (bank transfer, PromptPay, cash, DonorBox or in kind), and what it is for: general, a resident (choose which), a project or a campaign (say which).",
            "Receipt lines: one line for each item on the receipt, each with its amount in baht, for example \"Sponsorship of two packs (40kg) of dry dog food\", 1,200. Add a line for each further item. For a gift in kind (goods, not money) choose In kind under How it was given: the amounts disappear, you describe what was given, and the receipt says In kind instead of a total.",
            "Receipt for: Thai receipt or US receipt. Most donors are in the US. Today the two look the same except the date: the Thai receipt writes it day first (09/10/2026), the US one month first (10/09/2026).",
            "Tap Save and issue receipt. The receipt takes the next number and opens on the donation's page. It is filed on Drive under Admin → Donations → Receipts → the year, named with its number and the donor, e.g. LCA0009000-Global-Tiger.pdf.",
            "To send it from a phone, tap Share: your phone's share menu opens with the PDF attached, so you can pick Gmail, LINE or anything else. On a PC, tap Download, then Email draft: an email to the donor opens with the subject and a short thank-you already written. Attach the downloaded PDF yourself, because an email link cannot attach a file. The app never sends the receipt for you; it comes from you.",
            "When you have sent it, tap I've sent it. The list then shows it as Sent.",
            "If Google Drive is down, the receipt is still issued and you can still view, download and send it. The donation's page says Not yet saved to Drive with a Save to Drive now button; tap it later.",
            "To correct a mistake (wrong name, wrong amount), open the donation and tap Void this receipt, say why, and confirm. A void receipt is never deleted: it keeps its number, stays on the list marked Void, and its copy on Drive is stamped VOID. Then tap Issue a new receipt; it takes the next number. To change the donor's name or the lines first, record the gift again and leave the voided one as it is.",
            "Donors: the Donations page, Donors is the list of people who give. Search at the top; Show archived is under Advanced filters and Add donor under Actions. Add a donor there, or tap Add a new donor on the donation form for a first-time giver: they are saved and chosen at once. Picking a donor on the form fills in their details and puts the gift in their history, so a repeat donor's page shows every gift and the total. Choose a contact or a donor, not both. The receipt prints the name written on the form, so check it before you save. Archive a donor you no longer need: they leave the list and the form, but their gifts and receipts stay, and Show archived donors brings them back. Donors are separate from Contacts and from Shelter Friends.",
            "the Donations page lists the gifts received between two dates, newest first, with each one's receipt number, whether it is on Drive and whether it has been sent, and the total in baht. Void receipts are listed but not counted. Open any gift to view, re-download or re-send its receipt.",
          ],
          callouts: [
            {
              kind: "warning",
              text: "A receipt is a financial document. Never issue one for money that has not arrived, and void a wrong one rather than issuing a second receipt for the same gift: the register must show one live receipt per gift.",
            },
            {
              kind: "note",
              text: "The foundation's address on the receipt is fixed in the app on purpose and does not come from the website settings, so editing the website can never change a receipt. If the registered address changes, ask the developer.",
            },
            {
              kind: "note",
              text: "If a donor wants a tax deduction, tick Donor wants a tax deduction on the Record a donation form, say whether the number is a person's ID card or a company's tax number, and type the 13 digits. Then open the Donations page → Gifts to record in e-Donation: it lists each gift with the full ID so it can be entered in the Revenue Department's e-Donation system. Press Recorded in e-Donation when it is done and the gift leaves the list. The ID is kept for 7 years and then deleted, shows only as the last four digits on the gift's own page, and is never printed on the receipt.",
            },
            {
              kind: "note",
              text: "These receipts are a thank-you and the foundation's own record. They do not make a gift tax-deductible: in Thailand that needs the gift recorded in the Revenue Department's e-Donation system, and US tax status is still being sought.",
            },
          ],
        },
        {
          id: "running-a-fundraising-event",
          title: "Putting a fundraising event on the website",
          activity: "events.run",
          path: "Fundraising events",
          intro:
            "A fundraising event is a public page on the website with its date, place, a few words and photos of the day. Plan it, choosing its cover picture as you add it if you have one, publish it when it is ready, and add more photos afterwards. Photos reach the website only after someone approves them.",
          steps: [
            "Open the Fundraising events page and tap New event. Give it a title, a date (and an end date if it runs more than a day) and, if you like, a place and a short summary.",
            "To tie it to a campaign or a project folder, choose one in the pickers. The website links to it only when that campaign or project is itself public.",
            "Tick Published when it is ready. The event then appears on the website under Get involved → Events, at /events.",
            "Add photos on the event's page. Each one waits on the Photos to approve page; the website shows it only once someone has approved it. Choose one approved photo as the cover.",
            "If the event is cancelled, tap Cancel: it is taken off the website in the same save.",
          ],
          callouts: [
            {
              kind: "note",
              text: "Events are shown newest first, split into Coming up and Past events by the date. A finished event moves to Past events by itself, so leave it on the website; taking one off asks first. The Thai wording on the public page has not been checked by a Thai speaker.",
            },
          ],
        },
        {
          id: "running-an-appeal",
          title: "Running a campaign",
          activity: "appeal.run",
          path: "Campaigns in the menu, Residents → the resident → Fundraising campaign, or the Campaigns page",
          intro:
            "A campaign is a public page asking for help paying for one sick resident's treatment: what is wrong, what the vet will do, what it costs and how much has been given. You write it, preview it exactly as visitors will see it, publish it, record the gifts as they arrive, and close it with how it went. Admin can do this; Management gets it when an Admin ticks the Run fundraising campaigns card for them on the Who does what page; they then see Campaigns in the menu and a tile on their home screen.",
          steps: [
            "Finding the public page: the footer of every public page, and the Get involved menu, always link to Campaigns. While a campaign is live the header shows it as well, and the home page shows it on a strip. With nothing live, the page says so, lists the most recent finished campaigns and points to Donate.",
            "Open the resident and tap Start a campaign (or the Campaigns page, Start a campaign and choose them). Give it a title such as “Panda needs hip surgery”, say what is wrong and what treatment is needed, and enter the target in baht. A deadline is optional. Add the links to our Facebook, Instagram or LINE posts, one https:// link per line. Tap Create the draft.",
            "Pick how progress is shown: a bar, a thermometer or a gauge. Each is drawn live with the campaign's real figure, so you can see which you prefer. The list of campaigns always uses the bar.",
            "Photos: tick the resident's photos you want on the campaign and choose one as the cover. Photos filed under Medical are offered in a separate group beneath the others, and only where your cards include \"Show a medical photo on a fundraising campaign (public on that campaign)\". Tick Show this medical photo on the campaign for each one you want; you are asked to confirm, because a medical photo ticked here is public on this campaign's page, and wherever the campaign is shared, for as long as the campaign is published. It is not shown on the resident's public profile, on Adopt, in the gallery or anywhere else, and it disappears the moment you untick it or unpublish the campaign. Each starts covered: visitors see Medical photo, tap to view, and choose to look. A shared link never uses a medical photo as its picture. If a photo is distressing, tick Distressing: visitors then see a warning and tap to look, and a shared link never uses it as its picture.",
            "Tap Preview as visitors will see it. It is the real public page with today's figure. While the campaign is a draft nobody else can see it, and its public address shows a not-found page.",
            "Tap Publish on the website. It is then public, and the header, home page and the resident's own page point to it.",
            "Record each gift: open the campaign and tap Record a gift for this campaign (or Record a donation and choose A campaign under What it is for). Only gifts recorded against the campaign count towards the figure on the page.",
            "Gifts you recorded earlier “for the resident” are not counted. On the campaign's page, tick the ones that were meant for it and tap Move gifts to the campaign. A gift is moved, not copied: it counts on the campaign and no longer for the resident, so it can never be counted twice. If one was moved by mistake, tap Take out beside it and it goes back to the resident.",
            "When the money is in, tap Mark goal reached: the page stays up but stops asking. When the treatment is done, write how it went under Close with how it went and tap Close the campaign. The page then shows your words and asks for nothing, and the donation form no longer accepts gifts for it. This cannot be undone.",
          ],
          callouts: [
            {
              kind: "warning",
              text: "The figure on the public page is only recorded gifts, so record every gift promptly and against the campaign, not for the resident. A gift made in the last day or two may not show yet, and the page says so.",
            },
            {
              kind: "note",
              text: "What happens to money given beyond the target is stated on the page: it goes to the medical care of the other animals. That wording is the Director's to confirm. The page says nothing about tax, so it never implies a gift is deductible.",
            },
            {
              kind: "note",
              text: "Thai wording: what you write goes to the translation queue when you save, and visitors reading Thai see the English until it has been reviewed.",
            },
          ],
        },
        {
          id: "desexing-drives",
          title: "Sterilisation drives",
          activity: "website.content",
          path: "Sterilisation drives",
          intro:
            "A sterilisation drive is a day when members of the public bring their own dog or cat to be sterilised. You add the drive with its date, place, cost and who can come; the public signs up on the website; you see the list here. Nothing is written for you: the dates, prices and rules are whatever the shelter has decided.",
          steps: [
            "Tap Add a drive. Fill in the title, the date, where it is, and which animals it takes. Cost and Who can come are free text: write exactly what the shelter has decided, or leave them blank until it has.",
            "Places is the most pets the drive takes; leave it blank for no limit. Sign-ups close on is optional. A drive takes sign-ups until its date unless you set one.",
            "A new drive is a Draft and nobody outside can see it. Set the status to Open when it is ready: it then appears on the website under Services → Sterilisation drives, with a sign-up form. Cancelled still shows the drive, marked cancelled, and takes no sign-ups.",
            "Open a drive to see who has signed up: the owner's name, phone and email, and the pet. Change a sign-up to Confirmed once you have spoken to them, and to Attended or Did not come afterwards. Cancelled and removed sign-ups free their place.",
            "Remove a sign-up that is junk or a duplicate. The public cannot do this and cannot see anyone's sign-up, their own included.",
          ],
          callouts: [
            {
              kind: "warning",
              text: "The sign-up list holds members of the public's own names and contact details. It is shown only here, to people who can edit the website. Do not copy it into chats or documents.",
            },
            {
              kind: "note",
              text: "There is no CAPTCHA. The database limits abuse instead: a drive refuses a sign-up when it is full, closed or cancelled, when the same phone or email already has three sign-ups on it, and when 60 sign-ups have arrived across all drives in an hour. Someone patient can still fill a drive with junk; remove those rows and the places come back.",
            },
          ],
        },
        {
          id: "manage-vets",
          title: "Managing clinics",
          activity: "clinics.list",
          path: "Clinics",
          steps: [
            "Add a clinic with the name staff will pick when booking, and if you like a phone number, address, map link and notes — specialities, opening hours, an emergency line — which show on its hub. A clinic is also a supplier: it appears once in Suppliers, with the same name and contact details, and a supplier who manages Suppliers can add an existing one as a clinic by entering its name here. Only the name is needed: a mobile doctor is added as a clinic with no address.",
            "Remove clinic takes it off the clinics list and keeps it in Suppliers. A clinic with logged visits or listed doctors can't be removed — the visits are part of the residents' medical records.",
          ],
          screenshot: {
            src: "/manual/management-vets.png",
            alt: "The clinics management table",
          },
        },
        {
          id: "vet-doctors",
          title: "A clinic's doctors",
          activity: "clinics.doctors",
          path: "Clinics → Doctors",
          intro:
            "Each clinic has a list of its doctors, which the visit forms suggest from. Nobody has to type the list in: every doctor's name typed on a visit is added to that clinic's list, and \"dr ploy\" or \"Dr  Ploy\" find the \"Dr Ploy\" already there. What it can't tell is that \"Somchai\" and \"Dr Somchai\" are the same person — that is what this page is for.",
          steps: [
            "In the Clinics page, the Doctors column shows how many doctors each clinic has; tap it to open the clinic's list. From a clinic's hub, Manage the doctor list goes to the same page.",
            "Each doctor shows how many visits they are on and the date of the latest. Names that look like one person written two ways — the same name with and without \"Dr\", \"หมอ\", \"น.สพ.\" or \"สพ.ญ.\", or different punctuation — are marked \"Possibly the same person as …\". That is only a hint; you decide.",
            "Merge… folds one spelling into another: choose the name to keep, and every visit recorded with the other one now shows the kept name, past visits included. The other spelling leaves the list. Use it on the spelling you want to drop. It can't be undone.",
            "Rename fixes a doctor's spelling. The new name is written onto every visit linked to that doctor, past ones included, so the page says how many visits will change and asks before saving. If the new name is already on the list, it is refused: that is a merge, not a rename.",
            "Mark as left, for a doctor who no longer works there, stops them being suggested on the visit forms. Their visits keep their name, and they move to No longer at the clinic at the bottom of the list. Back at the clinic undoes it. If someone types a left doctor's name on a new visit, it is still linked to them.",
            "Add a doctor is only needed for someone nobody has recorded a visit with yet, so they are suggested from the first booking. It needs a name and nothing else — no email, no account, no invitation; most doctors the residents are taken to will never use the system. Delete is only for a doctor with no visits at this clinic — a mistaken entry; anyone on a visit is merged or marked as left instead.",
            "A doctor who works at more than one clinic is one person listed at each. Under Add a doctor, Also works here adds a doctor from another clinic to this one; each row then says where else they work (\"Also works at …\"). Mark as left applies to this clinic only — they stay on the other clinics' lists, and a Doctor login linked to them loses just this clinic. A doctor who has a login is marked \"Has a login\"; changing where they work, or merging them, is for an admin only, because it changes which clinics that login can see.",
            "If one person was entered twice — at two clinics, or spelled two ways — use Merge… on the entry to drop and choose the one to keep, even if it is listed at another clinic. The kept doctor takes every clinic the dropped one worked at, and all the visits; a login moves with them. Two doctors who both have a login can't be merged. Nothing is ever merged for you by name; the \"Possibly the same person\" note is only a hint, and it now looks across clinics.",
          ],
          callouts: [
            {
              kind: "warning",
              text: "Rename and merge change the doctor shown on past visits, including those of residents who have died, on the resident's pages and the archive record. That is the point — it corrects the record — but check you have the right two names before you merge.",
            },
          ],
        },
        {
          id: "manage-medications",
          title: "Managing medications",
          activity: "stock.medications",
          activityLevel: "read",
          path: "Medication stock; the list itself is the Medications page",
          intro:
            "With the Medicine forecast card you can read the Medication stock page and its forecast, and change nothing. The steps below are for a login that can change it.",
          steps: [
            "The Stock and buying page, under Place and things, shows what is running low, the last count, the latest deliveries and what to buy. It shows only the parts your cards allow.",
            "The Medicines and food page puts medicines and foods on one screen: what needs ordering, how much is left and how long it lasts, which animals are on each, and the expected cost. Tap a name for its own page. It shows only the parts your cards allow.",
            "Medications live on two pages. the Medications page is the list itself, changed by a login whose cards include the setup lists: names, units, merging duplicates, and the units each one is bought and counted in. the Medication stock page is what changes day to day: how much is in the cupboard, the price, when to reorder, the label photo and the forecast. Each page has a link to the other at the top, shown when your cards open both.",
            "On the Medications page, the table is the product list the prescription form offers. Add one with its name and unit (tablet vs suspension are two medications), and its strength if you know it (400 mg in one tablet); rename or fix a unit with Edit. That unit is the medication's base unit: doses, prescriptions and the forecast stay in it. A new medication is not priced: set its price on Medication stock.",
            "Under that table, Units of measure lists each medication with its base unit — tablet, ml…. Open one and tap Add a unit to say how it is bought or counted: a name (bag (20 kg)), how many of the base unit one holds, and whether you buy it in this size and whether it is the unit it is counted in. An item can be bought in several sizes — 20, 14 and 10 kg bags, say: tick We buy it in this size on each one, and This is the size we usually buy on just one. Record a delivery and Purchasing open on the usual size, and every size can still be chosen. To change the usual size, tick it on another size. A factor can be approximate — a cup of kibble varies with the brand and the scoop — so use your usual measure. A unit can't be named like the base unit. Correcting a factor later is safe: deliveries and counts already saved keep the amount they were saved with.",
            "The unit a medication is given in (tablet, ml, drop…) comes from the Units page, where the setup-lists card adds, renames and archives the units and chooses which are offered for medicines. A unit a medication is already measured in can't be renamed or archived until those medications move to another unit.",
            "Merge… on the Medications page folds a duplicate into the one to keep — its prescriptions move across. Only medications with the same unit can be merged.",
            "the Medication stock page shows one card per medication, in cupboard order (below). When an item has a unit it is bought in, its cost per unit shows the pack price beside it — ฿0.035 per ml (฿35 per bottle) — so a small figure reads against what you actually pay. Tap Price and reorder to set the cost per unit (up to 4 decimal places), the reorder lead time and the safety stock. Where a delivery with a cost has been recorded, the cost per unit is worked out from what was actually paid on the latest one (it says so on the card, and a donated delivery with no cost is ignored); the typed price is used for a medication with no priced delivery. Under the cards, Price per pack lists each medication that has a unit it is bought in: enter the price per bag, box or bottle and the cost per base unit is worked out and saved from it. In stock also shows the amount in the purchase unit (≈ 2.4 bags).",
            "Next N days shows how much of each medication current prescriptions will need. For any other period — next month's order, say — enter From and To dates above the table and tap Show window; a column for that period is added beside the fixed ones.",
            "Under the medication cards, Vaccines shows how many doses of each repeating vaccine are due in the same windows, beside the doses you hold. Short by 3 means you will need three more than the shelf has. Overdue now counts doses that should already have been given; they are included in every window. A resident with no record of a vaccine is not counted, because nothing says they need it. Enter the doses on the shelf on the Immunization types page (Edit, then Doses in stock; admin only). The count is not reduced as vaccines are given, so recount after a delivery or a clinic day.",
            "How often a prescription is given is set on the prescription itself; the Frequencies page only lists the schedules in use (see Frequencies).",
            "Cupboard order, at the top of the page, puts the medications in the order they sit on the shelves. Each one has an up arrow and a down arrow: tap them to move it one place, top shelf first. Each tap is saved straight away. The Stocktake sheet and this page both follow that order, so whoever counts walks the cupboard once. A new medication goes to the end of the list. Back to stock returns to the cards.",
            "To count everything at once, use the Stocktake link at the top of the page (see Doing a stocktake). To correct one item, tap Count on its card and enter what is in the cupboard, in the medication's own unit (tablets, ml…). In stock shows that figure and how long ago it was counted; saving the same figure again records a fresh count. Leave it blank for an item nobody has counted — it reads Not counted, which is different from 0, Out of stock.",
            "Days of stock is worked out from the last count and the Next 30 days figure: what has probably been used since the count is taken off, and what is left is divided by the daily rate. An item with nothing due in the next 30 days doesn't run out. Probably used up since the count means the forecast has used the whole count — count it again.",
            "To be warned in time, tap Price and reorder and enter the supplier's reorder lead time in days. When the days of stock falls to that figure or below, the card is flagged Reorder. Leave it blank and the item is never flagged.",
            "When stock arrives, use the Record a delivery link at the top of the page (see Recording a delivery). A delivery doesn't change In stock — the next count does.",
            "To add a label photo, tap Upload label on the medication's card and take a photo of the box or bottle (on a phone) or choose a picture. It shows beside the name here, on the Stocktake sheet and on the delivery form, so whoever is holding a box can match it at a glance. Replace label puts a new photo in its place and Remove label takes it away. The photo is for people signed in to the app only — it is never shown on the public website. A photo can be up to 15 MB; if it is larger the page says so and nothing changes. Admin and management only.",
          ],
          screenshot: {
            src: "/manual/management-medications.png",
            alt: "The medication stock page with the forecast",
          },
        },
        {
          id: "manage-diets",
          title: "Managing diets and the food forecast",
          activity: "stock.diets",
          activityLevel: "read",
          path: "Diet stock; the list itself is the Diets page",
          intro:
            "With the Food forecast card you can read the Diet stock page and its forecast, and change nothing. The steps below are for a login that can change it.",
          steps: [
            "Diets live on two pages. the Diets page is where the Set up diets card keeps the diets (recipes) and the ingredients they are made of; the Diet stock page is what changes day to day: how much of each ingredient is in the cupboard, the price, when to reorder and the food forecast. Each page has a link to the other at the top, shown when your cards open both.",
            "the Diets page is a recipe book with two tabs: Diets (recipes) and Ingredients. Diets shows a card for each diet: its name, a Standard badge if it is the standard one, how many residents are on it and, in plain words, what a medium dog gets in a day (1 cup kibble · 1.5 cups chicken · 1.5 cups rice). Tap Add a diet, give it a name (Diabetic, say) and you land on that diet's own page. There, Add ingredient opens a small form: choose the ingredient, choose what it is measured in (its own unit, or a cup, a bag…) and enter how much goes in ONE serving. A diet is written as one serving (1 serving = 0.5 cup kibble, 1 egg, 0.5 cup rice, 50 g chicken), and under the list, Servings by size says how many servings a small, medium and large animal gets in a whole day, not at each meal (1, 1.5 and 2 to start with; one serving at each of two meals is 2). Change them for a diet that needs it, then tap Save servings; under the boxes you see what each size works out to per meal when fed twice a day. Each line also shows what that works out to per day for each size, and an animal's own portion setting is multiplied on top. Each line has Edit and Remove. Total daily serve adds the lines up for each size (Medium: 4 cups), so a recipe that does not add up is easy to see. On the feeding list each meal shows the day's amount divided by the meals a day, with the day's total beside it. Purchasing orders each ingredient in its own pack size, not the diet. Rename, Make Standard and Delete are on the diet's page too. A diet on any resident's record can't be deleted, and the last ingredient of a diet residents are on can't be removed — add its replacement first. Edit an amount and it flows straight through to the forecast.",
            "What an ingredient is bought and counted in (g, ml, can, each…) comes from the Units page, the setup-lists card's list of the units of measure. To count something in a new unit — each, for eggs — open the Units page, type the unit, add a Thai name if you want one, choose Ingredients (or Medicines, or Both) and tap Add unit; the ingredient forms offer it straight away. A unit that an ingredient or medicine already uses can't be renamed (every amount saved against it would change meaning) or archived; the page says which ones use it, so add the new unit, move those over, then archive the old one. Where a recipe counts things with each, it reads as just the number: Egg 1.",
            "The Ingredients tab lists the things you buy and count, each with what it is bought and counted in (g, ml, a can, a sachet…) and how many diets use it. Tap Add an ingredient for a small form: a name, an optional Thai name and its unit. A new ingredient starts at ฿0: set its price on the Diet stock page (there is a link on the ingredient's page). Tap an ingredient to open its page: its details, the ways it is measured, and the diets that use it. Under Ways to measure it, tap Add a unit to add a cup, a scoop or a bag and say how much of the ingredient it holds — 1 cup weighs about 120 g — so a recipe can say 1.5 cups while stock is still counted in grams. Tick We buy it in this size on each pack size you buy (20, 14 and 10 kg bags, say), and This is the size we usually buy on just one; Purchasing and delivery open on the usual size. A measure is only ever approximate — a cup of kibble varies with the brand and the scoop — so use your usual measure. Correcting it later is safe: deliveries and counts already saved keep the amount they were saved with. An ingredient that is in a diet can't be deleted; take it out of the diet first.",
            "One diet is the shelter's standard, marked Standard beside its name: what residents are fed unless someone says otherwise. A resident on anything else shows as a special diet on the enclosure cards. To change which diet is the standard, open that diet's page on the Diets page, tap Make Standard and confirm — the old one stops being the standard at the same moment. If no diet is marked, a note above the diets says so.",
            "the Diet stock page shows one card per ingredient, in cupboard order. When a diet has a unit it is bought in, its cost per unit shows the pack price beside it — ฿0.035 per g (฿35 per kg). Tap Price and reorder to set the cost per unit (up to 4 decimal places, so a sack priced per gram fits), the reorder lead time and the safety stock — a price rise flows straight through to the forecast and Cashflow. Where a delivery with a cost has been recorded, the cost per unit is worked out from what was actually paid on the latest one (it says so on the card, and a donated delivery with no cost is ignored); the typed price is used for a diet with no priced delivery. Under the cards, Price per pack lists each diet that has a unit it is bought in: enter the price per bag and the cost per base unit is worked out and saved from it. In stock also shows the amount in the purchase unit (≈ 2.4 bags).",
            "Next N days shows how much of each ingredient the residents living at the shelter will eat and what it costs, with a total across all ingredients. Each resident's diet is expanded into its ingredients: the amount for their size, times their portion. Fostered, adopted and deceased residents aren't counted; a resident with no size set counts as Medium. For any other period enter From and To dates above the table and tap Show window.",
            "Cupboard order, at the top of the page, puts the diets in the order they sit in the store, with an up and a down arrow on each, as on Medication stock. Each tap is saved straight away, and the Food tab of the Stocktake follows it. A new diet goes to the end of the list.",
            "To count everything at once, use the Stocktake link at the top of the page (see Doing a stocktake). To correct one item, tap Count on its card and enter what is in the cupboard, in the diet's own unit (g, cans…). In stock shows that figure and how long ago it was counted; saving the same figure again records a fresh count. Leave it blank for an item nobody has counted — it reads Not counted, which is different from 0, Out of stock.",
            "Days of stock is worked out from the last count and the Next 30 days figure: what has probably been used since the count is taken off, and what is left is divided by the daily rate. An item with nothing due in the next 30 days doesn't run out. Probably used up since the count means the forecast has used the whole count — count it again.",
            "To be warned in time, tap Price and reorder and enter the supplier's reorder lead time in days. When the days of stock falls to that figure or below, the card is flagged Reorder. Leave it blank and the item is never flagged.",
            "When stock arrives, use the Record a delivery link at the top of the page (see Recording a delivery). A delivery doesn't change In stock — the next count does.",
          ],
          screenshot: {
            src: "/manual/management-diets.png",
            alt: "The diet stock page with the forecast and costs",
          },
        },
        {
          id: "diet-settings",
          title: "Setting up diets",
          activity: "diets.settings",
          path: "Diets",
          intro:
            "the Diets page is the recipe book: the diets the shelter feeds and the ingredients they are made of. Changing a diet changes what every resident on it is fed, so it belongs to whoever holds the Set up diets card.",
          steps: [
            "Open Settings and tap Diets. It has two tabs: Diets (recipes) and Ingredients.",
            "Tap Add a diet, give it a name (Diabetic, say) and you land on that diet's own page. There, Add ingredient to say what it is made of and how much a dog or cat gets in a day.",
            "On the Ingredients tab, add or rename an ingredient. What it is bought and counted in comes from the Units page.",
            "How much of each ingredient is in the cupboard, its price and when to reorder are not here: that is the Diet stock page (see Managing diets and the food forecast).",
          ],
        },
        {
          id: "sign-in-buttons",
          title: "Choosing the sign-in buttons",
          activity: "shelter.sign_in_providers",
          path: "Sign-in buttons",
          intro:
            "the Sign-in buttons page decides which buttons your shelter's login page shows: Continue with Google, Continue with Microsoft, or both. It belongs to whoever holds the Sign-in buttons card.",
          steps: [
            "Open Settings and tap Sign-in buttons.",
            "Tick the buttons your people use and tap Save. The login page and the Request access page change straight away.",
            "At least one button must stay ticked, and you cannot untick the one you signed in with yourself, so nobody is locked out of this screen.",
            "This only changes which buttons are shown. It does not stop anyone signing in another way, and what a person can do once signed in still comes from their cards.",
            "If Microsoft is not switched on for the whole system yet, its button does not show even when ticked.",
          ],
        },
        {
          id: "medication-list",
          title: "The medication list",
          activity: "medical.prescriptions",
          activityLevel: "read",
          path: "Home → Administer Medication, or the Medication list page",
          intro:
            "One list of who needs medicine today and how much, built for a phone while you walk round the enclosures. It is for reading: nothing on it is ticked off, and the app does not record that a dose was given.",
          steps: [
            "Where the Administer Medication card is held, Home has that tile: tap it. Otherwise open Operations from the menu and tap Medication list. The date at the top is today at the shelter.",
            "The list is grouped by zone, then by enclosure, in the order you would walk them, and each enclosure shows its animals. Each animal has a photo and name at the top, so you treat the right one.",
            "Under the animal, each medicine shows a photo of its box or bottle label (added on the Medication stock page), the amount to give, and how often. If a medicine has no label photo, only its name shows.",
            "A medicine given on chosen days (every other day, Monday and Thursday, the 1st and the 15th) shows only on the days it falls due, counted from the day the prescription started. A medicine marked as needed is always shown. Last day of the course appears on a medicine whose prescription ends today.",
            "An animal who is in hospital, fostered or out in the community is listed at the end under Not in an enclosure today, so no one thinks they were missed.",
            "Tap Morning, Lunch, Evening or Night to see that round: the page suggests one from the time of day (from about 10 pm it suggests Night) but you choose. A medicine shows in each round it is ticked for, with the amount for that round, and says which days it is given (for example Every week on Mon, Thu).",
          ],
          callouts: [
            {
              kind: "note",
              text: "There is nothing to tap and nothing is saved. To change who gets what, edit the prescription on the resident's page. If the kennels have no signal, open the list at the office first and carry it round.",
            },
          ],
        },
        {
          id: "feeding-list",
          title: "The feeding list",
          activity: "medical.diet",
          activityLevel: "read",
          path: "Feeding list",
          intro:
            "How much food to make for each zone for one meal, and what each dog is plated, built for a phone in the kitchen. It is for reading: nothing on it is ticked off, and the app does not record that a meal was fed.",
          steps: [
            "Open the Feeding list page. Tap Morning or Evening for the meal you are making. The page suggests one from the time of day, but it never decides for you. There is no lunch, because food is only given morning and evening.",
            "On Batch for each zone, every zone has one block per diet: the Standard diet first, then each special diet with its own block. Each block says how many dogs it is for and lists every ingredient with the total for this one meal, in the ingredient's own unit (for example 6 cups kibble, 9 eggs, 600 g chicken). Make that much for the zone.",
            "Tap By enclosure under a zone to see the same totals for each enclosure, if you plate one enclosure at a time.",
            "Plate by dog shows, enclosure by enclosure, each dog with its photo and exactly what it gets in this meal. A dog with a portion other than 1 shows it (for example Portion 0.75) and is already counted at that portion.",
            "A dog is counted from its diet: its size (Small, Medium or Large) sets how many servings of the diet it gets in a day, its portion adjusts that, and the day is split across its meals. Amounts are added up exactly and then rounded up for display: a zone's total to the next whole number (one decimal place if it is under 1), and one animal's plate and the By enclosure figures to one decimal place. Grams are always whole numbers.",
            "A dog in hospital, fostered, out in the community or with no enclosure is listed at the end under Not in a zone today, so no one thinks they were missed. A diet with no meal ticked is counted in both meals and flagged in red.",
          ],
          callouts: [
            {
              kind: "note",
              text: "There is nothing to tap and nothing is saved. To change what a dog eats, edit its diet on the resident's page; to change a recipe, use the Diets page. If the kennels have no signal, open the list at the office first and carry it round.",
            },
          ],
        },
        {
          id: "stocktake",
          title: "Doing a stocktake",
          activity: "stock.count",
          path: "Stocktake, or Home → Do Stocktaking",
          intro:
            "One sheet for counting every medication and diet, built to be used on a phone while you walk the shelves. Nothing is saved until you tap Save at the end, and everything saved together gets the same time.",
          steps: [
            "Open the Stocktake page — or tap Do Stocktaking on Home, where that card is held, or use the link at the top of the Medication stock or Diet stock page. Switch between Medications and Food with the tabs at the top; counts you have typed on one tab are kept while you look at the other.",
            "Items come in the order they sit in the cupboard, so you can walk the shelves from one end to the other. Management sets that order under Cupboard order on the Medication stock and Diet stock pages; two items with the same place are in name order.",
            "An item that comes in several sizes (kibble in 20, 14, 10 and 5 kg bags, say) is counted one size at a time: a row for each size with a big minus and plus button, and a last row for loose stock that is not in a bag or box. Tap plus once for every bag you can see; you never type a weight. Under the rows, Together adds it up in plain words (10 bags of 20 kg, 4 of 10 kg, 3 of 14 kg and 1 of 5 kg is 287 kg). A count of 0 is a real answer: tap plus and minus again to say there are none of that size, or leave it untouched to leave it alone. Clear this count empties the item's rows again.",
            "A bag or box that is already open is not a whole one, so do not count it in the rows. Under them, Is a bag or box already open? lets you pick its size and roughly how full it is: About full, About half, About a quarter or Nearly empty. That is an estimate and the screen says so (Together then reads about). Counting an open bag as a whole one is the mistake to avoid: the forecast would then say there is food for longer than there is. If two are open, tap Another one is open.",
            "Each row shows the item, its unit and the last count with how long ago it was taken. Type what is on the shelf now, in that unit — or, if the item has a count unit set up (bags, say), in that one: it is chosen for you, and the row shows what it comes to in the item's own unit. Pick another unit from the box beside the figure if you counted that way. One unit per row, so 3 bags and 4 kg is counted as 3.2 bags or as 64 kg. Press Enter (Next on a phone keyboard) to move to the next row. Use the search box to jump to an item.",
            "On a phone, the Medications tab is one card at a time: the box's label photo large at the top (the name instead, when there is no photo), then the name, the last count and when it was taken. Type what is on the shelf — the number keypad is already open — and tap Save to move to the next medicine. Same as last time confirms the old figure; Skip leaves the medicine for later. The top shows how far you are (23 of 100), Previous goes back one card, and See the whole list opens the full list instead.",
            "Your counts stay on the phone until you save them, so a closed tab, a locked screen or no signal in the kennels loses nothing: open Stocktake again and it picks up where you left off (counts older than two days are not kept). When the cards run out, anything you skipped is offered again — “5 skipped — count them now?” — and then Review and save sends everything at once, as on the computer.",
            "A medication that has a label photo (added on the Medication stock page) shows it beside its name on the list, so you can match the box in your hand.",
            "Leave a row blank if you didn't count it. A blank row is left exactly as it was — it does not become Not counted. This is different from the Count cell on the Management tables, where clearing the figure means not counted.",
            "If the figure hasn't changed, tap Same as last time instead of retyping it. That records a fresh count of the same figure, and for an item counted in sizes it repeats the sizes too, not only the total. Typing a number turns the tick off, and tapping the tick clears what you typed, so a row is always one or the other.",
            "Tap Review and save. The summary lists every item you counted, old → new, with changes of half or more marked Big change and shown first — check those before saving. Tap Save to save the whole sheet in one go: either every count is saved or none is.",
            "If you try to leave the page with counts that aren't saved, you are asked first.",
            "Record a delivery shows at the top of the page, for stock that has just arrived, where your cards include \"Record a delivery\" (see Recording a delivery).",
          ],
          callouts: [
            {
              kind: "note",
              text: "Counts are saved in each item's own (base) unit: tablets or ml for a medication, g, cans or cups for a diet, whichever unit you typed in. 0 means out of stock; a blank row means not counted this time.",
            },
          ],
        },
        {
          id: "stock-usage",
          title: "Stock between counts",
          activity: "stock.usage",
          path: "Stock between counts",
          intro:
            "Shows what each medication and food was used between two stocktakes, beside what the prescriptions and diets planned for the same dates, so that big gaps stand out. Used is the earlier count, plus the deliveries recorded in between, minus the later count — so it is only as good as the delivery records (see the warning below).",
          steps: [
            "Open it from the Money page, or from the link at the top of the Medication stock or Diet stock page. It needs an item to have been counted in stocktakes on two different days; until then the item isn't shown.",
            "By default each item's latest count is compared with its last count on an earlier day. A recount on the same day replaces the earlier one rather than being compared with it. To compare two particular stocktakes instead, pick them under Earlier stocktake and Later stocktake and tap Compare; Back to last two counts returns to the default.",
            "Deliveries recorded is what was recorded under Deliveries between the two counts, and how many deliveries that was. A delivery on the day of a stocktake counts towards the stocktake it was on the shelf for — the delivery form asks which.",
            "Planned for these dates is what the prescriptions and diets in the app say would be used from the day of the earlier count up to the day before the later one — the same figures as the forecast columns, worked out for those past dates.",
            "Difference is Used minus Planned, with the same as a percentage of the plan underneath (+40% is 40% more than planned). When nothing was planned there is no percentage, just a dash.",
            "Rows where Used is more than a quarter away from the plan are marked and listed first — unless the gap is so small that two counts of that item could be off by that much on their own: one tablet, capsule, can or sachet, or a twentieth of what was on the shelf for things read by eye, like ml of syrup or g of food. So an item planned at two tablets isn't marked for a third; the row says About as planned and gives the gap. Used N more than planned: check the counts, doses given without a prescription, spillage and waste — and that no delivery was recorded twice or too large. Used N less than planned: either not everything planned was given or eaten, or a delivery arrived that nobody recorded. At least N arrived that wasn't recorded means the later count is higher than the earlier count plus every delivery recorded — record the missing delivery or check the counts.",
            "A row can carry a note. The plan leaves out residents who have since left means an animal adopted, fostered or who died since was on this item during those dates, so the plan reads low and a \"more than planned\" may be them. Changed by hand on …, after this count means the figure was edited on the Medications or Diets page after the later stocktake; only stocktakes are compared.",
            "Changed by hand … between these two counts is the same kind of edit, but made during the dates being compared. It does not change any figure on the row: a correction isn't treated as use, because fixing a typo would otherwise look like stock disappearing. The note is there to explain a gap you might otherwise go hunting for — if an item shows much more or less used than planned and carries this note, the figure someone typed is the first thing to check. The notes appear in the CSV too.",
            "Download CSV saves the table as shown — both medications and food, for the stocktakes picked — to open in a spreadsheet. Quantities are plain numbers with the unit in its own column; a blank is a figure the page shows as a dash, and the Against the plan column says why.",
          ],
          callouts: [
            {
              kind: "warning",
              text: "Used assumes every delivery was recorded. A delivery nobody recorded makes usage look lower than it really was, so a \"less than planned\" may just be a missing delivery. The box at the top of the page says since when deliveries have been recorded; before that date every figure assumes nothing arrived. A gap is a reason to look, not proof of anything.",
            },
          ],
        },
        {
          id: "health-schedule",
          title: "Health schedule: blood tests and vaccinations due",
          activity: "reports.health_schedule",
          path: "Health schedule",
          intro:
            "One page showing which animals are overdue, or coming up for, a blood test or a vaccination. It only shows; nothing on it changes anything.",
          steps: [
            "Overdue comes first. An animal that has never had a blood test, or has never had a vaccine the shelter treats as mandatory, counts as overdue. Never-done rows are listed before the ones with a date, then the oldest date first.",
            "Coming up lists what falls due in the next 30 days. Pick 7, 14, 30 or 60 days at the top to change the window.",
            "An animal that arrived in the last 14 days is not counted overdue yet, so a new arrival is not flagged before there has been a chance to book them in. They are still listed, in their own group, New arrivals, so nobody is forgotten; they move to Overdue on day 15.",
            "Needs an interval set appears only when a vaccine has been given but has no interval (months between doses) set, so no next date can be worked out. It is a settings gap, not a missed dose: set the interval on the Immunization Types page and the rows move to Overdue or Coming up by themselves.",
            "Download CSV saves everything on the page for a spreadsheet; Print prints the page without the buttons.",
          ],
        },
        {
          id: "unplaced-documents",
          title: "Unplaced documents: papers nobody could place",
          activity: "documents.unplaced",
          activityLevel: "read",
          path: "Home → Unplaced documents",
          intro:
            "Charge lists, statements and other papers that cover several visits or animals, or that nobody could place, wait here with the original file kept. Each line shows what is known and what is still missing: which animal, the date, the clinic, the amount. The amounts printed on the papers are shown.",
          steps: [
            "Each line shows the animal's name exactly as the clinic wrote it, and the shelter's name for the animal once someone has said who it is.",
            "To join a line to a visit already recorded, choose the visit and press Join to this visit. Visits on the line's date, or a day either side, are offered. This needs a card that records visits as well.",
            "To join a line to a bill line already recorded, choose it and press Join to this bill line. Bill lines with the same amount are offered. This needs the Bills card as well. This card alone never makes or changes a bill or a visit.",
            "A line that is joined says so, and cannot be joined again. If someone else joined it first, you are told and the page refreshes.",
            "If a paper is not ours to place, type why and press Set aside. It leaves the list; the file is kept.",
          ],
        },
        {
          id: "vet-patients",
          title: "My patients: for a visiting vet",
          activity: "vet.patients",
          activityLevel: "read",
          path: "My patients, or Home → My patients",
          intro:
            "For a vet with a login. It lists only the animals with a booked or completed visit at a clinic you work at, from every shelter that has given you the Visiting vet card, and shows each one's details, temperament, medical history, photos and reports. It only shows; nothing on it changes anything.",
          steps: [
            "Each animal shows its shelter and a label for each of your clinics it has visited. Search by name, code or microchip, or tap Advanced filters and choose a shelter or a clinic to narrow the list. Two shelters may use the same clinic name; the shelter beside it tells them apart.",
            "Tap an animal to open it. It shows the basic details, temperament and behaviour notes, the whole medical history including visits to other clinics, and the medical photos and reports.",
            "An animal stays on the list after it is adopted, and leaves it when it dies. An animal whose only visit was cancelled is not listed.",
            "You do not see money, contacts or where an animal is kept. An Admin links your login to your entry under Doctors and keeps the list of clinics you work at.",
          ],
        },
        {
          id: "files",
          title: "Files: browse the shelter's files",
          activity: "files.browse",
          activityLevel: "read",
          path: "Files, or Home → Browse files",
          intro:
            "One screen of the files held by the shelter, listed by the record each one belongs to. It only shows; nothing on it changes, moves or deletes a file.",
          steps: [
            "Files are laid out in folders. Open Residents, Projects, Maintenance, Events, Finances (Bills, and Donations by year) or Outreach, then the folder for the animal or job, then tap a file to open it. Bills open straight to the files. To go back, use the path at the top or the up arrow beside it.",
            "You only see the files your other cards already let you see. A heading with nothing you may see is not listed. A resident's Medical photos also need the card that adds medical photos.",
            "Each file shows the date it was uploaded, and the date it was taken where one was recorded. The uploader's name shows as a dash if your cards do not let you see other logins.",
            "Or type what you want in Ask for files, in English or Thai, such as profile pictures in Zone 1, medical files for Panda last month, or bills since 1 October, and tap Find. It sets the same filters, shown as small tags you can remove, and says what it did not understand. It only finds what your cards already let you see. A file name, or an animal's name alone, is searched as it is. No AI is used.",
            "Tap Search all files in one list to see every file at once, newest upload first. Fill in any of File name, Category, Month or Belongs to and tap Show; Clear starts again. The address of the page keeps your choices, so you can bookmark or send it. Month goes by the date a photo was taken, or the upload date where none was recorded. Medical covers Medical photos and the files on blood tests, procedures and clinic visits. Project and maintenance photos have no file name, so a name search does not find them. Photos from adoption updates have no category; they are labelled Adoption update. Some things are not listed on Files at all: open Looking for something that is not here? at the foot of the page to see where each one lives.",
          ],
        },
        {
          id: "drive-links",
          title: "Drive links: files missing from Google Drive",
          activity: "files.dead_links",
          activityLevel: "read",
          path: "System status → Drive links (Admin), or Home → Drive links",
          intro: "Once a night the app asks Google Drive what was deleted or put in the bin since last time, and lists every record that pointed at one of those files (the first time, it asks about every file). The same number and the date it was checked are on the Drive links card on the System status page.",
          steps: [
            "Missing files the app opens are photos, bills and records whose file is gone. Look in the Drive bin and find out who removed the file. Restoring from the bin is done by hand in Google Drive, which keeps binned files for about 30 days.",
            "Repoint: if the right file exists, paste its Drive link. A file in the bin, or a Google Doc or Sheet, is refused. Remove the link: takes a photo or document off its record; what was there is kept. Both buttons show only if your card lets you edit Drive links.",
            "Where the shelter's Pi still has a copy of a removed file, the row says where. A person restores it by hand on the Pi, then Repoint it: a restored copy gets a new Drive id. The Pi copies once a night, so a file added and deleted the same day is not there.",
            "Old storage entries only count towards the storage figure. Press Clear and confirm to remove them; no file is deleted. The button shows only if your card lets you clear.",
            "If the page says some links could not be checked, the shelter's Google account could not be asked (for example it needs reconnecting). Those are not counted as missing.",
          ],
        },
        {
          id: "purchasing",
          title: "Purchasing: what to buy",
          activity: "stock.purchasing",
          path: "Purchasing, or Home → Do the Purchasing",
          intro:
            "Works out how much of each medicine and food to buy for a week, two weeks or a month, so whoever orders does not do the arithmetic by hand. Every row shows its working, so nobody has to trust a bare number.",
          steps: [
            "On a phone it is one screen. At the top, pick how long the stock should last (1 week, 2 weeks or 1 month). Anything never counted is assumed to have none on the shelf, is shown in yellow, and a box above has a button to the stocktake. That box also names any never-counted item with nothing to buy, which is not on the list: its \"nothing to buy\" is a guess until it is counted. Below that are two folds, Medicines and Food, because they are bought at different shops: open one and it lists what to buy from each supplier, the amount (in whole bags or boxes where the item has them). Each item shows just its name and amount; tap it to open what is left against what is needed and The working, which shows how the amount was worked out. Print and Download CSV are at the bottom. Nothing is typed or saved, and the app does not place the order. The rest of this topic describes the table that a computer shows, which works the same way.",
            "Open it from the Money page, or from the Purchasing link at the top of the Medication stock or Diet stock page; Home has a Do the Purchasing tile where that card is held. Pick the Period: 1 week, 2 weeks or 1 month, counted from today.",
            "Each row is one medicine or food. The working says what was counted and when, how much has probably been used since (the prescriptions' and diets' forecast, the same one Days of stock uses), how much has been received since (the deliveries recorded under Deliveries), and so how much should be on the shelf now. The second line says what the period needs: the forecast use over the period, plus the item's safety stock.",
            "Buy is what is needed minus what should be on the shelf now, never below zero. If the item has a unit it is bought in (set under Units of measure on the Medications or Diets page, e.g. a 20 kg bag), the amount is rounded up to whole packs, and the amount in the item's own unit is shown beside it.",
            "When an item is bought in more than one size, the usual size is the answer in the Buy column and underneath it Or about gives the same need in the other sizes (Or about 4 × bag (14 kg) (56 kg)). Every size is rounded up to whole bags, so it is never less than you need, and the amount in brackets says how much that really comes to. The sizes are listed cheapest first, working the cost out for the whole bags from the latest delivery that paid for that size; a size nobody has bought with a price yet comes after the priced ones, the closest fit first. It does not choose for you: it shows what each size would come to.",
            "Include supplier lead time is on by default. Stock ordered today only arrives after the item's reorder lead time (set on the Medication stock or Diet stock page), and the period should be covered from the day it arrives, so those days of use are added. Turn it off to count the period from today.",
            "Food is listed after medicines, with the special diets before the standard diet. Under each table, items to buy come first, then any never counted or counted long ago; the rest, which need nothing, are folded into one line (\"12 items need nothing for this period\") that you tap to open. It starts closed each time you visit the page.",
            "To buy lists only the items with something to buy, grouped by their usual supplier — the supplier named on the item's most recent delivery. Download CSV saves that list for a spreadsheet; Print prints just the list.",
            "Set an item's safety stock with Price and reorder on the Medication stock or Diet stock page: the floor to keep on the shelf whatever is prescribed today, such as fluids or a common antibiotic. It can be typed in the unit the item is bought in (2 bags) and is saved in the item's own unit. Blank means no floor; 0 is allowed and adds nothing.",
          ],
          callouts: [
            {
              kind: "warning",
              text: "An item that has never been counted is assumed to have nothing on the shelf, so the whole of what the period needs is on the buy list, marked \"never counted\" (yellow on a phone). That way a medicine newly prescribed, which is on no shelf yet, still gets bought. Count it in a stocktake and it is worked out from the real figure. A count older than three weeks is flagged as probably out of date, because the shelf has changed since — count it again before ordering.",
            },
            {
              kind: "note",
              text: "Used since the count is the forecast, not a measurement, and a delivery nobody recorded is invisible here, so recommended quantities are only as good as the counts and the delivery records. The working is there so you can see what the figure rests on and overrule it.",
            },
          ],
        },
        {
          id: "stocktaking-switches",
          title: "Stock: what the Stocktaking switches do",
          adminOnly: true,
          path: "Stocktaking",
          intro:
            "Two switches, one for food and one for medicines and vaccines, that you turn on when the shelter is ready to count that area. Until then the stock figures are not trusted, so the app stops pretending to know them. Each is turned on or off on its own, so you can start with one without the other.",
          steps: [
            "Open Settings and tap Stocktaking. Sign in with your authenticator app when asked: only an Admin with 2-step verification can change these, and nobody else is shown the page. Under Food or Medicines and vaccines, tap Switch off or Switch on. The change is saved at once.",
            "While an area is off: every forecast for it assumes nothing is in stock, so Purchasing lists the full need for the period (an item with 50 counted still shows the whole period's use as its shortfall); no safety stock is added to any line, because adding it every period would buy the safety margin again and again and the cupboard would grow each cycle; and Not counted and Never counted appear nowhere for that area, since with counting off they would be true of everything. A line at the top of the page says which areas are off.",
            "On the Medication stock and Diet stock pages the In stock figure reads Stocktaking off, Days of stock shows a dash and the Count button is hidden. The vaccine table assumes no doses are held. The Stocktake page lists only the areas that are on, with a line saying the other is switched off. The Do Stocktaking tile stays on Home; if both areas are off, its page just says there is nothing to count.",
            "Record a delivery works exactly as before while an area is off, and the deliveries stay listed, so delivery history and prices keep building for the day counting starts.",
            "Switching an area back on brings its counts back as they were: nothing is deleted while it is off. Safety stock, days of stock and Not counted work as usual again.",
          ],
        },
        {
          id: "deliveries",
          title: "Recording a delivery",
          activity: "stock.delivery",
          path: "Deliveries, or Home → Record a Delivery",
          intro:
            "Record each medication or food as it arrives, so Stock between counts can work out what was actually used. Recording a delivery doesn't change the stock count — the next stocktake does. The stock counts as soon as it is recorded; the invoice can be typed here or left out.",
          steps: [
            "If Google Drive is disconnected, the photo of the bill can still be added: the screen says the photo is kept and will be filed on this bill, or on the waiting invoice, once Google Drive is connected again. After you save it says the photo is kept, never that it was added. The bill or its waiting card shows how many photos are waiting.",
            "Open the Deliveries page (it is next to Stocktake), or start from Home, which has a Record a Delivery tile where that card is held. The Stocktake page also has a Record a delivery button at the top.",
            "On a phone it is one question at a time, with a Back button on every screen that keeps what you have typed: what arrived (Medicine or Food), which one (type part of the name; a medicine with a label photo shows it, to match the box in your hand), how much, when, then a few optional details, and last a sentence saying what will be recorded. Tap Record this delivery only when that sentence is right. When it is saved, Record another item starts the next one with the day and supplier already as they were. On a larger screen the same questions are one form: pick Medication or Food, then the item. Enter the quantity. If the item has other units set up on the Medications or Diets page (bags, boxes), pick the unit the delivery came in — the one it is bought in is chosen for you — and the amount in the item's own unit is shown beside it and saved with it. With no other units, the quantity is in the item's own unit, as before. If it came in packs, fill in Came in packs? (2 × 50, say) and the quantity is worked out for you.",
            "Arrived on is today unless you change it; a delivery can't be dated in the future. If the item was counted in a stocktake that day, you are asked whether the delivery was already on the shelf when it was counted, so it is set against the right stocktake.",
            "A delivery can come in more than one size. After the first size, tap Add another size and fill in the next one: 2 bags of 20 kg, then 1 bag of 14 kg, then 3 bags of 5 kg. Each size has its own amount and, if you want it, its own cost; the screen adds them up for you (All sizes together: 69 kg) and you never work out kilos yourself. Price every size or none: a delivery with some sizes priced and others left empty is refused, because the empty ones would make the price per kilo look too low. Type 0 on a size that was donated. Remove this size takes one off again. On a phone, the cost of each size is asked on the details screen, one box per size.",
            "Several items on one invoice. Record the first item as above. The day, supplier and invoice total belong to the whole delivery, so after Save this item the item clears and you pick the next one (Medication, Food or Something else). On a phone, Record another item does the same. When you are done, tap Finish this bill. The line under the form says how many items there are, the total, what the priced items add up to, and whether the invoice is entered or waiting to be checked.",
            "The invoice is optional: its total, a photo, the price of each item, all or none. If you can enter bills (the Bills card) and type the total, it is saved as a bill at once, and later items of the same delivery join it. Otherwise it waits on the Bills page, with the items and your prices already filled in, until someone with the Bills card saves it or rejects it. A waiting invoice is in no expense figure, but the stock is already recorded. Money still left over after the priced items is shown on the bill as Unallocated. Prices that add up to more than the total do not go on the bill.",
            "Something else is for what is not on the Medications or Food list: dish soap, rice, a bucket. Type what it is, how many, what it is counted in (bottle, kg, bag) and, if you want, the cost. It is kept on the bill only: it does not change any stock count, reorder warning or shopping list. The second time the same words are typed, the Deliveries page offers to add them to Medications or Food (Typed more than once), where your cards allow it. You are asked once, and the lines that say the same are linked together. The old lines still count toward no stock; the new item starts counting from its next stocktake.",
            "Supplier (from the Suppliers page), the price in baht (0 for a donation; one per size) and a note are optional. Tap Record delivery. The day and supplier stay filled in, so the rest of the same delivery can be entered one item after another.",
            "Recent deliveries lists the latest ones with who recorded them, and, for one entered in another unit, what was typed beside the amount it came to (2 bag (20 kg) (400 cup)). That amount is kept as it was saved even if the unit's factor is corrected later. A delivery on a day its item was counted is tagged Before or After that day's stocktake, since the time shown can be the same minute as the count. A delivery typed wrong is deleted and recorded again.",
          ],
          callouts: [
            {
              kind: "note",
              text: "Counting the stock and recording a delivery are two cards, \"Count the stock\" and \"Record a delivery\", and either can be held without the other. Prices show only where your cards also include \"The medication list: prices, labels, reorder levels\" or \"The diet list and the food forecast\".",
            },
          ],
        },
        {
          id: "maintenance-bills",
          title: "Maintenance: adding a bill to a job",
          activity: "bills.all",
          path: "Maintenance → open a job → Bills",
          intro:
            "A bill here is the receipt for paint, timber or a tradesman, kept against the job it was for. The job's actual cost is the total of its bills, so the cost builds itself as receipts come in. A Bills card holder adds a bill here and it is final at once. With the card for recording a receipt you can photograph one on the job instead, and it counts once a Bills card holder has checked it. Without either, the job reads as before, with no bills.",
          steps: [
            "Open the job (from the board on a computer, or the list on a phone) and find Bills under the photos. Tap Add a bill.",
            "Type the amount, change the date if the bill is not from today, and add a note such as \"paint, Thai Watsadu\". Tap Take or choose a photo (on a phone this opens the camera), then Save bill. A long bill can have more pages: tap Add another page under the bill.",
            "Add one bill for each receipt. The total shows above the list and becomes the job's Actual cost on the right.",
            "If someone typed an Actual cost by hand and the job has bills too, the page shows both and says the bills are used. Void the bills on the bill list, and the typed cost counts again.",
            "To change or void a bill, use the bill list (the Correct bills card). A bill shared between two jobs has one line for each, and each job counts only its own line.",
            "Recording a receipt: tap Record a receipt, take the photo, type the amount and a short note, then Send for review. It waits on the Bills page with the job already named.",
          ],
          callouts: [
            {
              kind: "note",
              text: "Bills are kept apart from the job's Before and After photos, so those stay photos of the work. Bill photos are never shown on the public website.",
            },
          ],
        },
        {
          id: "recurring-jobs",
          title: "Setting up recurring jobs",
          activity: "recurring.manage",
          path: "Recurring jobs",
          intro:
            "A recurring job is a rule — “stocktake of on-hand medication, every Monday morning, Anna” — that puts the job on the assignee's My tasks on every date it falls on. Nothing is created ahead: each date is worked out from the rule, and only what happened (done or skipped, by whom, when, and any note) is kept.",
          steps: [
            "Tap New recurring job. Say what to do, the time of day, and optionally instructions and the screen it is done on (for a stocktake, Stocktake — Medications or — Diets; Other page… takes any page of this app, starting with /).",
            "Choose how it repeats: weekly on the days you tick (every 2 weeks for fortnightly), monthly on a day of the month, or monthly on a weekday such as the first Monday or the last Friday. Every 3 months makes it quarterly. Set the start date and, if it stops, an end date.",
            "Check Next dates under the rule before saving. It is worked out by the same rule My tasks uses, so if the first date isn't the one you expect, the rule needs changing. Fortnightly counts from the week the job starts in: a fortnightly Monday job starting on a Wednesday first falls twelve days later, not five.",
            "Tick who does it. Several people make a team: all of them see it, and any one can mark it done. Only people who can still sign in are offered, and the screen the job is done on narrows it further: a job that links to a page offers only people whose cards open that page and let them do its work, and a job with no screen offers everyone. The line under Assigned to says who is listed.",
            "To make one job follow another the same day — order medication after the stocktake — choose the first under Do after. On a day both fall, the second shows “Waiting for …” until the first is done or skipped.",
            "Each job in the list shows its rule, who it is with, its next three dates, and how many missed dates are still open. Pause stops it showing anywhere, missed dates included; Resume starts again from today, so the paused weeks don't come back as missed. Changing when it repeats also starts the missed-dates count again from today.",
            "Someone off sick or on leave: under Hand over, choose them, These dates only, the dates, who covers, and a reason. Every one of their dates in that range goes to the cover (anyone else on the job stays on it), and the jobs themselves don't change, so the week after goes back to normal. Handed-over dates are listed under Handed to someone else, where Give back undoes one.",
            "Someone who has left: a job whose only people have left is marked in red at the top of the page. Edit it and tick someone else, or use Hand over with From now on to move all of that person's jobs at once.",
            "Someone who can't be given the job: someone whose cards can't open its screen — set up before the list was filtered, or its screen changed since — is also marked in red, naming them. Edit it, untick them (they are shown struck through) and tick someone who can; the job can't be saved while they are on it. Hand over refuses the same way: a date or job that would go to someone who can't be given it is listed under Some couldn't be handed over, with the reason, and the rest go ahead.",
            "Recently done lists the latest dates marked done or skipped, with who marked them, when, and their note — the record that the stocktake happened.",
          ],
          callouts: [
            {
              kind: "note",
              text: "A job that has ever been marked done or skipped can't be deleted, so its record stays. Pause it, or give it an end date, instead. A job nobody has marked yet can be deleted.",
            },
            {
              kind: "tip",
              text: "A date that has already been marked done or skipped can't be handed over — it's history. Any date not yet marked can be, including ones ahead.",
            },
          ],
        },
        {
          id: "cashflow",
          title: "The cashflow forecast",
          activity: "reports.cashflow",
          activityLevel: "read",
          path: "Cashflow",
          intro:
            "Food, medication, vaccinations, clinic visits and maintenance are each forecast on their own page in their own unit. This is the one page where they add up, in baht — together with utilities, estimated from their own bills, and the shelter's fixed monthly costs (rent, salaries and the like). Each utility is its average a month over the last six complete months of bills, counted in the month a bill covers. To use your own figure for one, add it under Fixed outgoings and choose the utility it is for, so it is not counted twice. With the View cashflow card you can read the page and change nothing.",
          steps: [
            "Pick a window: Next 30 days or Next 90 days, or enter From and To dates for any period up to a year.",
            "The three cards are the window's total, the average month, and how many items still have no price. Below them, a stacked column — one column per month, one colour per category — and the table it is drawn from.",
            "Tap a category name to take it out of the chart, the table and the totals; tap it again to bring it back.",
            "A category with items but no prices reads “not priced yet” rather than ฿0, and the “Not priced yet” row links straight to the page where that price is entered. A figure with a small orange +3 beside it means three more items that month have no price, so the real cost is higher.",
            "The “Not priced yet” card is a shortcut to the same fix. If every missing price is in one category, it opens that category's page; if they are spread across several, it jumps down to the “Not priced yet” row so you can pick one.",
            "Download CSV saves the table as a spreadsheet for the monthly report — the same months and the same categories that are switched on. Amounts are plain numbers so the spreadsheet can add them up, and each category has a second column counting what is not priced yet, so a 0 there never hides a gap.",
            "Fixed outgoings is the sixth category: the named monthly costs someone has listed. Tap Edit fixed outgoings under the table (or open the Cashflow page, Fixed outgoings) to add a line — a name such as Rent, an amount in baht per month, and optionally the first and last month it applies. When an amount changes, end the old line and add a new one from the next month; the past months keep the old figure. Switch a line off to keep it on record without counting it. The list holds at most 24 lines, and the page tells you when it is full.",
            "Fixed outgoings are counted by the day, the same way everything else on this page is: a window that covers only half of a month carries half of that month's amount, so a 30-day window carries about one month of rent rather than two. A window that covers a whole calendar month carries exactly one.",
            "The clinic visits line follows how often the shelter really goes. Each week it counts the larger of two things: the typical number of visits (completed visits in the last 90 days, averaged per week) and the visits actually booked that week. Booked visits are part of that count, not extra on top of it — two booked in a week where about 1.5 is typical is two visits, and one booked is one visit plus half a visit's typical cost. A booked visit with its real cost recorded uses that cost; the others cost the average of recorded visit costs, or the typical clinic visit figure from the website settings until at least three invoices are recorded. Weeks are Monday to Sunday and a week that spans a month end is split by day, so the columns still add up. The typical rate applies from today onward only. A note under the table gives the rate, how many visits it came from and the cost per visit used. If there is no completed visit in the last 90 days the note says so: only booked visits are counted, and an empty month means nothing is booked, not that no visits are expected.",
            "Under each category name is where its figure came from: priced (a price someone entered, times what the records imply), estimated (a stand-in — a maintenance job's estimated cost, or the typical clinic visit) or invoiced (every visit that month already has its real cost).",
          ],
          callouts: [
            {
              kind: "warning",
              text: "This is not a budget. It is only what the shelter's own records imply it is committed to spending — no donations or other income, and only those fixed costs someone has listed. Treat it as a floor under the month, not the whole picture.",
            },
            {
              kind: "note",
              text: "Fixed outgoings are not payroll. Enter salaries as one total line for the whole staff, never one line per person; nothing on this page records who is paid what, and the list stops at 24 lines on purpose.",
            },
            {
              kind: "note",
              text: "Clinic visits that are booked but not yet invoiced are costed at one flat “typical clinic visit” figure, set on the Website page. A visit that already has its real cost recorded uses that instead. If the figure is blank, booked visits are not costed at all and the page says so.",
            },
          ],
          screenshot: {
            src: "/manual/management-cashflow.png",
            alt: "The cashflow forecast page with the stacked column chart and the table below it",
            caption:
              "One column per month, one colour per category. The table below is the same figures, with a link to fix anything still unpriced.",
          },
        },
        {
          id: "expenses",
          title: "The expense report",
          activity: "reports.expenses",
          activityLevel: "read",
          path: "Expenses",
          intro:
            "What the shelter has spent, by type and by month, with a link to the receipt on every line. It is made for an outside accountant: a login holding only the View expenses card sees this page and nothing else, and it cannot change anything.",
          steps: [
            "Open Expenses from the View expenses tile on Home. It opens on this year. Previous year and Next year move between years.",
            "The note at the top says how many bills are still waiting in Bills, either not filed yet or with no type chosen. Those are not in any figure on the page, so a month with many waiting bills looks cheaper than it was.",
            "By type adds the year up by the type chosen on each bill. Every bill, below it, holds the bills themselves, closed to one line per month with that month's total. Tap a month to see its types, and a type to see its bills, newest first: date, amount, note, how it was recorded, the month a utility bill covers and a Receipt link. A bill with no photo says no receipt. A type with smaller types of its own, such as Fuel under Vehicle costs, holds them inside it, and its total includes them.",
            "The three buttons above that list change the order: Month, then type; Type, then month; or Type, supplier, month, which shows who each type was bought from, month by month, down to the days. Bills that name no supplier are kept together under No supplier named, last in each type. A star beside a total means it includes bills dated only to the month; inside, they are in italics with no day.",
            "Deposits not yet settled, linked above the download button, lists every deposit no later bill has fully taken off, from any supplier: the deposit bill, its age, what has been settled and what is left. The only change that can be made there is Close deposit, shown to a login holding the Close deposits card.",
            "A deposit that will never come back (the hospital kept it, or the difference is not being refunded) can be closed. Press Close deposit, choose what the money was really for, type a reason and confirm. A closing entry dated today, with a total of 0, takes the amount off Deposit and puts it on the type you chose, so the expense total does not change and no earlier month is altered. It has no receipt and is marked Closing entry. If a refund or a final bill is still expected, do not close it: enter that bill instead. A closing entry made by mistake can be voided on All bills by someone who can correct bills, and the deposit is open again. Only a deposit with money left over can be closed.",
            "Every bill is placed by the date printed on it, not the day it was paid or entered. The month a utility bill covers is shown beside it but is never used to group it.",
            "Download for Excel (CSV) saves the year on screen as a spreadsheet: one row for each line of each bill, with its date, type, parent type, amount, the month it covers, its note, the supplier and the VAT. The Bills column is 1 on a bill's first row and 0 on the others, so adding it up counts bills. The Amount column adds up to the total on the page. Bills dated only to a year, or with a date that cannot be read, are one row per group with the number of bills, in their own column, outside the total. All bills and Utility bills have the same button, with one line for each bill line; voided bills are left out of the file. The Expenses file, the tax pack’s expenses file, and the All bills and Utility bills files also end with an Invoice number column, the number printed on the supplier’s paper, repeated on each line of its bill; Excel may drop leading zeros (00123 shows as 123) unless you format the column as text first.",
          ],
          callouts: [
            {
              kind: "note",
              text: "A purchase is counted once, on its bill; an invoice waiting to be checked is not counted yet. Deliveries recorded before invoices were bills are still counted on their own cost. Planned monthly costs (fixed outgoings) are forecasts and are not counted. Money received is not on this page yet.",
            },
          ],
        },
        {
          id: "explorer-views",
          title: "Saved views in the Report explorer",
          activity: "reports.explorer_share",
          activityLevel: "read",
          path: "Report explorer",
          intro:
            "Any login that can open the Report explorer can save the chart it is looking at as a view and open it again later. A login holding the Share explorer views card can also save a view for the whole shelter, and can rename or delete shared views. With no card that reads a subject, it sees the list of shared views and no figures.",
          steps: [
            "Choose what to look at, then type a name under Saved views and press Save this view. The subject, measure, grouping, time step, chart and dates are all kept.",
            "Press a view's name to open it exactly as it was saved. Rename and Delete sit beside it.",
            "The Subject list offers only what your cards let you read. Blood tests (with the Blood tests card) counts tests by month, by test type, by species or by the doctor of the visit it was linked to; press a bar to see the tests behind it, each linking to that animal's Blood tests page.",
            "Prescriptions (with the Prescriptions card) counts the prescriptions started by month, by medication, by species or by whether they are current or ended; press a bar to see the prescriptions behind it, each linking to that animal's Prescriptions page. Archived prescriptions are not counted, and doses and notes are never shown here.",
            "Adoptions and fosters (with the View residents card) counts adoption and foster placements started, or ended, by month, by placement type, by species or by whether the placement is still open; press a bar to see the placements behind it, each linking to that animal's page. The adopter or foster carer is never named or shown here.",
            "Procedures (with a card that reads medical history) counts operations and treatments recorded, by month, by procedure type, by species or by whether it was done at a clinic visit; press a bar to see the animals behind it, each linking to its procedures tab. Notes are not shown.",
            "Weighings (with a card that reads weights) counts the times animals were weighed, by month, by species, by sex or by size; press a bar to see the weighings behind it, each linking to that animal's Weight page. Notes are not shown, and removed records are not counted.",
            "Maintenance jobs (with a card that reads maintenance) counts jobs raised, or completed, by month, by status, by kind of place (enclosure, zone or elsewhere) or by whether the due date was missed; press a bar to see the jobs behind it, each linking to the job.",
            "Shop orders (with the Run the merchandise shop card) counts orders, or adds up their value in baht leaving out cancelled ones, by month, by payment state, by region or by payment method; press a bar to see the order numbers behind it. The buyer's name and address are never shown here.",
            "Animal reports (with the Review animal reports card) counts the reports sent through the public form, by month, by report type, by species or by status; press a bar to see them. Names, phone numbers, email addresses, places, descriptions and photos are never shown here.",
            "Vaccinations (with the Vaccinations card) counts vaccinations given, by month, by vaccine, by species or by whether the vaccine is mandatory; press a bar to see the animals behind it, each linking to its vaccinations tab. Notes, batch numbers and who gave it are not shown, and removed records are not counted.",
            "Repayments to people (with the card that opens Owed) counts the repayments made to people who paid bills from their own money, or adds up the baht repaid, by month, by who was repaid (a contact or a staff sign-in), by whether it still stands or was undone, or by how many bills it covered; press a bar to see the repayments behind it, each linking to the Owed page. Names and notes are never shown here.",
            "Utility readings (with the card that opens Bills) counts meter readings, or adds up the units used, by month, by property, by utility (electricity or water) or by account; press a bar to see the readings behind it, each linking to the Utilities page. Notes and rates are never shown here.",
            "Bills by supplier (with the card that opens Bills) counts bills, or adds up their printed totals in baht, by month, by supplier, by bill type (the one type its lines share, otherwise Several types) or by whether VAT is printed; press a bar to see the bills behind it, each linking to that bill. Voided and duplicate bills are not counted.",
            "Deliveries (with the Record deliveries card) counts the lines received by month, by supplier, by line type (medication, diet or typed line) or by item; press a bar to see the lines behind it, each linking to the Deliveries page.",
            "Donations (with the Donation receipts card) counts gifts, or adds up the baht given, by month, by channel, by designation or by appeal; press a bar to see the gifts behind it, each linking to its receipt page. Donor names are never shown here.",
            "With the Share explorer views card a Who sees it choice appears: Only me, or Shared with the shelter. A shelter view is listed for a login holding the card for what it shows (and for holders of the Share explorer views card), and only a holder of the Share explorer views card can rename or delete it.",
          ],
          callouts: [
            {
              kind: "note",
              text: "A view only saves the settings, never the figures. If you open a shelter view about something your cards do not let you read (for example Expenses), the page says which card it needs instead of drawing an empty chart.",
            },
          ],
        },
        {
          id: "tax-pack",
          title: "The tax pack",
          activity: "reports.finance",
          activityLevel: "read",
          path: "Tax pack",
          intro:
            "For an outside accountant: the expenses of the months you choose, by type, with every receipt, beside the donation receipts issued in the same months. A login holding only the Tax pack card can read it, the Expense report and the receipts, and cannot change anything.",
          steps: [
            "Open Tax pack from the Tax pack tile. Choose From month and To month and press Show. It opens on this year up to this month.",
            "Expenses are dated by the date printed on the bill. Each type opens to its bills, each with every receipt photo filed on it. A bill dated only to a month says so. Bills dated only to a year, or with an unreadable date, are named above the list and are in no total.",
            "The note at the top says how many bills are still waiting to be filed. They are in no figure, so file them before sending the pack.",
            "Donation receipts issued lists every receipt issued in those months; tap a number to open the receipt. A voided receipt is shown with its reason and is not added into the total.",
            "The two Download buttons save the expenses and the donation receipts as spreadsheets (CSV), with a link for each receipt. The links open only for someone signed in with access. The expenses file ends with an Invoice number column, as saved on the bill and repeated on each of its lines; format that column as text in Excel to keep leading zeros.",
          ],
        },
        {
          id: "translations",
          title: "Translating",
          activity: "translations.manage",
          path: "Translations",
          steps: [
            "The app's own buttons and headings are in both languages already. This page is for everything someone typed in one language that a reader of the other language also sees. It holds two kinds. Long text: a resident's hook line, bio, temperament, past story and ideal home, a project's story and photo captions, the website's pages, maintenance and recurring jobs. Short names: diets, medicines, vaccines, procedures, blood tests, how-often labels, stock units, clinics, zones and enclosures, project folders, fixed outgoings and the website's captions.",
            "The page is in sections, one per kind (Website, Residents, Projects, Diets, Medications, Setup lists, Places and so on). The box at the top says how many in each are missing, how many are out of date and how many are waiting; tap a section's name to jump to it. Show, above that box, has four choices: Missing is what nobody has translated yet, Waiting is a short name someone has proposed Thai for that nobody has approved, Out of date is what was translated before the English changed, and All shows everything, including what is done. Waiting lists short names only — long text is never proposed this way.",
            "For a short name, type the Thai in the box and then choose. Save puts it on screen straight away, everywhere a Thai reader sees that name. Propose leaves it here for someone to read and approve first: it is not written onto the name, so nobody sees it anywhere in the app or on the public website until it is approved, and the button then reads Proposed. Each card says where the name is used, with a link to its own list. You can translate a name here even when its list is not one you can open: translating a name never changes the list itself, only its Thai. To take a Thai name away, empty the box and press Save. When the English has changed, the card shows the English the Thai was written for; correct the Thai, or press Save as it is if it is still right.",
            "A name with a proposal waiting shows it in a box above the Thai field — the proposed Thai, and whether you or someone else proposed it, with the date — and two more buttons. Save & approve publishes exactly what is in that box: it takes nothing from the Thai field, so what goes live is the wording you have just read. Reject throws the proposal away and asks you to confirm first; either way the Thai that is live now is unchanged. If the English has moved on since the proposal was written, the box warns you and shows the English it was written for. A name that already has Thai can still carry a proposed change, and the live Thai stays until someone approves it.",
            "A website page's text has the same style buttons as its English (Bold, Italic, Underline, a colour, a size) above its Thai box, here and on the page's own edit page on the Website page, Pages tab. The English and How the Thai will look are drawn as the public page shows them, so match the bold words and colours by eye; in the box the styles show as tags such as {b}…{/b}. Every other long text is plain and has no style buttons.",
            "Medicine and clinic names are mostly drug, brand or proper names that read the same in Thai, so an empty one says Shown as typed rather than missing, and it is not counted. Give one Thai only if it should read differently, such as Subcutaneous Fluids.",
            "Which languages a text is translated into depends on who reads it. Text the public website shows (resident stories, projects, appeals, events, the shop, Shelter Friends and the website’s pages) goes into the website’s languages. Text only staff see (maintenance and recurring jobs, map rooms, enclosure notes, adopters’ notes) goes into the app’s languages. CooperJaidee sets the two lists for your shelter. Switching a language off keeps what was already translated: it leaves this page, and comes back if the language is switched on again.",
            "For long text, write the translation in the box and tap Save & approve. Only an approved translation is shown to readers of that language; until then they see the original. Remove translation takes one down. The same box appears under the text on the resident's page, on the project folder and on the maintenance job, so you can translate right after writing without coming here. Nobody has to translate internal notes (weights, clinic visits, prescriptions): those stay as typed.",
            "Every list with a short name also has a Thai name box of its own: the Diets page, Medications, Frequencies and the immunization, procedure and blood test types; the units on a diet or medicine; the Clinics page; and Cashflow → Fixed outgoings. So a new diet or vaccine can be given its Thai as it is added. Whichever box you use, it is the same Thai, and it shows straight away on every screen to anyone reading in Thai.",
          ],
        },
        {
          id: "translations-propose",
          title: "Translating: proposing Thai wording",
          activity: "translations.propose",
          path: "Translations",
          intro:
            "With the Propose translations card you can write the Thai for a short name and leave it for someone to read and approve. Nothing you propose is shown anywhere until it is approved.",
          steps: [
            "Open Translations. The box at the top says how many names are missing Thai; tap a section's name to jump to it.",
            "For a short name (a diet, a medicine, a vaccine…), type the Thai in the box and tap Propose. The button then reads Proposed.",
            "Your proposal waits for someone with the card that approves translations. Until then nobody sees it on any screen or on the public website.",
          ],
        },
        {
          id: "translations-product-site",
          title: "Translating: the product site's words",
          activity: "translations.product",
          path: "Translations",
          intro:
            "With the Approve product site translations card you can read, correct and approve the Thai for the product site's own pages, the CooperJaidee words every shelter's website shows. These words belong to no one shelter, so this card is separate from the one that approves a shelter's own translations.",
          steps: [
            "Open Translations. The Product site section is below the shelter's own translations. It lists each line that is not yet approved, with its English and the Thai beside it; press All, including approved to see the rest. Each section, this one too, shows 40 lines; a link underneath shows the rest of it.",
            "A line says Pending until a machine draft is made, then Draft. Read the Thai, correct it in the box if needed, and tap Approve. Only an approved Thai is shown on the site; until then Thai readers see the English.",
            "If the English of a line is changed later, its Thai goes out of date and is taken off the site until you approve it again. Take translation away puts a line back to Pending.",
          ],
        },
        {
          id: "translations-view",
          title: "Translating: reading the translations",
          cards: ["view_translations"],
          path: "Translations",
          intro:
            "With the View translations card you can see what has been translated and what is missing, and change nothing.",
          steps: [
            "Open Translations. The box at the top says how many are missing, how many are out of date and how many are waiting; tap a section's name to jump to it.",
            "Show, above that box, picks Missing, Waiting or everything.",
          ],
        },
        {
          id: "translations-interpreter-login",
          title: "Setting up a login for an interpreter",
          adminOnly: true,
          path: "Who does what",
          intro:
            "An interpreter is not a special kind of account. It is a role that holds one translation card and nothing else, so it opens the Translations page and has no way into the rest of the shelter's records.",
          steps: [
            "In the Who does what page, create a role and name it whatever you like, for example Interpreter. A new role holds no cards, so it can do nothing until you give it one.",
            "Give it exactly one card, chosen by what the person may do. View translations: read the queue and the drafts, change nothing. Propose translations: also write wording and leave it for someone else to approve; they cannot approve their own. Translations: also approve, reject and save, so use it only for someone you trust to publish wording. A fourth card, Approve product site translations, covers the CooperJaidee site's own words and does not touch the shelter's own.",
            "Then add the person on the Accounts and roles page and give them that role. They see Home and the Translations page, and nothing else.",
            "What they can read: the English text waiting to be translated, which is real prose about real animals and people. They cannot open a resident's or a contact's record, because that needs other cards. Decide whether an outside interpreter should see that text before you hire one.",
            "Today the Translations screen translates English into Thai only. A second target language needs development work first, so a second language's interpreter cannot yet be given their own queue.",
          ],
        },
      ],
    },

    // ------------------------------------------------------------------
    {
      id: "admin",
      title: "Settings",
      icon: Settings,
      intro:
        "Admin-only setup: accounts, the public website, and the shelter's structure. The top of the Settings page says whether photo storage (Google Drive) is connected. If it is not, the warning says whether it was never connected or has stopped working, photos and files cannot be saved until it is fixed, and an Admin can press the button on the warning to go to the Google connection page, which is also linked from System status. When a connection has stopped working, the small print under the warning holds technical details for whoever looks after the system.",
      topics: [
        {
          id: "security",
          title: "Accounts and roles",
          adminOnly: true,
          path: "Security (bottom of the menu)",
          steps: [
            "Press Add person, fill in the email, a name and a role, and press Create user. A temporary password is generated and shown once — copy it and pass it on (LINE is fine; it only works until they've signed in). The first time they sign in with it they must choose their own password before anything else opens. Someone who will only use Google sign-in can ignore the temporary password. If the email already has a login (for instance, they work at another shelter), no password is made: they are given access here with the role you chose and keep signing in as they do now.",
            "Every login can have a name. Type one in the Name box when you create the user, or change it later from the … menu on the person's row (Edit name); an empty name goes back to showing the email. The name is shown in the header beside the role (\"Lutan · Admin\"), and everywhere the person is picked or listed — maintenance assignees, recurring jobs, Recent changes. Give each test account its own name, such as \"Lutan (test doctor)\". A login that uses Google starts with its Google name, and signing in with Google again can put that name back.",
            "Someone signing in with Google for the first time is turned away with \"hasn't been given access yet\" and appears under Access requests at the top of the page. Choose a role and tap Approve, then ask them to try again — or Deny to remove the account. If their Google email matches a login you created, the two are linked automatically.",
            "Each person is one row: their name, email and last sign-in on the left, and every role they hold as a chip beside it, the main one marked \"main\". To change the main role, tap the main chip and choose another role. The … menu on the row holds the things you do now and then: Edit name, Link a doctor record, Issue temporary password, 2-step reset, Archive and Delete. Issue temporary password does what it says — their old password stops working and they choose a new one at their next sign-in. You can't change your own role, reset your own password here or delete yourself; change your own password from your name at the top of the screen.",
            "A login that works by its own clinic gets its clinics from a doctor record. Open the … menu on their row and choose Link a doctor record: link the account to a doctor already on the lists, or choose Create a doctor from this login and tick the clinics they work at. The account's clinics are then that doctor's clinics — a doctor who works at two clinics sees and records for both, and for no others. To change where they work, edit the doctor on the clinic's Doctors page (the Clinics page), not here. Such a login that is not linked to a doctor record sees no residents and can't record visits, so it's flagged. Unlink, or archiving the account, leaves the doctor and all their visits exactly as they were. Most doctors will never have a login at all; that is normal.",
            "The roles offered here are the shelter's own, named whatever the shelter calls them. Every one of them can be chosen — when you add a person, under Access requests, and from a person's main or Add a role pop-up — and each person's row shows their own roles under those names. What a role can do is the cards it holds on Who does what, not anything set on this page.",
            "One person can do two jobs for a while — the Head of Medical covering the Head of Maintenance, say — on the one login. On their row, tap + Add a role at the end of their chips, choose the second role in the pop-up and, if you know it, the last day, then Add. They then have both roles' access: both sets of tiles on their home, both menus, and the jobs of both on the rota and My tasks. Each added role is a chip showing \"until 30 Oct\" with a small ✕ beside it; the ✕ ends it at once. The last day still counts, and the role stops the day after, on its own. Covers ending within the week are listed above the list so nobody is caught out. Admin can't be added as a second role — give it as the main role — and archiving a person archives all their roles.",
            "Public viewer is for testing the website as a visitor while the testing sites are closed to the public: it signs in, sees every public page exactly as a stranger will once the site is open, and never sees the app — any app address sends it to the home page, and the public header offers only Sign out. Give it to testers, never to staff.",
            "When someone leaves, Archive them rather than delete: they can no longer sign in, they disappear from the maintenance Assigned to list, and their name stays on the jobs they did. Archive is in the … menu. Archived accounts are tucked into a collapsed Left the shelter list at the bottom, with Restore in their … menu. Delete is for accounts made by mistake — it removes them from past jobs too.",
          ],
          screenshot: {
            src: "/manual/admin-security.png",
            alt: "The security page with the create user form and users table",
          },
        },
        {
          id: "recent-changes",
          title: "Who changed what (Recent changes)",
          adminOnly: true,
          path: "Recent changes",
          steps: [
            "Every add, edit, archive and delete on residents, contacts, prescriptions, clinic visits, weights, files, vaccinations, blood tests and procedures — and on donations, bills and stock, appeals, fundraising events and photos, and the home page impact figures, facility plans, roles and permissions — is recorded automatically, with who did it and when. Recent changes lists them newest first, 50 at a time. Tap Advanced filters to narrow by table, person or date. Tap Older changes for the next page.",
            "Each line says when, who, what (Added, Edited, Archived, Restored or Deleted) and which record, with the resident's name where the record belongs to one. For an edit, Fields lists which fields changed, not what they were changed to — so the page is safe to have open where others can see it. A change shown as made by No login came from outside the app (a migration or the developer's console), not from a person.",
            "Tap Show values on a line to open it. That shows the value before and after for each changed field, which can include phone numbers and medical notes, so open it only when you need it. Only one line is open at a time.",
            "To answer \"something changed and I don't know who\", filter by Kind of record, by Changed by and by date (From and To, both inclusive), then tap Show. Under any line, All changes to this record shows the whole history of that one resident, contact or record, oldest at the bottom.",
            "To undo a mistake, tap Undo this change on its line, then Yes, undo it. An edit puts the fields it changed back to their Before values (open Show values first to see them); a deleted contact, prescription, clinic visit, weight or vaccination is put back as it was. The undo is itself recorded here as a new change, so the page shows the mistake and the correction.",
            "Undo is offered only on the newest change to a record. If it has been changed since, the line says so: undo the newer change first, or edit the record by hand. An undo can also be refused because something now holds its place, such as a new weight for the same day or a clinic visit that has since been deleted; the message says which.",
            "Some things are not undone here. To reverse an archive, use Restore on the record itself. A deleted resident or file can't be put back from this page (a resident would return without its chip number and without what was deleted with it; a file's copy is in the Drive bin), and an added record is removed by archiving it. An impact figure edit can be undone here like any other edit. A facility plan change is undone with Undo the replace on the Facility map page, which puts the picture back too. Roles and permissions are not undone here at all: they change only with an update to the app, because putting one back by hand could let someone in or lock them out. A microchip number is never kept in this history.",
          ],
        },
        {
          id: "who-does-what",
          title: "Who does what",
          activity: "roles.view",
          activityLevel: "read",
          path: "Who does what (also reached from the Shelter hub)",
          intro:
            "Where Admin shares the app out. You give each role cards. A card puts a tile on the person's home screen and gives them what they need to use it, so a tile can never open a page they cannot use. Admin can give and remove cards; Management can look but not change.",
          steps: [
            "Choose a role from the buttons across the top. Under it are that role's cards, in the order they will appear. Each card says in one sentence what it lets someone do, and which other card it includes: Residents includes View residents, so giving Residents also gives everything View residents gives.",
            "Tap a card to see exactly what it gives: a short list of what the person can do and how much (Edit, Read or Yes). Cards in the Add a card list at the bottom open the same list before you add them, so you can see what you are about to give. The Search cards box above the two columns narrows both by name or by what a card gives, and the newest cards come first in Available cards.",
            "Admin only: after you have verified with your authenticator app (the page asks), each card has Add this card or Remove, and the cards have Move up and Move down. The change is saved at once and listed in Recent changes. The role feels it the next time it opens a page, so check by signing in as that role. Removing a card takes away only what that card gave: anything another card still gives stays.",
            "A role's home screen is its cards: one tile for each card, in the order you set here with Move up and Move down, so the order on this page is the order on their phone. A card that another card includes and that opens the same page (View residents under Residents) shares that card's tile. A role with no cards at all keeps the home it always had, built from what it may open. Admin can see each role's home: Open a role's home screen, at the top of this page, lists the roles and opens each one's home as that role sees it. It shows the tiles only. You stay signed in as Admin, so a tile you follow opens its page with Admin's access, not the role's; to check what the role can really do, use See every activity (Details).",
            "Groups put several cards behind one tile, so a crowded home becomes a few doorways. Under the role's cards, Add a group takes a name in English and in Thai and an icon. Put a card in a group by dragging it into the group's box, or with the Where it shows list beside the card (the way to do it on a phone); choose On the home screen to take it out again. Move up and Move down move a card among the cards in the same place, and each group has its own Move up, Move down and Remove. Removing a group puts its cards back on the home; the role keeps every card. On the home the group is one tile, after the cards that sit there directly, and it opens a page of the cards inside. A group with no cards in it does not show. A group gives nothing: it only changes where a card shows, and a card in a group opens exactly what it opened before. A role's Operations and Management groups also put their cards first on the Operations and Management pages.",
            "The left-hand menu is a setting per role. Under the cards, The left-hand menu has two buttons: Show the menu (the default) and Tiles only. With Tiles only, that role's people see no menu down the side: they work from their home tiles, and a Home button sits at the top left of every page to get back. Admin always keeps the menu. It takes effect the next time the role opens a page, and Show the menu puts it back at any time, with no update to the app. A person holding two roles keeps the menu until both are set to Tiles only. Try it on one role first and ask them whether everything they need is on their home.",
            "The Add a card list is grouped by feature, so a long list is easy to look through. Each feature is a section with a count that you can open or close, in the order Admin sets, and a card that has no feature yet waits under Not yet sorted (so a brand-new card never goes missing). The Edit the features (Features) button at the top opens a page where Admin renames a feature (in English and Thai), moves it up or down, adds one, or deletes one; deleting a feature only moves its cards to Not yet sorted. To file a card under a different feature, use the list beside the card in Add a card, or the Which feature each card belongs to list on the Features page. A card has one feature, the same for every role, and none of this changes what any role can do.",
            "Some cards need another role's card first. Add Shelter Photos is one: the photos it files wait to be approved, so a role must be able to approve photos before anyone can be given it. Until then its Add button is greyed out and says \"Needs a role that can approve photos\". Give a role the Approve photos card (only that card approves; Residents does not) and the button comes back. The page names the roles that can approve photos now. Admin does not count, and neither does a role that has been retired. The other way round, taking Approve photos from the last role that can approve is refused while a role still has Add Shelter Photos, and the message names those roles.",
            "Admin only, after verifying with your authenticator app: Create a role (below the cards) makes a new role. Type its name in English, and in Thai if you like; the page shows the short name it will be saved under, which cannot be changed later. The new role starts with no cards, so it can do nothing yet: its people see a home that says they have no jobs yet. Give it cards here, then give the role to people on the Security page. Deleting a role is the Delete this role button, which is refused while anyone still holds it.",
            "The new cards are a first set. Adding a card to the list is a small update to the app; which cards a role has is yours to change here.",
            "See every activity (Details) opens the full grid, with every activity down the side and every role across the top, read live. It is for checking exactly what a role can do, and for a printout. It is read-only: change a role by changing its cards. Boxes marked with a number in a circle are fixed for now, and the reason is under the grid. Download CSV saves the grid as a spreadsheet; Print prints it sideways.",
            "Admin is not a card or a column: Admin can do everything, always, and the line at the top says so. What nobody can change is listed at the bottom of the page.",
          ],
        },
        {
          id: "two-step",
          title: "2-step verification for Security",
          adminOnly: true,
          path: "Security (bottom of the menu)",
          intro:
            "Security decides who can get into the app, so it asks for a second step: a 6-digit code from an authenticator app on your phone. It works the same whether you signed in with a password or with Google. Nothing else in the app asks for it.",
          steps: [
            "Before you can set it up, another admin has to allow it — this is what stops someone who has only your password from setting up their own app and locking you out. Whoever makes you an admin has already done this: it stays open until you have set up your app, however long that is. If it was never opened, another admin opens Security and presses Allow 2-step set-up in the … menu on your row (your row shows 2-step off). Until you have set it up, My tasks shows a reminder. If you are the only admin, the developer can open it from outside the app.",
            "Setting it up, once: install an authenticator app on your phone (Google Authenticator, Microsoft Authenticator or similar — any of them). Open Security and tap Start. Scan the QR code with the app — or, without a camera, choose \"enter a setup key\" in the app and type the key shown beside it. Type the 6-digit code the app then shows and tap Confirm and continue.",
            "Every time after that: the first time you open Security after signing in, it asks for the code. Open the app, type the 6 digits shown for this shelter and tap Continue. That lasts until you sign out. Codes change every 30 seconds, so type the one showing now; if a correct-looking code keeps failing, check the phone's clock is set automatically.",
            "Each row shows 2-step on or 2-step off, so you can see who has set it up. Reset 2-step, in the … menu, removes someone's authenticator app — for a lost or replaced phone — and opens set-up again, so they set it up the next time they open Security. You can reset your own to move to a new phone; Security asks you to set it up again within the hour.",
            "Lost your phone? There are no backup codes. Ask another admin to reset your 2-step verification from Security, then set it up on the new phone. If no admin can get in — the only admin lost their phone — the developer can reset it from outside the app.",
          ],
          callouts: [
            {
              kind: "tip",
              text: "Keep at least two admins with 2-step set up, so one can always reset the other.",
            },
          ],
        },
        {
          id: "website",
          title: "The public website",
          activity: "website.content",
          path: "Website",
          steps: [
            "The page has six tabs across the top: Home page (hero photo and Pet of the week), Contact & settings (labels, contact details, preferred way to contact us and the typical clinic visit figure), Pages (the wording of each information page), Donate (the ways to give), Gallery and Our work. The tab you are on is in the web address, so a reload, the Back button or a shared link comes back to the same place. Text you have typed in one tab is still there when you come back to it, but each section still has its own Save button.",
            "Hero photo (Home page tab): the big photo beside the heading at the top of the home page. With none set, the heading and its buttons take the full width.",
            "Page photos: a page's photo is chosen on that page's own edit page (Pages tab, then Edit), under Photo for this page. Donate, Foster, Volunteer and About take one; it appears beside the page's heading, above it on a phone. Under the photo, type a short description in English and Thai for visitors who cannot see it; left blank, screen readers skip the photo. A page with no photo shows its heading across the full width, and a page that takes no photo has no photo section at all.",
            "Impact figures (Home page tab): the starting numbers behind the Animals rehomed and Sterilisations in local villages figures on the home page. The shelter did this work before the system existed, so enter your best estimate and the date it is true up to and including. The public figure is that number plus every adoption the system has recorded after the date (village sterilisations are not recorded anywhere yet, so that figure is your number alone). The home page shows the figure as a plain number, with no word or note saying part of it is an estimate, so enter a number you are happy to stand behind. Counting since (year) is optional and is yours to fill in: type the year the shelter began counting, and the home page reads, for example, \"Animals rehomed since 2019\". It is not the same as the date above, which is the day you entered the number. Leave it blank to show no year. Leave both boxes blank to keep a figure off the public site. Saving asks you to confirm, and the change is listed on the Recent changes page.",
            "Labels and contact details: the tagline (the paragraph under the home page's heading; left empty, a standard line about the shelter shows instead), hero photo description and visiting hours in English and Thai side by side, plus the email, phone, LINE id, address and map link shown in the footer of every public page and on each resident's profile. On a phone, the LINE id and phone number are also the LINE and Call buttons under Talk to us at the foot of the website's menu; with neither set, that panel isn't shown.",
            "Facebook page, Instagram and X (Twitter): paste the shelter's links (they must start with https:// and be on facebook.com, instagram.com, or x.com / twitter.com — the form says so if not). Each shows under Follow us in the footer of every public page and as an icon in the phone menu. Leave a box empty and its link doesn't appear.",
            "Facebook Messenger and WhatsApp: ways for visitors to message the shelter. Messenger is a link, usually https://m.me/ followed by the Facebook page's username (it can differ from the page's name, so copy it from the page's Send message button). WhatsApp is the phone number with its country code — +66 81 234 5678 is fine, spaces and dashes included; a number starting with 0 is refused because WhatsApp can't open it. Both show under Contact us in the footer and as chat buttons beside LINE and Call in the phone menu. Leave a box empty and it doesn't appear.",
            "Preferred way to contact us: below the contact fields, the ways you have filled in (LINE, Messenger, WhatsApp, Instagram, phone, email) in the order the public site offers them. Use the arrows to reorder; the first is the main button — the bar along the bottom of an animal's page, the Get in touch card on the information pages, and the first entries in the footer and the phone menu. Only channels with a value are listed, and if the first is later cleared the site quietly uses the next, so a visitor never meets a dead button. Until you choose, LINE leads as it always has. WhatsApp and LINE (an official account) open with a short message already typed; Instagram opens the profile, because it has no ready-made message link. Save to apply.",
            "Pages tab: one card for every page on the public website, grouped under its menu section. Each card shows the page's name and address, whether it is shown or hidden, a Show or Hide button, and — for a page whose wording is written in the app — when it was last edited, a Thai missing tag if its Thai translation is still empty, and Edit. A page built from what you enter elsewhere (Campaigns, Shelter Friends, Shop for the shelter, Sterilisation drives, Our work) has no Edit button, because there is no wording to write. Home and Privacy are always on and have no switch; Home still has Edit, because Our story is a section of the home page, and so does Meet the animals, because How adoption works sits at the foot of it. (The About page starts with a draft that has [bracketed gaps] for the registration number, address, hours and team; replace each gap with the real words, and add a photo on the same edit page.)",
            "Press Edit on a card to open that page's own edit page, with a Back to Pages link at the top: its heading and text, the translation panel under each, the preview, and the photo for the pages that take one. Leaving with changes you have not saved asks first, whether you press Back, a link in the menu, or reload. A link ending in #foster (or any page's name) opens that page's edit page. Above the text box, select some words and press Bold, Italic, Underline, a colour (dark, orange or green, the site's own) or a size to style them; in the box the style appears as tags such as {b}…{/b}, and the Preview shows the real look. Styles apply to the page text and bullets only, not to headings. A tag that is mistyped or not closed simply shows as typed. Separate paragraphs with a blank line; start a line with ## for a sub-heading or - for a bullet. A web address (https://… or www.…) or an email address typed in the text becomes a link on its own. To put your own words on a link, write [words](https://…); [Email us](mailto:name@example.org) and [Call us](tel:+66812345678) work for email and phone, and [Adopt](/adopt) for a page on this site. Only those kinds are turned into links; anything else stays as typed. A link to another site opens in a new tab. The Preview under the box shows how it will look. In the Thai version, translate only the words and leave the address in the brackets exactly as it is; the translation panel will not accept a Thai version whose links differ. Project stories on Our work follow the same rule. The other language's version is written or approved in the translation panel under each field.",
            "Donate tab — ways to give: the buttons and cards under the text on the public Donate page. Choose a kind, give it a name, and fill in what that kind needs. PayPal, DonorBox and Wise are buttons that open that company's own page in a new tab: paste the link, which must start with https:// and be on the company's own address (paypal.com or paypal.me, donorbox.org, wise.com) — a link on any other address is refused, so a typing slip or a look-alike copied from somewhere cannot send a donor elsewhere. Bank transfer and PromptPay are cards that show the details, with a Copy button beside the account number and the PromptPay ID; on a PromptPay card you can also upload the QR picture, which the page shows large. Other (a link) is a button to any https:// address. A short note (for example \"Best from the US\") shows under the button or card. Use the up and down arrows to set the order, Hide to take a way off the page without losing what you typed (a hidden way, including its bank details, is not on the public site at all), and Delete to remove it for good. The name and note are written in English; the Thai is written on the Translations page, and until then Thai readers see the English. The page's own text, which the buttons sit under, is still edited on the Pages tab. Every change is listed on the Recent changes page. Donations are still recorded afterwards by staff on the Donations page; the page does not know when a gift arrives.",
            "Shop for the shelter is not on this page: it has its own page, the Shop for the shelter page, and its own card. See Shop for the shelter in this manual.",
            "International adoption starts with standard text — what adopting one of the animals from another country involves: getting to know the animal, the paperwork and health checks an overseas home usually needs, and a journey arranged with the adopter — which the public page shows, in English and Thai, until something is saved. The box is filled with it and a note says so: change it and save to make it the shelter's own. It deliberately says nothing about fees, timelines, which countries, partners or licences; add those yourself if you want them on the page.",
            "Become a Shelter Friend starts the same way, with standard text for a business thinking of helping: what a Shelter Friend is, the ways to help, what the business gets (a profile and logo on the Shelter Friends page and the home page), that each contact detail is shown only if they agree, and how to get in touch. It makes no promises about fees or terms; add those yourself if the shelter has any.",
            "Photo gallery: the photos under Our story on the home page, in order. The home page shows the first three.",
            "Pet of the week: one resident to spotlight, chosen from those on the public adoption page.",
            "Our work — published stories: everything on the public Our work page, with Remove from website. Stories are published from their folder under Projects.",
            "Changes go live immediately.",
          ],
          screenshot: {
            src: "/manual/admin-website.png",
            alt: "The website admin page",
          },
        },
        {
          id: "website-gallery",
          title: "The website photo gallery",
          activity: "website.gallery",
          path: "Website → Gallery",
          intro:
            "The Gallery tab holds the photos shown on the public site. Changing it changes the public site straight away.",
          steps: [
            "Open the Website page and tap the Gallery tab. The photos are shown in the order visitors see them.",
            "To add one, choose a photo from your phone or computer and describe it in a few words in English (Thai is optional). The description is required, because the public page reads it aloud to visitors who cannot see the photo.",
            "Move earlier and Move later change the order. Remove takes a photo out of the gallery after asking first.",
          ],
        },
        {
          id: "website-propose",
          title: "Proposing a change to the website",
          activity: "website.propose",
          path: "Website",
          intro:
            "With the Propose website changes card you can draft a change to the website's settings and leave it for someone to approve. The live site does not change until they do.",
          steps: [
            "Open the Website page. You get the settings form on its own.",
            "Make your change and save it. It is saved as a draft: it will appear on the website once someone approves it.",
          ],
        },
        {
          id: "approve-text",
          title: "Approving the public text",
          activity: "text.approve",
          path: "Public text to approve",
          intro:
            "Words that will appear on the public website wait here until someone has read them: a resident's story, an adoption update, an appeal, an event.",
          steps: [
            "Open Public text to approve, from What is waiting if you can open it. It says how many pieces of text are waiting, each with what it is for (Resident, Adoption update, Appeal, Event…) and which field it came from.",
            "Read it. Tap Approve if it can be shown on the website, or Keep private for words that must never be shown.",
            "Until it is approved, the website does not show those words.",
          ],
        },
        {
          id: "foundation-papers",
          title: "The foundation's papers",
          activity: "foundation.papers",
          activityLevel: "read",
          path: "Foundation papers",
          intro:
            "One safe place for the foundation's own papers: the bylaws, the registration certificate and licences, the minutes, the financial statements, the tax ID, and each month's bank statement and reconciliation. Only people given the Foundation papers card can see them.",
          steps: [
            "Open Foundation papers. Newest first, every paper shows its title, its kind and, for a bank paper, the month it covers. Before anything has been filed it says so plainly.",
            "To file one, choose the kind of paper, give it a title, choose the file (a PDF or a photo, up to 15 MB) and tap File it. For a bank statement or a reconciliation, also choose the month it covers.",
            "Open shows the paper. Remove takes it out of the store after asking first, and it cannot be got back. A paper filed under the wrong kind is removed and filed again.",
          ],
          callouts: [
            {
              kind: "warning",
              text: "Copies of board members' ID cards and household registrations are not kept here. They have their own card, Board ID copies, because far fewer people should see them.",
            },
          ],
        },
        {
          id: "foundation-id-copies",
          title: "Board members' ID copies",
          activity: "foundation.id_copies",
          path: "Board ID copies",
          intro:
            "Copies of each board member's Thai national ID card and household registration. Only people given the Board ID copies card can see them, and holding the Foundation papers card does not show them.",
          steps: [
            "Open Board ID copies. Each copy shows a title (the member's role on the board is enough) and a note if one was added.",
            "To file one, give it a title, choose the file (a PDF or a photo) and tap File it. Open shows it. Remove takes it out after asking first.",
          ],
        },
        {
          id: "website-hide-pages",
          title: "Website: hiding a page",
          activity: "website.content",
          path: "Website → Pages",
          steps: [
            "The Pages tab lists every public page as a card, under its menu section (Adopt, Get involved, Services), then the pages that have no section (Our work, About), then the two that are always on. Each card and each section heading has a Hide or Show button, and a line saying what a visitor will see.",
            "Hide a page and it leaves the menu, the phone menu and the footer; the home page stops linking to it (a block that only leads to that page goes too); it leaves the sitemap that search engines read; and its address shows the ordinary Not found page to everyone who is not signed in as someone who can edit the website. Nothing is deleted: Show brings it back as it was.",
            "Hide a whole section and every page in it goes, with the section's menu heading. Show the section again and the pages come back, except any you also hid by themselves. A page hidden only because of its section says so.",
            "Home and Privacy have no switch and are always on: Privacy is what the Google sign-in screen links to. Hiding the Donate page also removes the Donate button from the top of every page.",
            "You can still open a hidden page while signed in as someone who can edit the website. A bar at the top says This page is hidden from the public, so you can check it before you switch it on. Every other login sees Not found.",
            "A hidden Sterilisation drives page also refuses a sign-up that arrives some other way, so nobody can enrol in a drive nobody can see.",
          ],
          callouts: [
            {
              kind: "warning",
              text: "A change can take up to ten minutes to show for visitors, because the website keeps a copy of each page for a short while. Switching a page off and checking it straight away on another device may still show it for a few minutes.",
            },
            {
              kind: "tip",
              text: "Shelter Friends and Campaigns also hide themselves when there is nobody to thank or nothing to ask for, and Shop for the shelter when no entry is shown. That is separate: this switch hides them whatever is in them.",
            },
          ],
        },
        {
          id: "shop",
          title: "Shop for the shelter",
          activity: "shop.manage",
          path: "Shop for the shelter",
          steps: [
            "This page lists the shops and Shelter Friends on the public Shop for the shelter page, where the shelter earns a small commission when a supporter buys through their link. It has its own card, Manage the Shop for the shelter page, so someone who edits the website does not automatically control it.",
            "Add a shop or product with a name, a link, a short note and an optional price hint (for example \"from ฿250\"), and a photo once it is added. Links must start with https:// — an http:// link is refused.",
            "Add a Shelter Friend by choosing one from the list: its name and logo come from the Friend's own profile, so renaming the Friend renames it here, and only the link, note and price hint are kept on this page.",
            "A new entry starts Hidden; press Show when it is ready. Use the arrows to set the order, Hide to take an entry off the page without losing what you typed, and Delete to remove it for good.",
            "The public page appears in the website's Get involved menu, the footer, the list search engines read and under the ways to give on the Donate page only once at least one entry is shown.",
            "To take the whole page off the website, whatever is on it, use the Website page, Pages tab and press Hide on the Shop for the shelter card (see Website: hiding a page). That switch belongs to whoever edits the website, not to this page's card.",
            "The note, price hint and shop name are written in English; the Thai is written on the Translations page.",
          ],
          callouts: [
            {
              kind: "tip",
              text: "The public page says plainly that the shelter earns from these links and marks each one as a paid link. Nothing is recorded about who clicks, and no visitor detail is put in any link.",
            },
          ],
        },
        {
          id: "zones-enclosures",
          title: "Zones and enclosures",
          activity: "facility.enclosures",
          path: "Zones, the Enclosures page",
          steps: [
            "Zones are the physical areas of the shelter (marked Internal) plus off-site ones (External). Add a zone with a name and, optionally, a Thai name.",
            "Give a zone a colour to match what everyone calls it on site (the blue zone, the sand zone). Pick one of the twelve colours under Colour when adding the zone, or edit the zone and pick one; No colour takes it off. The colour shows as a dot beside the zone's name everywhere in the app: the residents list, a resident's page, the Enclosures page, the maintenance board, every zone picker, and the medical and diet lists. The zone filter chips on the Enclosures page and the residents list are filled with it: tinted, and solid with a tick when chosen. Once the dots are there, the colour no longer needs to be part of the zone's name, so a name like \"Main Zone - Blue\" can become \"Main Zone\". The colours are names a screen reader reads out (Blue, Sand, White) and are chosen to stay easy to tell apart on the app's dark screens. The Lifecycle zone takes no colour.",
            "Enclosures belong to a zone and have a capacity and notes. The capacity drives the occupancy colours and the nearly-full warning when moving a resident.",
            "The order the zones are listed in on the Zones page is the order they appear everywhere in the app: the Enclosures page and its zone chips, every zone and enclosure picker (moving a resident, intake, back from hospital, maintenance), the residents list's filters, the facility map's lists, and the medical and special-diet lists grouped by place. Use the up and down arrows on a row to move a zone one place; they work with a finger on a phone, where dragging does not.",
            "the Enclosures page lists the enclosures under their zone, in the zone's order. The arrows move an enclosure up or down within its own zone only; to put it in another zone, edit it and choose the zone, and it goes to the end of that zone's list.",
            "Sort A-Z (numbers in order) puts a list in alphabetical order with numbers read as numbers, so Enclosure 2 comes before Enclosure 10. It is a starting point to move things from, and asks first because it replaces the order you have set. On the Enclosures page each zone has its own.",
            "A new zone goes to the end of the zones, and a new enclosure to the end of its zone, until you move it.",
            "The Thai name is what anyone reading the app in Thai sees everywhere a zone or enclosure is shown — the residents list, the hub, the enclosure browser, the maintenance board and every picker. Leave it blank and the English name is used. The English name stays the one Google Drive folders and the app's own logic go by, so renaming in Thai never moves anything.",
            "The Lifecycle zone and its pseudo-enclosures (Hospital, Fostered, Adopted, Deceased, Unassigned) are used by the app's status logic and can't be edited; their Thai names are built in. They take no place in the order either: they are always last on these pages and keep their fixed place as the status cards at the top of the Enclosures page.",
          ],
          screenshot: {
            src: "/manual/admin-enclosures.png",
            alt: "The enclosures admin page",
          },
        },
        {
          id: "facility-map-editor",
          title: "Placing enclosures on the facility map",
          activity: "facility.enclosures",
          path: "Facility map",
          steps: [
            "This is the page that fills the Map on Enclosures. Drawing shapes is best on a computer — it wants a mouse and a big screen — so on a phone it shows the \"Best on a larger screen\" note first. Adding or replacing a plan's picture works fine on a phone: tap Show anyway.",
            "A plan is a picture of the shelter's drawing: a photo of it, or a picture file (WebP, PNG or JPEG, up to about 5 MB). To add one, open Add a plan, choose what it is for (the whole shelter, or one zone), tap Take a photo or choose a picture, check the picture that appears, then tap Add this plan. A big phone photo is made smaller before it is sent, so it does not matter how large the camera makes it. An SVG drawing has to be saved as a PNG first. The Map button on Enclosures shows up as soon as there is one plan.",
            "To change a plan's picture — a new drawing, or a sharper photo of the same one — pick the plan, open This plan's picture and tap Replace this plan. Nothing is saved yet: you see the new picture with the outlines of everything already placed on that plan drawn over it, and how many are placed. If the outlines sit where they should (the same drawing, a cleaner copy), choose Keep them. If the layout has changed, choose Clear them and place them again — everything on that plan goes back to Not placed and you draw it again on the new picture. If the new picture is a different shape from the old one, the page says so and picks Clear for you, because the outlines cannot line up. Then tap Save the new picture. The map shows the new picture straight away.",
            "A replace can be undone. Under This plan's picture it says when the plan was last replaced and by whom; Undo the replace puts the previous picture back, and if the shapes were cleared, puts them back too (anything you placed on the new picture since is taken off). The old pictures are always kept.",
            "Pick a plan with the buttons above the editor, then choose an enclosure on the left (on the whole-shelter plan you place the zones instead). A tick means it is placed already.",
            "Draw it on the plan. With Rectangle, click one corner and then the opposite corner — the quick way for a kennel. With Polygon, click each corner in turn, then click the first point, press Enter or tap Done. Backspace or Undo point takes the last point back and Escape starts again. It is saved the moment you finish, and the next enclosure that is not on the plan is picked for you, so a whole zone is one run of drawing.",
            "To fix a shape, pick it (from the list or by clicking it on the plan) and drag one of its corner dots. Draw again starts it over; the bin takes it off the plan, which does not touch the enclosure or its residents.",
            "Zoom in with the + button (or Ctrl and scroll) for small enclosures, and drag the plan to move round it. Clicking only puts a point down; dragging never does.",
            "A new enclosure appears in the list by itself, and shows under the plan on the Map as \"Not on this plan yet\" until you draw it. The Lifecycle statuses and off-site zones are never listed.",
            "Rooms that are not enclosures — the Medical room, the Kitchen, Storage, and any you add — are listed under Rooms on every plan. A room has one name and one description, and it can be drawn on as many plans as you like: pick a room that says \"Not on this plan\" and draw it, and it is placed here without moving it from its other plans. Each room says which plans it is on. Because the name and description belong to the room, changing either changes it on every plan.",
            "To add a room, tap Add room under Rooms, type its name (and its Thai name if you know it), tap Draw it on the plan, then draw it like any shape. It is saved when you finish drawing; Cancel before then and nothing is kept. For a room that is already on another plan, open Add room and use Place a room already on another plan instead: choose the room, tap Draw it on this plan and draw its outline here.",
            "Pick a room in the list to change it. Its Name and Name in Thai are typed here, both of them. What it is for is a few lines of plain text — press Enter for a new line — shown under the room's name when someone taps it on the Map. Tap Save room. Underneath, the Thai translation box shows what a Thai reader will see: write or correct the Thai there, or leave it to the Translations page, where the room's text is listed under Places.",
            "Two buttons sit beside a room that is on this plan. Remove from this plan takes it off this plan only: the room, its description and its other plans stay. Delete room (the bin) deletes the room itself, so it disappears from every plan it is on. The question you are asked lists each of those plans by name, so read it before you confirm.",
            "Remove plan takes a plan off the Map. The shapes of zones and enclosures drawn on it are kept and come back if a plan is added again, but a room's outline on it goes (the room stays, and stays on its other plans). To change a plan's picture, use Replace this plan instead: removing and adding again loses the plan's history and its Undo.",
          ],
        },
        {
          id: "immunization-types",
          title: "Immunization types",
          activity: "reference.types",
          path: "Medical settings",
          steps: [
            "Medical settings holds the vaccination, procedure and blood test types on one page. Open Add under a list to add a type; rename, merge or delete it in the list itself.",
            "Add each vaccine with how many months until it must be repeated (leave blank for a one-off) and whether it's mandatory.",
            "Mandatory types are what the resident hub checks when it says \"2 missing\"; the repeat interval sets the next-due date when a dose is logged.",
          ],
          screenshot: {
            src: "/manual/admin-immunization-types.png",
            alt: "The immunization types admin page",
          },
        },
        {
          id: "procedure-types",
          title: "Procedure types",
          activity: "reference.types",
          path: "Medical settings",
          steps: [
            "The list the procedure form offers — X-ray, ultrasound, teeth cleaning, nail clipping. A type can be added inline when logging a procedure, so this is where duplicates and misspellings get tidied up.",
            "Rename a type in place, or Merge… a duplicate into the one to keep — its procedures move across. A type with logged procedures can't be deleted; merge it instead.",
          ],
          screenshot: {
            src: "/manual/admin-procedure-types.png",
            alt: "The procedure types admin page",
          },
        },
        {
          id: "origins",
          title: "Origins",
          activity: "reference.origins",
          path: "Origins",
          steps: [
            "The places groups of animals came from. An origin is made when an animal is registered, so a misspelt one is fixed here: press its card to open it, change the Name, Date or Story and press Save.",
            "On the website, on the same page, chooses what visitors can read: not on the website (the usual start), this same story, or a separate website story in a second box. A website story is public, and a rescue story can hold names, addresses or a court case. It waits under Public text to approve first, and editing it sends it back there. Once approved, the adoption page of each animal from that origin links to it.",
            "Add a photo or Add a video to keep the rescue footage with the origin. It never shows on an animal's own gallery. Each one waits in Photos to approve, under Origin media; once approved it is on the website, on the Where they came from page of every listed animal from that origin, and on the Happy endings page of a recently adopted one. Remove takes one out.",
          ],
        },
        {
          id: "blood-test-types",
          title: "Blood test types",
          activity: "reference.types",
          path: "Medical settings",
          steps: [
            "The panels the blood test form offers — CBC, Blood Chemistry Panel, Thyroid Panel, Heartworm Test, Tick Borne Disease Panel, Cortisol Test, Urinary Analysis. Add one here when the clinic starts running a new panel; the form defaults to CBC.",
            "Rename a type in place, or Merge… a duplicate into the one to keep — its blood tests move across. A type with logged blood tests can't be deleted; merge it instead.",
          ],
          screenshot: {
            src: "/manual/admin-blood-test-types.png",
            alt: "The blood test types admin page",
          },
        },
        {
          id: "system-status",
          title: "System status",
          adminOnly: true,
          path: "System status",
          intro:
            "One page that says whether everything behind the app is working, and how much it is being used — and the alert mail that tells admins when something breaks, so nobody has to keep looking. Apart from the two alert buttons, nothing on it changes anything.",
          steps: [
            "The line at the top says whether anything needs attention. If something does, it counts them and names each one; press a name to jump to it. Amber and red count, grey does not. The usage figures and the assistant's misses are not counted, as they are not faults.",
            "Areas: a card each for Drive links (files missing from Drive, and when that was last checked), Files held for Google Drive (how many are waiting), Google connection (Drive and the calendar) and the Assistant log (requests it could not help with in the last 30 days). Each card opens its page. These four pages have no tiles of their own on The shelter page.",
            "Health: a tile each for the database, photo storage (Google Drive), database migrations, the running release and when it was deployed, release mail, the daily backup and the Pi. Green is working, amber means look at it (slow, out of date, or out of step), red is broken, and grey is something deliberately not in use here — release mail on the test site, or the Pi before it is switched on. A red or amber tile shows the reason in small print underneath; it names settings but never shows a password or key.",
            "Access requests: how many people have signed in and are waiting for a role, and how long the oldest has waited — amber while anyone waits, green when nobody does. It never says who: names and email addresses are only on the Security page, which the card links to and which asks for your authenticator app first. No mail is sent for a request; every admin gets a Review access requests task on My tasks instead.",
            "Each tile says when it was checked. Results are kept for a minute so the page stays quick; tap Check now to ask again straight away.",
            "Alerts: every 15 minutes the same health checks run on their own. When a tile is red on two checks in a row, every admin gets one email saying which and why; when it works again, one more saying so. Nothing in between, however long it lasts. Amber and grey tiles never send mail.",
            "The Status alert mail tile says when the checks last ran and who the last mail reached. It turns red if the checks have stopped running or the last mail reached nobody, and amber if some admins were skipped — the reason is shown beside each address. Run the alert check now does one round straight away; Send a test alert mails every admin a test, so you can see it arrive. When the tile is red because the last mail reached nobody, it says what to press: a later test mail that reaches an admin turns it green, and nothing else does (a check that merely ran, or no error, never clears it). On a page drawn by the Pi, Run the alert check now is off, and Send a test alert only asks: the tile says the test is waiting (up to 15 minutes) and the Worker sends it on its next run. Under the tile, Gets system alerts by email lists each admin with a switch, on unless turned off. A person switched off gets no alert or test mail, and no message about Google Drive or the calendar sign-in breaking, but keeps all their access; turning off the last one warns that nobody will be told. A waiting request never turns the tile green; only the mail reaching an admin does. Pressing again while one is waiting does not queue a second.",
            "Usage: pick 7, 30 or 90 days to see how many people signed in, how many residents, clinic visits, weights and maintenance jobs were added, how many photos and documents were uploaded, how many requests went to the assistant, and how many people visited the website. The visitor figure is Cloudflare's own daily total — no cookies, nothing that follows a visitor — and stays grey until the Cloudflare analytics token is set up.",
            "Assistant log (Admin only): under Assistant requests, a second line counts the sentences the assistant could not help with — not understood, or refused — and Open the Assistant log (also on its card near the top of System status) lists them, newest first, with when, what happened and what was typed, and the resident it guessed where it got that far. Each row also says which brain read the sentence — A model, with its name in small text underneath, or Keyword reader, the word-matching the assistant has always used — and a line above the table counts the split, so you can see at a glance how much of a screenful each one read. Until a model has been set up for the shelter every row reads Keyword reader. Filter by what happened and by date, then Download as a test set (CSV): one row for each sentence, with answered_by and model columns and empty correct_intent and correct_answer columns to fill in with what the assistant should have done. Rows are kept 90 days. There is no card for this on purpose: only an Admin can see it, because people type names and worries into the assistant.",
          ],
          callouts: [
            {
              kind: "tip",
              text: "If photo storage is red, uploads are failing for everyone right now. An Admin connects it again on the System status page, Google connection. The small print holds technical details for whoever looks after the system.",
            },
            {
              kind: "note",
              text: "Alert mail needs no address to be approved first. The system can send a limited number of emails a day, shared by every shelter; if one is refused, the Status alert mail tile says who was missed and why. If the database itself is down, no alert can be sent — the alerts remember what they have told you in the database.",
            },
          ],
        },
      ],
    },

    // ------------------------------------------------------------------
    {
      id: "public-site",
      title: "What the public sees",
      icon: Globe,
      intro:
        "Without signing in, visitors get the welcome page, the adoption listing and the Our work stories — nothing else. Everything on them is controlled from inside the app.",
      topics: [
        {
          id: "public-pages",
          activity: "website.content",
          activityLevel: "read",
          title: "The public pages",
          steps: [
            "Home: the heading with Meet the animals and Give monthly (which opens the Donate page for now) beside the hero photo; four live counts (in care, adopted this year, in foster care, in treatment); the Shelter Friends band, once someone is published; four ways to help (Adopt, Sponsor a resident, Foster, Volunteer); and the Pet of the week beside Our story, its first three gallery photos and a link to Our work.",
            "Adopt (the Meet our residents entry under Adopt in the menu): every resident with Ready for adoption ticked, except those adopted or deceased, with species / size / ready filters. Each profile shows their photos, their hook line under the name, quick facts (age, sex, breed, size, sterilised and vaccinated — vaccinated comes from the immunization history — and energy level), who they get along with, their story (past story, bio and temperament), their ideal home, how to meet them, a line asking those who can't adopt to give monthly (it opens the Donate page for now), and similar residents. A bar along the bottom of the screen has a button for the shelter's preferred contact channel (Ask on LINE unless the Website page says otherwise) and Book a visit, which phones the shelter, or emails it if no phone number is set. Anything not filled in is left out rather than shown empty. Recent adoptions show as Happy endings, and How adoption works sits at the foot of the listing.",
            "Our work: project folders marked Show on website, by category, with their story and photos.",
            "Foster, Volunteer and Donate: the pages written on the Website page, each with the shelter's email and LINE.",
            "International adoption: what adopting one of the animals from abroad involves, under Adopt in the menu and the footer, with the puppy flying over the globe at the top and the shelter's email and LINE at the foot. The adoption listing ends with a line pointing adopters abroad to it. Written on the Website page like the pages above. The old Pet relocation address (/relocation) now opens this page.",
            "Shelter Friends: a card for each published friend of the shelter, with only the contact details they agreed to show ((see Shelter Friends)). It is linked from the menu once there is at least one.",
            "Become a Shelter Friend: what being a Friend means and how a business joins, under Get involved in the menu and the footer at all times. The home page's Become a Shelter Friend button and Your business here? tile open it, and so do lines on the Shelter Friends and Donate pages. Its contact card has Email, LINE and Call: the email arrives with a subject and a short form to fill in (business name, what they do, how they'd like to help), and LINE opens with the same message typed when the shelter's LINE id is an official account (starting with @). Written on the Website page.",
            "Tags on the kennels: scanning a resident's RFID card shows that resident's public card, and scanning an enclosure's QR code shows the enclosure and who lives there (see The enclosure page). Neither is linked from the menu — they are reached by scanning.",
          ],
          screenshot: {
            src: "/manual/public-adopt.png",
            alt: "The public adoption listing",
            caption: "The public adoption page. A resident appears here when Ready for adoption is ticked on their record.",
          },
        },
        {
          id: "getting-help",
          everyone: true,
          title: "Getting help",
          intro: SUPPORT_CONTACT
            ? `This manual is a first draft and will change as the app does. If a screen doesn't match what's described here, or something is missing, tell ${supportContactLine(SUPPORT_CONTACT)} so it can be corrected.`
            : "This manual is a first draft and will change as the app does. If a screen doesn't match what's described here, or something is missing, tell the person looking after the app so it can be corrected.",
        },
      ],
    },
  ],
};

export default manual;
