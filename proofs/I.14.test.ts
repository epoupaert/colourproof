import { describe, expect, it } from "vitest";
import { by, CN, eq, extend, not, Post, Prop, proof, segment, straight, sum, twoRightAngles } from "../src/api";
import { cross, type Vec } from "../src/geometry";
import { casesOf, evaluate, supposedAt } from "../src/model";
import { eyebrow, plain, prose } from "../src/prose";
import { modern } from "../src/wordings";
import I14 from "./I.14";

const at = (scene: ReturnType<typeof evaluate>, id: string) => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`no point ${id}`);
  return s.p;
};
const inLine = (a: Vec, b: Vec, c: Vec) => Math.abs(cross(a, b, c)) < 1e-6;

const given = (D: [number, number] = [680, 450]) =>
  proof("t", { title: "test" })
    .layout({ A: [330, 120], B: [400, 380], C: [110, 380], D, E: [700, 380] })
    .given([segment("A", "B"), segment("B", "C"), segment("B", "D")], eq(sum("ABC", "ABD"), twoRightAngles));

/** I.14 up to ABE = ABD, inside the case. */
const shown = () =>
  given()
    .suppose(not(straight("C", "B", "D")))
    .construct(extend("C", "B").to("E"), by(Post[2]))
    .claim(eq(sum("ABC", "ABE"), twoRightAngles), by(Prop[13]))
    .claim(eq(sum("CBA", "ABE"), sum("CBA", "ABD")), by(CN[1]))
    .claim(eq("ABE", "ABD"), by(CN[3]));

describe("I.14", () => {
  it("holds D in a straight line with CB, as far from B as drawn, wherever C and A are", () => {
    for (const free of [{}, { C: { x: 200, y: 200 }, A: { x: 500, y: 100 } }] as Record<string, Vec>[]) {
      const s = evaluate(I14, free);
      const [B, C, D] = ["B", "C", "D"].map((p) => at(s, p));
      expect(inLine(C, B, D)).toBe(true);
      expect((D.x - B.x) * (C.x - B.x) + (D.y - B.y) * (C.y - B.y)).toBeLessThan(0);
    }
  });

  it("draws D off the line while the case lasts, from the supposition to the absurdity", () => {
    expect(casesOf(I14)).toMatchObject([{ from: 1, to: 6 }]);
    expect(supposedAt(I14, 0)).toBeUndefined();
    expect(supposedAt(I14, 7)).toBeUndefined();
    const s = evaluate(I14, {}, undefined, supposedAt(I14, 3));
    const [B, C, D, E] = ["B", "C", "D", "E"].map((p) => at(s, p));
    expect(inLine(C, B, D)).toBe(false);
    expect(inLine(C, B, E)).toBe(true);
  });

  it("needs D drawn off the line, to show the case", () => {
    expect(() => given([690, 380]).suppose(not(straight("C", "B", "D")))).toThrow(/put D off the line CB/);
  });

  it("ends a case only in a whole equal to its part", () => {
    expect(() => given().absurd(by(CN[5]))).toThrow(/no case is supposed/);
    const early = () => given().suppose(not(straight("C", "B", "D"))).construct(extend("C", "B").to("E"), by(Post[2]));
    expect(() => early().absurd(by(CN[5]))).toThrow(/nothing shown in this case makes a whole equal to its part/);
    expect(() => shown().absurd(by(CN[5]))).not.toThrow();
  });

  it("keeps nothing shown inside the case once it ends", () => {
    // CBA + ABE = CBA + ABD stood only on the supposition: taking CBA away works inside the case, not after.
    expect(() => shown().claim(eq("ABD", "ABE"), by(CN[3]))).not.toThrow();
    expect(() => shown().absurd(by(CN[5])).claim(eq("ABD", "ABE"), by(CN[3]))).toThrow(/no equals taken from equals/);
  });

  it("concludes the line straight only once its denial is found absurd", () => {
    expect(() => shown().concludes(straight("C", "B", "D"))).toThrow(/by supposing it not and finding that absurd/);
    expect(I14.conclusion).toEqual({ kind: "straight", points: ["C", "B", "D"] });
    expect(eyebrow(I14)).toBe("Book I · Proposition 14 · Theorem");
  });

  it("reads as Heath writes it, and in modern words", () => {
    const p = prose(I14);
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "With any straight line AB, and at the point B on it, let the two straight lines BC, BD not lying on the same side make the adjacent angles ABC, ABD equal to two right angles.",
      "For, if possible, let BD not be in a straight line with BC.",
      "Produce CB in a straight line to E.",
      "Since the straight line AB stands on the straight line CBE, making the angles ABC, ABE, the angles ABC, ABE = two right angles.",
      "Things equal to the same thing are equal to one another, so the angles CBA, ABE = the angles CBA, ABD.",
      "Let the angle ABC be subtracted from each; therefore the remaining angle ABE = the remaining angle ABD.",
      "Thus the angle ABE, the less, is equal to the angle ABD, the greater: which is impossible.",
    ]);
    expect(p.steps.map((s) => s.chip.label)).toEqual(["Given", "Suppose", "Post. 2", "I.13", "C.N. 1", "C.N. 3", "C.N. 5"]);
    expect(plain(p.conclusion)).toBe("Therefore CB is in a straight line with BD.");
    expect(p.close).toBe("Q.E.D.");
    const now = prose(I14, modern);
    expect(plain(now.steps[0].runs)).toBe("Let BC and BD, on either side of AB, make ∠ABC + ∠ABD = 180°.");
    expect(plain(now.steps[1].runs)).toBe("Suppose BD does not continue CB in a straight line.");
    expect(plain(now.steps[6].runs)).toBe("But ∠ABE is only part of ∠ABD, so they cannot be equal: the supposition is impossible.");
    expect(plain(now.conclusion)).toBe("Hence CB and BD make one straight line.");
  });
});
