# Document first: a loaded document does the work, not the person

**Lutan, 2026-12-14.** A guiding vision, given unprompted and framed by him as *"a high
level vision which could be partially achieved or fully realised but may help shape some
of our thinking around functionality. This is not a backlog item in its own right but
rather a guiding vision to aspire to for all the work we are doing."*

**So this file is not work, and it must never be filed as a backlog item or a stream.**
It is the question every stream asks of its own feature.

## His words

> *"I would like the system to be document first; what that means is that loading a
> document will automate the majority of the work in the system, the system will always
> have the manual way but a user can take a photo of a bill and the recognition does 90%
> of the work related to data - creating records, matching things etc, same with any
> document loaded we should always as ourselves what can we get from that item and is it
> something that could enhance the data that we store without the user having to think
> about it or enter data themselves. The creating an appointment from either blood work or
> a bill is a good example, another would be creating a delivery from a bill that
> automatically adds to inventory."*

## What it means in practice

- **A document is the input, not an attachment.** Today a file is something a record
  carries. The vision inverts it: the document arrives first and the records follow from
  it. A photo of a bill should produce the bill, its lines, the supplier match, the animal
  match, the vet visit and the delivery - and then ask about the remainder.
- **The manual way always stays.** He said so in the same sentence, and it is not a
  grudging fallback: a shelter with a document the recognition cannot read must still be
  able to type it. **Automating a path is never a reason to remove its manual twin.**
- **"90%", not 100%, is the target, and the last 10% is a question, not a silent guess.**
  The honest shape is: do what can be done, show what was done, and ask about what was
  ambiguous. A feature that guesses silently to reach 100% is worse than one that asks.
- **The question to ask of every feature that takes a document:** *what else could this
  have filled in, that the person is currently typing by hand?* His two examples are the
  shape - a bill that creates the vet visit (`#obvst`), and a bill that creates a delivery
  that adds to inventory.
- **It is a direction, not a gate.** No PR is blocked for not achieving it. It changes what
  a stream considers in scope when it is already in the file.

## The recognition is not here yet, and designs made now must not foreclose it

**Lutan, 2026-12-14, immediately after the first version of this file merged:**

> *"I understand we still need to implement the document recognition work which hangs off the
> self hosted AI work and purchase but we should always consider in our design how can we make
> the system capable of achieving the vision assuming the system will end up with that
> capability."*

So the sequencing is explicit and nobody should pretend otherwise: the recognition itself hangs
off `#z04wr` (run our own AI model) **plus a hardware purchase**, and until those land there is
no model to read a bill. **What he is asking for is not that we build it early. It is that we
stop building things that will have to be torn out when it arrives.**

**Design as though the capability is coming, because he intends it to.** The points below are
design instructions, not claims about what the code does today - none of them has been verified
against the current codebase, so treat each as a thing to check when you are in that file, not
as a description of it.

- **Keep the original document, not only the values read off it.** A model that arrives later
  will be re-run over documents we already hold, which is the cheapest possible way to get value
  from it on day one. A path that discards the file, or never durably stores it, forecloses that
  quietly and cannot be undone afterwards.
- **Record where a value came from** - typed by a person, or extracted from a document. Without
  it, a later extraction cannot be reviewed, corrected or re-run without the risk of overwriting
  something a person typed deliberately, and no amount of care at that point recovers the
  distinction.
- **The model fills the SAME form a person uses.** It does not get a write path of its own.
  `#updct` already has this shape - one upload door, the person says what the document is, and
  the right form opens with the file already attached - so phase 2 removes a question rather
  than adding a parallel route. Copy that pattern rather than inventing a second one.
- **Creation must be idempotent, because a re-run must attach rather than duplicate.** This is
  not hypothetical once a model exists: re-running over held documents is exactly the plan.
  `#obvst.t2` states the rule - whichever document arrives second attaches to the event the
  first one recorded.
- **The trap, and it is a quiet one: a screen that only makes sense with a human typing into
  it.** Nothing fails, nothing is logged, and the vision simply becomes expensive to reach. It
  is worth asking of any form you build whether something other than a person could fill it.

## Where we actually are, measured 2026-12-14

Worth knowing, because it locates the gap precisely and it is not where you would guess.

- **Eleven API routes accept a file upload**, and **not one of them reads the file's
  contents**: no route calls `arrayBuffer()` or `Buffer.from`, and no route reaches the
  assistant or a model. Uploads are streamed to storage. So in the product, a document is
  purely a stored artifact today.
- **The app does have a language model path** (`src/lib/assistant/`), but it is reached by
  typed sentences, not by documents.
- **Every document-first thing that exists today lives OUTSIDE the app**, in tooling a chat
  runs: the blood work loader (`.claude/skills/upload-blood-work/`) reads real lab PDFs and
  matches them to residents, and the bills work parses an export into bills, lines and
  split descriptions. **The capability is proven; it is not in the product, and it only
  runs when somebody asks a chat to run it.**

That distinction matters when sizing anything from this vision: the hard part is usually
not extracting the data, which we have done repeatedly, but giving a shelter user a place
to drop the document and a trustworthy account of what was created from it.

## The trap this vision creates, and the item that already names it

Creating records from documents makes **duplicates** the central risk, because the same
real event can arrive twice from two different documents. `#obvst.t2` carries his own
statement of it: *"this could happen in either direction (blood work first then the bill or
bill first then blood work)"*. Any feature built toward this vision answers it the same
way - whichever document arrives second attaches to the event the first one recorded.
