import { describe, expect, it } from "vitest";
import { dist, type Vec } from "../src/geometry";
import { callInternals, evaluate } from "../src/model";
import { plain, prose } from "../src/prose";
import { register } from "../src/registry";
import I2 from "./I.2";
import I3 from "./I.3";

const at = (scene: ReturnType<typeof evaluate>, id: string) => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`no point ${id}`);
  return s.p;
};

describe("I.3", () => {
  it("calls I.2, which calls I.1, and copies neither", () => {
    const apply = I3.steps[1];
    if (apply.kind !== "apply") throw new Error("step 2 should call I.2");
    expect(apply.proof).toBe(I2);
    expect(I3.objects.filter((o) => o.introducedAt === 1).map((o) => [o.kind, o.id])).toEqual([
      ["call", "I.2"], ["result", "D"], ["segment", "AD"],
    ]);
  });

  it("cuts off AE equal to CF, wherever the points are dragged", () => {
    for (const free of [{} as Record<string, Vec>, { A: { x: 100, y: 300 }, B: { x: 600, y: 320 }, C: { x: 250, y: 120 }, F: { x: 330, y: 160 } }]) {
      const s = evaluate(I3, free);
      const [A, B, C, F, D, E] = ["A", "B", "C", "F", "D", "E"].map((p) => at(s, p));
      expect(dist(A, D)).toBeCloseTo(dist(C, F));
      expect(dist(A, E)).toBeCloseTo(dist(C, F));
      // E lies on AB, between A and B.
      expect(dist(A, E) + dist(E, B)).toBeCloseTo(dist(A, B));
    }
  });

  it("establishes AD = CF from what I.2 declares, and rests its claims on it", () => {
    const last = I3.steps[5];
    if (last.kind !== "claim") throw new Error("step 6 should be a claim");
    expect(last.grounds).toEqual({
      kind: "equalities",
      facts: [{ kind: "eq", left: "AE", right: "AD" }, { kind: "eq", left: "CF", right: "AD" }],
    });
    expect(I3.conclusion).toEqual({ kind: "cutOff", segment: "AE", from: "AB", equalTo: "CF" });
    expect(register(I3).capabilities.gives).toEqual({ kind: "cutOff", points: ["E"], objects: ["AE"] });
  });

  it("names what I.2 builds inside with letters free in I.3", () => {
    const apply = I3.steps[1];
    if (apply.kind !== "apply") throw new Error();
    expect(apply.names).toMatchObject({ A: "A", B: "C", C: "F", L: "D", D: "H", E: "K", F: "L", G: "G", DAB: "HAC" });
    const points = callInternals(I3).filter((o) => o.kind === "result" || o.kind === "meet" || o.kind === "end");
    expect(points.map((o) => o.label).sort()).toEqual(["G", "H", "K", "L"]);
  });

  it("is worded in Heath's English, with I.2 inside it", () => {
    const p = prose(I3);
    expect(p.statement).toBe("Given two unequal straight lines, to cut off from the greater a straight line equal to the less.");
    expect(plain(p.steps[1].runs)).toBe("At the point A let AD be placed equal to the straight line CF.");
    expect(plain(p.conclusion)).toBe("Therefore from AB the greater AE has been cut off equal to CF the less.");
    expect(plain(p.steps[1].reused!.steps[2].runs)).toBe("On AC construct the equilateral triangle HAC.");
  });
});
