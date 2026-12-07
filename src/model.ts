// The proof as plain data, and the evaluation of its figure from the free points.

import { add, circleCircle, circleLine, cross, dist, isLeftOf, lineLine, scale, sub, type Vec } from "./geometry";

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
/**
 * A point taken anywhere on a line ("let a point D be taken at random on AB"): where it lies along
 * the line, from its first end (0) to its other (1). The reader can slide it along.
 */
export interface AlongPoint extends Base {
  kind: "along";
  line: string;
  t: number;
}
/**
 * A point taken anywhere on the other side of a line from a point (I.12's D, across AB from C):
 * where it lies along the line (s, 0 at its first end, 1 at its other) and how far from it (d), both
 * in lengths of the line. The reader can move it anywhere on that side.
 */
export interface AcrossPoint extends Base {
  kind: "across";
  line: string;
  /** The point it is away from. */
  from: string;
  s: number;
  d: number;
}
/**
 * A given point held by conditions on another (I.4's E and F): at a given distance from a centre
 * (DE = AB), in a direction that is free (the reader turns it) or turned from a line by a given
 * angle (EDF = BAC, the same way round).
 */
export interface PolarPoint extends Base {
  kind: "polar";
  center: string;
  /** Its distance from the centre: the length of this line, or a set distance (I.14's D). */
  length: [string, string] | number;
  direction:
    | { kind: "free"; t: number }
    | { kind: "turned"; from: string; angle: [string, string, string] }
    /**
     * Straight on from `of` through the centre (I.14's D, in a straight line with CB), or turned
     * from there by `turn`, in radians (D off that line, while it is supposed not on it).
     */
    | { kind: "opposite"; of: string; turn: number };
}
/**
 * A given point held by two lengths from the ends of a known line (I.8's F: DF = AC, EF = BC): the
 * apex of a triangle on that line, on the side the layout puts it (on the left of base[0] → base[1],
 * on screen, or not).
 */
export interface ApexPoint extends Base {
  kind: "apex";
  base: [string, string];
  /** Its distances from base[0] and base[1]: the lengths of these lines. */
  lengths: [[string, string], [string, string]];
  left: boolean;
}
/**
 * A given point held by equal angles at the ends of a known line (I.6's A: ABC = ACB): where a
 * line from each end, turned off the base by its angle, meets the other. The angles are signed,
 * at base[0] from base[0] → base[1], at base[1] mirrored, so equal angles make them equal. Held,
 * they are one angle the reader turns; supposed otherwise (I.6: AB greater than AC), two.
 */
export interface RaisedPoint extends Base {
  kind: "raised";
  base: [string, string];
  angles: [number, number];
}
/** A triangle moved onto another (I.4): its vertices, and where they go, in order. */
export interface Superposition extends Base {
  kind: "superposition";
  moving: [string, string, string];
  onto: [string, string, string];
}
/** Angles are known by their names with this sign in front ("∠BAC"), apart from triangles ("BAC"). */
export const ANGLE = "∠";
/** An angle's name without the sign: "BAC". */
export const angleName = (id: string): string => (id.startsWith(ANGLE) ? id.slice(ANGLE.length) : id);

/** One right angle, as a magnitude: two right angles are "⊾+⊾". */
export const RIGHT = "⊾";
/**
 * A sum of magnitudes (angles, right angles), as one side of an equality: its parts' ids joined
 * with "+", in the order written ("∠CBA+∠ABE"). A single angle is a sum of one part.
 */
export const SUM = "+";
export const partsOf = (id: string): string[] => id.split(SUM);
export const sumOf = (parts: string[]): string => parts.join(SUM);

/** An angle, named by a point on each arm and its vertex in the middle ("∠BAC": vertex A). */
export interface Angle extends Base {
  kind: "angle";
  vertex: string;
  arms: [string, string];
}
/** A straight line produced beyond a point (Post. 2): from → through, and on past it. */
export interface Extension extends Base {
  kind: "extension";
  from: string;
  through: string;
  /**
   * How far it is produced past `through`, in lengths of from → through, when the author says
   * (I.5's BD); otherwise just past the last point found on it (I.2's DE).
   */
  reach?: number;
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
  /**
   * Which meeting points the caller needs, where the called proof leaves it open (Euclid's "a
   * point where they cut one another"): its points' choices, replaced. In them, "../A" is the
   * caller's point A (I.9 asks for I.1's C away from its own A).
   */
  choose?: Record<string, Choice[]>;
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
  | AlongPoint
  | AcrossPoint
  | PolarPoint
  | ApexPoint
  | RaisedPoint
  | MeetPoint
  | Segment
  | Extension
  | LineEnd
  | Circle
  | Triangle
  | Angle
  | Superposition
  | Call
  | CallPoint;

/** Objects that are points in the figure. */
export const isPoint = (o: GeoObject): boolean =>
  o.kind === "point" ||
  o.kind === "along" ||
  o.kind === "across" ||
  o.kind === "polar" ||
  o.kind === "apex" ||
  o.kind === "raised" ||
  o.kind === "meet" ||
  o.kind === "end" ||
  o.kind === "result";

/** Points the reader can move: the given ones, those taken anywhere on a line, and those turned freely. */
export const isFree = (o: GeoObject): boolean =>
  o.kind === "point" ||
  o.kind === "along" ||
  o.kind === "across" ||
  (o.kind === "polar" && o.direction.kind === "free") ||
  (o.kind === "raised" && o.angles[0] === o.angles[1]);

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
        case "along":
        case "across":
        case "polar":
        case "apex":
        case "raised":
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
        case "angle":
          return [{ ...base, kind: "angle", vertex: n(o.vertex), arms: [n(o.arms[0]), n(o.arms[1])] }];
        case "superposition":
          return [];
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
  // A line of this proof: as the author wrote it for the call (AC, for the segment CA).
  for (const o of step.proof.objects) if (!inside(o)) names[o.id] = step.written?.[step.renaming[o.id]] ?? step.renaming[o.id];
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
  | { kind: "otherThan"; point: string }
  /** On the other side of the line from → to than this point. */
  | { kind: "awayFrom"; point: string; from: string; to: string }
  /** On the same side of the line from → to as this point. */
  | { kind: "toward"; point: string; from: string; to: string };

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
  awayFrom: {
    points: (c) => [c.point, c.from, c.to],
    keeps: (q, c, at) => cross(at(c.from), at(c.to), q) * cross(at(c.from), at(c.to), at(c.point)) < 0,
    rename: (c, n) => ({ ...c, point: n(c.point), from: n(c.from), to: n(c.to) }),
  },
  toward: {
    points: (c) => [c.point, c.from, c.to],
    keeps: (q, c, at) => cross(at(c.from), at(c.to), q) * cross(at(c.from), at(c.to), at(c.point)) > 0,
    rename: (c, n) => ({ ...c, point: n(c.point), from: n(c.from), to: n(c.to) }),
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
  if (s1.kind !== "circle" && s2.kind !== "circle") {
    // Two straight lines, taken as far as they go: where they cross, if they are not parallel.
    const [l1, l2] = [asLine(s1), asLine(s2)];
    if (!l1 || !l2) return null;
    const p = lineLine(l1.a, l1.u, l2.a, l2.u);
    return { points: p ? [p] : [] };
  }
  const [c, l] = s1.kind === "circle" ? [s1, s2] : [s2, s1];
  const line = c.kind === "circle" ? asLine(l) : null;
  if (c.kind !== "circle" || !line) return null;
  return { points: circleLine(c.c, c.r, line.a, line.u).map((t) => add(line.a, scale(line.u, t))), line };
}

/** The caller's points, seen from inside a call ("../A"). */
export type Outside = (id: string) => Vec | null;
export const OUTSIDE = "../";

/** The meeting points a point's choices leave, in a scene being built (inside a call: `outside`). */
export function chosen(o: MeetPoint, scene: Scene, outside: Outside = () => null): Vec[] | null {
  const m = meetingPoints(scene.get(o.on[0]), scene.get(o.on[1]));
  if (!m) return null;
  const find = (id: string): Vec | null => {
    if (id.startsWith(OUTSIDE)) return outside(id.slice(OUTSIDE.length));
    const s = scene.get(id);
    return s?.kind === "point" ? s.p : null;
  };
  const at = (id: string) => {
    const p = find(id);
    if (!p) throw new Error(`no point ${id}`);
    return p;
  };
  if (o.choose.some((c) => choicePoints(c).some((p) => !find(p)))) return null;
  return m.points.filter((q) => o.choose.every((c) => rule(c).keeps(q, c as never, at, m.line)));
}

// ---- Steps -----------------------------------------------------------------

export type Justification =
  | { kind: "given" }
  | { kind: "by"; ref: string }
  | { kind: "unstated"; reason: string }
  /** A point taken anywhere: Euclid's "at random". */
  | { kind: "atRandom" }
  /** "If not": the other cases, supposed so as to be ruled out. */
  | { kind: "supposed" }
  /** "Similarly": the other cases, proved as the one written out is, and not written. */
  | { kind: "similarly" };

export interface Equality {
  kind: "eq";
  /** Segment or angle ids. */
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
  | { kind: "equalities"; facts: Equality[] }
  /** Things that coincide (C.N. 4): the pairs of points that do. */
  | { kind: "coincide"; points: [string, string][] }
  /**
   * Two triangles with a vertex each (I.4, I.8): the two sides about it, and either the angle
   * between them (I.4) or the base (I.8). A side equal to itself is common to both triangles.
   */
  | { kind: "triangles"; triangles: [string, string]; sides: [Equality, Equality]; angle?: Equality; base?: Equality }
  /**
   * Equals added to equals (C.N. 2): `base`, an equality established, or a whole angle and the
   * angles it is made of, seen in the figure (`whole`), with the same angles added to each side.
   */
  | { kind: "added"; base: Equality; whole: boolean; added: string[] }
  /** Equals taken from equals (C.N. 3): from an equality of sums, the same angles taken from each. */
  | { kind: "taken"; from: Equality; taken: string[] }
  /**
   * Two angles a straight line makes standing on another (I.13): together, two right angles. The
   * line standing, and the line it stands on.
   */
  | { kind: "onLine"; angles: [string, string]; standing: string; on: string }
  /** Vertical angles (I.15): one vertex, each arm running on from the other's. */
  | { kind: "vertical"; angles: [string, string] }
  /** The angles at the base of a triangle with two sides equal (I.5): the apex, and the sides, each opposite the angle on its side of the claim. */
  | { kind: "isosceles"; apex: string; sides: Equality };

/** One magnitude greater than another (I.16: ACD > BAE); `said` "less" when written the other way (I.17). */
export interface Unequal extends Greater {
  said?: "less";
}

/** Why one magnitude is greater than another. */
export type CompareGrounds =
  /**
   * The whole is greater than the part (C.N. 5): a whole angle and an angle inside it, and the
   * equality that puts the claimed one in the part's place, if any (I.16: ECF = BAE), or the
   * inequality that makes the part greater still than the claimed one (I.18: "much greater").
   */
  | { kind: "part"; whole: string; part: string; equal?: Equality; through?: Unequal }
  /** An exterior angle of a triangle, greater than an interior and opposite one (I.16). */
  | { kind: "exterior"; triangle: string }
  /** The same angles added to each side of an inequality: `from`, and what is added. */
  | { kind: "added"; from: Unequal; added: string[] }
  /**
   * One side of an inequality replaced by what it equals: `from`, and that equality; `whole`, when
   * what is replaced is a part of that side (I.20: DB, made of BA and AD, with AD = AC).
   */
  | { kind: "substituted"; from: Unequal; equal: Equality; whole?: boolean }
  /**
   * The greater angle of a triangle is subtended by the greater side (I.19): the triangle, as
   * named, and the angles shown unequal, named as written.
   */
  | { kind: "opposite"; triangle: string; angles: Unequal; written: [string, string] }
  /** The one case left when the others are ruled out (I.19: neither equal nor less, so greater). */
  | { kind: "remaining"; refuted: (Equality | Unequal)[] };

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

/** "The angle BAC has been bisected by the straight line AF." */
export interface BisectedAngle {
  kind: "bisectedAngle";
  angle: string;
  by: string;
  /** The two angles shown equal, which make up the whole. */
  halves: [string, string];
}

/** "The straight line AB has been bisected at D." */
export interface BisectedLine {
  kind: "bisectedLine";
  segment: string;
  at: string;
  /** The two parts shown equal. */
  halves: [string, string];
}

/**
 * Two triangles shown equal in every part (I.4): "the base BC is equal to the base EF, the triangle
 * ABC to the triangle DEF, and the remaining angles to the remaining angles".
 */
export interface Congruent {
  kind: "congruent";
  triangles: [string, string];
  base: [string, string];
  angles: [string, string][];
}

/** "The angle BAC is equal to the angle EDF" (I.8). */
export interface EqualAngles {
  kind: "equalAngles";
  angles: [string, string];
  /** The angles as the author wrote them ("AEC" for ∠CEA), where that differs from their ids. */
  written?: [string, string];
  /** Other angles concluded equal with them (I.5's FBC and GCB, under the base). */
  also?: { angles: [string, string]; written?: [string, string] }[];
}

/**
 * "CF has been drawn at right angles to AB from C" (I.11), "CH has been drawn perpendicular to AB"
 * (I.12): a line standing on another, the adjacent angles it makes shown right.
 */
export interface Perpendicular {
  kind: "perpendicular";
  line: string;
  to: string;
  /** Where it stands on the other line. */
  foot: string;
  /** The adjacent angles, shown equal and so right. */
  angles: [string, string];
}

/**
 * "The angles CBA, ABD are equal to two right angles" (I.13): the angles a line standing on
 * another makes with it, and those lines.
 */
export interface AngleSum {
  kind: "angleSum";
  angles: [string, string];
  standing: string;
  on: string;
}

/** Three points in a straight line (I.14: CB in a straight line with BD), or, `not`, not. */
export interface Straight {
  kind: "straight";
  points: [string, string, string];
  not?: boolean;
}

/** "The angle ACD is greater than the angle BAC" (I.16); "the angles ABC, BCA are less than two right angles" (I.17). */
export interface Unequality {
  kind: "unequal";
  claim: Unequal;
  /** How the author wrote the greater and the less ("BCA" for ∠ACB). */
  written?: [string, string];
}

/**
 * "There cannot be … another point" (I.7): C, on this side of the line AB, is the only point at
 * its distances from A and B; supposing another was found absurd.
 */
export interface OnlyOne {
  kind: "onlyOne";
  point: string;
  base: [string, string];
}

/** "AB is equal to AC" (I.6): two sides shown equal, by ruling out that either is greater. */
export interface EqualSides {
  kind: "equalSides";
  sides: [string, string];
  /** How the author wrote them. */
  written: [string, string];
}

export type Conclusion = OnlyOne | EqualSides | Equilateral | PlacedEqual | CutOff | BisectedAngle | BisectedLine | Congruent | EqualAngles | Perpendicular | AngleSum | Unequality | Straight;

/**
 * A hypothesis on the givens: one line greater than another (I.3: AB the greater, CF the less), or
 * one angle (I.13: CBA the greater, the case its proof is written for).
 */
export interface Greater {
  kind: "greater";
  greater: string;
  less: string;
}

/** An angle's size, in radians, less than two right angles. */
export const angleSize = (s: { v: Vec; a: Vec; b: Vec }): number => {
  const d = Math.atan2(s.a.y - s.v.y, s.a.x - s.v.x) - Math.atan2(s.b.y - s.v.y, s.b.x - s.v.x);
  return Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
};

/**
 * Whether one magnitude lies inside another on a figure, as a part in its whole: an angle at the same
 * vertex between the other's arms (I.7's DCB in ACD, while D is outside the triangle ACB); a line or a
 * triangle, by size.
 */
export function within(whole: string, part: string, scene: Scene): boolean {
  const [w, p] = [scene.get(whole), scene.get(part)];
  if (w?.kind !== "angle" || p?.kind !== "angle") return measure(w) > measure(p);
  if (dist(w.v, p.v) > 1e-6) return false;
  const dir = (q: Vec) => Math.atan2(q.y - w.v.y, q.x - w.v.x);
  const turn = (q: Vec) => {
    const d = dir(q) - dir(w.a);
    return Math.atan2(Math.sin(d), Math.cos(d));
  };
  const span = turn(w.b);
  const eps = 1e-6;
  return [p.a, p.b].every((q) => {
    const t = turn(q) * Math.sign(span);
    return t > -eps && t < Math.abs(span) + eps;
  }) && angleSize(p) < angleSize(w);
}

/** A line's length (a produced line's, to its end) or an angle's size, on a figure; NaN for anything else. */
export const measure = (s: Shape | null | undefined): number =>
  s?.kind === "segment" ? dist(s.a, s.b)
  : s?.kind === "ray" ? dist(s.a, s.end)
  : s?.kind === "angle" ? angleSize(s)
  // A triangle by its area (I.6: DBC, the less, inside ACB).
  : s?.kind === "triangle" ? Math.abs((s.pts[1].x - s.pts[0].x) * (s.pts[2].y - s.pts[0].y) - (s.pts[2].x - s.pts[0].x) * (s.pts[1].y - s.pts[0].y)) / 2
  : NaN;

/** Whether a hypothesis holds on a figure (a line that cannot be built holds nothing). */
export function holds(h: Greater, scene: Scene): boolean {
  return measure(scene.get(h.greater)) > measure(scene.get(h.less));
}

/** What a coincidence rests on: an equality (AB = DE puts B on E), both ends (BC on EF), or I.7. */
export type CoincidenceGrounds =
  | { kind: "equal"; fact: Equality; written?: [string, string] }
  | { kind: "ends" }
  /**
   * A vertex, once the base is placed (I.8's A on D, BC on EF): its sides equal to the other's, on
   * the same side of the base; no other point can have them (I.7). The sides as written from the
   * base (BA = ED, CA = FD), and the base it stands on now (EF).
   */
  | { kind: "apex"; sides: [Equality, Equality]; written: [[string, string], [string, string]]; base: string };

export type Step =
  | {
      kind: "given";
      objects: string[];
      /** What holds between the givens (I.4: AB = DE, AC = DF, BAC = EDF). */
      conditions?: Equality[];
      /** How the author wrote each condition's sides ("AC" for the segment CA). */
      written?: [string, string][];
      /** What must hold for the proof to go through, and which the figure keeps to while dragged. */
      hypotheses?: Greater[];
      /** How the author wrote each hypothesis's sides ("AC" for the segment CA). */
      hypothesesWritten?: [string, string][];
      justification: Justification;
    }
  /** "Let the triangle ABC be applied to DEF, A on D and AB on DE." */
  | { kind: "superpose"; superposition: string; objects: string[]; justification: Justification }
  /** "B will coincide with E, because AB is equal to DE": two points, or two lines (by their ids). */
  | { kind: "coincide"; what: [string, string]; grounds: CoincidenceGrounds; objects: string[]; justification: Justification }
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
  /**
   * "For, if not, AC is either equal to AB or less": the other cases, to be ruled out one by one
   * (I.19). Or a case the figure cannot have (I.14: BD not in a straight line with CB): the points
   * the givens held placed otherwise (`relaxes`), until the case ends in an absurdity.
   */
  | {
      kind: "suppose";
      cases: (Equality | Unequal | Straight)[];
      /** How the author wrote each case's two sides. */
      written: [string, string][];
      relaxes?: GeoObject[];
      /** What the case takes as so while it lasts (I.7: AD = AC, DB = CB, for a point D supposed). */
      assumes?: Equality[];
      objects: string[];
      justification: Justification;
    }
  /**
   * "The less to the greater: which is impossible" (C.N. 5): an equality shown inside the case,
   * between a whole and its part. The case ends here.
   */
  | {
      kind: "absurd";
      equal: Equality;
      whole: string;
      part: string;
      /** The whole and the part as the claim wrote them. */
      written: [string, string];
      /**
       * Shown both equal and greater (I.7: CDB = DCB, and much greater), not a whole equal to its
       * part: `whole` the greater, `part` the less.
       */
      both?: boolean;
      objects: string[];
      justification: Justification;
    }
  /**
   * "Now AC is not equal to AB; for then the angle ABC would also have been equal to the angle
   * ACB; but it is not": a case ruled out, what the reason would then give (`would`, its angles
   * named as written), and what is given or shown against it.
   */
  | {
      kind: "refute";
      case: Equality | Unequal;
      written: [string, string];
      would: Equality | Unequal;
      wouldWritten: [string, string];
      against: Unequal;
      objects: string[];
      justification: Justification;
    }
  /**
   * "Similarly it can be proved that the angle ACD is also greater than the angle ABC" (I.16): the
   * other cases, as Euclid names them, not proved here and not used later.
   */
  | { kind: "similarly"; claims: Unequal[]; written: [string, string][]; objects: string[]; justification: Justification }
  /** "The angle ACD is greater than the angle BAE": one magnitude greater than another. */
  | {
      kind: "compare";
      claim: Unequal;
      /** How the author wrote the greater and the less ("ABC+BCA"). */
      written: [string, string];
      grounds: CompareGrounds;
      objects: string[];
      justification: Justification;
    }
  /**
   * "Each of the angles DCF, ECF is right" (Def. 10): two adjacent angles on a straight line, shown
   * equal. `fact` is that equality; `on`, the line they stand on.
   */
  | { kind: "right"; angles: [string, string]; fact: Equality; on: string; objects: string[]; justification: Justification }
  | {
      kind: "apply";
      /** The proposition reused as this one step. */
      proof: ProofModel;
      /** Its object ids → ids in this proof (what it builds inside: "I.2/γ"). */
      renaming: Record<string, string>;
      /** Lines here as the author named them for the call, where the id reads otherwise ("AC" for CA). */
      written?: Record<string, string>;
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
export function equalityGroups(model: ProofModel, concluded = false): string[][] {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    const p = parent.get(x) ?? x;
    if (p === x) return x;
    const root = find(p);
    parent.set(x, root);
    return root;
  };
  for (const s of model.steps) {
    if (s.kind === "claim") parent.set(find(s.claim.left), find(s.claim.right));
    // What is given equal (I.4: AB = DE) is equal from the start.
    if (s.kind === "given") for (const c of s.conditions ?? []) parent.set(find(c.left), find(c.right));
  }
  // What the conclusion alone shows equal (I.6's AB and AC), once it is reached: before, a case may
  // suppose them unequal.
  const c = model.conclusion;
  if (concluded && c.kind === "equalSides") parent.set(find(c.sides[0]), find(c.sides[1]));
  const groups = new Map<string, string[]>();
  for (const o of model.objects) {
    if ((o.kind !== "segment" && o.kind !== "angle") || (!parent.has(o.id) && ![...parent.values()].includes(o.id))) continue;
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
  if (c.kind === "bisectedAngle") return [c.by];
  if (c.kind === "bisectedLine") return [c.segment, ...c.halves];
  if (c.kind === "congruent") return c.base;
  if (c.kind === "equalAngles" || c.kind === "angleSum" || c.kind === "unequal" || c.kind === "straight") return [];
  if (c.kind === "equalSides") return [...c.sides];
  if (c.kind === "onlyOne") return [];
  if (c.kind === "perpendicular") return [c.line];
  const [a, b, v] = c.vertices;
  return [segmentBetween(a, b), segmentBetween(b, v), segmentBetween(v, a)].filter((x): x is string => !!x);
}

// ---- Evaluation --------------------------------------------------------------

export type Shape =
  | { kind: "point"; p: Vec }
  | { kind: "segment"; a: Vec; b: Vec }
  | { kind: "circle"; c: Vec; r: number }
  | { kind: "triangle"; pts: [Vec, Vec, Vec] }
  /** An angle: its vertex, and a point on each arm. */
  | { kind: "angle"; v: Vec; a: Vec; b: Vec }
  /** A triangle moved: where its vertices are, and where they go. */
  | { kind: "motion"; from: [Vec, Vec, Vec]; to: [Vec, Vec, Vec] }
  /** A produced line: from a through b, drawn up to end. */
  | { kind: "ray"; a: Vec; b: Vec; end: Vec };

/** How far a produced line runs past the last point on it. */
export const LINE_OVERSHOOT = 36;

/** Shapes by object id; null when an object cannot be built in this configuration. */
export type Scene = Map<string, Shape | null>;

/**
 * Compute every object's shape from the positions of the free points.
 * Free points missing from `free` keep their initial position. For a point taken on a line, `free`
 * holds where it is along the line: t in x (see `placeAlong`).
 */
/**
 * Where the reader has put a point a case supposes (I.7's D), kept apart from the point's own
 * place: `free[SUPPOSED + "D"]`. It stands there only while the case is drawn.
 */
export const SUPPOSED = "case:";

export function evaluate(
  model: Pick<ProofModel, "objects">,
  free: Record<string, Vec> = {},
  /**
   * Called: where the caller puts its given points (`at`), the caller's choices among its meeting
   * points, and the caller's points they name. A choice keyed "I.1/C" is for a call of its own.
   */
  call?: { at?: Record<string, Vec>; choose?: Record<string, Choice[]>; outside: Outside },
  /** A case supposed (I.14: BD not in a straight line with CB): points placed otherwise while it lasts. */
  supposing?: GeoObject[],
): Scene {
  const scene: Scene = new Map();
  const pt = (id: string): Vec | null => {
    const s = scene.get(id);
    return s?.kind === "point" ? s.p : null;
  };

  for (const given of model.objects) {
    const relaxed = supposing?.find((x) => x.id === given.id);
    // Put by the reader, while the case lasts: where it was put.
    const put = relaxed && free[SUPPOSED + given.id];
    if (put) {
      scene.set(given.id, { kind: "point", p: put });
      continue;
    }
    const o = relaxed ?? given;
    // A given point the caller places (I.11's C, on its line here wherever the caller has it).
    const placed = call?.at?.[o.id];
    if (placed) {
      scene.set(o.id, { kind: "point", p: placed });
      continue;
    }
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
        const choose = call?.choose?.[o.id];
        const left = chosen(choose ? { ...o, choose } : o, scene, call?.outside);
        scene.set(o.id, left?.length ? { kind: "point", p: left[0] } : null);
        break;
      }
      case "along": {
        const l = scene.get(o.line);
        const t = free[o.id]?.x ?? o.t;
        scene.set(o.id, l?.kind === "segment" ? { kind: "point", p: add(l.a, scale(sub(l.b, l.a), t)) } : null);
        break;
      }
      case "polar": {
        const c = pt(o.center);
        const [l0, l1] = typeof o.length === "number" ? [null, null] : o.length.map(pt);
        const r = typeof o.length === "number" ? o.length : l0 && l1 ? dist(l0, l1) : null;
        let dir: number | null = null;
        if (o.direction.kind === "free") dir = free[o.id]?.x ?? o.direction.t;
        else if (o.direction.kind === "opposite") {
          const of = pt(o.direction.of);
          if (c && of) dir = Math.atan2(c.y - of.y, c.x - of.x) + o.direction.turn;
        } else {
          const from = pt(o.direction.from);
          const [a, v, b] = o.direction.angle.map(pt);
          if (c && from && a && v && b) {
            // The given angle, the same way round, turned from the line centre → from.
            const turn = Math.atan2(cross(v, a, b), (a.x - v.x) * (b.x - v.x) + (a.y - v.y) * (b.y - v.y));
            dir = Math.atan2(from.y - c.y, from.x - c.x) + turn;
          }
        }
        scene.set(o.id, c && r !== null && dir !== null ? { kind: "point", p: add(c, scale({ x: Math.cos(dir), y: Math.sin(dir) }, r)) } : null);
        break;
      }
      case "across": {
        const l = scene.get(o.line);
        const from = pt(o.from);
        const { x: s, y: d } = free[o.id] ?? { x: o.s, y: o.d };
        scene.set(o.id, l?.kind === "segment" && from ? { kind: "point", p: acrossAt(l.a, l.b, from, s, d) } : null);
        break;
      }
      case "raised": {
        const [b0, b1] = o.base.map(pt);
        // Held by one angle, the reader turns it (stored in x); supposed otherwise, two set angles.
        const [a0, a1] = o.angles[0] === o.angles[1] ? [free[o.id]?.x ?? o.angles[0], free[o.id]?.x ?? o.angles[1]] : o.angles;
        if (!b0 || !b1) {
          scene.set(o.id, null);
          break;
        }
        const d = Math.atan2(b1.y - b0.y, b1.x - b0.x);
        const u = { x: Math.cos(d + a0), y: Math.sin(d + a0) };
        const w = { x: Math.cos(d + Math.PI - a1), y: Math.sin(d + Math.PI - a1) };
        // b0 + s·u = b1 + r·w
        const den = u.x * w.y - u.y * w.x;
        const s = Math.abs(den) < 1e-12 ? -1 : ((b1.x - b0.x) * w.y - (b1.y - b0.y) * w.x) / den;
        scene.set(o.id, s > 0 ? { kind: "point", p: add(b0, scale(u, s)) } : null);
        break;
      }
      case "apex": {
        const [b0, b1] = o.base.map(pt);
        const [r0, r1] = o.lengths.map(([x, y]) => {
          const [p, q] = [pt(x), pt(y)];
          return p && q ? dist(p, q) : null;
        });
        const q = b0 && b1 && r0 !== null && r1 !== null ? circleCircle(b0, r0, b1, r1).find((m) => isLeftOf(m, b0, b1) === o.left) : undefined;
        scene.set(o.id, q ? { kind: "point", p: q } : null);
        break;
      }
      case "superposition": {
        const from = o.moving.map(pt);
        const to = o.onto.map(pt);
        const all = [...from, ...to];
        scene.set(o.id, all.every((p) => p) ? { kind: "motion", from: from as [Vec, Vec, Vec], to: to as [Vec, Vec, Vec] } : null);
        break;
      }
      case "angle": {
        const [v, a, b] = [o.vertex, ...o.arms].map(pt);
        scene.set(o.id, v && a && b ? { kind: "angle", v, a, b } : null);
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
        // The end is set below, once the points lying on the line are known; produced so far, it is set now.
        scene.set(o.id, a && b && dist(a, b) > 1e-9 ? { kind: "ray", a, b, end: o.reach !== undefined ? add(b, scale(sub(b, a), o.reach)) : b } : null);
        break;
      }
      case "call": {
        // Run the called proof on the points bound to its givens; keep all it builds, by "call/id".
        const at: Record<string, Vec> = {};
        for (const [theirs, ours] of Object.entries(o.inputs)) {
          const p = pt(ours);
          if (!p) break;
          at[theirs] = p;
        }
        if (Object.keys(at).length !== Object.keys(o.inputs).length) break;
        // Choices made further out for what this call builds inside ("I.11/I.1/C" → "I.1/C").
        const deeper = Object.entries(call?.choose ?? {}).flatMap(([k, v]) => (k.startsWith(`${o.id}/`) ? [[k.slice(o.id.length + 1), v]] : []));
        const choose = { ...o.choose, ...Object.fromEntries(deeper) };
        // A point further out ("../../A") is found through the caller's own caller.
        const outside: Outside = (id) => (id.startsWith(OUTSIDE) ? (call?.outside(id.slice(OUTSIDE.length)) ?? null) : pt(id));
        for (const [id, shape] of evaluate(o.proof, {}, { at, choose, outside })) scene.set(`${o.id}/${id}`, shape);
        break;
      }
      case "result":
        scene.set(o.id, scene.get(`${o.call}/${o.of}`) ?? null);
        break;
      case "end": {
        // Produced so far (I.5's D): placed now, so a point can be taken on it.
        const ray = scene.get(o.line);
        const line = model.objects.find((x) => x.id === o.line);
        if (line?.kind === "extension" && line.reach !== undefined) scene.set(o.id, ray?.kind === "ray" ? { kind: "point", p: ray.end } : null);
        break; // otherwise below
      }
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
    const produced = o.reach !== undefined ? dist(ray.a, ray.b) * (1 + o.reach) : -Infinity;
    ray.end = add(ray.a, scale(u, Math.max(tMax + LINE_OVERSHOOT, produced)));
  }
  for (const o of model.objects) {
    if (o.kind !== "end") continue;
    const ray = scene.get(o.line);
    scene.set(o.id, ray?.kind === "ray" ? { kind: "point", p: ray.end } : null);
  }
  return scene;
}

/**
 * Where a point taken on a line goes when dragged to p: the nearest place on its line, kept a
 * little way from the ends, as `evaluate` reads it from `free` (t in x).
 */
export function placeAlong(o: AlongPoint, scene: Scene, p: Vec): Vec {
  const l = scene.get(o.line);
  if (l?.kind !== "segment") return { x: o.t, y: 0 };
  const ab = sub(l.b, l.a);
  const len2 = Math.max(ab.x * ab.x + ab.y * ab.y, 1e-9);
  const t = ((p.x - l.a.x) * ab.x + (p.y - l.a.y) * ab.y) / len2;
  return { x: Math.min(Math.max(t, 0.06), 0.94), y: 0 };
}

/**
 * Whether two angles (as drawn) are the same angle under different names: one vertex, and arms that run the
 * same way from it (BAF and DAF, when D lies on AB). Seen on a figure, as Euclid's reader sees it.
 */
export function sameAngle(x: Shape | null | undefined, y: Shape | null | undefined): boolean {
  if (x?.kind !== "angle" || y?.kind !== "angle" || dist(x.v, y.v) > 1e-6) return false;
  const dir = (p: Vec, v: Vec) => Math.atan2(p.y - v.y, p.x - v.x);
  const same = (p: number, q: number) => Math.abs(Math.atan2(Math.sin(p - q), Math.cos(p - q))) < 1e-6;
  const [x1, x2, y1, y2] = [dir(x.a, x.v), dir(x.b, x.v), dir(y.a, y.v), dir(y.b, y.v)];
  return (same(x1, y1) && same(x2, y2)) || (same(x1, y2) && same(x2, y1));
}


/**
 * The point s along the line a → b and d away from it, on the side away from `from` (both in lengths
 * of the line). When `from` is on the line, on its right.
 */
function acrossAt(a: Vec, b: Vec, from: Vec, s: number, d: number): Vec {
  const len = dist(a, b);
  const u = scale(sub(b, a), 1 / Math.max(len, 1e-9));
  const n = { x: -u.y, y: u.x };
  const side = cross(a, b, from) < 0 ? -1 : 1;
  return add(add(a, scale(u, s * len)), scale(n, -side * d * len));
}

/** Where a point taken across a line goes when dragged to p: kept on its side, a little off the line. */
export function placeAcross(o: AcrossPoint, scene: Scene, p: Vec): Vec {
  const l = scene.get(o.line);
  const from = scene.get(o.from);
  if (l?.kind !== "segment" || from?.kind !== "point") return { x: o.s, y: o.d };
  const len = Math.max(dist(l.a, l.b), 1e-9);
  const u = scale(sub(l.b, l.a), 1 / len);
  const n = { x: -u.y, y: u.x };
  const side = cross(l.a, l.b, from.p) < 0 ? -1 : 1;
  const rel = sub(p, l.a);
  return { x: (rel.x * u.x + rel.y * u.y) / len, y: Math.max((-side * (rel.x * n.x + rel.y * n.y)) / len, 0.04) };
}

/** Where a point held by equal base angles goes when dragged to p: the angle at base[0], as `evaluate` reads it (in x). */
export function placeRaised(o: RaisedPoint, scene: Scene, p: Vec): Vec {
  const [b0, b1] = o.base.map((id) => scene.get(id));
  if (b0?.kind !== "point" || b1?.kind !== "point") return { x: o.angles[0], y: 0 };
  const t = Math.atan2(p.y - b0.p.y, p.x - b0.p.x) - Math.atan2(b1.p.y - b0.p.y, b1.p.x - b0.p.x);
  const a = Math.atan2(Math.sin(t), Math.cos(t));
  // Kept on its side of the base, short of a right angle (the two lines must meet).
  const side = Math.sign(o.angles[0]) || 1;
  return { x: side * Math.min(Math.max(Math.abs(a) * (Math.sign(a) === side ? 1 : 0), 0.05), Math.PI / 2 - 0.05), y: 0 };
}

/** Where a point turned about its centre goes when dragged to p: its direction, as `evaluate` reads it (in x). */
export function placePolar(o: PolarPoint, scene: Scene, p: Vec): Vec {
  const c = scene.get(o.center);
  if (c?.kind !== "point") return { x: o.direction.kind === "free" ? o.direction.t : 0, y: 0 };
  return { x: Math.atan2(p.y - c.p.y, p.x - c.p.x), y: 0 };
}

/**
 * The cases a proof supposes that its figure cannot have (I.14), each from its supposition to the
 * absurdity that ends it, with the points placed otherwise meanwhile.
 */
export function casesOf(model: Pick<ProofModel, "steps">): { from: number; to: number; relaxes: GeoObject[] }[] {
  return model.steps.flatMap((s, from) => {
    if (s.kind !== "suppose" || !s.relaxes) return [];
    const end = model.steps.findIndex((t, i) => i > from && t.kind === "absurd");
    return [{ from, to: end < 0 ? model.steps.length - 1 : end, relaxes: s.relaxes }];
  });
}

/** The points placed otherwise at a step, inside a case supposed (see `casesOf`). */
export const supposedAt = (model: Pick<ProofModel, "steps">, step: number): GeoObject[] | undefined =>
  casesOf(model).find((c) => step >= c.from && step <= c.to)?.relaxes;
