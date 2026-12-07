import { describe, expect, it } from "vitest";
import { assumed, by, CN, eq, extend, greater, Post, Prop, proof, segment, sum, triangle } from "../src/api";
import { dist, type Vec } from "../src/geometry";
import { evaluate } from "../src/model";
import { eyebrow, plain, prose } from "../src/prose";
import { modern } from "../src/wordings";
import I3 from "./I.3";
import I20 from "./I.20";

const at = (scene: ReturnType<typeof evaluate>, id: string) => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`no point ${id}`);
  return s.p;
};

/** I.20 up to DC joined. */
const joined = () =>
  proof("t", { title: "test" })
    .layout({ A: [330, 330], B: [120, 440], C: [560, 440], H: [700, 136] })
    .given(triangle("A", "B", "C"))
    .construct(extend("B", "A").to("H"), by(Post[2]))
    .construct(segment("A", "D").on("AH").equals("CA"), by(I3))
    .construct(segment("D", "C"), by(Post[1]));

describe("I.20", () => {
  it("makes BD of BA and AC, longer than BC, wherever A is", () => {
    for (const free of [{}, { A: { x: 200, y: 300 } }] as Record<string, Vec>[]) {
      const s = evaluate(I20, free);
      const [A, B, C, D] = ["A", "B", "C", "D"].map((p) => at(s, p));
      expect(dist(B, D)).toBeCloseTo(dist(B, A) + dist(A, C));
      expect(dist(B, A) + dist(A, C)).toBeGreaterThan(dist(B, C));
    }
  });

  it("takes lines together with lines, not with angles", () => {
    expect(() => joined().claim(greater(sum("BA", "ACD"), "BC"), assumed("equalsReplaced"))).toThrow(/lines are taken together with lines/);
  });

  it("cites I.19 only once the angles opposite are shown unequal", () => {
    expect(() => joined().claim(greater("DB", "BC"), by(Prop[19]))).toThrow(/the angle BCD is not shown greater than the angle BDC/);
    const shown = () => joined().claim(eq("ADC", "ACD"), by(Prop[5])).claim(greater("BCD", "ADC"), by(CN[5]));
    expect(() => shown().claim(greater("DB", "BC"), by(Prop[19]))).not.toThrow();
    expect(() => shown().claim(greater("DB", "DC"), by(Prop[19]))).toThrow(/is not shown greater/);
  });

  it("puts AC in the place of AD only as a part of DB", () => {
    const shown = () =>
      joined()
        .claim(eq("ADC", "ACD"), by(Prop[5]))
        .claim(greater("BCD", "ADC"), by(CN[5]))
        .claim(greater("DB", "BC"), by(Prop[19]));
    expect(() => shown().claim(greater(sum("BA", "AC"), "BC"), assumed("equalsReplaced"))).not.toThrow();
    expect(() => shown().claim(greater(sum("BA", "DC"), "BC"), assumed("equalsReplaced"))).toThrow(/no inequality shown/);
  });

  it("concludes BA and AC together greater than BC, a theorem", () => {
    expect(I20.conclusion).toEqual({ kind: "unequal", claim: { kind: "greater", greater: "AB+CA", less: "BC" }, written: ["BA+AC", "BC"] });
    expect(eyebrow(I20)).toBe("Book I · Proposition 20 · Theorem");
  });

  it("reads as Heath writes it, and in modern words", () => {
    const p = prose(I20);
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let ABC be a triangle.",
      "Produce BA in a straight line to H.",
      "Let AD be cut off from AH equal to CA.",
      "Join DC.",
      "Since CA = AD, the angle ADC = the angle ACD.",
      "But the angle BCD is greater than the angle ACD; therefore the angle BCD is greater than the angle ADC.",
      "Since DCB is a triangle having the angle BCD greater than the angle BDC, DB is greater than BC.",
      "But AD = CA; therefore BA, AC are greater than BC.",
      "Similarly it can be proved that AB, BC are also greater than CA, and that BC, CA are also greater than AB.",
    ]);
    expect(p.steps.map((s) => s.chip.label)).toEqual(["Given", "Post. 2", "I.3", "Post. 1", "I.5", "C.N. 5", "I.19", "Unstated", "Similarly"]);
    expect(plain(prose(I20, modern).steps.at(-1)!.runs)).toBe("In the same way, AB + BC > CA and BC + CA > AB.");
    expect(plain(p.conclusion)).toBe("Therefore BA, AC are greater than BC.");
    const now = prose(I20, modern);
    expect(plain(now.steps[6].runs)).toBe("In DCB, ∠BCD > ∠BDC, so DB > BC: the wider angle faces the longer side.");
    expect(plain(now.steps[7].runs)).toBe("DB = BA + AD and AD = CA, so BA + AC > BC.");
    expect(plain(now.conclusion)).toBe("Hence BA + AC > BC.");
  });
});
