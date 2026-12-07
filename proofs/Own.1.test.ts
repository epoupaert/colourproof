import { describe, expect, it } from "vitest";
import { assumed, atRandom, by, circle, CN, Def, eq, extend, point, Post, Prop, proof, rightAngles, segment } from "../src/api";
import { nameOf, placeOf } from "../src/book";
import { dist, type Vec } from "../src/geometry";
import { evaluate } from "../src/model";
import { eyebrow, plain, prose } from "../src/prose";
import { modern } from "../src/wordings";
import Own1 from "./Own.1";

const at = (scene: ReturnType<typeof evaluate>, id: string) => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`no point ${id}`);
  return s.p;
};

/** Up to the angles at C shown equal, the line through F and C produced both ways. */
const upTo = () =>
  proof("t", { title: "test" })
    .layout({ A: [100, 330], B: [700, 330], C: [400, 330], D: [330, 330], H: [530, 330], G: [400, 482], I: [400, 85] })
    .given([segment("A", "B"), point("C").on("AB")])
    .let(point("D").on("AC"), atRandom())
    .construct(circle("C").through("D").as("γ"), by(Post[3]))
    .let(point("E").on("γ").on("AB").beyond("C"), assumed("continuity"))
    .let(point("H").on("EB"), atRandom())
    .construct(circle("C").through("H").as("δ"), by(Post[3]))
    .let(point("K").on("δ").on("AB").otherThan("H"), assumed("continuity"))
    .construct(circle("D").through("H").as("α"), by(Post[3]))
    .construct(circle("E").through("K").as("β"), by(Post[3]))
    .let(point("F").on("α").on("β").leftOf("DE"), assumed("continuity"))
    .construct(segment("F", "C"), by(Post[1]))
    .construct(extend("F", "C").to("G"), by(Post[2]))
    .construct(extend("G", "F").to("I"), by(Post[2]))
    .claim(eq("CD", "CE"), by(Def[15]))
    .claim(eq("CH", "CK"), by(Def[15]));

describe("My own, 1", () => {
  it("draws GI through C, at right angles to AB, wherever the points are dragged", () => {
    for (const free of [{}, { B: { x: 600, y: 120 }, C: { x: 0.3, y: 0 }, D: { x: 0.5, y: 0 }, H: { x: 0.8, y: 0 } }] as Record<string, Vec>[]) {
      const s = evaluate(Own1, free);
      const [A, B, C, G, I] = ["A", "B", "C", "G", "I"].map((p) => at(s, p));
      expect(dist(G, C) + dist(C, I)).toBeCloseTo(dist(G, I));
      const [ab, gi] = [{ x: B.x - A.x, y: B.y - A.y }, { x: I.x - G.x, y: I.y - G.y }];
      expect((ab.x * gi.x + ab.y * gi.y) / (dist(A, B) * dist(G, I))).toBeCloseTo(0);
    }
  });

  it("adds equal lines to equal lines (C.N. 2) only where they make the wholes", () => {
    expect(() => upTo().claim(eq("DH", "EK"), by(CN[2]))).not.toThrow();
    expect(() => upTo().claim(eq("DK", "EH"), by(CN[2]))).toThrow(/not made of parts shown equal/);
  });

  it("concludes GI perpendicular only once the angles at C are shown right", () => {
    const equal = () =>
      upTo()
        .claim(eq("DH", "EK"), by(CN[2]))
        .claim(eq("DF", "DH"), by(Def[15]))
        .claim(eq("EF", "EK"), by(Def[15]))
        .claim(eq("DF", "EK"), by(CN[1]))
        .claim(eq("DF", "EF"), by(CN[1]))
        .claim(eq("DCF", "ECF"), by(Prop[8]));
    expect(() => equal().concludes(segment("G", "I").perpendicularTo("AB"))).toThrow(/not shown to make right angles/);
    expect(() => equal().claim(rightAngles("DCF", "ECF"), by(Def[10])).concludes(segment("G", "I").perpendicularTo("AB"))).not.toThrow();
  });

  it("sits in a book of the author's own, not in the Elements", () => {
    expect(placeOf(Own1.id)).toMatchObject({ book: { name: "My own" }, number: 1 });
    expect(nameOf(Own1.id)).toBe("My own 1");
    expect(nameOf("I.11")).toBe("Euclid I.11");
    expect(eyebrow(Own1)).toBe("My own · Proposition 1 · Problem");
  });

  it("states what it draws as Euclid would, and reads in both wordings", () => {
    const p = prose(Own1);
    expect(p.statement).toBe("To draw a straight line at right angles to a given straight line from a given point on it.");
    expect(plain(p.steps[15].runs)).toBe("Since CD = CE and CH = CK, the whole DH = the whole EK.");
    expect(plain(p.conclusion)).toBe("Therefore the straight line GI has been drawn at right angles to the given straight line AB from the given point C on it.");
    const now = prose(Own1, modern);
    expect(now.statement).toBe("Draw the perpendicular to a given line at a given point on it.");
    expect(plain(now.steps[15].runs)).toBe("Adding CH = CK to CD = CE gives DH = EK.");
    expect(plain(now.conclusion)).toBe("Hence GI is perpendicular to AB at C.");
  });
});
