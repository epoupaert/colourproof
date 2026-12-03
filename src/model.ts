// The proof as plain data, and the evaluation of its figure from the free points.

import { circleCircle, dist, isLeftOf, type Vec } from "./geometry";

// ---- Objects ---------------------------------------------------------------

interface Base {
  id: string;
  /** Index of the step that introduces the object in the figure. */
  introducedAt: number;
}

export interface FreePoint extends Base {
  kind: "point";
  initial: Vec;
}
export interface IntersectionPoint extends Base {
  kind: "intersection";
  circles: [string, string];
  /** Keep the intersection on the left of the directed line from → to (on screen). */
  leftOf: { from: string; to: string };
}
export interface Segment extends Base {
  kind: "segment";
  ends: [string, string];
}
export interface Circle extends Base {
  kind: "circle";
  center: string;
  through: string;
}
export interface Triangle extends Base {
  kind: "triangle";
  vertices: [string, string, string];
}

export type GeoObject = FreePoint | IntersectionPoint | Segment | Circle | Triangle;

// ---- Steps -----------------------------------------------------------------

export type Justification =
  | { kind: "given" }
  | { kind: "by"; ref: string }
  | { kind: "unstated"; reason: string };

export interface Equality {
  kind: "eq";
  /** Segment ids. */
  left: string;
  right: string;
}

export interface Equilateral {
  kind: "equilateral";
  vertices: [string, string, string];
}

export type Step =
  | { kind: "given"; objects: string[]; justification: Justification }
  | { kind: "construct"; objects: string[]; justification: Justification }
  | { kind: "let"; objects: string[]; justification: Justification }
  | { kind: "claim"; claim: Equality; because?: string; objects: string[]; justification: Justification };

export interface ProofModel {
  /** "I.1": book and proposition number. */
  id: string;
  statement: string;
  /** A few words naming the proposition, e.g. for the switcher. */
  title: string;
  /** In creation order, which is also a valid evaluation order. */
  objects: GeoObject[];
  steps: Step[];
  conclusion: Equilateral;
}

// ---- Evaluation --------------------------------------------------------------

export type Shape =
  | { kind: "point"; p: Vec }
  | { kind: "segment"; a: Vec; b: Vec }
  | { kind: "circle"; c: Vec; r: number }
  | { kind: "triangle"; pts: [Vec, Vec, Vec] };

/** Shapes by object id; null when an object cannot be built in this configuration. */
export type Scene = Map<string, Shape | null>;

/**
 * Compute every object's shape from the positions of the free points.
 * Free points missing from `free` keep their initial position.
 */
export function evaluate(model: ProofModel, free: Record<string, Vec> = {}): Scene {
  const scene: Scene = new Map();
  const pt = (id: string): Vec | null => {
    const s = scene.get(id);
    return s?.kind === "point" ? s.p : null;
  };

  for (const o of model.objects) {
    switch (o.kind) {
      case "point":
        scene.set(o.id, { kind: "point", p: free[o.id] ?? o.initial });
        break;
      case "segment": {
        const a = pt(o.ends[0]);
        const b = pt(o.ends[1]);
        scene.set(o.id, a && b ? { kind: "segment", a, b } : null);
        break;
      }
      case "circle": {
        const c = pt(o.center);
        const t = pt(o.through);
        scene.set(o.id, c && t ? { kind: "circle", c, r: dist(c, t) } : null);
        break;
      }
      case "intersection": {
        const c1 = scene.get(o.circles[0]);
        const c2 = scene.get(o.circles[1]);
        const from = pt(o.leftOf.from);
        const to = pt(o.leftOf.to);
        if (c1?.kind !== "circle" || c2?.kind !== "circle" || !from || !to) {
          scene.set(o.id, null);
          break;
        }
        const p = circleCircle(c1.c, c1.r, c2.c, c2.r).find((q) => isLeftOf(q, from, to));
        scene.set(o.id, p ? { kind: "point", p } : null);
        break;
      }
      case "triangle": {
        const [a, b, c] = o.vertices.map(pt);
        scene.set(o.id, a && b && c ? { kind: "triangle", pts: [a, b, c] } : null);
        break;
      }
    }
  }
  return scene;
}
