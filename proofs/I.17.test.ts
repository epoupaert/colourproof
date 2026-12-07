import { describe, expect, it } from "vitest";
import { assumed, by, eq, extend, greater, less, Post, Prop, proof, sum, triangle, twoRightAngles } from "../src/api";
import { eyebrow, plain, prose } from "../src/prose";
import { register } from "../src/registry";
import { modern } from "../src/wordings";
import I17 from "./I.17";

const produced = () =>
  proof("t", { title: "test" })
    .layout({ A: [300, 140], B: [140, 400], C: [470, 400], D: [660, 400] })
    .given(triangle("A", "B", "C"))
    .construct(extend("B", "C").to("D"), by(Post[2]));

describe("I.17", () => {
  it("cites I.16 only for an exterior angle and one inside, opposite", () => {
    expect(() => produced().claim(greater("ACD", "ABC"), by(Prop[16]))).not.toThrow();
    expect(() => produced().claim(greater("ACD", "BAC"), by(Prop[16]))).not.toThrow();
    expect(() => produced().claim(greater("ACD", "ACB"), by(Prop[16]))).toThrow(/no triangle has ACD outside/);
    expect(() => produced().claim(greater("BAC", "ABC"), by(Prop[16]))).toThrow(/not an exterior angle/);
  });

  it("adds the same angles to each side of an inequality shown, and nothing else", () => {
    const shown = () => produced().claim(greater("ACD", "ABC"), by(Prop[16]));
    expect(() => shown().claim(greater(sum("ACD", "ACB"), sum("ABC", "BCA")), assumed("unequalsAdded"))).not.toThrow();
    expect(() => shown().claim(greater(sum("ACD", "ACB"), sum("ABC", "BAC")), assumed("unequalsAdded"))).toThrow(/same angles are not added/);
  });

  it("puts equals in the place of equals only beside an inequality shown", () => {
    expect(() => produced().claim(eq(sum("ACD", "ACB"), twoRightAngles), by(Prop[13])).claim(less(sum("ABC", "BCA"), twoRightAngles), assumed("equalsReplaced"))).toThrow(
      /no inequality shown/,
    );
  });

  it("concludes two angles less than two right angles, a theorem with no equality to pass on", () => {
    expect(I17.conclusion).toEqual({
      kind: "unequal",
      claim: { kind: "greater", greater: "⊾+⊾", less: "∠ABC+∠ACB", said: "less" },
      written: ["⊾+⊾", "ABC+BCA"],
    });
    expect(register(I17).capabilities.facts).toEqual([]);
    expect(eyebrow(I17)).toBe("Book I · Proposition 17 · Theorem");
  });

  it("reads as Heath writes it, and in modern words", () => {
    const p = prose(I17);
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let ABC be a triangle.",
      "Produce BC in a straight line to D.",
      "Since the angle ACD is an exterior angle of the triangle ABC, it is greater than the interior and opposite angle ABC.",
      "Let the angle ACB be added to each; therefore the angles ACD, ACB are greater than the angles ABC, BCA.",
      "Since the straight line CA stands on the straight line BCD, making the angles ACD, ACB, the angles ACD, ACB = two right angles.",
      "Therefore the angles ABC, BCA are less than two right angles.",
      "Similarly it can be proved that the angles BAC, ACB are also less than two right angles, and that the angles CAB, ABC are also less than two right angles.",
    ]);
    expect(p.steps.map((s) => s.chip.label)).toEqual(["Given", "Post. 2", "I.16", "Unstated", "I.13", "Unstated", "Similarly"]);
    expect(plain(prose(I17, modern).steps.at(-1)!.runs)).toBe("In the same way, ∠BAC + ∠ACB < 180° and ∠CAB + ∠ABC < 180°.");
    expect(plain(p.conclusion)).toBe("Therefore the angles ABC, BCA are less than two right angles.");
    const now = prose(I17, modern);
    expect(plain(now.steps[3].runs)).toBe("Adding ∠ACB to both, ∠ACD + ∠ACB > ∠ABC + ∠BCA.");
    expect(plain(now.steps[5].runs)).toBe("Since ∠ACD + ∠ACB = 180°, ∠ABC + ∠BCA < 180°.");
    expect(plain(now.conclusion)).toBe("Hence ∠ABC + ∠BCA < 180°.");
  });
});
