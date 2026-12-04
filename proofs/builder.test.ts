// The builder's checks: names in either order, choices among meeting points, and claims whose
// grounds are found and checked instead of written out.

import { describe, expect, it } from "vitest";
import { angle, assumed, atRandom, by, circle, CN, Def, eq, extend, greater, point, Post, proof, segment, triangle } from "../src/api";
import { register } from "../src/registry";
import I9 from "./I.9";
import { plain, prose } from "../src/prose";
import I2 from "./I.2";
import I3 from "./I.3";

/** A on the left, B on the right: the two circles of I.1 meet above and below AB. */
const twoCircles = () =>
  proof("t", { title: "test" })
    .layout({ A: [0, 0], B: [100, 0] })
    .given(segment("A", "B"))
    .construct(circle("A").through("B").as("α"), by(Post[3]))
    .construct(circle("B").through("A").as("β"), by(Post[3]));

/** A line from A through B, produced to E, and a circle about B meeting it on both sides of B. */
const lineAndCircle = () =>
  proof("t", { title: "test" })
    .layout({ A: [0, 0], B: [100, 0], C: [100, 50] })
    .given([point("A"), segment("B", "C")])
    .construct(extend("A", "B").to("E"), by(Post[2]))
    .construct(circle("B").through("C").as("γ"), by(Post[3]));

describe("names", () => {
  it("takes a segment's two points in either order, and writes it as the author did", () => {
    const m = twoCircles()
      .let(point("C").on("α").on("β").leftOf("AB"), by(Post[1]))
      .construct([segment("C", "A"), segment("C", "B")], by(Post[1]))
      .claim(eq("AC", "BA"), by("Def. 15"))
      .concludes(triangle("A", "B", "C").equilateral());
    const claim = m.steps.at(-1)!;
    expect(claim.objects).toEqual(["CA", "AB"]);
    expect(plain(prose(m).steps.at(-1)!.runs)).toBe("Since A is the centre of α, AC = BA.");
  });

  it("takes a produced line's two points in either order", () => {
    expect(() => lineAndCircle().let(point("G").on("γ").on("EA").beyond("B"), by(Post[1]))).not.toThrow();
  });
});

describe("choosing among meeting points", () => {
  it("asks which point when several are left, with an example", () => {
    expect(() => twoCircles().let(point("C").on("α").on("β"), by(Post[1]))).toThrow(/α and β meet in 2 points; say which, e\.g\. \.leftOf/);
    expect(() => lineAndCircle().let(point("G").on("γ").on("AE"), by(Post[1]))).toThrow(/2 points; say which, e\.g\. \.beyond/);
  });

  it("refuses choices that leave nothing", () => {
    const b = lineAndCircle().let(point("G").on("γ").on("AE").beyond("B"), by(Post[1]));
    expect(() => b.let(point("H").on("γ").on("AE").beyond("B").otherThan("G"), by(Post[1]))).toThrow(/no point .* is left/);
  });

  it("takes the other meeting point, and any choice through where()", () => {
    const b = lineAndCircle().let(point("G").on("γ").on("AE").beyond("B"), by(Post[1]));
    expect(() => b.let(point("H").on("γ").on("AE").otherThan("G"), by(Post[1]))).not.toThrow();
    expect(() => b.let(point("K").on("γ").on("AE").where({ kind: "beyond", point: "B" }), by(Post[1]))).not.toThrow();
  });

  it("refuses a choice along a line when there is none", () => {
    expect(() => twoCircles().let(point("C").on("α").on("β").beyond("A"), by(Post[1]))).toThrow(/needs a line/);
  });
});

describe("grounds of claims", () => {
  const withC = () =>
    twoCircles()
      .let(point("C").on("α").on("β").leftOf("AB"), by(Post[1]))
      .construct([segment("C", "A"), segment("C", "B")], by(Post[1]));

  it("checks radii of one circle (Def. 15)", () => {
    expect(() => withC().claim(eq("CA", "CB"), by("Def. 15"))).toThrow(/CA and CB are not radii of one circle/);
  });

  it("checks things equal to the same thing (C.N. 1)", () => {
    expect(() => withC().claim(eq("CA", "AB"), by("Def. 15")).claim(eq("CA", "CB"), by("C.N. 1"))).toThrow(
      /nothing established is equal to both/,
    );
  });

  it("checks equals taken from equals (C.N. 3)", () => {
    expect(() => withC().claim(eq("CA", "CB"), by("C.N. 3"))).toThrow(/no equals taken from equals leave CA and CB/);
  });

  it("finds what I.2's claims rest on, including I.1's conclusion", () => {
    const grounds = I2.steps.filter((s) => s.kind === "claim").map((s) => (s.kind === "claim" ? s.grounds : null));
    expect(grounds).toEqual([
      { kind: "radii", circle: "γ", center: "B" },
      { kind: "radii", circle: "δ", center: "D" },
      {
        kind: "equalities",
        facts: [
          { kind: "eq", left: "DL", right: "DG" },
          { kind: "eq", left: "DA", right: "DB" },
        ],
      },
      {
        kind: "equalities",
        facts: [
          { kind: "eq", left: "AL", right: "BG" },
          { kind: "eq", left: "BC", right: "BG" },
        ],
      },
    ]);
  });
});

describe("layout and conclusions", () => {
  it("places the points first, and only the ones the proof uses", () => {
    expect(() => proof("t", { title: "test" }).given(segment("A", "B"))).toThrow(/place the points first/);
    expect(() => proof("t", { title: "test" }).layout({ A: [0, 0] }).given(segment("A", "B"))).toThrow(
      /no position for point B/,
    );
    // A point taken at random is placed too, so the check waits for the end.
    expect(() =>
      proof("t", { title: "test" })
        .layout({ A: [0, 0], B: [100, 0], C: [150, 50], Z: [2, 0] })
        .given([point("A"), segment("B", "C")])
        .construct(segment("A", "D").from("A").equals("BC"), by(I2))
        .concludes(segment("A", "D").from("A").equals("BC")),
    ).toThrow(/Z is not in the proof/);
  });

  it("says what a conclusion is missing", () => {
    const b = () =>
      lineAndCircle().let(point("G").on("γ").on("AE").beyond("B"), assumed("continuity")).claim(eq("BG", "BC"), by(Def[15]));
    expect(() => b().concludes(triangle("A", "B", "C"))).toThrow(/e\.g\. \.equilateral\(\)/);
    expect(() => b().concludes(segment("B", "G").equals("BC"))).toThrow(/which end of BG is placed/);
    expect(() => b().concludes(segment("B", "G").from("B"))).toThrow(/what BG equals/);
    const m = b().concludes(segment("G", "B").from("B").equals("CB"));
    expect(m.conclusion).toEqual({ kind: "placedEqual", point: "B", segment: "BG", equalTo: "BC" });
  });

  it("only accepts reasons that exist", () => {
    // Checked by the type checker only: none of these is run.
    const never = () => {
      // @ts-expect-error Euclid has no fourth postulate here
      by(Post[4]);
      // @ts-expect-error nor a second common notion
      by(CN[2]);
      // @ts-expect-error a reason must be one of the references
      by("Post. 9");
    };
    expect(typeof never).toBe("function");
  });
});

describe("hypotheses", () => {
  const two = (cf: [number, number]) =>
    proof("t", { title: "test" }).layout({ A: [0, 0], B: [200, 0], C: [0, 100], F: cf });

  it("checks a hypothesis on the figure as placed", () => {
    expect(() => two([300, 100]).given([segment("A", "B"), segment("C", "F")], greater("AB", "CF"))).toThrow(/AB is not greater than CF/);
    expect(() => two([100, 100]).given([segment("A", "B"), segment("C", "F")], greater("AB", "CF"))).not.toThrow();
  });

  it("passes a proposition's hypotheses on to whoever calls it, in the caller's names", () => {
    expect(register(I3).capabilities.requires).toEqual([{ kind: "greater", greater: "AB", less: "CF" }]);
    expect(register(I9).capabilities.requires).toEqual([{ kind: "greater", greater: "AC", less: "AD" }]);
  });

  it("refuses a call whose hypotheses the figure does not meet", () => {
    // D taken beyond the length of AC: AD cannot be cut off from AC.
    const b = proof("t", { title: "test" })
      .layout({ A: [0, 0], B: [300, 300], C: [100, 0], D: [200, 200] })
      .given(angle("B", "A", "C"))
      .let(point("D").on("AB"), atRandom());
    expect(() => b.construct(segment("A", "E").on("AC").equals("AD"), by(I3))).toThrow(/by\(I\.3\): it needs AC greater than AD/);
  });
});
