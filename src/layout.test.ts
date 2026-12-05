import { describe, expect, it } from "vitest";
import { evaluate } from "./model";
import { optimise, score } from "./layout";
import { PROOFS } from "../proofs/index";
import I3 from "../proofs/I.3";
import I9 from "../proofs/I.9";

describe("layout", () => {
  it("leaves out what the proof makes so: I.1's equal sides cost nothing", () => {
    const I1 = PROOFS.find((p) => p.id === "I.1")!;
    expect(score(I1, evaluate(I1)).terms.filter((t) => t.level === "misleading")).toEqual([]);
  });

  it("sees what a hand-made figure suggests: in I.9, AB looks equal to AC", () => {
    expect(score(I9, evaluate(I9)).terms.map((t) => t.what)).toContain("AB almost = AC");
  });

  it("sees three points almost in line, joined or not (I.2: A beside BC)", () => {
    const I2 = PROOFS.find((p) => p.id === "I.2")!;
    const aligned = evaluate(I2, { A: { x: 200, y: 300 }, B: { x: 400, y: 310 }, C: { x: 600, y: 300 } });
    expect(score(I2, aligned).terms.map((t) => t.what)).toContain("A, B, C almost in line");
    const { free } = optimise(I2);
    expect(score(I2, evaluate(I2, free)).terms.map((t) => t.what)).not.toContain("A, B, C almost in line");
  });

  it("refuses a figure that breaks a hypothesis", () => {
    const broken = evaluate(I3, { F: { x: 900, y: 0 } });
    expect(score(I3, broken).terms).toContainEqual({ level: "hard", what: "AB is not greater than CF", cost: 1 });
  });

  it("finds, for every proof, a figure that keeps its hypotheses and fits the frame, the same each time", () => {
    for (const m of PROOFS) {
      const { free, terms } = optimise(m, { samples: 120, starts: 3, steps: 150 });
      expect(terms.filter((t) => t.level === "hard"), m.id).toEqual([]);
      for (const p of Object.values(free)) if (p.y !== 0) expect(p.x >= 0 && p.x <= 800 && p.y >= 0 && p.y <= 600, m.id).toBe(true);
    }
    expect(optimise(I3, { samples: 60, starts: 1, steps: 50 }).free).toEqual(optimise(I3, { samples: 60, starts: 1, steps: 50 }).free);
  });
});
