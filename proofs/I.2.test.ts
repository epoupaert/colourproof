import { describe, expect, it } from "vitest";
import { by, circle, extend, point, Post, proof, segment, triangle } from "../src/api";
import { dist, isLeftOf, vec, type Vec } from "../src/geometry";
import { evaluate, LINE_OVERSHOOT, type Scene } from "../src/model";
import I1 from "./I.1";
import I2 from "./I.2";

const pointAt = (scene: Scene, id: string): Vec => {
  const s = scene.get(id);
  if (s?.kind !== "point") throw new Error(`${id} is not a point in the scene`);
  return s.p;
};

describe("I.2 model", () => {
  it("has 12 steps, with I.1 reused as step 3", () => {
    expect(I2.steps.map((s) => s.kind)).toEqual([
      "given", "construct", "apply", "construct", "construct", "let",
      "construct", "let", "claim", "claim", "claim", "claim",
    ]);
    expect(I2.steps.map((s) => s.justification)).toEqual([
      { kind: "given" },
      { kind: "by", ref: "Post. 1" },
      { kind: "by", ref: "I.1" },
      { kind: "by", ref: "Post. 2" },
      { kind: "by", ref: "Post. 3" },
      { kind: "unstated", reason: "continuity" },
      { kind: "by", ref: "Post. 3" },
      { kind: "unstated", reason: "continuity" },
      { kind: "by", ref: "Def. 15" },
      { kind: "by", ref: "Def. 15" },
      { kind: "by", ref: "C.N. 3" },
      { kind: "by", ref: "C.N. 1" },
    ]);
  });

  it("links each step to its objects", () => {
    expect(I2.steps.map((s) => s.objects)).toEqual([
      ["A", "BC"],
      ["AB"],
      ["D", "DA", "DB", "DAB"],
      ["DE", "DF"],
      ["γ"],
      ["G"],
      ["δ"],
      ["L"],
      ["BC", "BG"],
      ["DL", "DG"],
      ["AL", "BG"],
      ["AL", "BC"],
    ]);
  });

  it("has three free points", () => {
    expect(I2.objects.filter((o) => o.kind === "point").map((o) => o.id)).toEqual(["A", "B", "C"]);
  });

  it("calls I.1 instead of copying it: one call, and the point it gives back", () => {
    const apply = I2.steps[2];
    if (apply.kind !== "apply") throw new Error("step 3 should reuse I.1");
    expect(apply.proof).toBe(I1);
    expect(apply.renaming).toEqual({
      A: "A", B: "B", C: "D", AB: "AB", α: "I.1/α", β: "I.1/β", CA: "DA", CB: "DB", ABC: "DAB",
    });
    const fromI1 = I2.objects.filter((o) => o.introducedAt === 2).map((o) => [o.kind, o.id]);
    expect(fromI1).toEqual([["call", "I.1"], ["result", "D"], ["segment", "DA"], ["segment", "DB"], ["triangle", "DAB"]]);
    // Nothing of I.1's own construction is copied in.
    expect(I2.objects.some((o) => o.kind === "circle" && o.id.startsWith("I.1"))).toBe(false);
  });

  it("finds D by running I.1 on A and B, wherever they are dragged", () => {
    const A = { x: 100, y: 300 }, B = { x: 260, y: 300 };
    const ours = evaluate(I2, { A, B, C: { x: 400, y: 200 } }).get("D");
    const theirs = evaluate(I1, { A, B }).get("C");
    expect(ours).toEqual(theirs);
  });

  it("adds the segments only named by claims as overlays", () => {
    const overlays = I2.objects.filter((o) => o.kind === "segment" && o.overlay).map((o) => [o.id, o.introducedAt]);
    expect(overlays).toEqual([["BG", 8], ["DL", 9], ["DG", 9], ["AL", 10]]);
  });

  it("concludes that AL is placed at A equal to BC", () => {
    expect(I2.conclusion).toEqual({ kind: "placedEqual", point: "A", segment: "AL", equalTo: "BC" });
  });
});

describe("I.2 figure", () => {
  // A on both sides of BC, far and near, BC in several directions.
  const positions: Record<string, Vec>[] = [
    {},
    { A: vec(310, 370), B: vec(400, 370), C: vec(530, 290) },
    { A: vec(500, 150), B: vec(400, 370), C: vec(530, 290) }, // A on the other side of BC
    { A: vec(100, 500), B: vec(600, 100), C: vec(650, 450) },
    { A: vec(450, 300), B: vec(400, 300), C: vec(200, 300) }, // all on one line
    { A: vec(300, 300), B: vec(301, 300), C: vec(500, 500) }, // A almost on B
  ];

  it("places AL equal to BC wherever A, B and C are", () => {
    for (const free of positions) {
      const s = evaluate(I2, free);
      const [A, B, C, L] = ["A", "B", "C", "L"].map((id) => pointAt(s, id));
      expect(dist(A, L)).toBeCloseTo(dist(B, C), 6);
    }
  });

  it("builds DAB exactly as I.1 builds ABC", () => {
    for (const free of positions) {
      const s2 = evaluate(I2, free);
      const s1 = evaluate(I1, { A: pointAt(s2, "A"), B: pointAt(s2, "B") });
      const D = pointAt(s2, "D");
      const C1 = pointAt(s1, "C");
      expect(D.x).toBeCloseTo(C1.x);
      expect(D.y).toBeCloseTo(C1.y);
      expect(isLeftOf(D, pointAt(s2, "A"), pointAt(s2, "B"))).toBe(true);
    }
  });

  it("puts G on DB produced past B, and L on DA produced past A", () => {
    for (const free of positions) {
      const s = evaluate(I2, free);
      const [A, B, D, G, L] = ["A", "B", "D", "G", "L"].map((id) => pointAt(s, id));
      // D, B, G in that order on one line; same for D, A, L.
      expect(dist(D, B) + dist(B, G)).toBeCloseTo(dist(D, G));
      expect(dist(D, A) + dist(A, L)).toBeCloseTo(dist(D, L));
    }
  });

  it("moves G and L continuously as A is dragged in small steps across BC", () => {
    let prev: { G: Vec; L: Vec } | null = null;
    for (let y = 100; y <= 500; y += 2) {
      const s = evaluate(I2, { A: vec(460, y) });
      const now = { G: pointAt(s, "G"), L: pointAt(s, "L") };
      if (prev) {
        expect(dist(prev.G, now.G)).toBeLessThan(10);
        expect(dist(prev.L, now.L)).toBeLessThan(10);
      }
      prev = now;
    }
  });

  it("runs each produced line a little past its last point, where its end is named", () => {
    const s = evaluate(I2);
    const [D, L, E] = ["D", "L", "E"].map((id) => pointAt(s, id));
    expect(dist(D, E)).toBeCloseTo(dist(D, L) + LINE_OVERSHOOT);
    expect(s.get("DE")).toMatchObject({ kind: "ray", end: E });
  });

  it("cannot build the construction when A is on B", () => {
    const s = evaluate(I2, { A: vec(400, 370), B: vec(400, 370) });
    for (const id of ["D", "DE", "G", "L"]) expect(s.get(id)).toBeNull();
  });
});

describe("builder errors for the new steps", () => {
  const start = () =>
    proof("t", { title: "test" }).layout({ A: [0, 0], B: [1, 0], C: [2, 0] }).given([point("A"), segment("B", "C")]);

  const joined = () => start().construct(segment("A", "B"), by(Post[1]));

  it("matches what is asked for against what the proposition constructs", () => {
    expect(() => joined().construct(triangle("D", "A", "B") as never, by(I1))).toThrow(
      /I\.1 constructs an equilateral triangle on a given straight line; ask for one/,
    );
    expect(() => joined().construct(circle("A").through("B") as never, by(I1))).toThrow(/ask for one/);
  });

  it("needs the line it is constructed on to be drawn", () => {
    expect(() => start().construct(triangle("D", "A", "B").equilateral(), by(I1))).toThrow(/no line AB .* join A and B first/);
    expect(() => joined().construct(triangle("D", "A", "C").equilateral(), by(I1))).toThrow(/no line AC/);
  });

  it("needs one new point, with the other two the ends of the line", () => {
    expect(() => joined().construct(triangle("D", "E", "B").equilateral(), by(I1))).toThrow(/one new point/);
    expect(() => joined().construct(triangle("C", "A", "B").equilateral(), by(I1))).toThrow(/one new point/);
  });

  it("asks which proposition constructs a triangle", () => {
    expect(() => joined().construct(triangle("D", "A", "B").equilateral() as never, by(Post[1]))).toThrow(
      /say which proposition/,
    );
  });

  it("asks which meeting point of a circle and a line to take", () => {
    const b = start()
      .construct(extend("A", "B").to("E"), by(Post[1]))
      .construct(circle("B").through("C").as("γ"), by(Post[1]));
    expect(() => b.let(point("G").on("γ").on("AE"), by(Post[1]))).toThrow(/beyond/);
  });

  it("needs a produced line to be named", () => {
    expect(() => start().construct(extend("A", "B"), by(Post[1]))).toThrow(/missing \.to/);
  });
});

describe("I.2 equalities", () => {
  it("groups the segments proven equal, and knows what the conclusion is about", async () => {
    const { conclusionSegments, equalityGroups } = await import("../src/model");
    expect(equalityGroups(I2)).toEqual([["BC", "BG", "AL"], ["DL", "DG"]]);
    expect(conclusionSegments(I2)).toEqual(["AL", "BC"]);
    expect(equalityGroups(I1)).toEqual([["AB", "CA", "CB"]]);
    expect(conclusionSegments(I1)).toEqual(["AB", "CB", "CA"]);
  });
});
