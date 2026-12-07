import { describe, expect, it } from "vitest";
import { assumed, by, CN, eq, greater, only, Post, Prop, proof, segment } from "../src/api";
import { dist } from "../src/geometry";
import { casesOf, evaluate, SUPPOSED, supposedAt, within } from "../src/model";
import { eyebrow, plain, prose } from "../src/prose";
import { modern } from "../src/wordings";
import I7 from "./I.7";

const at = (scene: ReturnType<typeof evaluate>, id: string) => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`no point ${id}`);
  return s.p;
};

const given = (D: [number, number] = [470, 100]) =>
  proof("t", { title: "test" })
    .layout({ A: [120, 420], B: [560, 420], C: [260, 150], D })
    .given([segment("A", "B"), segment("A", "C"), segment("C", "B")]);

/** I.7 up to CDB much greater than DCB, inside the case. */
const greaterShown = () =>
  given()
    .suppose(eq("AD", "AC"), eq("DB", "CB"))
    .construct(segment("C", "D"), by(Post[1]))
    .claim(eq("ACD", "ADC"), by(Prop[5]))
    .claim(greater("ADC", "DCB"), by(CN[5]))
    .claim(greater("CDB", "DCB"), by(CN[5]));

describe("I.7", () => {
  it("puts D, at the lengths supposed, where C is; while the case lasts, where the layout draws it", () => {
    const [C, D] = ["C", "D"].map((p) => at(evaluate(I7), p));
    expect(dist(C, D)).toBeCloseTo(0);
    expect(casesOf(I7)).toMatchObject([{ from: 1, to: 7 }]);
    expect(at(evaluate(I7, {}, undefined, supposedAt(I7, 4)), "D")).toEqual({ x: 470, y: 100 });
  });

  it("puts D where the reader drags it while the case is drawn, and only then", () => {
    const free = { [SUPPOSED + "D"]: { x: 500, y: 160 } };
    expect(at(evaluate(I7, free, undefined, supposedAt(I7, 4)), "D")).toEqual({ x: 500, y: 160 });
    expect(dist(at(evaluate(I7, free), "D"), at(evaluate(I7, free), "C"))).toBeCloseTo(0);
  });

  it("sees DCB inside ACD while D is outside the triangle ACB, and not once it is inside", () => {
    const drawn = (D: { x: number; y: number }) => evaluate(I7, { [SUPPOSED + "D"]: D }, undefined, supposedAt(I7, 4));
    expect(within("∠ACD", "∠DCB", drawn({ x: 470, y: 100 }))).toBe(true);
    expect(within("∠ACD", "∠DCB", drawn({ x: 300, y: 330 }))).toBe(false);
  });

  it("needs D drawn apart from C, on the same side of AB", () => {
    expect(() => given([262, 152]).suppose(eq("AD", "AC"), eq("DB", "CB"))).toThrow(/put D apart from C, on the same side of AB/);
    expect(() => given([400, 600]).suppose(eq("AD", "AC"), eq("DB", "CB"))).toThrow(/on the same side of AB/);
  });

  it("supposes lines to the new point equal to lines to C from the same ends", () => {
    expect(() => given().suppose(eq("AD", "CB"), eq("DB", "AC"))).toThrow(/AD must be equal to a drawn line from A/);
  });

  it("puts the greater whole for its equal (ADC for ACD), and finds equal and greater at once absurd", () => {
    expect(() => greaterShown().claim(eq("CDB", "DCB"), by(Prop[5])).absurd(assumed("trichotomy"))).not.toThrow();
    expect(() => greaterShown().absurd(assumed("trichotomy"))).toThrow(/nothing shown in this case is both equal to another and greater/);
  });

  it("concludes C the only such point, once the other is found absurd", () => {
    expect(() => greaterShown().concludes(only("C"))).toThrow(/no other point like it is supposed and found absurd/);
    expect(I7.conclusion).toEqual({ kind: "onlyOne", point: "C", base: ["A", "B"] });
    expect(eyebrow(I7)).toBe("Book I · Proposition 7 · Theorem");
  });

  it("reads as Heath writes it, and in modern words", () => {
    const p = prose(I7);
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let AC, CB be two straight lines constructed on the straight line AB and meeting at the point C.",
      "For, if possible, let two other straight lines AD, DB be constructed on AB, on the same side of it, meeting in another point D, so that AD is equal to AC, and DB to CB.",
      "Join CD.",
      "Since AD = AC, the angle ACD = the angle ADC.",
      "But the angle ACD is greater than the angle DCB; therefore the angle ADC is greater than the angle DCB.",
      "Therefore the angle CDB is much greater than the angle DCB.",
      "Since CB = DB, the angle CDB = the angle DCB.",
      "But the angle CDB was also shown greater than the angle DCB: which is impossible.",
    ]);
    expect(p.steps.map((s) => s.chip.label)).toEqual(["Given", "Suppose", "Post. 1", "I.5", "C.N. 5", "C.N. 5", "I.5", "Unstated"]);
    expect(plain(p.conclusion)).toBe("Therefore on AB, on the same side of it, no other point than C has its straight lines to A and B equal to CA, CB.");
    const now = prose(I7, modern);
    expect(plain(now.steps[0].runs)).toBe("Let AC and CB be drawn from the ends of AB, meeting at C.");
    expect(plain(now.steps[1].runs)).toBe("Suppose another point D, on the same side of AB, had AD = AC and DB = CB.");
    expect(plain(now.steps[7].runs)).toBe("But ∠CDB > ∠DCB was shown too: they cannot be both equal and unequal, so the supposition is impossible.");
    expect(plain(now.conclusion)).toBe("Hence C is the only point on this side of AB at these distances from A and B.");
  });
});
