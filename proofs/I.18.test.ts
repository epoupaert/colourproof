import { describe, expect, it } from "vitest";
import { assumed, by, CN, eq, greater, Post, Prop, proof, segment, triangle } from "../src/api";
import { type Vec } from "../src/geometry";
import { evaluate, holds } from "../src/model";
import { eyebrow, plain, prose } from "../src/prose";
import { register } from "../src/registry";
import { modern } from "../src/wordings";
import I3 from "./I.3";
import I18 from "./I.18";

const at = (scene: ReturnType<typeof evaluate>, id: string) => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`no point ${id}`);
  return s.p;
};
const angleAt = (v: Vec, p: Vec, q: Vec) => {
  const a = Math.atan2(p.y - v.y, p.x - v.x) - Math.atan2(q.y - v.y, q.x - v.x);
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
};

/** I.18 up to BD joined. */
const joined = () =>
  proof("t", { title: "test" })
    .layout({ A: [270, 110], B: [130, 420], C: [640, 420] })
    .given(triangle("A", "B", "C"), greater("AC", "AB"))
    .construct(segment("A", "D").on("AC").equals("AB"), by(I3))
    .construct(segment("B", "D"), by(Post[1]));

describe("I.18", () => {
  it("takes AC the greater, and has the angle at B the greater, wherever A is", () => {
    expect(register(I18).capabilities.requires[0]).toEqual({ kind: "greater", greater: "CA", less: "AB" });
    expect(holds({ kind: "greater", greater: "CA", less: "AB" }, evaluate(I18, { A: { x: 600, y: 110 } }))).toBe(false);
    for (const A of [{ x: 270, y: 110 }, { x: 200, y: 300 }]) {
      const s = evaluate(I18, { A });
      const [B, C] = ["B", "C"].map((p) => at(s, p));
      expect(angleAt(B, A, C)).toBeGreaterThan(angleAt(C, A, B));
    }
  });

  it("cites I.16 for a triangle whose sides are drawn, even as parts of lines", () => {
    expect(() => joined().claim(greater("ADB", "DCB"), by(Prop[16]))).not.toThrow();
    const undrawn = () =>
      proof("t", { title: "test" })
        .layout({ A: [270, 110], B: [130, 420], C: [640, 420] })
        .given(triangle("A", "B", "C"), greater("AC", "AB"))
        .construct(segment("A", "D").on("AC").equals("AB"), by(I3));
    expect(() => undrawn().claim(greater("ADB", "DCB"), by(Prop[16]))).toThrow(/not an exterior angle of a triangle drawn/);
  });

  it("cites I.5 for the angles at the base of two sides shown equal", () => {
    expect(() => joined().claim(eq("ADB", "ABD"), by(Prop[5]))).not.toThrow();
    expect(() => joined().claim(eq("ADB", "DBC"), by(Prop[5]))).toThrow(/not the angles at the base of one triangle/);
  });

  it("is much greater only through a part shown greater", () => {
    const shown = () =>
      joined()
        .claim(greater("ADB", "DCB"), by(Prop[16]))
        .claim(eq("ADB", "ABD"), by(Prop[5]));
    expect(() => shown().claim(greater("ABC", "ACB"), by(CN[5]))).toThrow(/nor less than one/);
    expect(() => shown().claim(greater("ABD", "ACB"), assumed("equalsReplaced")).claim(greater("ABC", "ACB"), by(CN[5]))).not.toThrow();
  });

  it("concludes the angle at B the greater, a theorem", () => {
    expect(I18.conclusion).toEqual({ kind: "unequal", claim: { kind: "greater", greater: "∠ABC", less: "∠ACB" }, written: ["ABC", "BCA"] });
    expect(eyebrow(I18)).toBe("Book I · Proposition 18 · Theorem");
  });

  it("reads as Heath writes it, and in modern words", () => {
    const p = prose(I18);
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let ABC be a triangle having the side AC greater than AB.",
      "Let AD be cut off from AC equal to AB.",
      "Join BD.",
      "Since the angle ADB is an exterior angle of the triangle BCD, it is greater than the interior and opposite angle DCB.",
      "Since AB = AD, the angle ADB = the angle ABD.",
      "Therefore the angle ABD is greater than the angle ACB.",
      "Therefore the angle ABC is much greater than the angle ACB.",
    ]);
    expect(p.steps.map((s) => s.chip.label)).toEqual(["Given", "I.3", "Post. 1", "I.16", "I.5", "Unstated", "C.N. 5"]);
    expect(plain(p.conclusion)).toBe("Therefore the angle ABC is greater than the angle BCA.");
    const now = prose(I18, modern);
    expect(plain(now.steps[0].runs)).toBe("Let ABC be a triangle with AC > AB.");
    expect(plain(now.steps[4].runs)).toBe("AB = AD, so ∠ADB = ∠ABD, the base angles.");
    expect(plain(now.steps[6].runs)).toBe("∠ABC > ∠ABD, the whole than its part, and ∠ABD > ∠ACB, so ∠ABC > ∠ACB.");
    expect(plain(now.conclusion)).toBe("Hence ∠ABC > ∠BCA.");
  });
});
