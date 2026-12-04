// The proof as plain data, and the evaluation of its figure from the free points.

import { add, circleCircle, circleLine, dist, isLeftOf, scale, sub, type Vec } from "./geometry";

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
/**
 * A point where two objects meet (two circles, or a circle and a line). They may meet in several
 * points: each choice keeps some of them, and exactly one must be left (see CHOICES).
 */
export interface MeetPoint extends Base {
  kind: "meet";
  on: [string, string];
  choose: Choice[];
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
/**
 * A proposition called as one step (I.1 in I.2): its given points are bound to points here, and
 * its recipe runs on them whenever the figure is computed. Nothing of it is copied: what it
 * builds inside (its circles) is found in the scene under "I.1/…".
 */
export interface Call extends Base {
  kind: "call";
  proof: ProofModel;
  /** Its given points → points here. */
  inputs: Record<string, string>;
}
/** A point a call gives back (I.1's C, named D here). */
export interface CallPoint extends Base {
  kind: "result";
  call: string;
  /** Its name in the called proof. */
  of: string;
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
  | MeetPoint
  | Segment
  | Extension
  | LineEnd
  | Circle
  | Triangle
  | Call
  | CallPoint;

/** Objects that are points in the figure. */
export const isPoint = (o: GeoObject): boolean =>
  o.kind === "point" || o.kind === "meet" || o.kind === "end" || o.kind === "result";

/** An object a called proposition builds inside (I.2's circle γ inside I.3), as the figure draws it. */
export type Internal = GeoObject & {
  /** Its letter or name here, chosen not to clash with this proof's own ("D" may become "H"). */
  label: string;
};

/**
 * What calls build inside, by their ids in the scene ("I.2/γ"), with their references renamed:
 * drawn when the call is opened, and the circles faintly when its step is in focus. Calls a
 * called proof makes itself are left inside it.
 */
export function callInternals(model: Pick<ProofModel, "objects" | "steps">): Internal[] {
  const own = new Set(model.objects.map((o) => o.id));
  return model.steps.flatMap((step, at) => {
    if (step.kind !== "apply") return [];
    const n = (id: string) => step.renaming[id] ?? id;
    return step.proof.objects.flatMap((o): Internal[] => {
      const id = n(o.id);
      if (own.has(id) || o.kind === "call") return [];
      const base = { id, introducedAt: at, label: step.names[o.id] ?? o.id };
      switch (o.kind) {
        case "point":
        case "result":
          return [{ ...base, kind: "result", call: "", of: o.id }];
        case "meet":
          return [{ ...base, kind: "meet", on: [n(o.on[0]), n(o.on[1])], choose: o.choose.map((c) => renameChoice(c, n)) }];
        case "end":
          return [{ ...base, kind: "end", line: n(o.line) }];
        case "segment":
          return [{ ...base, kind: "segment", ends: [n(o.ends[0]), n(o.ends[1])], overlay: o.overlay }];
        case "extension":
          return [{ ...base, kind: "extension", from: n(o.from), through: n(o.through) }];
        case "circle":
          return [{ ...base, kind: "circle", center: n(o.center), through: n(o.through) }];
        case "triangle":
          return [{ ...base, kind: "triangle", vertices: o.vertices.map(n) as [string, string, string] }];
      }
    });
  });
}

/** Letters for points, as Euclid uses them (no I or J); names for circles. */
const LETTERS = [..."ABCDEFGHKLMNOPQRSTUVWXYZ"];
const GREEK = [..."αβγδεζηθκλμνξοπρστυφχψω"];

/**
 * How a called proof's objects are named here: what it shares with this proof by this proof's
 * names, and what it builds inside by its own, unless that clashes with a name used here; then by
 * the next free letter. Lines and triangles are named by their points.
 */
export function displayNames(step: Extract<Step, { kind: "apply" }>, objects: GeoObject[]): Record<string, string> {
  const own = new Set(objects.map((o) => o.id));
  const names: Record<string, string> = {};
  const inside = (o: GeoObject) => !own.has(step.renaming[o.id] ?? "") && o.kind !== "call";
  const points = step.proof.objects.filter((o) => isPoint(o));
  const circles = step.proof.objects.filter((o) => o.kind === "circle");
  for (const o of step.proof.objects) if (!inside(o)) names[o.id] = step.renaming[o.id];
  const taken = new Set([...objects.filter((o) => isPoint(o) || o.kind === "circle").map((o) => o.id)]);
  const pick = (list: GeoObject[], pool: string[]) => {
    const wanting = list.filter(inside);
    // Their own letter where it is free; the next free one otherwise.
    for (const o of wanting) if (!taken.has(o.id)) taken.add((names[o.id] = o.id));
    for (const o of wanting) if (!names[o.id]) taken.add((names[o.id] = pool.find((l) => !taken.has(l)) ?? o.id));
  };
  pick(points, LETTERS);
  pick(circles, GREEK);
  for (const o of step.proof.objects) {
    if (names[o.id] || !inside(o)) continue;
    names[o.id] = [...o.id].map((ch) => names[ch] ?? ch).join("");
  }
  return names;
}

/** Whether a point lies on a circle: the point it is drawn through, or a point where it meets something. */
export const liesOn = (objects: GeoObject[], point: string, circle: Circle): boolean =>
  circle.through === point || objects.some((o) => o.id === point && o.kind === "meet" && o.on.includes(circle.id));

// ---- Choosing among meeting points ---------------------------------------------------
// Each choice is a filter on the points where two objects meet. Adding one is one entry here
// (and a way to ask for it in the API). A choice must keep choosing the same point while the
// figure changes continuously: sides and order along a line do; distance alone may not.

export type Choice =
  /** On the left of the directed line from → to, on screen. */
  | { kind: "leftOf"; from: string; to: string }
  /** On the line, past this point (in the line's own direction). */
  | { kind: "beyond"; point: string }
  /** Not this point: the other meeting point. */
  | { kind: "otherThan"; point: string };

/** A straight line through a, in direction u (unit). */
export interface Line {
  a: Vec;
  u: Vec;
}

type ChoiceOf<K extends Choice["kind"]> = Extract<Choice, { kind: K }>;
interface ChoiceRule<K extends Choice["kind"]> {
  /** The points it refers to. */
  points(c: ChoiceOf<K>): string[];
  /** It only makes sense along a line (one of the two objects must be one). */
  needsLine?: boolean;
  keeps(q: Vec, c: ChoiceOf<K>, at: (id: string) => Vec, line?: Line): boolean;
  /** The same choice, with points renamed (when a proposition is reused). */
  rename(c: ChoiceOf<K>, n: (id: string) => string): ChoiceOf<K>;
}

const along = (l: Line, p: Vec) => (p.x - l.a.x) * l.u.x + (p.y - l.a.y) * l.u.y;

export const CHOICES: { [K in Choice["kind"]]: ChoiceRule<K> } = {
  leftOf: {
    points: (c) => [c.from, c.to],
    keeps: (q, c, at) => isLeftOf(q, at(c.from), at(c.to)),
    rename: (c, n) => ({ ...c, from: n(c.from), to: n(c.to) }),
  },
  beyond: {
    points: (c) => [c.point],
    needsLine: true,
    keeps: (q, c, at, line) => !!line && along(line, q) > along(line, at(c.point)) + 1e-9,
    rename: (c, n) => ({ ...c, point: n(c.point) }),
  },
  otherThan: {
    points: (c) => [c.point],
    keeps: (q, c, at) => dist(q, at(c.point)) > 1e-6,
    rename: (c, n) => ({ ...c, point: n(c.point) }),
  },
};

const rule = (c: Choice) => CHOICES[c.kind] as unknown as ChoiceRule<Choice["kind"]>;
export const choicePoints = (c: Choice): string[] => rule(c).points(c as never);
export const choiceNeedsLine = (c: Choice): boolean => !!rule(c).needsLine;
export const renameChoice = (c: Choice, n: (id: string) => string): Choice => rule(c).rename(c as never, n);

/** Where two shapes meet, and the line among them (for choices along it). */
export function meetingPoints(s1: Shape | null | undefined, s2: Shape | null | undefined): { points: Vec[]; line?: Line } | null {
  const asLine = (s: Shape): Line | null =>
    (s.kind === "segment" || s.kind === "ray") && dist(s.a, s.b) > 1e-9 ? { a: s.a, u: scale(sub(s.b, s.a), 1 / dist(s.a, s.b)) } : null;
  if (!s1 || !s2) return null;
  if (s1.kind === "circle" && s2.kind === "circle") return { points: circleCircle(s1.c, s1.r, s2.c, s2.r) };
  const [c, l] = s1.kind === "circle" ? [s1, s2] : [s2, s1];
  const line = c.kind === "circle" ? asLine(l) : null;
  if (c.kind !== "circle" || !line) return null;
  return { points: circleLine(c.c, c.r, line.a, line.u).map((t) => add(line.a, scale(line.u, t))), line };
}

/** The meeting points a point's choices leave, in a scene being built. */
export function chosen(o: MeetPoint, scene: Scene): Vec[] | null {
  const m = meetingPoints(scene.get(o.on[0]), scene.get(o.on[1]));
  if (!m) return null;
  const at = (id: string) => {
    const s = scene.get(id);
    if (s?.kind !== "point") throw new Error(`no point ${id}`);
    return s.p;
  };
  if (o.choose.some((c) => choicePoints(c).some((p) => scene.get(p)?.kind !== "point"))) return null;
  return m.points.filter((q) => o.choose.every((c) => rule(c).keeps(q, c as never, at, m.line)));
}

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

/**
 * Why a claim holds, found and checked by the builder: two radii of one circle (Def. 15), or the
 * equalities it follows from (C.N. 1: both equal to the same thing; C.N. 3: the whole and the
 * part taken away), among the claims made before and the conclusions of reused propositions.
 */
export type Grounds =
  | { kind: "radii"; circle: string; center: string }
  | { kind: "equalities"; facts: Equality[] };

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

/** "From AB the greater, AE has been cut off equal to CF the less." */
export interface CutOff {
  kind: "cutOff";
  segment: string;
  /** The line it is cut off from. */
  from: string;
  equalTo: string;
}

export type Conclusion = Equilateral | PlacedEqual | CutOff;

export type Step =
  | { kind: "given"; objects: string[]; justification: Justification }
  | { kind: "construct"; objects: string[]; justification: Justification }
  | { kind: "let"; objects: string[]; justification: Justification }
  | {
      kind: "claim";
      claim: Equality;
      /** How the author wrote the two segments ("CA" for the segment AC). */
      written: [string, string];
      grounds?: Grounds;
      objects: string[];
      justification: Justification;
    }
  | {
      kind: "apply";
      /** The proposition reused as this one step. */
      proof: ProofModel;
      /** Its object ids → ids in this proof (what it builds inside: "I.2/γ"). */
      renaming: Record<string, string>;
      /** Its object ids → how they are named here (see displayNames), once the proof is complete. */
      names: Record<string, string>;
      objects: string[];
      justification: Justification;
    };

export interface ProofModel {
  /** "I.1": book and proposition number. */
  id: string;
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
  if (c.kind === "cutOff") return [c.segment, c.from, c.equalTo];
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
export function evaluate(model: Pick<ProofModel, "objects">, free: Record<string, Vec> = {}): Scene {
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
      case "meet": {
        const left = chosen(o, scene);
        scene.set(o.id, left?.length ? { kind: "point", p: left[0] } : null);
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
      case "call": {
        // Run the called proof on the points bound to its givens; keep all it builds, by "call/id".
        const free: Record<string, Vec> = {};
        for (const [theirs, ours] of Object.entries(o.inputs)) {
          const p = pt(ours);
          if (!p) break;
          free[theirs] = p;
        }
        if (Object.keys(free).length !== Object.keys(o.inputs).length) break;
        for (const [id, shape] of evaluate(o.proof, free)) scene.set(`${o.id}/${id}`, shape);
        break;
      }
      case "result":
        scene.set(o.id, scene.get(`${o.call}/${o.of}`) ?? null);
        break;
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
    const onLine = [o.through, ...model.objects.filter((p) => p.kind === "meet" && p.on.includes(o.id)).map((p) => p.id)];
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
