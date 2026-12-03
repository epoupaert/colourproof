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
