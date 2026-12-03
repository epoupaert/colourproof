# Plan — Euclid I.2

Goal: add **Euclid I.2** — *to place at a given point a straight line equal to a given straight line* — next to
I.1, with both reachable from the app. Only what I.2 needs is in scope; I.1 must keep working exactly as it does.

Why I.2 (see [LEARNINGS.md](LEARNINGS.md)): its three free points (A, B, C) make the figure **change shape**
when dragged, not just scale and rotate; and it **reuses I.1** as one step, the main open API question.

Design mock-ups (canvas "Geometry Proof App"):
- I.2 screen, with the new UI elements: https://claude.ai/artifact/JB4KwheJPBxR9R5F8WDxbV#artboard-I2
- I.1 screen, now with the proposition switcher: https://claude.ai/artifact/JB4KwheJPBxR9R5F8WDxbV#artboard-Main

---

## 1. The proof

1. Let *A* be the given point, and *BC* the given straight line. — Given
2. Join *AB*. — Post. 1
3. On *AB* construct the equilateral triangle *DAB*. — **I.1** (foldable: shows I.1's construction, renamed)
4. Produce *DA* and *DB* in straight lines to *E* and *F*. — Post. 2
5. With centre *B* and distance *BC*, describe the circle *γ*. — Post. 3
6. Let *G* be the point where *γ* meets *DF*. — Unstated\*
7. With centre *D* and distance *DG*, describe the circle *δ*. — Post. 3
8. Let *L* be the point where *δ* meets *DE*. — Unstated\*
9. Since *B* is the centre of *γ*, *BC* = *BG*. — Def. 15
10. Since *D* is the centre of *δ*, *DL* = *DG*. — Def. 15
11. Since *DL* = *DG* and *DA* = *DB*, *AL* = *BG*. — C.N. 3
12. Things equal to the same thing are equal to one another, so *AL* = *BC*. — C.N. 1

Therefore at the given point *A* the straight line *AL* is placed equal to *BC*. Q.E.F.

\* As in I.1, Euclid takes for granted that the circle and the line meet; the footnote says so.

One sentence per step, as in I.1. (The mock-up merges 5–6 and 7–8 into Euclid's "describe the circle,
meeting DF at G", giving 10 steps; the plan keeps them apart so each step stays one call and the
assumption about continuity stays visible.)

## 2. Scope

| # | Capability | Done when |
|---|---|---|
| 1 | Both propositions in the app | A switcher in the top bar opens I.1 or I.2; the URL (`#I.1`, `#I.2`) keeps the choice |
| 2 | I.2 written as a fluent script | `proofs/I.2.ts` type-checks and reads like §3 |
| 3 | The figure reshapes | Dragging A, B or C changes the figure continuously; *AL* = *BC* everywhere, A on either side of BC |
| 4 | I.1 reused as one step | Step 3 is one line with a chip linking to I.1; it unfolds into I.1's construction, renamed (C → D), and the figure shows I.1's two circles faintly while that step is in focus |
| 5 | Written proof generated | The 12 steps above, word for word, from templates |
| 6 | Figure can't be built | When A sits on B, a notice says why instead of a figure that silently disappears |
| 7 | I.1 unchanged | All existing I.1 tests pass; I.1 looks and behaves as before |

Out: other propositions, more general reuse (applying any proposition to anything), proof checking,
the label-placement and figure-rescaling issues from the learnings, renaming `.above()`.

## 3. The API — additions for I.2 only

```ts
export default proof("I.2", "To place at a given point a straight line equal to a given straight line.")
  .given([point("A"), segment("B", "C")], { A: [310, 370], B: [400, 370], C: [530, 290] })
  .construct(segment("A", "B"),                               by("Post. 1"))
  .apply(I1, { A: "A", B: "B", C: "D" })                      // "On AB construct the equilateral triangle DAB." — I.1
  .construct([extend("D", "A").to("E"), extend("D", "B").to("F")], by("Post. 2"))
  .construct(circle("B").through("C").as("γ"),              by("Post. 3"))
  .let(point("G").on("γ").on("DF").beyond("B"),               unstated("continuity"))
  .construct(circle("D").through("G").as("δ"),              by("Post. 3"))
  .let(point("L").on("δ").on("DE").beyond("A"),               unstated("continuity"))
  .claim(eq("BC", "BG"), by("Def. 15"), { because: "B is the centre of γ" })
  .claim(eq("DL", "DG"), by("Def. 15"), { because: "D is the centre of δ" })
  .claim(eq("AL", "BG"), by("C.N. 3"),  { because: "DL = DG and DA = DB" })
  .claim(eq("AL", "BC"), by("C.N. 1"))
  .qef(placedEqual("A", "AL", "BC"))
```

New building blocks, nothing more:
- **`given([...])`** takes several objects: here a free point and a segment (3 free points in all).
- **`extend(from, through).to(name)`** — a line produced beyond a point (Post. 2). Its end *E* is not a fixed
  point: the figure draws the line a little past the last point that lies on it (here *L*).
- **Circle ∩ line**, picked with **`.beyond(point)`**: the meeting point on the produced part, past that point.
  Because *B* is the centre of *γ* and *D* the centre of *δ*, there is always exactly one such point, so
  *G* and *L* move continuously and never jump.
- **`apply(I1, renaming)`** — reuse a proven construction as one step. It brings I.1's objects in under new
  names (*C* → *D*, so *CA*, *CB* → *DA*, *DB*). Objects that only serve inside I.1 (its two circles) become
  **helpers**: hidden unless the step is unfolded and in focus. The step keeps I.1's steps, renamed, for the
  unfolded text. The renaming must cover every given point of I.1 and name its result.
- **Claims about segments that were never drawn** (*BG*, *AL*, *DL*, *DG*): the claim creates them as
  overlays, shown from that step on.
- **`placedEqual(point, new, given)`** conclusion, for Q.E.F. with "placed equal".
- References: `by("I.1")` from `apply` becomes a chip that opens I.1.

## 4. Figure, text and UI

- **Colours** keep the I.1 rule (circles in palette order; a radius of exactly one circle takes its colour),
  plus one addition: a segment with no colour of its own takes the colour of a segment it is proven equal to.
  This gives *BC*, *BG* and *AL* the same blue — they are the equal lines — and leaves I.1 unchanged.
- **Produced lines** are thinner ink lines with small grey end labels (*E*, *F*).
- **Text**: new templates for "Join", "On … construct …" (apply), "Produce … to …", "…, meeting … at …",
  claims with several reasons; the conclusion template for `placedEqual`.
- **New UI** (from the mock-up): proposition switcher (I.1 · I.2) in the top bar; folded/unfolded reused
  step with a disclosure button and a link chip to I.1; dark notice over the figure when it can't be built;
  hint and eyebrow generated from the proof ("Drag A, B or C", "Book I · Proposition 2 · Problem").

## 5. Milestones

1. **Two propositions** — switcher + URL hash; header, hint and step count from the model; I.1 unchanged.
2. **Model + API** — multi-object `given`, `extend`, circle ∩ line with `.beyond`, overlay segments, `apply`
   with renaming and helpers, `placedEqual`; `proofs/I.2.ts`; tests: AL = BC for many positions (A on both
   sides of BC), G and L move continuously, I.1 tests untouched.
3. **Figure** — produced lines, helpers shown when unfolded, equal-colour rule, "can't be built" notice.
4. **Written proof** — new templates, folded/unfolded step 3; test the 12 sentences word for word.
5. **Polish** — match the mock-up, check both propositions in the browser (drag, hover, play, unfold, switch).

## 6. After I.2

Add what I.2 taught us to LEARNINGS.md, especially about `apply` (reusing a proposition).
