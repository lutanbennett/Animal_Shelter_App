/**
 * Which action tools a sentence could plausibly want, decided before the model
 * is called, so a small self-hosted model reads three to five tool definitions
 * instead of seventeen (docs/decisions/2026-12-07-fewer-tools-per-call.md).
 *
 * RELEVANCE ONLY, NEVER PERMISSION. This returns names; `interpretSentence`
 * uses them to filter the list `interpretTools` already cut down to what the
 * login may use. A name here that the login lacks is simply not there.
 *
 * Deliberately generous: a spare candidate costs a couple of hundred tokens, a
 * missed one costs a whole extra model call. Words that could mean either of a
 * pair bring both. A sentence nothing here recognises returns null, which means
 * "send them all", and `interpretSentence` also widens to all of them when the
 * model cannot use what it was sent.
 */
import { parseRequest } from "./parse";
import { mentions } from "./text";
import type { Intent, ParseContext } from "./types";

/** English matches whole words from their start; Thai has no spaces, so it matches anywhere. */
const SIGNALS: [RegExp, Intent[]][] = [
  [/(?<![a-z])(mov(e|es|ed|ing)|transfer|relocat|put|shift|swap)|ย้าย/, ["move"]],
  [/(?<![a-z])(vets?(?![a-z])|clinic|doctor|dr(?![a-z])|appointment|check-?up|book|visit)|หมอ|สัตวแพทย์|คลินิก|นัด/, ["clinic"]],
  [/(?<![a-z])(hospital|admit|discharg)|โรงพยาบาล|รพ/, ["hospital", "hospital-return"]],
  [/(?<![a-z])(foster|adopt|carer|re-?hom|khun(?![a-z]))|ฝาก|เลี้ยง|อุปการะ|คุณ/, ["rehome", "carer-return"]],
  [/(?<![a-z])(back(?![a-z])|return|came(?![a-z])|home(?![a-z]))|กลับ|ออกจาก/, ["hospital-return", "carer-return", "move"]],
  [/(?<![a-z])(weigh|kgs?(?![a-z])|kilo)|\d\s*kg|น้ำหนัก|หนัก|กก|กิโล/, ["weight"]],
  [/(?<![a-z])(die[ds]?(?![a-z])|dying|dead|death|deceased|passed|put .{0,30}(down|to sleep)|lost(?![a-z])|euthan)|ตาย|เสียชีวิต|จากไป|การุณ/, ["death"]],
  [/(?<![a-z])(vaccin|immuni[sz]|jab|shot|booster|rabies)|วัคซีน|ฉีด/, ["immunization"]],
  [
    /(?<![a-z])(prescri|medic|meds(?![a-z])|tablet|pill|capsule|dose|antibiotic|(once|twice|daily)(?![a-z])|times a)|\d\s*(mg|ml)(?![a-z])|ยา|เม็ด|วันละ/,
    ["prescription"],
  ],
  [/(?<![a-z])(where|locat|find)|ที่ไหน|อยู่ไหน|กรงไหน/, ["where", "find-enclosure"]],
  [/(?<![a-z])(who|which|list|show|all the)|ใคร|ตัวไหน/, ["who", "where"]],
  [/(?<![a-z])(due(?![a-z])|overdue|upcoming|coming up|schedule|this week|next week)|ครบกำหนด|ถึงกำหนด|ที่ต้องทำ/, ["due"]],
  [/(?<![a-z])(space|room|free(?![a-z])|empty|vacan|available|capacity|full(?![a-z]))|ว่าง/, ["find-enclosure"]],
  [/(?<![a-z])(summar|overview|tell me|how(?![a-z])|how's|update|status|details)|สรุป|อย่างไร|เป็นไง|ยังไง/, ["summary"]],
  // A question is not a write, even when it uses a write's word ("when was Panda last weighed?").
  [/\?|^(what|when|how|did|does|is|has|was)(?![a-z])|ไหม|หรือยัง/, ["summary"]],
];

/** "do the same for Billy": the action is in an earlier sentence, not this one. */
const REFERS_BACK = /(?<![a-z])(same|again|too|also|as well)(?![a-z])|เหมือน|ด้วย|อีก/;

export function likelyActions(
  request: string,
  rows: Omit<ParseContext, "now">,
  /** The kinds of the earlier sentences of this conversation. */
  earlier: readonly Intent[] = [],
): Set<Intent> | null {
  const text = request.trim().toLowerCase();
  const out = new Set<Intent>();
  for (const [re, kinds] of SIGNALS) if (re.test(text)) for (const k of kinds) out.add(k);
  if (rows.medications.some((m) => mentions(text, m.name) || mentions(text, m.nameTh))) out.add("prescription");
  if (rows.immunizationTypes.some((v) => mentions(text, v.name) || mentions(text, v.nameTh))) out.add("immunization");
  // The keyword assistant's own reading is one more candidate.
  const claimed = parseRequest(request, rows);
  if (claimed) out.add(claimed.intent);
  if (REFERS_BACK.test(text)) for (const k of earlier) out.add(k);
  return out.size > 0 ? out : null;
}
