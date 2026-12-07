import { describe, expect, it } from "vitest";
import { by, CN, eq, extend, greater, Post, Prop, proof, segment, triangle } from "../src/api";
import { type Vec } from "../src/geometry";
import { evaluate } from "../src/model";
import { eyebrow, plain, prose } from "../src/prose";
import { modern } from "../src/wordings";
import I3 from "./I.3";
import I10 from "./I.10";
import I16 from "./I.16";

const at = (scene: ReturnType<typeof evaluate>, id: string) => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`no point ${id}`);
  return s.p;
};
const angleAt = (v: Vec, p: Vec, q: Vec) => {
  const a = Math.atan2(p.y - v.y, p.x - v.x) - Math.atan2(q.y - v.y, q.x - v.x);
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
};

/** I.16 up to FC joined. */
const joined = () =>
  proof("t", { title: "test" })
    .layout({ A: [330, 140], B: [120, 400], C: [460, 400], D: [640, 400], H: [760, 98] })
    .given(triangle("A", "B", "C"))
    .construct(extend("B", "C").to("D"), by(Post[2]))
    .construct(segment("A", "C").bisectedAt("E"), by(I10))
    .construct(segment("B", "E"), by(Post[1]))
    .construct(extend("B", "E").to("H"), by(Post[2]))
    .construct(segment("E", "F").on("EH").equals("BE"), by(I3))
    .construct(segment("F", "C"), by(Post[1]));

describe("I.16", () => {
  it("has the exterior angle greater than the opposite one, wherever A is", () => {
    for (const free of [{}, { A: { x: 600, y: 120 } }, { A: { x: 100, y: 200 } }] as Record<string, Vec>[]) {
      const s = evaluate(I16, free);
      const [A, B, C, D] = ["A", "B", "C", "D"].map((p) => at(s, p));
      expect(angleAt(C, A, D)).toBeGreaterThan(angleAt(A, B, C));
    }
  });

  it("cites I.15 only for vertical angles", () => {
    expect(() => joined().claim(eq("AEB", "FEC"), by(Prop[15]))).not.toThrow();
    expect(() => joined().claim(eq("AEB", "BEC"), by(Prop[15]))).toThrow(/not vertical angles/);
  });

  it("cites C.N. 5 only for a part of the whole, or what equals one", () => {
    const vertical = () => joined().claim(eq("AEB", "FEC"), by(Prop[15]));
    expect(() => vertical().claim(greater("ACD", "ECF"), by(CN[5]))).not.toThrow();
    expect(() => vertical().claim(greater("ACD", "BAE"), by(CN[5]))).toThrow(/not part of ACD/);
    expect(() => vertical().claim(eq("BAE", "ECF"), by(Prop[4])).claim(greater("ACD", "BAE"), by(CN[5]))).not.toThrow();
  });

  it("concludes only what is shown", () => {
    expect(I16.conclusion).toEqual({ kind: "unequal", claim: { kind: "greater", greater: "∠ACD", less: "∠BAE" }, written: ["ACD", "BAC"] });
    expect(() => joined().concludes(greater("ACD", "BAC"))).toThrow(/it is not shown/);
    expect(eyebrow(I16)).toBe("Book I · Proposition 16 · Theorem");
  });

  it("reads as Heath writes it, and in modern words", () => {
    const p = prose(I16);
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let ABC be a triangle.",
      "Produce BC in a straight line to D.",
      "Let the straight line CA be bisected at E.",
      "Join BE.",
      "Produce BE in a straight line to H.",
      "Let EF be cut off from EH equal to BE.",
      "Join FC.",
      "The angle AEB = the angle FEC, for they are vertical angles.",
      "Since EB = EF, EA = EC, and the angle AEB = the angle FEC, the angle BAE = the angle ECF.",
      "But the angle ACD is greater than the angle ECF; therefore the angle ACD is greater than the angle BAE.",
      "Similarly it can be proved that the angle ACD is also greater than the angle ABC.",
    ]);
    expect(p.steps.map((s) => s.chip.label)).toEqual(["Given", "Post. 2", "I.10", "Post. 1", "Post. 2", "I.3", "Post. 1", "I.15", "I.4", "C.N. 5", "Similarly"]);
    expect(plain(prose(I16, modern).steps.at(-1)!.runs)).toBe("In the same way, ∠ACD > ∠ABC.");
    expect(plain(p.conclusion)).toBe("Therefore the angle ACD is greater than the angle BAC.");
    const now = prose(I16, modern);
    expect(plain(now.steps[7].runs)).toBe("∠AEB = ∠FEC, as vertical angles.");
    expect(plain(now.steps[9].runs)).toBe("∠ACD > ∠ECF, the whole than its part, and ∠ECF = ∠BAE, so ∠ACD > ∠BAE.");
    expect(plain(now.conclusion)).toBe("Hence ∠ACD > ∠BAC.");
  });
});
