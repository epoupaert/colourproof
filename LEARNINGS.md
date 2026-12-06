# Learnings from the Euclid I.1 proof of concept

The PoC does what [PLAN.md](PLAN.md) set out: `proofs/I.1.ts` (11 lines) generates a figure you can drag
and the written proof, linked step by step. About 1,200 lines of TypeScript including tests, no UI framework.

## What worked

- **One data model, two renderers.** The fluent API only builds plain data (objects + steps). The figure and
  the text are both drawn from it plus one small shared state (free points, current step, hovered step).
  Linking text and figure then came for free: neither renderer knows about the other.
- **Highlighting from the sentence itself.** What lights up for a step is exactly the objects its generated
  sentence mentions. No extra annotation in the proof script was needed, and the result felt right for all 8 steps.
- **Byrne colours derived from the construction.** Circles take the palette in order; a segment that is the
  radius of exactly one circle takes its colour. This reproduced the mock-up's colours with nothing hard-coded.
- **`introducedAt` on every object** was enough to drive step-through, previews on hover, the fading of
  future steps and the readout.
- **Cheap, good-looking animation.** `pathLength="1"` on SVG circles and lines makes "draw yourself in" a
  single CSS rule, independent of size and unaffected by dragging.
- **Dragging was simple.** Pointer events + `getScreenCTM()` give correct coordinates at any zoom, for mouse,
  pen and touch, in a few lines.
- **Pure core, easy tests.** Geometry, model and prose are plain functions; the generated text is tested word
  for word.

## What the API taught us

- **`.above("AB")` is the wrong name.** What it does is "on the left of A → B", which keeps C from flipping
  while dragging; but when B is dragged left of A, C ends up *below*. Something like `.leftOf("AB")` or
  "on the same side as …" would say what it does.
- **Initial positions sit in the proof script** (`given(segment("A","B"), { A: [300, 380], … })`). That mixes
  figure layout with the proof's logic. A separate layout, or automatic fitting, may be cleaner.
- **Names are ids.** It works (`α`, `AB`), but the order of letters matters to readers: Euclid writes "distance
  *BA*" for the segment *AB*. The prose needed a separate "label" for that.
- **Free-text reasons are parsed for names** (`because: "A is the centre of α"`). Single-letter point names can
  collide with ordinary words (the article "A"). Marking mentions explicitly in the API would be safer.
- **References need their statements.** A claim with no `because` is phrased from the statement of what it
  cites ("Things equal to the same thing…"). For now that is a one-entry dictionary; a small registry of
  postulates, definitions and common notions (and later earlier propositions) is needed.
- **`qef` is not a step**: it adds the conclusion and the triangle. Fine for I.1; other propositions will need
  other conclusions (Q.E.D. for theorems, angle equalities…).
- **`unstated(...)` + footnote** turned out to be a nice, honest way to show Euclid's gaps without formal
  machinery.

## What is still I.1-specific or rough

- Hard-coded text: the eyebrow "Book I · Proposition 1 · Problem", the hint "Drag A or B", and the
  "given finite straight line" sentence.
- **Label placement** (pushed away from the centroid of the points) is weak: it counts points not yet drawn,
  and some drags put B's label close to its point.
- **Large drags** push the circles out of the frame. Clamping the points keeps them reachable but the figure
  does not rescale.
- **Degenerate positions** (A on B) are handled — C and the triangle disappear — but the reader is not told why.
- **Not tested** on a real phone or tablet, nor at narrow widths. Dragging points with the keyboard is not
  supported, so the figure is not yet accessible without a pointer.
- Linking and playback have no automated tests; they were checked by hand in the browser.

## Questions for the next proposition

- **I.2** (place at a point a line equal to a given line) *uses I.1 as a step*. How does a proof reuse an
  earlier construction — as one step, or unfolded? This is probably the most important API question.
- **I.4 / I.5** bring **angles** and **extending lines** (Post. 2): new object kinds, new kinds of equality,
  and figures where a dragged point can make the construction fail.
- Do the colour and label rules still hold with more circles, segments and angles?

---

# Learnings from Euclid I.2

I.2 (*to place at a given point a straight line equal to a given straight line*) now sits next to I.1, with a
switcher between them ([PLAN-I.2.md](PLAN-I.2.md)). `proofs/I.2.ts` is 19 lines; the code grew from about
1,200 to 2,100 lines including tests (43 tests).

## What worked

- **Three free points make the figure come alive.** Dragging A across BC swings D to the other side and the
  whole construction re-forms, while *AL* = *BC* stays true. This is the "see and touch" idea working as intended,
  and it was invisible in I.1.
- **Reusing a proposition as one step (`apply`).** I.1 is brought in under new names (*C* → *D*), its circles
  become helpers, and the same data serves three purposes: the figure (helpers drawn dashed when unfolded), the
  folded sentence ("On *AB* construct the equilateral triangle *DAB*"), and the unfolded text, which is simply
  I.1's own generated proof with names and colours mapped. Nothing about I.1 had to change.
- **Colour by proven equality.** "A segment that is a radius of no circle takes the colour of a segment it is
  proven equal to" made *BC*, *BG* and *AL* share one blue, exactly Byrne's idea, and left I.1 unchanged.
  The same equality groups now also pick what the readout shows.
- **Stable choice of meeting points.** `.beyond(B)` on a line that starts at the circle's centre has exactly
  one answer, so *G* and *L* never jump; a test drags A across BC in small steps to check it.
- **The one-model, two-renderers structure held** under a much larger proof: the linking, step-through and
  previews needed no change for I.2.

## What I.2 taught us

- **Segments along other lines need care.** Claims name *DL* and *DG*, which lie along *DA* + *AL* and
  *DB* + *BG*. Drawn naively, red *DL* covered blue *AL* and the triangle's sides. Drawing claim-only segments
  underneath, longest first, fixed it for I.2, but the figure has no real notion of "a segment that is part of
  a line". Later propositions will need one.
- **The figure has to fit itself.** With three free points it is easy to send *L* and the circle *δ* far out of
  the frame. This was a minor note after I.1; it is now the most visible weakness.
- **Labels need a real placement rule.** Points on a line now sit beside their line and line ends past their end,
  which helped; but labels still collide with circles, with each other when points meet, and pile up at the frame.
- **"Can't be built" is about the proof, not about the points.** The first notice fired whenever any two free
  points met; but A on C breaks nothing in I.2. It now fires only when the two ends of a given or drawn line meet.
  A sounder rule would come from the construction itself (which steps lose their meaning).
- **One sentence per step, or Euclid's wording?** Euclid writes "describe the circle *γ*, meeting *DF* at *G*";
  we kept two steps (circle, then point) so each is one call and the "Unstated" note stays visible. The mock-up
  used Euclid's merged form. Merging could be a prose option later.
- **Some text is still tuned to these two propositions**: "finite straight line" is taken from the statement;
  the reused-step sentence assumes the reused proposition builds an equilateral triangle; the eyebrow always says
  "Problem"; a triangle is named with its new points first ("*DAB*"). Each is a small rule that will need
  generalising.
- **Process.** A style edit that cut text between two markers removed the wrong rule and filled every step number
  black; it was only caught in the browser. Screens should be checked after each visual change, and edits made
  on exact rules rather than ranges.

## Still not done

- Not tested at phone width (the browser window could not be resized here) nor on a touch device.
- No keyboard way to move points; linking, unfolding and playback have no automated tests.
- Figure rescaling, label placement and "segments along lines" (above).

## Questions for the next proposition

- **I.3** (cut off from the greater of two lines a part equal to the less) reuses **I.2**, which reuses **I.1**.
  How should a reuse of a reuse unfold: one level at a time, or all the way down?
- **I.4** is the first **theorem** (Q.E.D.) and brings **angles** and superposition. It would test whether the
  model can state and show things that are not constructions.

---

# Learnings from the UX round after I.2

After I.2, a review of the page (with the frontend-design skill) and a few rounds of feedback led to six
changes, each committed on its own. About 2,450 lines including tests (45 tests).

## What changed, and why

- **The conclusion is the last stop.** After the last step, the player has one more stop where only what the
  conclusion claims stands out (*AL* and *BC* at *A* in I.2; the triangle and its sides in I.1). The claim is
  shown, not measured.
- **No numbers.** The readout of lengths (1.53…) was removed, then the equality strip that replaced it
  (*BC* = *BG* = *AL*). Euclid never measures; the tick marks, the shared colours and the conclusion stop
  carry the equality. The strip was felt as noise.
- **Hovering the statement** shows the givens and, once drawn, what is sought. The statement is the claim in
  general words; the figure shows which letters it becomes.
- **Pointing at one object, both ways.** A name in the text lights that object alone; an object in the figure
  marks every place the text names it. Wide invisible hit areas make thin lines easy to point at; where lines
  lie along each other, the shortest wins (*AL* over the produced line *DE*).
- **A reused proposition opens over the proof** instead of unfolding in the text. The I.1 chip opens I.1 in
  place of I.2's text (breadcrumb, close, Escape), and the figure draws I.1's construction on I.2's points,
  step by step, in I.1's own colours, with I.2's earlier work faint behind. Positions are shared: drag *A*
  in I.1, close, and I.2 has followed. The source never disappears and nothing has to be restored.
- **Reuse is written like any other step:**
  `.construct(triangle("D", "A", "B").equilateral().on("AB"), by(I1))` replaced
  `.apply(I1, { A: "A", B: "B", C: "D" })`. `by()` takes a proposition; the renaming is derived by matching
  the request against what the proposition is given and concludes.

## What this taught us

- **The claim, not the measurement.** Numbers looked like evidence but are beside Euclid's point; highlighting
  what is claimed, at the right moment, says more. Motion (animating one line onto the other) was considered
  and judged unnecessary: highlighting is enough.
- **Unfolding text was the wrong tool for reuse.** Euclid only cites. Reading I.1's argument inside I.2 is
  noise; seeing I.1's construction drawn on I.2's own points is the useful part. Opening as a layer keeps both,
  and scales to a chain (I.3 › I.2 › I.1) where nested text would not.
- **The API should read like the proof.** Every line is *do this, by that*; a step that broke the pattern
  (`apply`) also hid *what* it built and leaked the reused proof's internal letters. Writing the object and
  deriving the renaming made the line read like Euclid and gave better errors. The reason (`by`) carrying the
  proposition itself is also what lets the chip open it.
- **Conclusions are the reuse contract.** Matching a request against a proposition only needs its givens and
  its conclusion kind. Each new conclusion kind (placed equal, for I.3) is what makes a proposition reusable.
- **Small, separately committed changes, each checked in the browser,** made feedback easy to act on; the one
  thing that needed a second pass (hover picking *DE* over *AL*) was found by trying it, not by reading code.

## Still rough

- **One level of opening only.** References inside an opened proposition (Post. 3, Def. 15) are not
  clickable; postulate and definition cards are next, and a deeper chain needs I.3.
- **Only an equilateral triangle can be reused** (`by(I1)`); "placed equal" (`by(I2)`) comes with I.3. The
  sentence for a reused step is still a special case that assumes an equilateral triangle.
- **Opening a layer scrolls the page** a little (focus moves to the breadcrumb).
- **Names in the text can't be reached by keyboard**, and touch (tap to show for a moment) is untested on a
  device.
- **No automated tests for page behaviour** (stops, hover, layers, switching): only the browser checks.
- Still open from before: the figure fitting itself, label placement, segments along lines, and a quieter
  interface (fewer labels and card styling).

---

# Learnings from the sheet

Opening a reused proposition first swapped the text column. In use it did not feel like one page laid on
another: the page underneath vanished, and almost all of I.2 was hidden rather than seen through. It is now
a sheet over the whole work area (about 2,600 lines, 45 tests).

## What changed

- **A sheet, like tracing paper.** I.2 stays fully drawn underneath, seen softly through a paper tint and a
  slight blur; the sheet has an edge and a directional shadow. On it, I.1's construction is drawn exactly
  over I.2's points (measured: within a fraction of a pixel), in I.1's colours, with its own player and text.
  Dragging on the sheet moves I.2 underneath.
- **Fallback:** no blur, or one column (under 900 px): the sheet is opaque and covers everything, with
  "Back to I.2, step 3". In both cases Escape, × and the browser's back button close it; focus returns to
  the chip, and the page underneath is inert while covered.
- **The statement hover on the sheet** works as on I.1's own page, with I.2's names.

## What this taught us

- **"Feels like a page over a page" is a visual problem, not a wording one.** More labels and breadcrumbs
  were the wrong answer; the right one was physical: something underneath, seen through something on top.
- **Describe only what is built.** I described a "seen through" effect that the page did not have; the
  user's eye caught it at once. Claims about how a page looks need a screenshot behind them.
- **Paper and geometry have to agree.** The page underneath can't be shrunk or offset for depth, because
  the sheet's drawing must sit on its points. Depth comes from the paper (blur, tint, edge), and each deeper
  sheet would add its own blur.
- **Two drawings are simpler than one that fades.** One figure for the page, one for the sheet, aligned by
  layout offsets (not screen positions, which the slide-in animation shifts), replaced special cases in a
  single figure.
- **A reused proposition must behave like itself.** Anything that works on I.1's own page (statement hover,
  stops, pointing at names) has to work on the sheet; the first version missed the statement hover.

## Still rough

- **Not tested on a real narrow screen or touch device**; the opaque fallback was checked by forcing it.
- **The strength of the see-through** (tint and blur) is a judgement call; one setting each.
- **One level only**; references inside the sheet are not opened yet (postulate cards, and I.3 for a chain).
- **No automated tests for page behaviour**, which now includes the sheet, its history entry and focus.

---

# Learnings from reference slips and framing

Two items from the plan, done in the order the user chose (about 2,950 lines, 50 tests).

## What changed

- **Reference slips.** The chips Post. 1–3, Def. 15, C.N. 1, C.N. 3 and Unstated open a slip under the step:
  Euclid's words (Heath's translation), then a plain gloss. The step becomes current and the figure shows
  what it speaks of; for C.N. 1 that includes "the same thing" (*AB* in I.1, *BG* in I.2). The same works
  on a sheet; Escape puts away the slip before the sheet. A test checks that every cited reason has an entry.
- **Postulates say what they grant.** The gloss now gives the practical meaning: "You can always draw a
  straight line from one point to another", and so on for Postulates 2 and 3.
- **Framing after a drag, never during one.** The view stays put while a point moves; 0.7 s after the drag
  it moves once (0.42 s) if the construction no longer fits, back to the author's framing whenever possible,
  never zoomed in past it, and not at all after small drags. Page and sheet share the camera. Reset restores
  the points and the framing.

## What this taught us

- **A postulate quoted alone reads like nothing.** "To draw a straight line from any point to any point"
  only makes sense under Euclid's heading ("let it be postulated…"). What the reader needs is what it grants
  in practice: you can always do this. Euclid's words stay, but the gloss carries the meaning.
- **The user's rule for framing was the decisive one.** Zooming while dragging (what I had loosely in mind)
  moves the point away from the finger and mixes what the geometry did with what the camera did. Keeping
  the frame still during the gesture and moving it once afterwards keeps cause and effect readable. The
  details around it (delay, hysteresis, only when needed, only what is drawn) are refinements.
- **Draw through a camera, don't zoom the drawing.** Scaling the SVG would have shrunk strokes, points and
  labels; transforming positions before drawing keeps every size constant and kept the change local to the
  figure. The framing rule is a pure function, so it could be tested without a browser.
- **Highlighting can say more than the sentence.** For C.N. 1 the sentence never names *AB*, yet the
  argument is about it; showing it explains the step better than words.

## Still rough

- **Opening a sheet doesn't reframe**, so I.1's circles can overflow when the page is zoomed out, until a
  drag on the sheet.
- **The dot grid doesn't zoom** (it reads as paper, not as coordinates).
- Still untested on touch devices; no automated tests for page behaviour; one level of sheets; I.3 next to
  test reuse of "placed equal" and a chain of sheets.

## Note on letter placement (requirement)

Letters must never cross a line or circle, in any position the reader can drag to, not only in crowded
figures. The gap rule (letters between the curves through their point) plus the paper outline is accepted
for now; but dragging *C* in I.2 can still put its letter on *δ*, which passes near *C* without going
through it. A placement that also avoids nearby curves (and other letters) is a requirement for the
figure in general, to do before figures get busier, not an optimisation for crowded ones.

# Learnings from the small text round

Two changes to the written proof, both making the text itself a way into the figure.

## What changed

- **The continuity footnote is gone.** "\* Euclid takes this for granted; it rests on continuity." said
  less than the slip under the *Unstated* chip, and in a second place. The chip now reads "Unstated",
  with no asterisk; the slip is the one place that explains the gap.
- **Equals signs point at their pair.** Hovering the "=" in "*DL* = *DG*" lights both sides (with their
  tick marks) and marks both names in the text: the sign shows the claim, the names show the objects.
  It works in the claims, in the reasons ("since *DL* = *DG* and *DA* = *DB*", found by a sign between two
  names), in C.N. 1's step, and on a sheet with the reusing proof's names. A tap shows the pair on touch;
  a screen reader reads "*DL* equals *DG*".

## What this taught us

- **Pairwise, not the whole chain.** Lighting everything already known to be equal (*AL*, *BG*, *BC*) was
  considered and set aside: it would bring back the crowding the statement hover had. One sign, one pair.
- **An explanation belongs in one place.** Once the slips existed, the footnote was a second, weaker copy.
- **A run can carry meaning without being a name.** The sign stays plain text in the model (`{ text, eq }`),
  so everything that reads text still works; only the page and the renaming of reused proofs look at `eq`.
- **"Pointed at" is a set, not one object.** Generalising it to a list was all the highlighting needed.

## Still rough

- The conclusion ("*AL* is placed equal to *BC*") has no sign to point at; its button lights it instead.
- No way back from the figure: hovering a tick mark doesn't find its claim (small targets; set aside).

# Learnings from the page round: the statement first, Byrne's page, one line of instructions

Three changes to how the page reads and is used, each from the reader's point of view rather
than the proof's.

## What changed

- **The statement is the first stop.** The page opens on it, before step 1, with only the givens
  drawn: the question before the answer, as in Euclid. Clicking it comes back to it; a sheet opens
  on its own statement too.
- **The player bar is gone.** Its pips, arrows and step count repeated the written proof, which is
  now the only way to navigate: click a step, or press ← →. Reset moved into the figure's corner,
  shown once a point has moved; on narrow screens, where the text is out of sight below the figure,
  a small ‹ › pair sits in the figure. Play was dropped.
- **The arrow keys keep the focus with the highlight.** When a stop has the keyboard focus, the
  arrows step from it and the focus moves along. This also fixed a bug: a focused step held its
  preview in the figure while the text moved on.
- **The figure is drawn on the page, as in Byrne.** No card, frame or dot grid: one warm paper,
  Byrne's flat red, yellow and blue, black ink, slightly heavier lines. The proof is in Caslon,
  with red step numbers and a large red initial opening the statement.
- **How to use the page is said once, in one place.** One italic line under the figure: drag the
  points, step with the arrows. Each sentence fades once the reader has done it, and stays gone on
  later visits; the draggable points pulse twice on a first visit. The sheet says only what is new
  there: both figures follow.

## What this taught us

- **Two ways to do the same thing is one too many.** The player and the clickable proof competed;
  removing the player made the proof itself the interface, which is the point of the app.
- **The dot grid said the wrong thing.** It read as coordinates; Euclid has none. The plainest
  surface was also the most faithful one.
- **Spend boldness in one place.** The red initial carries the page's character; everything else
  stayed quiet (and the instruction line lost its pill for the same reason).
- **Instructions are for learning, then in the way.** Saying them where the action is, and removing
  them once done, keeps the page quiet for a returning reader. An affordance (the pulse) says more
  than a sentence.
- **Keyboard support needs to be visible and coherent.** Unseen keys don't exist for most readers;
  a focus ring left behind by the highlight is worse than no keys at all.

## Still rough

- The 900 px switch and real phones are still untested (the window wouldn't shrink).
- Once learned, the instructions are gone for good: there is no way to see them again.
- On the sheet, the page's own caption shows faintly through it, under the sheet's.
- No paper grain yet (to try on screen); letters in the figure still cross nearby curves at times.

# Learnings from the language round: the proof described once, worded by a style

A critical look at the language of `proofs/I.1.ts` and `I.2.ts` found three vocabularies mixed
(Euclid's, maths, code), meaning kept in unchecked strings, and names that said the wrong thing.
The answer was to separate the mathematics from its wording, in three steps.

## What changed

- **The model.** One kind of meeting point, whose candidates are filtered by choices from a table
  (`leftOf`, `beyond`, `otherThan`; any other through `.where(...)`); the builder checks on the
  author's figure that exactly one point is left. `.above("AB")` became `.leftOf("AB")`, what it
  always did. Names work in either order (*CA* = *AC*, *DF* = *FD*), the text keeps the author's.
  `because:` strings are gone: each claim's grounds are found and checked from its reason (radii of
  one circle, both equal to the same thing, equals taken from equals), including what a reused
  proposition concludes.
- **The API, in modern terms.** Typed reasons, `by(Post[3])`, `by(CN[1])`, `by(I1)`,
  `assumed("continuity")`; `.layout({...})` before `.given(...)`; fluent conclusions,
  `.concludes(segment("A", "L").from("A").equals("BC"))`; a reused triangle no longer repeats what
  it stands on; titles as instructions.
- **Wordings.** `src/wordings.ts` turns steps, statements and conclusions into sentences. Euclid's
  is Heath's English, as before (I.2's statement has its "(as an extremity)" back); the modern one
  says the same in today's terms. Statements left the proof files. `?wording=modern` for now.

## What this taught us

- **Describe the mathematics once; word it many ways.** Once the proof files held no English, a
  second wording was a table of templates, and Byrne's signs can be a third.
- **English in the model was a bug waiting.** "Since DL = DG and DA = DB" was never checked;
  found and checked grounds turned it into something the builder refuses when wrong, and made the
  "=" hover come from the model instead of a regular expression.
- **No repeated information.** Every repeat (`.on("AB")` beside the triangle's vertices, `.as("DF")`
  beside `.to("F")`, "A is the centre of α" beside the circle) is a place to disagree; inferring
  it is both shorter and safer.
- **A disambiguator is a filter.** Treating choices as entries of one table leaves room for
  the ones Book I will need, each with one rule: keep choosing the same point while dragging.
- **Check at the line that is wrong.** Putting `.layout` first, against the sketch, keeps each
  error at the step that causes it; positions are layout, but the checks need them early.
- **Names should say what the code does, not what one drawing shows** (`above` was "left of").

## The switch on the page

A quiet "Euclid | Modern" switch sits above the statement, the active one underlined in red.
Switching rewrites the proof in place: the reader stays on the same step, with the points where
they left them. The choice is kept in the address (`?wording=modern`, so a link opens as it was
read) and for the next visit; the address wins.

- **The same proof, not another page.** Because every wording describes the same model, steps line
  up one to one: keeping the step and the points was all it took to make switching feel like
  turning a lens, not changing pages.
- **Where a control lives says what it changes.** It sits with the proof text, not in the top bar,
  because it changes the words, not the proposition.

## Still rough

- Reason chips read "Post. 3" in the modern wording too.
- Switching after dragging points far keeps the author's framing until the next drag; while a sheet
  is open the switch can't be reached.
- No Byrne wording yet; Euclid's statements exist only for I.1 and I.2 (others fall back to one
  in his manner).
- Two lines meeting isn't supported; only an equilateral triangle can be reused.

# Learnings from the registry round: reuse by calling, not copying

Reusing I.1 in I.2 used to copy I.1's construction into I.2 under new names (its circles as
`I.1/α`, its meeting point re-made as *D*). Now every proof sits in a registry, with its
capabilities worked out from its model (what it takes, what it gives back, the facts it
establishes), and its recipe callable. `by(I1)` is matched against
those capabilities and becomes one call: I.1's *A* and *B* bound to I.2's, and the point it gives
back named *D*. Each time the figure is computed, I.2 runs I.1 on the current *A* and *B*.

## What this taught us

- **A proof is a function.** `evaluate(proof, positions)` already was one; reuse only had to
  call it. Copying made each reused proof exist twice, checked twice, and able to drift.
- **Ask a proof what it offers; don't read its insides.** Matching against declared capabilities
  (takes, gives, facts) instead of digging through its objects gives one place to change and
  error messages that can quote it.
- **What a call builds inside keeps its own names.** Prefixed by the call (`I.1/α`), it stays out of
  the caller's model yet can still be drawn faintly or opened on a sheet.
- **Keep the surface still while the core changes.** The page, the sheet and the text were the
  safety net: tests that pinned the text and the renaming caught what a refactor could break.

## Still rough

- Proofs are registered the first time they are called, not all up front.
- Matching knows only "given a segment, an equilateral triangle on it". I.3, calling I.2, is the
  test of a general match.
- **Solve problems when they show up, not before.** An "orientation" capability was added for a
  mismatch no proof has hit yet, and taken out again.

# Learnings from I.3: a call inside a call

I.3 cuts off from the greater of two lines a line equal to the less. It calls I.2 to place *AD*
equal to *CF* at *A*, and I.2 calls I.1 in turn. Nothing is copied at any level: the figure runs
I.2 on *A*, *C*, *F*, which runs I.1 inside it.

## What changed

- **Matching I.2's kind of conclusion.** The request is written as I.2 concludes it,
  `segment("A", "D").from("A").equals("CF")`; *A* is the point it takes, *CF* its line in the order
  written, *D* the end it gives back.
- **A third conclusion, "cut off":** `segment("A", "E").on("AB").equals("CF")`, in both wordings.
- **A call's insides are drawn when opened:** its points, lines and triangle, not only its circles.
- **Names inside a call don't clash.** I.2's *D*, *E*, *F* would collide with I.3's own; they become
  *H*, *K*, *L* (Euclid's alphabet, no *I* or *J*), in the figure and in the sheet's text alike.
  They are chosen once the proof is complete, since I.3 names *E* only after the call.

## What this taught us

- **Calling composes; copying wouldn't have.** Nesting needed no new idea: a call's scene holds its
  own calls' scenes under longer prefixes ("I.2/I.1/α").
- **Ids and names are two things.** The scene needs unique ids ("I.2/D"); the reader needs letters.
  Keeping both, side by side, let each be right without bending the other.
- **The next real case drives the general case.** Generalising the match for I.2, because I.3
  needed it, was small; designing it for every future proposition up front would not have been.
- **Check the figure, not just the numbers.** The tests passed with a layout where *G* sat on *F*;
  only looking at the sheet showed it. A small search over layouts found one that keeps points apart.

## Still rough

- "*AB* the greater" is assumed, not enforced: drag *CF* longer and *E* falls beyond *B*.
- The second given line is *CF*, where Heath writes just *C*: lines are named by two points.
- Sheets open one level: on the I.2 sheet in I.3, the I.1 chip cannot be opened.

# Learnings from the contents page

Three propositions fitted a row of pills; forty-eight won't. Book I now opens as a contents page
from the header, and the page remembers which propositions the reader has finished.

## What changed

- **Readers before features.** We named who comes to the page: high-school students, adult
  learners, teachers, players, admirers of Byrne, people arriving by a link, perhaps sceptics. The
  values are learning, play, beauty and curiosity.
- **Progress is kept:** a proposition counts as finished when its last step is reached. Stored in
  the browser, and the reader can clear it.
- **The contents page:** Book I as a grid of small figures, by section. Finished ones are in
  colour, the others in ink until pointed at, and the ones not yet built are empty plates with
  their titles. The current one wears the red disc.
- **A called proposition is one step on the page.** At I.3's step 2, I.2's circle δ spread across
  the whole figure. Now the page shows only what a call gives (*AD*); how it is done is on its sheet.
- **Hints come back.** "Drag the points" and "press ← →" used to go forever once done. Now they fade
  when done and return on the next proposition.

## What this taught us

- **A teenager is not an adult learner.** For young readers, looking nice and being playful
  matters as much as being clear. Coloured thumbnails that fill in as you go serve both.
- **Don't claim how often people do things without data.** Guessing "carry on" versus "jump to" was
  unfounded. Starting from who the readers are was the better ground.
- **A rule that holds at every level beats a judgement of size.** Showing a call's insides faintly
  looked fine for I.1 inside I.2, and swamped I.3. "One call, one step" needs no tuning.
- **Learning to use a page is not learned once.** Readers come back after a while, and arrive at a
  new proposition with a new figure. A reminder each time costs one line.

## Still rough

- Nothing yet says which later propositions use this one. ("Next" now stands under every proof,
  always: a reader expects the way on at the foot of a page, finished or not.)
- Progress lives in one browser only.

# Learnings from I.9 and I.10: angles, and choices left open

I.9 bisects an angle; I.10 bisects a line by calling it. Both read almost word for word as Heath
writes them. They brought the first angles, the first point taken "at random", and the first
claims proved by comparing two triangles.

## What changed

- **Angles**, named as Euclid names them (`angle("B", "A", "C")`): given, claimed equal, bisected.
  They are drawn as Byrne's coloured wedges: equal angles share a colour, and a whole angle shows
  as a band around its halves.
- **A point taken at random on a line**, `point("D").on("AB")` with `atRandom()`. The reader can
  slide it along the line: Euclid's "at random" becomes something to try.
- **Two lines meeting**, for I.10's *D*, where the bisector meets *AB*.
- **Claims from two triangles**, by I.4 (two sides and the angle between) and I.8 (three sides).
  The builder finds the triangles and checks every side; a side they share is "common". I.4 and
  I.8 aren't built yet: their chips show what they state.
- **An angle has many names.** *DAF* is *BAF* when *D* lies on *AB*. Equal angles are recognised
  under either name, as Euclid's reader does.
- **A choice a proposition leaves open.** I.1's *C* is "a point where the circles cut one another",
  above or below *AB*. Its capabilities now say that the side is open, and a caller may choose:
  I.9 builds its triangle on *DE* `.awayFrom("A")`.

## What this taught us

- **A reused proposition shows its open choices.** In I.10 the angle at *C* is 60°, and I.1's
  usual side put I.9's *F* exactly on *C*: the bisector vanished. The first fix mirrored the call's
  whole construction after the fact. It worked, but it was a patch: it corrected a result
  instead of saying what Euclid says. The real fix was to make the open choice explicit.
- **Callers see only capabilities.** The second version still opened I.1's model to decide that
  the side could be chosen. A proposition now says what it leaves open, and nothing else can be
  changed from outside. This is the registry's rule, kept.
- **Match what Euclid would do, and the degenerate cases go away.** "Cut off *AE* equal to *AD*"
  where *AD* starts at *A* would have I.2 stand on a line of no length. Passing the less line the
  other way round gives I.2 a real line, as a geometer would.
- **The next propositions drove the language.** Angles, points taken at random, lines meeting and
  comparing triangles all came from two short proofs, and each is used at once.

## Still rough

- That I.10's bisector meets *AB* is taken for granted, as Euclid does. It could carry an
  "Unstated" chip, like the meeting circles.
- I.4 and I.8 are cited before they are proved; the contents jump from I.3 to I.9.
- A point slid near the end of its line stops a little short of it.

# Learnings from I.4 and stated hypotheses: the first theorem

I.4 is the first theorem: nothing is built, two triangles are compared. Euclid proves it by
moving one onto the other. Then a reader found that I.3 could be dragged out of its own
hypothesis.

## What changed

- **Givens held by conditions.** `given([triangle("A","B","C"), triangle("D","E","F")], eq("AB","DE"),
  eq("AC","DF"), eq("BAC","EDF"))`: *E* lies at distance *AB* from *D* and turns about it; *F* is
  placed by the other two conditions. The reader drags only what the conditions leave free.
- **Superposition and coincidence.** `superpose` moves *ABC* onto *DEF*, and each `coincide` is
  checked in Heath's order, each with its reason: *B* on *E* because *AB = DE*, and so on. C.N. 4
  turns what coincides into equalities. In the figure a dashed copy of *ABC* glides onto *DEF*.
- **Theorems read as theorems:** "Theorem" in the eyebrow, Q.E.D. at the end.
- **Equal lines share a colour** even when no circle colours them, in the order the proof states
  them: red, blue, then yellow for what is proved.
- **Hypotheses are stated.** `greater("AB", "CF")` in I.3's givens is checked on the starting figure
  and while dragging. A proposition passes its hypotheses on to whoever calls it, in the caller's
  letters: I.9 needs *AC* greater than *AD*. When one breaks, the figure stops before the step
  that needs it and says why.
- **A cited proposition opens.** I.10's I.4 slip now links to the proof.

## What this taught us

- **A starting figure can hide a hypothesis.** "AB the greater" held in I.3 only because the
  author drew it so. Dragging exposed it. Stating it fixed the page, and the proof file now
  says what Euclid says.
- **What a proposition needs travels with its capabilities,** like what it gives and what it
  leaves open. A caller inherits it in its own names, and it surfaces where the reader is: I.9's
  note blames I.3, used there.
- **Angle and triangle names clash.** *ABC* is both; angles are now kept as "∠ABC" inside the
  model, and proof files still write `eq("ABC", "DEF")`.
- **Euclid's unstated steps deserve chips.** Moving a figure, and "two straight lines cannot
  enclose a space", are assumed. Marking them "Unstated" is honest and invites curiosity.
- **A generated layout needs stated hypotheses first.** Optimising the figure (no misleading
  coincidences, robust choices, Byrne's look) only works once every hypothesis is a constraint
  the optimiser can respect. This round made that possible for I.3 and I.9.

## Still rough

- The coincidence steps carry a "Given" chip, because the equality they rest on is given.
- *DEF* is always oriented like *ABC*; a mirror image would need the triangle turned over.
- I.4 is cited by I.10 for its statement, not drawn over it as a sheet.
- The layout is still written by hand; the optimiser is the next candidate.

# Learnings from the layout optimiser, parked, and a name: Colourproof

This round tried to generate each figure instead of writing its layout by hand, then put that
work aside. It also gave the app its name and icon.

## What changed

- **A layout optimiser** (`src/layout.ts`) scores a figure on three levels, far apart in weight:
  hard (every object exists, every hypothesis holds), misleading (lengths almost equal, angles
  almost special, three points almost in line, a point almost on a line or circle, near
  tangencies, glancing crossings), and aesthetics (sharp angles, crowded points, stubs, lengths
  of different orders, a given figure small or off-centre, the frame unfilled). It searches only
  the free objects, at frame scale, seeded by the proof id so the result is the same every time.
  Relations true by construction are exact and cost nothing.
- **Opt-in preview:** `?auto` in the URL uses the optimised layout. The hand layouts stay the
  default. The optimiser is parked; see below.
- **The app is Colourproof.** Byrne's red, blue and yellow with black are Mondrian's colours too.
  The icon is a circle cut into coloured blocks, in the header and as the favicon.

## What this taught us

- **The eye is looser than any tolerance.** Each fix exposed the next false hint: *A*, *B*, *C*
  looked in line at the statement, where nothing joins them yet; once that was caught, the search
  put *A* almost on *BC*; then *AB* at 124 looked equal to *BC* at 106. Near-alignment had to
  cover every triple of points, joined or not, and up to 30° from straight; "almost equal" had to
  reach about 28%.
- **Terms compete.** Widening one tolerance pushes the cost elsewhere: I.9's score doubled when
  equal-looking lengths widened, because *AB*, *AC* and *AF* cannot all be kept apart.
- **Tuning by complaint does not converge fast.** Every round needed a person looking at the
  figure. Hand layouts, checked by the same scorer, may be the better use of it.
- **Scale matters for a scorer.** Produced lines overshoot by a fixed length, so searching in unit
  coordinates made the overshoot dominate; the search runs at frame scale.
- **Fit the frame to the proof's own objects,** not to whole circles of the proofs it calls, or
  the given figure shrinks to a speck.
- **A name in the reader's words.** Byrne's colours carry the page; "Colourproof" says so, with a
  printer's double meaning, and keeps "proof" without sounding like school.

## Still rough

- The optimiser is parked: it is slow for live use (up to half a second a proof), I.9 still
  scores high, and I.10 is fixed up to similarity so it has nothing to choose.
- `.layout()` is still required in every proof file.
- The scorer could check hand layouts in tests, but does not yet.
