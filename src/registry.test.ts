import { describe, expect, it } from "vitest";
import I1 from "../proofs/I.1";
import I2 from "../proofs/I.2";
import { register } from "./registry";

describe("registry", () => {
  it("works out what I.1 takes, gives and establishes", () => {
    const { capabilities: c } = register(I1);
    expect(c.takes).toEqual([{ kind: "segment", id: "AB", ends: ["A", "B"] }]);
    expect(c.inputs).toEqual(["A", "B"]);
    expect(c.gives).toEqual({ kind: "equilateral", points: ["C"], objects: ["CA", "CB", "ABC"] });
    expect(c.facts).toEqual([
      { kind: "eq", left: "CA", right: "CB" },
      { kind: "eq", left: "AB", right: "CA" },
      { kind: "eq", left: "AB", right: "CB" },
    ]);
    // Where the circles cut one another, above or below AB: a caller may choose.
    expect(c.open).toEqual([{ point: "C", side: { line: ["A", "B"] } }]);
  });

  it("works out what I.2 takes and gives", () => {
    const { capabilities: c } = register(I2);
    expect(c.takes.map((t) => t.id)).toEqual(["A", "BC"]);
    expect(c.gives).toEqual({ kind: "placedEqual", points: ["L"], objects: ["AL"] });
    expect(c.facts).toEqual([{ kind: "eq", left: "AL", right: "BC" }]);
    expect(c.open).toEqual([]);
  });

  it("calls a recipe on given positions", () => {
    const C = register(I1).call({ A: { x: 0, y: 0 }, B: { x: 2, y: 0 } }).get("C");
    expect(C?.kind).toBe("point");
    if (C?.kind === "point") expect(C.p.x).toBeCloseTo(1);
  });

  it("keeps one proof per id", () => {
    expect(register(I1)).toBe(register(I1));
    expect(() => register({ ...I1 })).toThrow(/already I.1/);
  });
});
