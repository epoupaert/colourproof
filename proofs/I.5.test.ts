import { describe, expect, it } from "vitest";
import { angle, atRandom, by, CN, eq, extend, point, Post, Prop, proof, segment, triangle } from "../src/api";
import { dist, type Vec } from "../src/geometry";
import { evaluate } from "../src/model";
import { eyebrow, plain, prose } from "../src/prose";
import { modern } from "../src/wordings";
import I3 from "./I.3";
import I5 from "./I.5";

const at = (scene: ReturnType<typeof evaluate>, id: string) => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`no point ${id}`);
  return s.p;
};
const angleAt = (v: Vec, p: Vec, q: Vec) => {
  const a = Math.atan2(p.y - v.y, p.x - v.x) - Math.atan2(q.y - v.y, q.x - v.x);
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
};

/** I.5 up to FC and GB joined. */
const joined = () =>
  proof("t", { title: "test" })
    .layout({ A: [400, 70], B: [310, 260], C: [490, 260], D: [215, 460], E: [585, 460], F: [255, 376] })
    .given(triangle("A", "B", "C"), eq("AB", "AC"))
    .construct([extend("A", "B").to("D"), extend("A", "C").to("E")], by(Post[2]))
    .let(point("F").on("BD"), atRandom())
    .construct(segment("A", "G").on("AE").equals("AF"), by(I3))
    .construct([segment("F", "C"), segment("G", "B")], by(Post[1]));

describe("I.5", () => {
  it("produces AB and AC as far as the layout says, and takes F on BD", () => {
    expect(I5.objects.find((o) => o.id === "AD")).toMatchObject({ kind: "extension", from: "A", through: "B" });
    expect(I5.objects.find((o) => o.id === "F")).toMatchObject({ kind: "along", line: "BD" });
    const s = evaluate(I5);
    const [B, D] = ["B", "D"].map((p) => at(s, p));
    expect(dist(B, D)).toBeCloseTo(dist({ x: 310, y: 260 }, { x: 215, y: 460 }), 0);
  });

  it("has the base angles equal, and those under the base, wherever C is turned and F slid", () => {
    for (const free of [{}, { C: { x: 0.9, y: 0 }, F: { x: 0.8, y: 0 } }] as Record<string, Vec>[]) {
      const s = evaluate(I5, free);
      const [A, B, C, F, G] = ["A", "B", "C", "F", "G"].map((p) => at(s, p));
      expect(angleAt(B, A, C)).toBeCloseTo(angleAt(C, A, B));
      expect(angleAt(B, F, C)).toBeCloseTo(angleAt(C, G, B));
      expect(dist(A, F)).toBeCloseTo(dist(A, G));
    }
  });

  it("cites I.4 for angles only where two sides and the angle between are equal", () => {
    expect(() => joined().claim(eq("ACF", "ABG"), by(Prop[4]))).not.toThrow();
    // BF = CG is not shown yet: the triangles under the base cannot be compared.
    expect(() => joined().claim(eq("FBC", "GCB"), by(Prop[4]))).toThrow(/do not have two sides and the angle between equal/);
  });

  it("takes a part from a whole angle only where the figure makes it so", () => {
    const shown = () =>
      joined()
        .claim(eq("FC", "GB"), by(Prop[4]))
        .claim(eq("ACF", "ABG"), by(Prop[4]))
        .claim(eq("AFC", "AGB"), by(Prop[4]))
        .claim(eq("BF", "CG"), by(CN[3]))
        .claim(eq("FBC", "GCB"), by(Prop[4]))
        .claim(eq("BCF", "CBG"), by(Prop[4]));
    expect(() => shown().claim(eq("ABC", "ACB"), by(CN[3]))).not.toThrow();
    expect(() => shown().claim(eq("ABF", "ACG"), by(CN[3]))).toThrow(/no equals taken from equals/);
  });

  it("concludes the base angles equal, and those under the base, a theorem", () => {
    expect(I5.conclusion).toEqual({ kind: "equalAngles", angles: ["∠ABC", "∠ACB"], also: [{ angles: ["∠FBC", "∠GCB"] }] });
    expect(eyebrow(I5)).toBe("Book I · Proposition 5 · Theorem");
    // The angles under the base are concluded only once the proof has drawn and shown them.
    expect(() =>
      joined()
        .claim(eq("FC", "GB"), by(Prop[4]))
        .concludes(angle("A", "B", "C").equals("ACB"), angle("F", "B", "C").equals("GCB")),
    ).toThrow(/there is no angle FBC/);
  });

  it("reads as Heath writes it, and in modern words", () => {
    const p = prose(I5);
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let ABC be an isosceles triangle having the side AB equal to the side AC.",
      "Produce AB and AC in straight lines to D and E.",
      "Let a point F be taken at random on BD.",
      "Let AG be cut off from AE equal to AF.",
      "Join FC and GB.",
      "Since AF = AG, AC = AB, and the angle FAC is common, the base FC = the base GB.",
      "Since AF = AG, AC = AB, and the angle FAC is common, the angle ACF = the angle ABG.",
      "Since AC = AB, AF = AG, and the angle FAC is common, the angle AFC = the angle AGB.",
      "Since AF = AG and AB = AC, BF = CG.",
      "Since FC = GB, BF = CG, and the angle CFB = the angle BGC, the angle FBC = the angle GCB.",
      "Since BF = CG, FC = GB, and the angle CFB = the angle BGC, the angle BCF = the angle CBG.",
      "Since the angle ABG = the angle ACF and the angle CBG = the angle BCF, the angle ABC = the angle ACB.",
    ]);
    expect(p.steps.map((s) => s.chip.label)).toEqual(["Given", "Post. 2", "Any point", "I.3", "Post. 1", "I.4", "I.4", "I.4", "C.N. 3", "I.4", "I.4", "C.N. 3"]);
    expect(plain(p.conclusion)).toBe("Therefore the angle ABC is equal to the angle ACB, and the angle FBC to the angle GCB.");
    const now = prose(I5, modern);
    expect(plain(now.steps[0].runs)).toBe("Let ABC be a triangle with AB = AC.");
    expect(plain(now.steps[5].runs)).toBe("Triangles FAC and GAB have AF = AG, AC = AB and ∠FAC in common, so FC = GB.");
    expect(plain(now.conclusion)).toBe("Hence ∠ABC = ∠ACB and ∠FBC = ∠GCB.");
  });
});
