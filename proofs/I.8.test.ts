import { describe, expect, it } from "vitest";
import { assumed, by, CN, eq, Prop, proof, triangle } from "../src/api";
import { dist, type Vec } from "../src/geometry";
import { evaluate } from "../src/model";
import { eyebrow, plain, prose } from "../src/prose";
import { register } from "../src/registry";
import { modern } from "../src/wordings";
import I8 from "./I.8";

const at = (scene: ReturnType<typeof evaluate>, id: string) => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`no point ${id}`);
  return s.p;
};
const angleAt = (v: Vec, p: Vec, q: Vec) => {
  const a = Math.atan2(p.y - v.y, p.x - v.x) - Math.atan2(q.y - v.y, q.x - v.x);
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
};

/** The givens of I.8, moved into place: B on E, and C on F. */
const placed = () =>
  proof("t", { title: "test" })
    .layout({ A: [210, 150], B: [110, 390], C: [340, 360], D: [560, 170], E: [470, 410], F: [690, 380] })
    .given([triangle("A", "B", "C"), triangle("D", "E", "F")], eq("AB", "DE"), eq("AC", "DF"), eq("BC", "EF"))
    .superpose(triangle("B", "C", "A"), triangle("E", "F", "D"), assumed("superposition"))
    .coincide(["C", "F"]);

describe("I.8", () => {
  it("holds E and F by the three sides: E turns about D, F stands at two distances", () => {
    const [E, F] = ["E", "F"].map((id) => I8.objects.find((o) => o.id === id));
    expect(E).toMatchObject({ kind: "polar", center: "D", length: ["A", "B"], direction: { kind: "free" } });
    expect(F).toMatchObject({ kind: "apex", base: ["D", "E"], lengths: [["A", "C"], ["B", "C"]] });
  });

  it("has three sides and the angle equal, wherever the triangle is dragged and DE turned", () => {
    const drags: Record<string, Vec>[] = [{}, { A: { x: 150, y: 260 }, C: { x: 380, y: 120 }, D: { x: 480, y: 420 }, E: { x: -2.4, y: 0 } }];
    for (const free of drags) {
      const s = evaluate(I8, free);
      const [A, B, C, D, E, F] = ["A", "B", "C", "D", "E", "F"].map((p) => at(s, p));
      expect(dist(D, E)).toBeCloseTo(dist(A, B));
      expect(dist(D, F)).toBeCloseTo(dist(A, C));
      expect(dist(E, F)).toBeCloseTo(dist(B, C));
      expect(angleAt(D, E, F)).toBeCloseTo(angleAt(A, B, C));
    }
  });

  it("puts A on D only by I.7, once the base coincides", () => {
    expect(() => placed().coincide(["A", "D"])).toThrow(/no lines that coincide end at A and D/);
    expect(() => placed().claim(eq("BAC", "EDF"), by(CN[4]))).toThrow(/not shown to coincide/);
    expect(() => placed().coincide(["A", "D"], by(Prop[7])).claim(eq("BAC", "EDF"), by(CN[4]))).not.toThrow();
  });

  it("concludes the angles equal, and offers that as a fact", () => {
    expect(I8.conclusion).toEqual({ kind: "equalAngles", angles: ["∠BAC", "∠EDF"] });
    expect(register(I8).capabilities.facts).toEqual([{ kind: "eq", left: "∠BAC", right: "∠EDF" }]);
  });

  it("is a theorem, closed with Q.E.D.", () => {
    expect(eyebrow(I8)).toBe("Book I · Proposition 8 · Theorem");
    expect(prose(I8).close).toBe("Q.E.D.");
  });

  it("reads as Heath writes it, and in modern words", () => {
    const p = prose(I8);
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let ABC, DEF be two triangles having AB = DE, AC = DF, and BC = EF.",
      "Let the triangle ABC be applied to the triangle DEF, the point B being placed on the point E and the straight line BC on EF.",
      "The point C will coincide with F, because BC = EF.",
      "Then BA, AC will also coincide with ED, DF; otherwise two other straight lines equal to them would stand on EF, on the same side, meeting in another point, which cannot be.",
      "Since they coincide, the angle BAC = the angle EDF.",
    ]);
    expect(p.steps.map((s) => s.chip.label)).toEqual(["Given", "Unstated", "Given", "I.7", "C.N. 4"]);
    expect(plain(p.conclusion)).toBe("Therefore the angle BAC is equal to the angle EDF.");
    const now = prose(I8, modern);
    expect(plain(now.steps[3].runs)).toBe("A lands on D: BA = ED and AC = DF, and on one side of EF only one point is that far from E and F.");
    expect(plain(now.conclusion)).toBe("Hence ∠BAC = ∠EDF.");
  });
});
