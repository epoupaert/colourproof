# Plan — Euclid I.1 proof of concept

Goal: support **Euclid I.1 only**. One proof script, written in a fluent API, generates
**(1) a figure you can touch** (drag A and B, everything follows) and **(2) the written proof**,
linked step by step. Anything not needed for I.1 is left out; the next steps will come from what this teaches us.

Visual target: the design mock-up "Proof screen — Euclid I.1"
(https://claude.ai/artifact/JB4KwheJPBxR9R5F8WDxbV).

---

## 1. Scope

| # | Capability | Done when |
|---|---|---|
| 1 | I.1 written as a fluent script | `proofs/I.1.ts` reads like §3 and type-checks |
| 2 | Figure generated from the script | AB, circles α and β, point C, CA, CB, triangle fill |
| 3 | Touch | A and B draggable with mouse, pen or finger; everything recomputes live |
| 4 | Written proof generated from the script | The 8 steps in English, each with its justification |
| 5 | Linking + step-through | Hover/tap a step highlights its elements; prev / next / play |
| 6 | Looks good | Close to the mock-up; usable on a tablet |

Out: proof checking, other propositions, editor, saving, translation, custom wording overrides, style options.

## 2. Technical choices

- **TypeScript + Vite**, plain DOM + **SVG**, no UI framework.
- **Pointer Events** with `setPointerCapture` and `touch-action: none`: one path for mouse, pen and touch.
- **Vitest** for the geometry and the generated text.

## 3. The API — only what I.1 uses

```ts
export default proof("I.1", "On a given finite straight line, to construct an equilateral triangle.")
  .given(segment("A", "B"), { A: [300, 380], B: [500, 380] })
  .construct(circle("A").through("B").as("α"),        by("Post. 3"))
  .construct(circle("B").through("A").as("β"),        by("Post. 3"))
  .let(point("C").on("α").on("β").above("AB"),        unstated("continuity"))
  .construct([segment("C", "A"), segment("C", "B")], by("Post. 1"))
  .claim(eq("CA", "AB"), by("Def. 15"), { because: "A is the centre of α" })
  .claim(eq("CB", "AB"), by("Def. 15"), { because: "B is the centre of β" })
  .claim(eq("CA", "CB"), by("C.N. 1"))
  .qef(equilateral("A", "B", "C"))
```

Needed building blocks, nothing more:
- **Objects**: free point, segment, circle (centre + point on it), circle–circle intersection point,
  triangle (for the fill).
- **Steps**: `given`, `construct`, `let`, `claim` (`eq` only), `qef` (`equilateral` only).
- **Justifications**: `by(ref)`, `unstated(reason)`.
- `.above("AB")` picks the intersection on the left of A→B, so C does not flip while dragging.
- Text comes from one English template per step kind. Colours are fixed (Byrne palette).

## 4. Structure

```
src/
  geometry.ts   vectors, distance, circle∩circle, side test
  model.ts      objects, steps, evaluation of positions from the free points
  api.ts        fluent builder → model
  figure.ts     SVG rendering + dragging
  prose.ts      step → text with coloured element names
  app.ts        shared state (positions, step, hover), stepper, page wiring
  style.css
proofs/I.1.ts
index.html
```

## 5. Milestones

1. **Scaffold**: Vite + TS + Vitest, page layout and styles.
2. **Geometry + model + API**: `proofs/I.1.ts` builds a model; tests check the 8 steps and the position of C.
3. **Figure + touch**: SVG rendering, drag A and B, live AB = CA = CB readout.
4. **Written proof**: generated text with justifications; snapshot test.
5. **Linking + step-through + polish**: highlight, prev / next / play, draw-in animation, match the mock-up.

## 6. After the PoC

Write down what worked and what didn't in the API and the rendering, then plan the next proposition from that.
