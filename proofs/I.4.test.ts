import { describe, expect, it } from "vitest";
import { assumed, by, CN, eq, proof, triangle } from "../src/api";
import { dist, type Vec } from "../src/geometry";
import { evaluate } from "../src/model";
import { eyebrow, plain, prose } from "../src/prose";
import { register } from "../src/registry";
import { modern } from "../src/wordings";
import I4 from "./I.4";

const at = (scene: ReturnType<typeof evaluate>, id: string) => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`no point ${id}`);
  return s.p;
};
const angleAt = (v: Vec, p: Vec, q: Vec) => {
  const a = Math.atan2(p.y - v.y, p.x - v.x) - Math.atan2(q.y - v.y, q.x - v.x);
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
};

/** The givens of I.4, ready for steps. */
const given = () =>
  proof("t", { title: "test" })
    .layout({ A: [200, 170], B: [110, 400], C: [330, 380], D: [560, 200], E: [500, 430] })
    .given([triangle("A", "B", "C"), triangle("D", "E", "F")], eq("AB", "DE"), eq("AC", "DF"), eq("BAC", "EDF"));

describe("I.4", () => {
  it("holds E and F by the conditions: E turns about D, F follows", () => {
    const [E, F] = ["E", "F"].map((id) => I4.objects.find((o) => o.id === id));
    expect(E).toMatchObject({ kind: "polar", center: "D", length: ["A", "B"], direction: { kind: "free" } });
    expect(F).toMatchObject({ kind: "polar", center: "D", length: ["A", "C"], direction: { kind: "turned", from: "E", angle: ["B", "A", "C"] } });
    expect(I4.steps[0].kind === "given" && I4.steps[0].written).toEqual([["AB", "DE"], ["AC", "DF"], ["BAC", "EDF"]]);
  });

  it("has equal bases and angles, wherever the triangle is dragged and DE turned", () => {
    const drags: Record<string, Vec>[] = [{}, { A: { x: 120, y: 260 }, C: { x: 380, y: 120 }, D: { x: 480, y: 420 }, E: { x: 2.4, y: 0 } }];
    for (const free of drags) {
      const s = evaluate(I4, free);
      const [A, B, C, D, E, F] = ["A", "B", "C", "D", "E", "F"].map((p) => at(s, p));
      expect(dist(D, E)).toBeCloseTo(dist(A, B));
      expect(dist(D, F)).toBeCloseTo(dist(A, C));
      expect(dist(E, F)).toBeCloseTo(dist(B, C));
      expect(angleAt(E, D, F)).toBeCloseTo(angleAt(B, A, C));
      expect(angleAt(F, D, E)).toBeCloseTo(angleAt(C, A, B));
    }
  });

  it("refuses coincidences out of order, or without their reason", () => {
    const moved = () => given().superpose(triangle("A", "B", "C"), triangle("D", "E", "F"), assumed("superposition"));
    expect(() => moved().coincide(["C", "F"])).toThrow(/no lines that coincide end at C and F/);
    expect(() => moved().coincide(["B", "E"]).coincide(["C", "F"])).toThrow(/no lines that coincide/);
    const all = () => moved().coincide(["B", "E"]).coincide(["AC", "DF"]).coincide(["C", "F"]);
    expect(() => all().coincide(["BC", "EF"])).toThrow(/two straight lines not enclosing a space/);
    expect(() => moved().claim(eq("BC", "EF"), by(CN[4]))).toThrow(/not shown to coincide/);
  });

  it("concludes the base and the remaining angles, and offers them as facts", () => {
    expect(I4.conclusion).toEqual({
      kind: "congruent",
      triangles: ["ABC", "DEF"],
      base: ["BC", "EF"],
      angles: [["∠ABC", "∠DEF"], ["∠ACB", "∠DFE"]],
    });
    expect(register(I4).capabilities.facts).toEqual([
      { kind: "eq", left: "BC", right: "EF" },
      { kind: "eq", left: "∠ABC", right: "∠DEF" },
      { kind: "eq", left: "∠ACB", right: "∠DFE" },
    ]);
  });

  it("is a theorem: shown, not built, and closed with Q.E.D.", () => {
    expect(eyebrow(I4)).toBe("Book I · Proposition 4 · Theorem");
    expect(prose(I4).close).toBe("Q.E.D.");
  });

  it("reads as Heath writes it, and in modern words", () => {
    const p = prose(I4);
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let ABC, DEF be two triangles having AB = DE, AC = DF, and the angle BAC = the angle EDF.",
      "Let the triangle ABC be applied to the triangle DEF, the point A being placed on the point D and the straight line AB on DE.",
      "The point B will coincide with E, because AB = DE.",
      "The straight line AC will coincide with DF, because the angle BAC = the angle EDF.",
      "The point C will coincide with F, because AC = DF.",
      "The straight line BC will coincide with EF, for two straight lines cannot enclose a space.",
      "Since they coincide, BC = EF.",
      "Since they coincide, the angle ABC = the angle DEF.",
      "Since they coincide, the angle ACB = the angle DFE.",
    ]);
    expect(p.steps.map((s) => s.chip.label)).toEqual(["Given", "Unstated", "Given", "Given", "Given", "Unstated", "C.N. 4", "C.N. 4", "C.N. 4"]);
    const now = prose(I4, modern);
    expect(plain(now.steps[1].runs)).toBe("Move the triangle ABC onto DEF, A onto D and AB along DE.");
    expect(plain(now.conclusion)).toBe("Hence BC = EF, ∠ABC = ∠DEF and ∠ACB = ∠DFE: the triangles are congruent.");
  });
});
