import { describe, expect, it } from "vitest";
import { atRandom, point, proof, segment } from "../src/api";
import { cross, type Vec } from "../src/geometry";
import { evaluate, placeAcross, type AcrossPoint } from "../src/model";
import { plain, prose } from "../src/prose";
import { register } from "../src/registry";
import { modern } from "../src/wordings";
import I12 from "./I.12";

const at = (scene: ReturnType<typeof evaluate>, id: string) => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`no point ${id}`);
  return s.p;
};
const angleAt = (v: Vec, p: Vec, q: Vec) => {
  const a = Math.atan2(p.y - v.y, p.x - v.x) - Math.atan2(q.y - v.y, q.x - v.x);
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
};
const D = I12.objects.find((o) => o.id === "D") as AcrossPoint;

describe("I.12", () => {
  it("takes D anywhere on the other side of AB from C, and keeps it there", () => {
    expect(D).toMatchObject({ kind: "across", line: "AB", from: "C" });
    const scene = evaluate(I12);
    // Dragged onto C's side, it stays just off the line, on its own side.
    const free = { D: placeAcross(D, scene, { x: 300, y: 100 }) };
    const s = evaluate(I12, free);
    const [A, B, C, d] = ["A", "B", "C", "D"].map((p) => at(s, p));
    expect(cross(A, B, d) * cross(A, B, C)).toBeLessThan(0);
    // C taken across the line: D follows to the other side.
    const flipped = evaluate(I12, { C: { x: 380, y: 450 } });
    const [A2, B2, C2, d2] = ["A", "B", "C", "D"].map((p) => at(flipped, p));
    expect(cross(A2, B2, d2) * cross(A2, B2, C2)).toBeLessThan(0);
  });

  it("refuses a D on the same side as C", () => {
    const start = () => proof("t", { title: "test" }).layout({ A: [100, 300], B: [700, 300], C: [380, 190], D: [420, 250] }).given([segment("A", "B"), point("C")]);
    expect(() => start().let(point("D").awayFrom("C", "AB"), atRandom())).toThrow(/not on the other side of AB from C/);
  });

  it("drops a perpendicular, wherever C and D are moved and the line turned", () => {
    const drags: Record<string, Vec>[] = [{}, { A: { x: 80, y: 420 }, B: { x: 720, y: 220 }, C: { x: 300, y: 150 }, D: { x: 0.6, y: 0.4 } }];
    for (const free of drags) {
      const s = evaluate(I12, free);
      const [A, C, H] = ["A", "C", "H"].map((p) => at(s, p));
      expect(angleAt(H, A, C)).toBeCloseTo(Math.PI / 2);
    }
  });

  it("passes on what I.10 needs of I.9, inside both calls", () => {
    expect(register(I12).capabilities.requires).toEqual([{ kind: "greater", greater: "I.10/CB", less: "I.10/I.9/AD" }]);
  });

  it("concludes CH perpendicular to AB, standing at H", () => {
    expect(I12.conclusion).toEqual({ kind: "perpendicular", line: "CH", to: "AB", foot: "H", angles: ["∠CHG", "∠EHC"] });
  });

  it("reads as Heath writes it, and in modern words", () => {
    const p = prose(I12);
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let AB be the given infinite straight line, and C the given point which is not on it.",
      "Let a point D be taken at random on the other side of the straight line AB.",
      "With centre C and distance CD, describe the circle α.",
      "Let E be a point where α meets AB.",
      "Let G be the other point where α meets AB.",
      "Let the straight line EG be bisected at H.",
      "Join CG, CH and CE.",
      "Since C is the centre of α, CG = CE.",
      "Since HC is common, HG = HE, and the base CG = the base CE, the angle CHG = the angle EHC.",
      "And they are adjacent angles; therefore each of the angles CHG, EHC is right.",
    ]);
    expect(plain(p.conclusion)).toBe("Therefore CH has been drawn perpendicular to the given infinite straight line AB from the given point C which is not on it.");
    const now = prose(I12, modern);
    expect(plain(now.steps[1].runs)).toBe("Let D be any point on the other side of AB from C.");
    expect(plain(now.steps[5].runs)).toBe("Let H be the midpoint of EG.");
    expect(plain(now.conclusion)).toBe("Hence CH, from C, is perpendicular to AB.");
  });
});
