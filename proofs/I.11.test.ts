import { describe, expect, it } from "vitest";
import { atRandom, by, Def, eq, point, Post, Prop, proof, rightAngles, segment, triangle } from "../src/api";
import { type Vec } from "../src/geometry";
import { evaluate } from "../src/model";
import { plain, prose } from "../src/prose";
import { modern } from "../src/wordings";
import I1 from "./I.1";
import I3 from "./I.3";
import I11 from "./I.11";

const at = (scene: ReturnType<typeof evaluate>, id: string) => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`no point ${id}`);
  return s.p;
};
const angleAt = (v: Vec, p: Vec, q: Vec) => {
  const a = Math.atan2(p.y - v.y, p.x - v.x) - Math.atan2(q.y - v.y, q.x - v.x);
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
};

/** I.11 up to FC joined, before anything is claimed. */
const joined = () =>
  proof("t", { title: "test" })
    .layout({ A: [140, 420], B: [660, 420], C: [400, 420], D: [280, 420] })
    .given([segment("A", "B"), point("C").on("AB")])
    .let(point("D").on("AC"), atRandom())
    .construct(segment("C", "E").on("CB").equals("CD"), by(I3))
    .construct(triangle("F", "D", "E").equilateral(), by(I1))
    .construct(segment("F", "C"), by(Post[1]));

describe("I.11", () => {
  it("takes C on AB, and D on AC, a part of AB that is named, not drawn", () => {
    expect(I11.objects.find((o) => o.id === "C")).toMatchObject({ kind: "along", line: "AB", introducedAt: 0 });
    expect(I11.objects.find((o) => o.id === "D")).toMatchObject({ kind: "along", line: "AC" });
    expect(I11.objects.find((o) => o.id === "AC")).toMatchObject({ kind: "segment", overlay: true });
  });

  it("raises a right angle, wherever C and D are slid and the line turned", () => {
    const drags: Record<string, Vec>[] = [{}, { A: { x: 100, y: 500 }, B: { x: 700, y: 200 }, C: { x: 0.35, y: 0 }, D: { x: 0.8, y: 0 } }];
    for (const free of drags) {
      const s = evaluate(I11, free);
      const [A, C, F] = ["A", "C", "F"].map((p) => at(s, p));
      expect(angleAt(C, A, F)).toBeCloseTo(Math.PI / 2);
    }
  });

  it("calls angles right only once they are shown equal, and adjacent on a line", () => {
    expect(() => joined().claim(rightAngles("DCF", "ECF"), by(Def[10]))).toThrow(/show the angles equal first|not shown equal/);
    const equal = () => joined().claim(eq("DCF", "ECF"), by(Prop[8]));
    expect(() => equal().claim(rightAngles("DCF", "ECF"), by(Post[1]))).toThrow(/by\(Def\[10\]\)/);
    expect(() => equal().concludes(segment("C", "F").perpendicularTo("AB"))).toThrow(/not shown to make right angles/);
  });

  it("concludes CF perpendicular to AB at C", () => {
    expect(I11.conclusion).toEqual({ kind: "perpendicular", line: "FC", to: "AB", foot: "C", angles: ["∠DCF", "∠ECF"] });
  });

  it("reads as Heath writes it, and in modern words", () => {
    const p = prose(I11);
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let AB be the given straight line, and C the given point on it.",
      "Let a point D be taken at random on AC.",
      "Let CE be cut off from CB equal to CD.",
      "On DE construct the equilateral triangle FDE.",
      "Join FC.",
      "Since CD = CE, CF is common, and the base DF = the base EF, the angle DCF = the angle ECF.",
      "And they are adjacent angles; therefore each of the angles DCF, ECF is right.",
    ]);
    expect(p.steps.map((s) => s.chip.label)).toEqual(["Given", "Any point", "I.3", "I.1", "Post. 1", "I.8", "Def. 10"]);
    expect(plain(p.conclusion)).toBe("Therefore the straight line FC has been drawn at right angles to the given straight line AB from the given point C on it.");
    const now = prose(I11, modern);
    expect(plain(now.steps[0].runs)).toBe("Let AB be a line and C a point on it.");
    expect(plain(now.steps[6].runs)).toBe("∠DCF and ∠ECF are equal and side by side on AB, so each is a right angle.");
    expect(plain(now.conclusion)).toBe("Hence FC is perpendicular to AB at C.");
  });
});
