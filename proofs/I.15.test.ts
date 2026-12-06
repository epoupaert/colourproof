import { describe, expect, it } from "vitest";
import { by, CN, eq, point, Prop, proof, segment, sum, twoRightAngles } from "../src/api";
import { type Vec } from "../src/geometry";
import { evaluate } from "../src/model";
import { plain, prose } from "../src/prose";
import { modern } from "../src/wordings";
import I15 from "./I.15";

const at = (scene: ReturnType<typeof evaluate>, id: string) => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`no point ${id}`);
  return s.p;
};
const angleAt = (v: Vec, p: Vec, q: Vec) => {
  const a = Math.atan2(p.y - v.y, p.x - v.x) - Math.atan2(q.y - v.y, q.x - v.x);
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
};

const crossed = () =>
  proof("t", { title: "test" })
    .layout({ A: [140, 170], B: [660, 430], C: [150, 420], D: [650, 180] })
    .given([segment("A", "B"), segment("C", "D"), point("E").on("AB").on("CD")]);

describe("I.15", () => {
  it("takes E where AB and CD cut one another, and refuses lines that don't", () => {
    expect(I15.objects.find((o) => o.id === "E")).toMatchObject({ kind: "meet", on: ["AB", "CD"], choose: [], introducedAt: 0 });
    const apart = () =>
      proof("t", { title: "test" })
        .layout({ A: [100, 100], B: [300, 100], C: [100, 300], D: [300, 300] })
        .given([segment("A", "B"), segment("C", "D"), point("E").on("AB").on("CD")]);
    expect(apart).toThrow(/AB and CD do not cut one another/);
  });

  it("has the vertical angles equal, wherever the lines are turned", () => {
    for (const free of [{}, { A: { x: 300, y: 100 }, D: { x: 700, y: 300 } }] as Record<string, Vec>[]) {
      const s = evaluate(I15, free);
      const [A, B, C, D, E] = ["A", "B", "C", "D", "E"].map((p) => at(s, p));
      expect(angleAt(E, A, C)).toBeCloseTo(angleAt(E, D, B));
    }
  });

  it("cites I.13 only for two angles side by side on a line", () => {
    expect(() => crossed().claim(eq(sum("CEA", "AED"), twoRightAngles), by(Prop[13]))).not.toThrow();
    expect(() => crossed().claim(eq(sum("CEA", "DEB"), twoRightAngles), by(Prop[13]))).toThrow(/not adjacent/);
    expect(() => crossed().claim(eq(sum("AEC", "CED"), twoRightAngles), by(Prop[13]))).toThrow(/is not a straight line/);
  });

  it("takes equals from equals only when what is left is the claim", () => {
    const equal = () =>
      crossed()
        .claim(eq(sum("CEA", "AED"), twoRightAngles), by(Prop[13]))
        .claim(eq(sum("AED", "DEB"), twoRightAngles), by(Prop[13]))
        .claim(eq(sum("CEA", "AED"), sum("AED", "DEB")), by(CN[1]));
    expect(() => equal().claim(eq("CEA", "BED"), by(CN[3]))).not.toThrow();
    expect(() => equal().claim(eq("CEA", "AED"), by(CN[3]))).toThrow(/no equals taken from equals/);
  });

  it("concludes the vertical angles equal", () => {
    expect(I15.conclusion).toEqual({ kind: "equalAngles", angles: ["∠CEA", "∠DEB"], written: ["AEC", "DEB"] });
    expect(plain(prose(I15).conclusion)).toBe("Therefore the angle AEC is equal to the angle DEB.");
  });

  it("reads as Heath writes it, and in modern words", () => {
    const p = prose(I15);
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let the straight lines AB, CD cut one another at the point E.",
      "Since the straight line AE stands on the straight line CD, making the angles CEA, AED, the angles CEA, AED = two right angles.",
      "Since the straight line DE stands on the straight line AB, making the angles AED, DEB, the angles AED, DEB = two right angles.",
      "Things equal to the same thing are equal to one another, so the angles CEA, AED = the angles AED, DEB.",
      "Let the angle AED be subtracted from each; therefore the remaining angle CEA = the remaining angle BED.",
    ]);
    expect(p.steps.map((s) => s.chip.label)).toEqual(["Given", "I.13", "I.13", "C.N. 1", "C.N. 3"]);
    expect(p.close).toBe("Q.E.D.");
    const now = prose(I15, modern);
    expect(plain(now.steps[0].runs)).toBe("Let the lines AB and CD cross at E.");
    expect(plain(now.steps[1].runs)).toBe("AE stands on the line CD, so ∠CEA + ∠AED = 180°.");
    expect(plain(now.steps[4].runs)).toBe("Taking ∠AED from both sides leaves ∠CEA = ∠BED.");
    expect(plain(now.conclusion)).toBe("Hence ∠AEC = ∠DEB.");
  });
});
