// The builder's checks: names in either order, choices among meeting points, and claims whose
// grounds are found and checked instead of written out.

import { describe, expect, it } from "vitest";
import { by, circle, eq, extend, point, proof, segment } from "../src/api";
import { plain, prose } from "../src/prose";
import I2 from "./I.2";

/** A on the left, B on the right: the two circles of I.1 meet above and below AB. */
const twoCircles = () =>
  proof("t", "test", { title: "test" })
    .given(segment("A", "B"), { A: [0, 0], B: [100, 0] })
    .construct(circle("A").through("B").as("α"), by("Post. 3"))
    .construct(circle("B").through("A").as("β"), by("Post. 3"));

/** A line from A through B, produced to E, and a circle about B meeting it on both sides of B. */
const lineAndCircle = () =>
  proof("t", "test", { title: "test" })
    .given([point("A"), segment("B", "C")], { A: [0, 0], B: [100, 0], C: [100, 50] })
    .construct(extend("A", "B").to("E"), by("Post. 2"))
    .construct(circle("B").through("C").as("γ"), by("Post. 3"));

describe("names", () => {
  it("takes a segment's two points in either order, and writes it as the author did", () => {
    const m = twoCircles()
      .let(point("C").on("α").on("β").leftOf("AB"), by("x"))
      .construct([segment("C", "A"), segment("C", "B")], by("Post. 1"))
      .claim(eq("AC", "BA"), by("Def. 15"))
      .qef({ kind: "equilateral", vertices: ["A", "B", "C"] });
    const claim = m.steps.at(-1)!;
    expect(claim.objects).toEqual(["CA", "AB"]);
    expect(plain(prose(m).steps.at(-1)!.runs)).toBe("Since A is the centre of α, AC = BA.");
  });

  it("takes a produced line's two points in either order", () => {
    expect(() => lineAndCircle().let(point("G").on("γ").on("EA").beyond("B"), by("x"))).not.toThrow();
  });
});

describe("choosing among meeting points", () => {
  it("asks which point when several are left, with an example", () => {
    expect(() => twoCircles().let(point("C").on("α").on("β"), by("x"))).toThrow(/α and β meet in 2 points; say which, e\.g\. \.leftOf/);
    expect(() => lineAndCircle().let(point("G").on("γ").on("AE"), by("x"))).toThrow(/2 points; say which, e\.g\. \.beyond/);
  });

  it("refuses choices that leave nothing", () => {
    const b = lineAndCircle().let(point("G").on("γ").on("AE").beyond("B"), by("x"));
    expect(() => b.let(point("H").on("γ").on("AE").beyond("B").otherThan("G"), by("x"))).toThrow(/no point .* is left/);
  });

  it("takes the other meeting point, and any choice through where()", () => {
    const b = lineAndCircle().let(point("G").on("γ").on("AE").beyond("B"), by("x"));
    expect(() => b.let(point("H").on("γ").on("AE").otherThan("G"), by("x"))).not.toThrow();
    expect(() => b.let(point("K").on("γ").on("AE").where({ kind: "beyond", point: "B" }), by("x"))).not.toThrow();
  });

  it("refuses a choice along a line when there is none", () => {
    expect(() => twoCircles().let(point("C").on("α").on("β").beyond("A"), by("x"))).toThrow(/needs a line/);
  });
});

describe("grounds of claims", () => {
  const withC = () =>
    twoCircles()
      .let(point("C").on("α").on("β").leftOf("AB"), by("x"))
      .construct([segment("C", "A"), segment("C", "B")], by("Post. 1"));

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
