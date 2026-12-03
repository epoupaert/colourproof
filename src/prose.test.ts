import { describe, expect, it } from "vitest";
import I1 from "../proofs/I.1";
import { dragHint, eyebrow, plain, prose } from "./prose";

describe("written proof of I.1", () => {
  const p = prose(I1);

  it("generates the 8 steps in English", () => {
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let AB be the given finite straight line.",
      "With centre A and distance AB, describe the circle α.",
      "With centre B and distance BA, describe the circle β.",
      "Let C be a point where α and β cut one another.",
      "Join CA and CB.",
      "Since A is the centre of α, CA = AB.",
      "Since B is the centre of β, CB = AB.",
      "Things equal to the same thing are equal to one another, so CA = CB.",
    ]);
  });

  it("labels each step with its justification", () => {
    expect(p.steps.map((s) => s.chip.label)).toEqual([
      "Given", "Post. 3", "Post. 3", "Unstated*", "Post. 1", "Def. 15", "Def. 15", "C.N. 1",
    ]);
    expect(p.steps[3].chip.unstated).toBe(true);
    expect(p.footnotes).toEqual(["* Euclid takes this for granted; it rests on continuity."]);
  });

  it("ends with the conclusion", () => {
    expect(plain(p.conclusion)).toBe("Therefore the triangle ABC is equilateral.");
  });

  it("marks mentions of figure objects with their colour", () => {
    const refs = p.steps[5].runs.flatMap((r) => ("ref" in r ? [[r.ref, r.tone]] : []));
    expect(refs).toEqual([
      ["A", "ink"],
      ["α", "alpha"],
      ["CA", "alpha"],
      ["AB", "ink"],
    ]);
  });
});

describe("page text for I.1", () => {
  it("names the proposition and the points to drag", () => {
    expect(eyebrow(I1)).toBe("Book I · Proposition 1 · Problem");
    expect(dragHint(I1)).toBe("Drag A or B — the construction follows");
  });
});
