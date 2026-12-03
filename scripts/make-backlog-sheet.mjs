// The remaining backlog as a spreadsheet, written plainly.
// "The job" is read from the backlog itself, so that column cannot drift from the file.
// Styling is deliberately minimal: an earlier build with a whole-row alignment and an
// autoFilter was refused by Excel as corrupt although exceljs read it back without complaint.
// A .csv is written beside the .xlsx as a fallback that cannot be refused.
import ExcelJS from "exceljs";
import { readFileSync, writeFileSync } from "node:fs";

const BACKLOG = process.env.BACKLOG_MD || "C:/Development/Animal_Shelter_App/docs/backlog.md";
const OUT = process.argv[2] || "C:/Users/Leidos/OneDrive/Desktop/Cooper Jaidee backlog.xlsx";

// id: [area, next step, waiting on, expected]
const ROWS = {
  cprph: ["Architecture","Cooper's photograph is in the home page's hero box, not in Cooper's. The code forces that: the home page shows only its own hero picture and nothing on it is about Cooper. The save is not at fault - the reason it went in the wrong box is that the home page's photo box is the first one on the screen and has no label at all, unlike Cooper's. Fix is to label every photo box, then move the picture in the console","A stream, then one press of yours",""],
  pftrb: ["Architecture","The features list on cooperjaidee.org never mentions stocktaking, inventory, recurring tasks, or who-can-do-what, and purchasing and the shop get six words at the foot of the money page. You chose two new bands: one for running the shelter day to day, one for who can do what. The merchandise shop also gets its own section. The work is the words, in English and Thai","A stream, set up and briefed on port 3003",""],
  rlcrd: ["Security","All five of the areas you named - recurring tasks, stocktaking and inventory, purchasing, and the online store - are already built and already have cards, so this is not a build: it is deciding who holds each card. 39 of the 89 activities have never been put to anyone, the online store being both of its own, and seven have no card at all, so today only Admin can do them. A stream can create those seven cards and print a card-by-card sheet with the October answers already filled in; marking up the rest is yours and the Director's","A stream, then you and the Director",""],
  noscr: ["Architecture","THE GOAL the smaller items are judged against, in your words: no developer script is needed to run a shelter, so there is nothing to mistype. Of the eight scripts that act on one shelter, four should be presses, two look superseded by the console own Connect flow, one is a once-ever file move, and dev-signin never touches production. Backup, migrations and deploy stay scripts - none of them names a shelter","A direction, not one job",""],
  cvkey: ["Console","A customer who converts from a trial keeps the key trial-1 and the name Trial 1 for ever: convert clears the trial flag and builds the replacement, but renames nothing. Names and addresses can be changed; the key has no route at all. Recommend convert asks for the new key in the same press, plus a rename control","A stream (after shfbk)",""],
  shnum: ["Architecture","Give every shelter a short number that never changes, so the key becomes an editable label rather than a permanent identifier. That split is the real value; the convenience of typing a number is the smaller half, and you are right that it should not be needed at all. Behind sndbt, and not a prerequisite for anything. One hazard if built: a mistyped number is another real shelter, so any script taking one must print what it resolved to","A stream (later)",""],
  mzu7v: ["Monitoring","A guided session at the house, offerable now you are home. One unknown was settled on 2 Dec so your evening does not have to: the Pi's UPS service listens on localhost only, so do NOT try the Home Assistant NUT integration - the UPS tile and the power-is-out alert come off the health feed, which already carries the battery figures","Lutan",""],
  sndpt: ["Console","Built 30 Nov. Whether your production presses are still outstanding is UNVERIFIED, not confirmed: the read-only production check was refused by the permission classifier on 2 Dec, so this row is not evidence either way. It may already be done","Unverified - needs a read",""],
  drvcl: ["Google Drive","The Connect press on a SECOND shelter, from the Settings screen - the screen is built and production's client is live","The Director",""],
  rqv5c: ["Google Drive","Rehearse the copy and remap on UAT, then the real move with the Director","The Director",""],
  kxksr: ["Fundraising","The Director hands over the PromptPay id, the account name and the QR","The Director",""],
  chpap: ["Resident records","The Director adds the agreed line to the form","The Director",""],
  pl7aq: ["Public launch","The public site still shows Under Construction to visitors, on purpose. What is missing is a launch date and an owner","The Director",""],
  y1dqu: ["Translation","Find a Thai speaker for the first weekly read","A Thai speaker",""],
  u2bo6: ["Translations","The bake-off has been run on 40 real production texts and both files are on your Desktop, so nothing here is yours. Left: the two bilingual managers mark a printed copy each, a session counts the ticks, then the machine-tier schema","The two managers",""],
  s0jgi: ["Manual","A staff member and a volunteer follow the manual on a phone for a day","A worker and a volunteer",""],
  cjlgn: ["Sign-in","Your product's sign-in page is headed with a customer's name because production registers cooperjaidee.org as one of Lanna's addresses. The code is built and proved on dev; the production rows need detaching, which is your press after a release","A stream, then your press",""],
  othsg: ["Sign-in","YOURS now, on your own instruction: the free Entra trial has to be signed up in a private browser window, signed in as yourself. Five minutes settles whether it asks for a card; if it does, the choice comes back to you","Lutan",""],
  "39ov2": ["Sign-in","The sender question is settled and the requirement can be met: an emailed sign-in link sent from cooperjaidee.org, through Resend on Supabase SMTP, free. Left is the build, and the DNS records, which are your hands","A stream, then your DNS records",""],
  achid: ["Console","Add LINE, Messenger and WhatsApp IDs to the account holder contact in the product console. It carries a migration, so it is two streams in sequence; both answers are written into the item with a recommendation","A stream",""],
  nutmx: ["Hardware","MAXAGE 25 in upsmon.conf is rejected at every start, so that line does nothing and upsmon silently uses its own default","A stream",""],
  mrmlt: ["Backups","Built 29 Nov and now deployed: the Drive mirror walks every connected shelter and names any it could not copy, instead of copying one and reporting success. Left is one run to read","Nobody (one 03:00 run, tonight)",""],
  gbfki: ["Monitoring","Fixed and read on real test ticks: the cost scales per Drive-connected shelter rather than per shelter, and was cut from 3 calls each to 2. Left only a reading with a SECOND Drive-connected shelter, which needs a Google grant on another shelter first","Nobody (a second shelter's Drive)",""],
  dnsgp: ["Deployment","The cause was measured rather than guessed: the VPN adapter was the most preferred on this machine while carrying no DNS servers at all. You raised its metric and all three failing hosts now resolve, with the Pi still reachable. Left is a release that meets a blackout and lands on the retry, which nobody can schedule","Nobody (an event)",""],
  eqzfp: ["Google Drive","Onsite storage is wanted but waits on a machine not yet bought (a NAS on RAID5, as a secondary store); the app also has no storage interface - 147 files import the Drive module","Nobody (hardware)",""],
  uao7r: ["Public launch","Waits on the launch","The Director, after launch",""],
  z7d6h: ["Public launch","Waits on the launch","Nobody (after launch)",""],
  "1o5tk": ["Manual","Waits on the real-use review, so it is translated once","Nobody (after the review)",""],
  "9b0vq": ["Finance","Waits on months of real cost history","Nobody (time)",""],
  z04wr: ["Assistant","Waits on the model machine existing, which you have deliberately deferred","Nobody (parked)",""],
  vkswg: ["Public website","On hold by you; revisit when you raise it","Nobody (on hold)",""],
  "00e3u": ["Finance","Parked by your answer of 13 November; revisit when you raise it","Nobody (parked)",""],
  shres: ["Resilience","Decided: do not build unless a shelter or a contract asks","Nobody (decided)",""],
  el9zw: ["Code health","Parked; build only if the crash happens again","Nobody (parked)",""],
  gcln7: ["Sign-in","Kept on purpose; the only thing open is reviewing that choice later","Nobody (parked)",""],
  trlgs: ["Sign-in","Production's sign-in list holds no trial address, so signing in to a trial shelter is thrown at the product home page instead of coming back — that is the server error you saw. The planner read the list, so nothing needed looking at. One dashboard entry of yours fixes it, and five minutes settles whether one entry can cover every future trial or whether each needs its own","Lutan (one dashboard edit)",""],
  sgnwf: ["Sign-in","One Sign in button on the home page, then Console and My shelters, then straight into a shelter with no second sign-in. Most of it is already built: the header offers three sign-in links today and the server already knows which destination a login can reach, so the first part is mostly deletion. The new piece is the one-time handoff token","A stream",""],
  shnm8: ["Releases","Answered — the short name is LCA, so the stored value stays and the code literal changes to match it. One PR with the test that pins it, then one read of the production check. Every admin's release email subject becomes “LCA release …”, which is why it carries a release note","A stream",""],
  plnml: ["Deployment","deploy.mjs --plan warns that a release would be emailed to the admins when it could not be, and says it on small releases too, where it is wrong twice over. The live path is right; only the warning's wording is wrong. Two releases have now spent time working that out","A stream",""],
  pvtmo: ["Code health","One CI check runs about three and a half minutes against its own five-minute ceiling, and tipped over once — which shows up as a failed check rather than a slow one. The fix is not to raise the ceiling: make the check say how many of its tests passed, or split it in two","A stream",""],
  blsht: ["Backlog","The script that builds this spreadsheet lives in a session's temporary folder rather than in the project, and carries a hand-written plain-English line per item. The writing is what is at risk, not the tooling — a routine cleanup would take it. Move it into the project and decide where those lines live","A stream",""],
  rbdoc: ["Documentation","The release runbook states in bold something false: that the deploy log does not appear on disk while the build runs. It does — measured twice. Each release manager re-derives the correction, and the last one repeated the false claim to you mid-release before correcting himself","A stream",""],
  qr3dp: ["Hardware","Your printed kennel tags, offered at material cost plus a contribution to the printer. Measured at your 65mm code: a UUID gives 1.76mm per square and a short code 2.24mm — 28% coarser for nothing, which is why the short code comes first and the plate stays as it is. Before the offer is published, write down where the model lives and who can print it if you are away","A stream, then your printer",""],
  shdom: ["Public website","A shelter's site is branded as theirs but sits on a path of ours, so dedicated websites cannot be promised in full yet. Three shapes, recommending a sub-domain per shelter as the only one that is a deployment change rather than a per-shelter support burden. Do not let the marketing page promise it before it is built","A stream",""],
  trial: ["Product site","A shelter cannot try the product without writing to us, while the competitor's every button says start a free trial. Three options, recommending a read-only demo shelter anyone can look round: it shows the real thing with no data risk and nothing to clean up afterwards","A stream, once you pick one of three",""],
  prufs: ["Product site","Nothing on the product site tells a stranger that anyone actually uses this, and it is the biggest gap on it. We have the strongest proof there is and it appears as a passing clause. Needs the Director to agree to be quoted and named — a made-up quote would be worse than none","The Director (a quote)",""],
  shwpr: ["Product site","A visitor cannot see the product anywhere: not one screenshot of the app on any of the five pages. Show the residents list, a resident record and the phone view. Every picture has to come from a shelter whose data can be shown, or a made-up animal","A stream",""],
  pcost: ["Product site","Answered — it is a mission that recovers its running costs, so the page says a small monthly contribution and what it pays for. What is left is the figure and how the money would arrive; taking small sums across borders is not free, so the page can state the contribution and invite an enquiry without taking a payment yet","A stream, once you name the figure",""],
};

const text = readFileSync(BACKLOG, "utf8");
const titles = new Map();
for (const line of text.split(/\r?\n/)) {
  const m = line.match(/^- \[ \] <!--#([a-z0-9]{5})--> \*\*(.+?)\*\*/);
  if (m) titles.set(m[1], m[2].trim());
}
const allOpen = text.split(/\r?\n/).filter((l) => /^- \[ \] <!--#[a-z0-9]{5}-->/.test(l)).length;
if (allOpen !== titles.size) throw new Error(`the file holds ${allOpen} open items but only ${titles.size} parsed a title`);
const missing = [...titles.keys()].filter((id) => !ROWS[id]);
const gone = Object.keys(ROWS).filter((id) => !titles.has(id));
if (missing.length) throw new Error(`open items with no row: ${missing.join(", ")}`);
if (gone.length) throw new Error(`rows that are no longer open: ${gone.join(", ")}`);

const rank = (id) => {
  const who = ROWS[id][2];
  if (/Lutan/.test(who)) return 0;
  if (/Director/.test(who)) return 1;
  if (/Nobody|Proof/.test(who)) return 3;
  return 2;
};
const order = [...titles.keys()].sort((a, b) => rank(a) - rank(b) || ROWS[a][0].localeCompare(ROWS[b][0]));
const HEAD = ["Item", "Area", "The job", "Next step", "Waiting on", "Expected"];
const table = order.map((id) => [id, ROWS[id][0], titles.get(id), ROWS[id][1], ROWS[id][2], ROWS[id][3]]);

const wb = new ExcelJS.Workbook();
const ws = wb.addWorksheet("Remaining items");
ws.addRow(HEAD);
for (const r of table) ws.addRow(r);
[9, 15, 56, 56, 26, 12].forEach((w, i) => (ws.getColumn(i + 1).width = w));
ws.getRow(1).font = { bold: true };
for (let r = 2; r <= table.length + 1; r++) {
  for (const c of [3, 4, 5]) ws.getRow(r).getCell(c).alignment = { vertical: "top", wrapText: true };
}
await wb.xlsx.writeFile(OUT);

const csv = [HEAD, ...table].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
writeFileSync(OUT.replace(/\.xlsx$/, ".csv"), "\ufeff" + csv, "utf8");

console.log(`ok — ${table.length} rows -> ${OUT}`);
console.log(`     and ${OUT.replace(/\.xlsx$/, ".csv")}`);
