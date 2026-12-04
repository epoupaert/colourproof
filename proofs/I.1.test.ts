import { describe, expect, it } from "vitest";
import { by, circle, point, Post, proof, segment } from "../src/api";
import { dist, isLeftOf, vec, type Vec } from "../src/geometry";
import { evaluate, type Scene } from "../src/model";
import I1 from "./I.1";

const pointAt = (scene: Scene, id: string): Vec => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`${id} is not a point in the scene`);
  return s.p;
};

describe("I.1 model", () => {
  it("has the 8 steps of Euclid's proof, in order", () => {
    expect(I1.steps.map((s) => s.kind)).toEqual([
      "given",
      "construct",
      "construct",
      "let",
      "construct",
      "claim",
      "claim",
      "claim",
    ]);
    expect(I1.steps.map((s) => s.justification)).toEqual([
      { kind: "given" },
      { kind: "by", ref: "Post. 3" },
      { kind: "by", ref: "Post. 3" },
      { kind: "unstated", reason: "continuity" },
      { kind: "by", ref: "Post. 1" },
      { kind: "by", ref: "Def. 15" },
      { kind: "by", ref: "Def. 15" },
      { kind: "by", ref: "C.N. 1" },
    ]);
  });

  it("links each step to the objects it is about", () => {
    expect(I1.steps.map((s) => s.objects)).toEqual([
      ["AB"],
      ["α"],
      ["β"],
      ["C"],
      ["CA", "CB"],
      ["CA", "AB"],
      ["CB", "AB"],
      ["CA", "CB"],
    ]);
  });

  it("introduces each object at the right step; the triangle comes last", () => {
    const at = Object.fromEntries(I1.objects.map((o) => [o.id, o.introducedAt]));
    expect(at).toEqual({ A: 0, B: 0, AB: 0, α: 1, β: 2, C: 3, CA: 4, CB: 4, ABC: 7 });
  });

  it("concludes that ABC is equilateral", () => {
    expect(I1.conclusion).toEqual({ kind: "equilateral", vertices: ["A", "B", "C"] });
  });
});

describe("I.1 figure", () => {
  it("puts C above AB at the start position", () => {
    const C = pointAt(evaluate(I1), "C");
    expect(C.x).toBeCloseTo(400);
    expect(C.y).toBeCloseTo(380 - 100 * Math.sqrt(3));
  });

  it("keeps the triangle equilateral and C on the left of A→B wherever A and B are dragged", () => {
    const positions: Record<string, Vec>[] = [
      { A: vec(100, 500), B: vec(700, 120) },
      { A: vec(600, 300), B: vec(200, 310) }, // B left of A: C goes below on screen
      { A: vec(400, 100), B: vec(400, 500) }, // vertical
      { A: vec(399, 300), B: vec(401, 300) }, // very short
    ];
    for (const free of positions) {
      const scene = evaluate(I1, free);
      const [A, B, C] = ["A", "B", "C"].map((id) => pointAt(scene, id));
      const ab = dist(A, B);
      expect(dist(C, A)).toBeCloseTo(ab);
      expect(dist(C, B)).toBeCloseTo(ab);
      expect(isLeftOf(C, A, B)).toBe(true);
    }
  });

  it("cannot build C when A and B coincide", () => {
    const scene = evaluate(I1, { A: vec(300, 300), B: vec(300, 300) });
    expect(scene.get("C")).toBeNull();
    expect(scene.get("ABC")).toBeNull();
  });
});

describe("builder errors", () => {
  const start = () => proof("t", "test", { title: "test" }).layout({ A: [0, 0], B: [1, 0] }).given(segment("A", "B"));

  it("rejects unknown points and circles", () => {
    expect(() => start().construct(circle("Z").through("A").as("γ"), by(Post[1]))).toThrow(/Unknown point Z/);
    expect(() => start().let(point("C").on("α").on("β").leftOf("AB"), by(Post[1]))).toThrow(/Unknown object α/);
  });

  it("asks which intersection to take", () => {
    const b = start()
      .construct(circle("A").through("B").as("α"), by(Post[1]))
      .construct(circle("B").through("A").as("β"), by(Post[1]));
    expect(() => b.let(point("C").on("α").on("β"), by(Post[1]))).toThrow(/meet in 2 points; say which, e\.g\. \.leftOf/);
  });

  it("rejects duplicate names", () => {
    expect(() => start().construct(segment("A", "B"), by(Post[1]))).toThrow(/Duplicate object AB/);
  });
});
