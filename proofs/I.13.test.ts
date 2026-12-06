import { describe, expect, it } from "vitest";
import { angle, by, CN, eq, greater, point, proof, rightAngles, segment, sum, twoRightAngles } from "../src/api";
import { type Vec } from "../src/geometry";
import { evaluate, holds } from "../src/model";
import { eyebrow, plain, prose } from "../src/prose";
import { register } from "../src/registry";
import { modern } from "../src/wordings";
import I11 from "./I.11";
import I13 from "./I.13";

const at = (scene: ReturnType<typeof evaluate>, id: string) => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`no point ${id}`);
  return s.p;
};
const angleAt = (v: Vec, p: Vec, q: Vec) => {
  const a = Math.atan2(p.y - v.y, p.x - v.x) - Math.atan2(q.y - v.y, q.x - v.x);
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
};
const side = (a: Vec, b: Vec, p: Vec) => Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));

/** I.13 up to BE drawn, and shown at right angles. */
const drawn = () =>
  proof("t", { title: "test" })
    .layout({ C: [110, 400], D: [690, 400], B: [440, 400], A: [300, 170] })
    .given([segment("C", "D"), point("B").on("CD"), segment("A", "B"), angle("C", "B", "A"), angle("A", "B", "D")], greater("ABD", "CBA"))
    .construct(segment("B", "E").perpendicularTo("CD").toward("A"), by(I11))
    .claim(rightAngles("CBE", "EBD"), by(I11));

describe("I.13", () => {
  it("takes B on CD, and the case where ABD is the greater", () => {
    expect(I13.objects.find((o) => o.id === "B")).toMatchObject({ kind: "along", line: "CD", introducedAt: 0 });
    const given = I13.steps[0];
    expect(given.kind === "given" && given.hypotheses).toEqual([{ kind: "greater", greater: "∠ABD", less: "∠CBA" }]);
    // Dragged past the perpendicular, the case no longer holds.
    expect(holds({ kind: "greater", greater: "∠ABD", less: "∠CBA" }, evaluate(I13, { A: { x: 600, y: 170 } }))).toBe(false);
  });

  it("raises BE at right angles on A's side of CD, wherever A is", () => {
    for (const A of [{ x: 300, y: 170 }, { x: 300, y: 600 }]) {
      const s = evaluate(I13, { A });
      const [B, C, D, E] = ["B", "C", "D", "E"].map((p) => at(s, p));
      expect(angleAt(B, C, E)).toBeCloseTo(Math.PI / 2);
      expect(side(C, D, E)).toBe(side(C, D, A));
    }
  });

  it("requires its case, and passes on what I.11 needs of I.3, inside the call", () => {
    expect(register(I13).capabilities.requires).toEqual([
      { kind: "greater", greater: "∠ABD", less: "∠CBA" },
      { kind: "greater", greater: "BD", less: "I.11/CD" },
    ]);
  });

  it("adds equals to equals only where the figure makes the whole of the parts", () => {
    expect(() => drawn().claim(eq(sum("CBE", "EBD"), sum("CBA", "ABE", "EBD")), by(CN[2]))).not.toThrow();
    expect(() => drawn().claim(eq(sum("CBA", "EBD"), sum("CBE", "ABE", "EBD")), by(CN[2]))).toThrow(/nor is one made of the others/);
    expect(() => drawn().claim(eq(sum("CBE", "EBD"), sum("CBA", "ABE")), by(CN[2]))).toThrow(/same angles are not added/);
  });

  it("calls angles right by I.11 only if I.11 drew them", () => {
    const start = () =>
      proof("t", { title: "test" })
        .layout({ C: [110, 400], D: [690, 400], B: [440, 400], A: [300, 170] })
        .given([segment("C", "D"), point("B").on("CD"), segment("A", "B")]);
    expect(() => start().claim(rightAngles("CBA", "ABD"), by(I11))).toThrow(/nothing is drawn by I.11 yet/);
    const raised = start().construct(segment("B", "E").perpendicularTo("CD").toward("A"), by(I11));
    expect(() => raised.claim(rightAngles("CBA", "ABD"), by(I11))).toThrow(/not the angles I.11 makes right/);
  });

  it("concludes the two angles equal to two right angles, a theorem", () => {
    expect(I13.conclusion).toEqual({ kind: "angleSum", angles: ["∠CBA", "∠ABD"], standing: "AB", on: "CD" });
    expect(register(I13).capabilities.facts).toEqual([{ kind: "eq", left: "∠CBA+∠ABD", right: "⊾+⊾" }]);
    expect(eyebrow(I13)).toBe("Book I · Proposition 13 · Theorem");
    expect(() => drawn().concludes(eq(sum("CBA", "ABD"), twoRightAngles))).toThrow(/not shown equal to two right angles/);
  });

  it("reads as Heath writes it, and in modern words", () => {
    const p = prose(I13);
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let any straight line AB set up on the straight line CD make the angles CBA, ABD.",
      "Let BE be drawn from the point B at right angles to CD.",
      "Therefore the angles CBE, EBD are two right angles.",
      "Since the angle CBE = the angles CBA, ABE, let the angle EBD be added to each; therefore the angles CBE, EBD = the angles CBA, ABE, EBD.",
      "Since the angle DBA = the angles DBE, EBA, let the angle ABC be added to each; therefore the angles DBA, ABC = the angles DBE, EBA, ABC.",
      "Things equal to the same thing are equal to one another, so the angles CBE, EBD = the angles DBA, ABC.",
      "Things equal to the same thing are equal to one another, so the angles DBA, ABC = two right angles.",
    ]);
    expect(p.steps.map((s) => s.chip.label)).toEqual(["Given", "I.11", "I.11", "C.N. 2", "C.N. 2", "C.N. 1", "C.N. 1"]);
    expect(plain(p.conclusion)).toBe("Therefore the angles CBA, ABD are equal to two right angles.");
    const now = prose(I13, modern);
    expect(plain(now.steps[0].runs)).toBe("Let AB stand on the line CD at B, making ∠CBA and ∠ABD.");
    expect(plain(now.steps[1].runs)).toBe("Draw BE perpendicular to CD at B.");
    expect(plain(now.steps[3].runs)).toBe("∠CBE is made of ∠CBA and ∠ABE; adding ∠EBD to both, ∠CBE + ∠EBD = ∠CBA + ∠ABE + ∠EBD.");
    expect(plain(now.steps[6].runs)).toBe("Since ∠DBA + ∠ABC = ∠CBE + ∠EBD and ∠CBE + ∠EBD = 180°, ∠DBA + ∠ABC = 180°.");
    expect(plain(now.conclusion)).toBe("Hence ∠CBA + ∠ABD = 180°.");
  });
});
