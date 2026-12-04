import { describe, expect, it } from "vitest";
import { dist, type Vec } from "../src/geometry";
import { evaluate } from "../src/model";
import { plain, prose } from "../src/prose";
import { modern } from "../src/wordings";
import I9 from "./I.9";
import I10 from "./I.10";

const at = (scene: ReturnType<typeof evaluate>, id: string) => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`no point ${id}`);
  return s.p;
};

describe("I.10", () => {
  it("calls I.9 on the angle at C, and D is where its bisector meets AB", () => {
    const apply = I10.steps[2];
    if (apply.kind !== "apply") throw new Error("step 3 should call I.9");
    expect(apply.proof).toBe(I9);
    expect(apply.objects).toEqual(["D", "CD"]);
    // I.9's own D, E, F are named here without clashing with I.10's D.
    expect([apply.names.D, apply.names.E, apply.names.F]).toEqual(["G", "E", "F"]);
  });

  it("finds the midpoint, wherever A and B are dragged", () => {
    for (const free of [{}, { A: { x: 120, y: 500 }, B: { x: 640, y: 180 } }] as Record<string, Vec>[]) {
      const s = evaluate(I10, free);
      const [A, B, D] = ["A", "B", "D"].map((p) => at(s, p));
      expect(dist(A, D)).toBeCloseTo(dist(D, B));
      expect(dist(A, D) + dist(D, B)).toBeCloseTo(dist(A, B));
    }
  });

  it("builds I.9's triangle away from C, where the angle is 60° and the other side would fall on C", () => {
    const s = evaluate(I10);
    expect(dist(at(s, "I.9/F"), at(s, "C"))).toBeGreaterThan(50);
  });

  it("rests the claim on I.4: two sides and the angle between", () => {
    const claim = I10.steps[3];
    expect(claim.kind === "claim" && claim.grounds).toEqual({
      kind: "triangles",
      triangles: ["ACD", "BCD"],
      sides: [{ kind: "eq", left: "CA", right: "CB" }, { kind: "eq", left: "CD", right: "CD" }],
      angle: { kind: "eq", left: "∠ACD", right: "∠BCD" },
    });
    expect(I10.conclusion).toEqual({ kind: "bisectedLine", segment: "AB", at: "D", halves: ["AD", "DB"] });
  });

  it("reads as Heath writes it", () => {
    const p = prose(I10);
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let AB be the given finite straight line.",
      "On AB construct the equilateral triangle ABC.",
      "Let the angle ACB be bisected by the straight line CD.",
      "Since CA = CB, CD is common, and the angle ACD = the angle BCD, the base AD = the base DB.",
    ]);
    expect(plain(p.conclusion)).toBe("Therefore the given finite straight line AB has been bisected at D.");
  });

  it("names I.9's triangles on its sheet as they are named here", () => {
    const sheet = prose(I10, modern).steps[2].reused!;
    expect(plain(sheet.steps[6].runs)).toBe("Triangles GCF and ECF have CG = CE, CF in common and GF = EF, so ∠GCF = ∠ECF.");
  });
});
