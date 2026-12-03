// The proof as plain data, and the evaluation of its figure from the free points.

import { add, circleCircle, circleLine, dist, isLeftOf, scale, sub, type Vec } from "./geometry";

// ---- Objects ---------------------------------------------------------------

interface Base {
  id: string;
  /** Index of the step that introduces the object in the figure. */
  introducedAt: number;
  /** Only serves inside a reused proposition (e.g. I.1's circles inside I.2): drawn faintly, on demand. */
  helper?: boolean;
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
  /** Named by a claim but never drawn by a construction (e.g. BG in I.2): drawn over the figure. */
  overlay?: boolean;
}
/** A straight line produced beyond a point (Post. 2): from → through, and on past it. */
export interface Extension extends Base {
  kind: "extension";
  from: string;
  through: string;
}
/** The named end of a produced line (E in "produce DA to E"); placed past the last point on the line. */
export interface LineEnd extends Base {
  kind: "end";
  line: string;
}
/** Where a circle meets a line, on the far side of a given point of the line. */
export interface CircleLinePoint extends Base {
  kind: "circleLine";
  circle: string;
  line: string;
  beyond: string;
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

export type GeoObject =
  | FreePoint
  | IntersectionPoint
  | CircleLinePoint
  | Segment
  | Extension
  | LineEnd
  | Circle
  | Triangle;

/** Objects that are points in the figure. */
export const isPoint = (o: GeoObject): boolean =>
  o.kind === "point" || o.kind === "intersection" || o.kind === "circleLine" || o.kind === "end";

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

/** "At the point A the straight line AL is placed equal to BC." */
export interface PlacedEqual {
  kind: "placedEqual";
  point: string;
  segment: string;
  equalTo: string;
}

export type Conclusion = Equilateral | PlacedEqual;

export type Step =
  | { kind: "given"; objects: string[]; justification: Justification }
  | { kind: "construct"; objects: string[]; justification: Justification }
  | { kind: "let"; objects: string[]; justification: Justification }
  | { kind: "claim"; claim: Equality; because?: string; objects: string[]; justification: Justification }
  | {
      kind: "apply";
      /** The proposition reused as this one step. */
      proof: ProofModel;
      /** Its object ids → ids in this proof. */
      renaming: Record<string, string>;
      objects: string[];
      justification: Justification;
    };

export interface ProofModel {
  /** "I.1": book and proposition number. */
  id: string;
  statement: string;
  /** A few words naming the proposition, e.g. for the switcher. */
  title: string;
  /** In creation order, which is also a valid evaluation order. */
  objects: GeoObject[];
  steps: Step[];
  conclusion: Conclusion;
}

// ---- Equalities ----------------------------------------------------------------

/** Segments proven equal, grouped: each claim joins its two segments' groups. */
export function equalityGroups(model: ProofModel): string[][] {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    const p = parent.get(x) ?? x;
    if (p === x) return x;
    const root = find(p);
    parent.set(x, root);
    return root;
  };
  for (const s of model.steps) {
    if (s.kind === "claim") parent.set(find(s.objects[0]), find(s.objects[1]));
  }
  const groups = new Map<string, string[]>();
  for (const o of model.objects) {
    if (o.kind !== "segment" || !parent.has(o.id) && ![...parent.values()].includes(o.id)) continue;
    const root = find(o.id);
    groups.set(root, [...(groups.get(root) ?? []), o.id]);
  }
  return [...groups.values()];
}

/** The segments the conclusion is about: the triangle's sides, or the placed line and the given one. */
export function conclusionSegments(model: ProofModel): string[] {
  const c = model.conclusion;
  const segmentBetween = (a: string, b: string) =>
    model.objects.find((o) => o.kind === "segment" && o.ends.includes(a) && o.ends.includes(b))?.id;
  if (c.kind === "placedEqual") return [c.segment, c.equalTo];
  const [a, b, v] = c.vertices;
  return [segmentBetween(a, b), segmentBetween(b, v), segmentBetween(v, a)].filter((x): x is string => !!x);
}

// ---- Evaluation --------------------------------------------------------------

export type Shape =
  | { kind: "point"; p: Vec }
  | { kind: "segment"; a: Vec; b: Vec }
  | { kind: "circle"; c: Vec; r: number }
  | { kind: "triangle"; pts: [Vec, Vec, Vec] }
  /** A produced line: from a through b, drawn up to end. */
  | { kind: "ray"; a: Vec; b: Vec; end: Vec };

/** How far a produced line runs past the last point on it. */
export const LINE_OVERSHOOT = 36;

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
      case "extension": {
        const a = pt(o.from);
        const b = pt(o.through);
        // The end is set below, once the points lying on the line are known.
        scene.set(o.id, a && b && dist(a, b) > 1e-9 ? { kind: "ray", a, b, end: b } : null);
        break;
      }
      case "circleLine": {
        const c = scene.get(o.circle);
        const line = scene.get(o.line);
        const beyond = pt(o.beyond);
        if (c?.kind !== "circle" || !line || (line.kind !== "ray" && line.kind !== "segment") || !beyond) {
          scene.set(o.id, null);
          break;
        }
        const u = scale(sub(line.b, line.a), 1 / dist(line.a, line.b));
        const tBeyond = (beyond.x - line.a.x) * u.x + (beyond.y - line.a.y) * u.y;
        const t = circleLine(c.c, c.r, line.a, u).find((t) => t > tBeyond + 1e-9);
        scene.set(o.id, t === undefined ? null : { kind: "point", p: add(line.a, scale(u, t)) });
        break;
      }
      case "end":
        break; // below
    }
  }

  // Produced lines run a little past the last point that lies on them; their end point sits there.
  for (const o of model.objects) {
    if (o.kind !== "extension") continue;
    const ray = scene.get(o.id);
    if (ray?.kind !== "ray") continue;
    const u = scale(sub(ray.b, ray.a), 1 / dist(ray.a, ray.b));
    const onLine = [o.through, ...model.objects.filter((p) => p.kind === "circleLine" && p.line === o.id).map((p) => p.id)];
    const tMax = Math.max(...onLine.map(pt).map((p) => (p ? (p.x - ray.a.x) * u.x + (p.y - ray.a.y) * u.y : 0)));
    ray.end = add(ray.a, scale(u, tMax + LINE_OVERSHOOT));
  }
  for (const o of model.objects) {
    if (o.kind !== "end") continue;
    const ray = scene.get(o.line);
    scene.set(o.id, ray?.kind === "ray" ? { kind: "point", p: ray.end } : null);
  }
  return scene;
}
