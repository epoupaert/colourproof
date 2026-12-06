import { describe, expect, it } from "vitest";
import { by, CN, eq, greater, Post, Prop, proof, segment, triangle } from "../src/api";
import { dist, type Vec } from "../src/geometry";
import { tones } from "../src/figure";
import { casesOf, evaluate, supposedAt } from "../src/model";
import { eyebrow, plain, prose } from "../src/prose";
import { register } from "../src/registry";
import { modern } from "../src/wordings";
import I3 from "./I.3";
import I6 from "./I.6";

const at = (scene: ReturnType<typeof evaluate>, id: string) => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`no point ${id}`);
  return s.p;
};

const given = (A: [number, number] = [440, 110]) =>
  proof("t", { title: "test" }).layout({ A, B: [150, 420], C: [600, 420] }).given(triangle("A", "B", "C"), eq("ABC", "ACB"));

/** I.6 up to DC joined, inside the case. */
const joined = () =>
  given()
    .suppose(greater("AB", "AC"))
    .construct(segment("B", "D").on("AB").equals("AC"), by(I3))
    .construct(segment("D", "C"), by(Post[1]));

describe("I.6", () => {
  it("holds A where the angles at B and C are equal, wherever B and C are, and as A is turned", () => {
    for (const free of [{}, { C: { x: 500, y: 300 } }, { A: { x: -0.4, y: 0 } }] as Record<string, Vec>[]) {
      const s = evaluate(I6, free);
      const [A, B, C] = ["A", "B", "C"].map((p) => at(s, p));
      expect(dist(A, B)).toBeCloseTo(dist(A, C));
    }
  });

  it("draws A where the layout puts it while AB is supposed the greater", () => {
    expect(casesOf(I6)).toMatchObject([{ from: 1, to: 6 }]);
    const s = evaluate(I6, {}, undefined, supposedAt(I6, 2));
    const [A, B, C] = ["A", "B", "C"].map((p) => at(s, p));
    expect(A).toEqual({ x: expect.closeTo(440), y: expect.closeTo(110) });
    expect(dist(A, B)).toBeGreaterThan(dist(A, C));
  });

  it("needs A drawn with AB the greater, to show the case", () => {
    expect(() => given([300, 110]).suppose(greater("AB", "AC"))).toThrow(/draw AB greater than AC/);
  });

  it("compares the triangles whole only as I.4 has compared them", () => {
    expect(() => joined().claim(eq(triangle("D", "B", "C"), triangle("A", "C", "B")), by(Prop[4]))).toThrow(/I.4 has not compared the triangles/);
    const based = () => joined().claim(eq("DC", "AB"), by(Prop[4]));
    expect(() => based().claim(eq(triangle("D", "B", "C"), triangle("A", "C", "B")), by(Prop[4]))).not.toThrow();
  });

  it("finds it absurd that a triangle is equal to one it lies inside", () => {
    const equal = () => joined().claim(eq("DC", "AB"), by(Prop[4])).claim(eq(triangle("D", "B", "C"), triangle("A", "C", "B")), by(Prop[4]));
    expect(() => equal().absurd(by(CN[5]))).not.toThrow();
    expect(() => equal().concludes(eq("AB", "AC"))).toThrow(/neither is shown not greater than the other/);
  });

  it("concludes the sides equal, a theorem that passes the equality on", () => {
    expect(I6.conclusion).toEqual({ kind: "equalSides", sides: ["AB", "CA"], written: ["AB", "AC"] });
    expect(register(I6).capabilities.facts).toEqual([{ kind: "eq", left: "AB", right: "CA" }]);
    expect(eyebrow(I6)).toBe("Book I · Proposition 6 · Theorem");
  });

  it("colours AB and AC as one only at the conclusion, where they are shown equal", () => {
    expect(tones(I6).get("AB")).not.toBe(tones(I6).get("CA"));
    expect(tones(I6, true).get("CA")).toBe(tones(I6, true).get("AB"));
  });

  it("reads as Heath writes it, and in modern words", () => {
    const p = prose(I6);
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let ABC be a triangle having the angle ABC equal to the angle ACB.",
      "For, if AB is unequal to AC, one of them is greater. Let AB be greater.",
      "Let BD be cut off from AB equal to AC.",
      "Join DC.",
      "Since BD = AC, BC is common, and the angle DBC = the angle ACB, the base DC = the base AB.",
      "Since BD = AC, BC is common, and the angle DBC = the angle ACB, the triangle DBC = the triangle ACB.",
      "Thus the triangle DBC, the less, is equal to the triangle ACB, the greater: which is impossible.",
    ]);
    expect(p.steps.map((s) => s.chip.label)).toEqual(["Given", "Suppose", "I.3", "Post. 1", "I.4", "I.4", "C.N. 5"]);
    // I.3, opened, names the line as I.6 asked for it: AC, not CA.
    expect(plain(p.steps[2].reused!.conclusion)).toBe("Therefore from AB the greater BD has been cut off equal to AC the less.");
    expect(plain(p.conclusion)).toBe("Therefore AB is not unequal to AC; it is therefore equal to it.");
    const now = prose(I6, modern);
    expect(plain(now.steps[0].runs)).toBe("Let ABC be a triangle with ∠ABC = ∠ACB.");
    expect(plain(now.steps[1].runs)).toBe("Suppose AB ≠ AC, say AB > AC.");
    expect(plain(now.steps[6].runs)).toBe("But triangle DBC is only part of triangle ACB, so they cannot be equal: the supposition is impossible.");
    expect(plain(now.conclusion)).toBe("Hence AB = AC.");
  });
});
