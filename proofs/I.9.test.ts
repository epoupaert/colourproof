import { describe, expect, it } from "vitest";
import { type Vec } from "../src/geometry";
import { evaluate } from "../src/model";
import { plain, prose } from "../src/prose";
import { register } from "../src/registry";
import { modern } from "../src/wordings";
import I9 from "./I.9";

const at = (scene: ReturnType<typeof evaluate>, id: string) => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`no point ${id}`);
  return s.p;
};
/** The angle at v from p to q, in radians, unsigned. */
const angleAt = (v: Vec, p: Vec, q: Vec) => {
  const a = Math.atan2(p.y - v.y, p.x - v.x) - Math.atan2(q.y - v.y, q.x - v.x);
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
};

describe("I.9", () => {
  it("bisects the angle, wherever the points are dragged and D is slid", () => {
    const drags: Record<string, Vec>[] = [
      {},
      { D: { x: 0.8, y: 0 } },
      // B below AC: the angle turns the other way; DEF is still built away from A.
      { B: { x: 380, y: 560 }, D: { x: 0.3, y: 0 } },
      { A: { x: 120, y: 200 }, B: { x: 600, y: 120 }, C: { x: 300, y: 520 } },
    ];
    for (const free of drags) {
      const s = evaluate(I9, free);
      const [A, B, C, F] = ["A", "B", "C", "F"].map((p) => at(s, p));
      expect(angleAt(A, B, F)).toBeCloseTo(angleAt(A, F, C));
      expect(angleAt(A, B, F) + angleAt(A, F, C)).toBeCloseTo(angleAt(A, B, C));
    }
  });

  it("rests the claim on I.8: two sides and the base", () => {
    const claim = I9.steps[6];
    expect(claim.kind === "claim" && claim.grounds).toEqual({
      kind: "triangles",
      triangles: ["DAF", "EAF"],
      sides: [{ kind: "eq", left: "AD", right: "AE" }, { kind: "eq", left: "AF", right: "AF" }],
      base: { kind: "eq", left: "FD", right: "FE" },
    });
  });

  it("concludes with the halves it showed equal, and gives a point on the bisector", () => {
    expect(I9.conclusion).toEqual({ kind: "bisectedAngle", angle: "∠BAC", by: "AF", halves: ["∠DAF", "∠EAF"] });
    const cap = register(I9).capabilities;
    expect(cap.takes).toEqual([{ kind: "angle", id: "∠BAC", vertex: "A", arms: ["B", "C"] }]);
    expect(cap.inputs).toEqual(["B", "A", "C"]);
    expect(cap.gives).toEqual({ kind: "bisectedAngle", points: ["F"], objects: [] });
  });

  it("reads as Heath writes it, and in modern words", () => {
    const heath = prose(I9);
    expect(heath.steps.map((s) => plain(s.runs))).toEqual([
      "Let the angle BAC be the given rectilineal angle.",
      "Let a point D be taken at random on AB.",
      "Let AE be cut off from AC equal to AD.",
      "Join DE.",
      "On DE construct the equilateral triangle DEF.",
      "Join AF.",
      "Since AD = AE, AF is common, and the base DF = the base EF, the angle DAF = the angle EAF.",
    ]);
    expect(plain(heath.conclusion)).toBe("Therefore the given rectilineal angle BAC has been bisected by the straight line AF.");
    const now = prose(I9, modern);
    expect(plain(now.steps[4].runs)).toBe("Construct the equilateral triangle DEF on DE, on the side away from A.");
    expect(plain(now.steps[6].runs)).toBe("Triangles DAF and EAF have AD = AE, AF in common and DF = EF, so ∠DAF = ∠EAF.");
    expect(heath.steps.map((s) => s.chip.label)).toEqual(["Given", "Any point", "I.3", "Post. 1", "I.1", "Post. 1", "I.8"]);
  });

  it("asks I.1 for the meeting point away from A, which I.1 leaves open, and says so on its sheet", () => {
    const call = I9.objects.find((o) => o.kind === "call" && o.proof.id === "I.1");
    expect(call?.kind === "call" && call.choose).toEqual({ C: [{ kind: "awayFrom", point: "../A", from: "A", to: "B" }] });
    const sheet = prose(I9, modern).steps[4].reused!;
    expect(plain(sheet.steps[3].runs)).toBe("Let F be the intersection of α and β on the side of DE away from A.");
  });
});
