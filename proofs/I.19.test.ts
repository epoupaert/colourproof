import { describe, expect, it } from "vitest";
import { assumed, by, eq, greater, less, Prop, proof, triangle } from "../src/api";
import { dist } from "../src/geometry";
import { evaluate, holds } from "../src/model";
import { eyebrow, plain, prose } from "../src/prose";
import { modern } from "../src/wordings";
import I19 from "./I.19";

const at = (scene: ReturnType<typeof evaluate>, id: string) => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`no point ${id}`);
  return s.p;
};

const given = () =>
  proof("t", { title: "test" })
    .layout({ A: [270, 110], B: [130, 420], C: [640, 420] })
    .given(triangle("A", "B", "C"), greater("ABC", "BCA"));

describe("I.19", () => {
  it("takes the angle at B the greater, and has AC the greater side, wherever A is while it holds", () => {
    const h = I19.steps[0].kind === "given" ? I19.steps[0].hypotheses![0] : undefined;
    expect(h).toEqual({ kind: "greater", greater: "∠ABC", less: "∠BCA" });
    expect(holds(h!, evaluate(I19, { A: { x: 600, y: 110 } }))).toBe(false);
    for (const A of [{ x: 270, y: 110 }, { x: 330, y: 300 }]) {
      const s = evaluate(I19, { A });
      const [B, C] = ["B", "C"].map((p) => at(s, p));
      expect(dist(A, C)).toBeGreaterThan(dist(A, B));
    }
  });

  it("rules out only cases supposed, by what would follow from them", () => {
    expect(() => given().refute(eq("AC", "AB"), by(Prop[5]))).toThrow(/it is not supposed/);
    const supposed = () => given().suppose(eq("AC", "AB"), less("AC", "AB"));
    expect(() => supposed().refute(eq("AC", "AB"), by(Prop[18]))).toThrow(/I.18 says nothing of this case/);
    expect(() => supposed().refute(less("AC", "AB"), by(Prop[18]))).not.toThrow();
    // Nothing given of the angles at A and C: the case AB = BC cannot be ruled out.
    const other = () => given().suppose(eq("AB", "BC"));
    expect(() => other().refute(eq("AB", "BC"), by(Prop[5]))).toThrow(/nothing given or shown of BCA and BAC says otherwise/);
  });

  it("supposes cases of the same two things only", () => {
    expect(() => given().suppose(eq("AC", "AB"), less("AC", "BC"))).toThrow(/must compare the same two things/);
  });

  it("takes the case left only when both others are ruled out", () => {
    const one = () => given().suppose(eq("AC", "AB"), less("AC", "AB")).refute(eq("AC", "AB"), by(Prop[5]));
    expect(() => one().claim(greater("AC", "AB"), assumed("trichotomy"))).toThrow(/not yet shown neither equal to AB nor less/);
    expect(() => one().refute(less("AC", "AB"), by(Prop[18])).claim(greater("AC", "AB"), assumed("trichotomy"))).not.toThrow();
  });

  it("concludes AC the greater, a theorem", () => {
    expect(I19.conclusion).toEqual({ kind: "unequal", claim: { kind: "greater", greater: "CA", less: "AB" }, written: ["AC", "AB"] });
    expect(eyebrow(I19)).toBe("Book I · Proposition 19 · Theorem");
  });

  it("reads as Heath writes it, and in modern words", () => {
    const p = prose(I19);
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let ABC be a triangle having the angle ABC greater than the angle BCA.",
      "For, if not, AC is either equal to AB or less.",
      "Now AC is not equal to AB; for then the angle ABC would also have been equal to the angle ACB; but it is not.",
      "Neither is AC less than AB, for then the angle ABC would also have been less than the angle ACB; but it is not.",
      "Therefore AC is greater than AB.",
    ]);
    expect(p.steps.map((s) => s.chip.label)).toEqual(["Given", "Suppose", "I.5", "I.18", "Unstated"]);
    expect(plain(p.conclusion)).toBe("Therefore AC is greater than AB.");
    const now = prose(I19, modern);
    expect(now.steps.map((s) => plain(s.runs))).toEqual([
      "Let ABC be a triangle with ∠ABC > ∠BCA.",
      "Suppose not: then AC = AB or AC < AB.",
      "If AC = AB, then ∠ABC = ∠ACB, but ∠ABC > ∠BCA: so AC ≠ AB.",
      "If AC < AB, then ∠ABC < ∠ACB, but ∠ABC > ∠BCA: so AC is not less than AB.",
      "So AC > AB, the only case left.",
    ]);
    expect(plain(now.conclusion)).toBe("Hence AC > AB.");
  });
});
