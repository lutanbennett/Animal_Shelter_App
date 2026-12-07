# Fewer tools per assistant call: tried, measured slower, dropped. Thinking turned off instead (#ttrim)

## Decided

Lutan, 2026-12-07: drop the per-sentence tool trim; turn the model's thinking off.

## Thinking off

`llm-openai.ts` now sends `reasoning_effort: "none"`. Without it `qwen3:8b` thinks by default. Same request
(3 tools, 813 tokens, "Panda weighs 12.4 kg"): thinking on, 323 s, 1,024 output tokens, no tool chosen; off, 13-14 s,
right tool. It is sent to whatever server the adapter points at; one that rejects the value would answer 400
(`bad_request`). Only Ollama was tried.

## The trim, and why it went

A keyword pre-selection sent the lookup, the likely actions and `request_details` (3-6 tools), widening to all
17 when the model could not use them. It is in this branch's history (`d5844622a`) and is not in the code.

Measured on the development PC, 2026-12-07, `qwen3:8b` on CPU, thinking off, 15 sentences (one per action),
alternating which variant went first. CPU busy 14% before, 11% after, 6% at the end.

| | All 17 tools | Trimmed |
|---|---|---|
| First step, median | 20.2 s | 36.8 s |
| First step under 20 s | 7 of 15 | 2 of 15 |
| All steps under 20 s | 13 of 23 | 9 of 32 |
| Whole sentence, median | 26.3 s | 61.6 s |
| Not the expected result | move (malformed), immunization (read as **death**) | immunization (asked for detail), prescription (malformed) |

- **Likely cause, not proven:** Ollama reuses its reading of an identical prompt prefix. The 17-tool block never
  changes between sentences; a per-sentence list does. Ollama reported 801 of 813 tokens cached on a repeated request.
- **The earlier figures** (19.3 s at 17 tools, 12.2 s at 3) did not predict this. Whether they repeated one sentence is
  not established.
- Part of the trim's cost was its own fault: any tool error widened the list, so an ordinary mistake (a name where an
  id was wanted) paid for both lists. Fixing that would not remove the first-step cost.

**Before trying a trim again:** measure with different sentences one after another, not one sentence repeated.

## Not solved

With thinking off, 10 of 23 steps with all tools still ran past the 20 s cap on this PC. Filed as its own item.
