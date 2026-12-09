# "Run the day" auto-start: the skill no longer names a cause (`#rcchn`)

**Why:** PR #2210 shipped the switch on 2026-12-09 and on its first day the auto-start worked twice and was refused four times, with two different refusal texts. Two planner diagnoses were written as settled and both were wrong. The skill still named a cause and promised a chain.

**What `.claude/skills/plan-day/SKILL.md` now says (same line count, 506, as before):**
- the auto-start is intermittent and its cause is **not established**; the six-attempt table (now in `reference.md`) and backlog `#rcchn` are the evidence;
- both diagnoses are marked superseded in place ("Lutan is on Remote Control": `isRemote: false`; "the Remote Control switch is on": attempt 6 started three sessions with it on);
- the 2026-11-02 "refused on an automated turn" reading is **superseded for the user-turn case** by attempts 2 and 6;
- the planner tells him which mode is in force **when he says the phrase**, not at the first refusal;
- degraded mode is sequencing-only (set up and hand back each next batch; no session start needed), and **nothing wakes the planner in it**, so he says when a batch has merged;
- **his standing objection:** on 2026-12-09 he said *"ok this is not working, we will revert to just running them one batch at a time with remote on so I can at least monitor progress"*. The reason is **visibility**, so a planner must not push the chain at him because the refusals are fixed.

**Still unmeasured, and not written up as a mechanism:** a start attempted on a plain user turn with `remoteControlState` read as `"on"` immediately before; and what "this turn runs an automated event" keys on. The first is a planner action on a planner turn that a worktree stream cannot take, so `#rcchn` stays open for it. The "link fully on versus connecting" idea remains a hypothesis only.
