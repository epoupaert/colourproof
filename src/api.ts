// The fluent API used to write a proof. It builds a ProofModel (plain data).

import { cross, dist, isLeftOf, vec, type Vec } from "./geometry";
import type { AssumptionName, RefName } from "./references";
import type { Perpendicular } from "./model";
import { register } from "./registry";
import {
  ANGLE,
  angleSize,
  displayNames,
  measure,
  partsOf,
  RIGHT,
  SUM,
  sumOf,
  type AngleSum,
  type CompareGrounds,
  type Straight,
  casesOf,
  type Unequal,
  holds,
  type Greater,
  OUTSIDE,
  sameAngle,
  type Angle,
  type BisectedAngle,
  type BisectedLine,
  type CoincidenceGrounds,
  type Congruent,
  type CutOff,
  type EqualAngles,
  type Scene,
  type Shape,
  choiceNeedsLine,
  choicePoints,
  chosen,
  evaluate,
  placeAcross,
  isPoint,
  liesOn,
  type Choice,
  type Circle,
  type Conclusion,
  type Equality,
  type Equilateral,
  type GeoObject,
  type Grounds,
  type Justification,
  type PlacedEqual,
  type ProofModel,
  type Step,
} from "./model";

// ---- Specs: descriptions of objects before they enter a proof --------------

/** A segment between two points. As a conclusion: `segment("A", "L").from("A").equals("BC")`. */
export class SegmentSpec {
  readonly kind = "segment";
  constructor(
    readonly ends: [string, string],
    readonly at?: string,
    readonly equalTo?: string,
    readonly within?: string,
    readonly midpoint?: string,
    readonly perpendicular?: string,
    readonly side?: string,
  ) {}
  private with(o: Partial<Pick<SegmentSpec, "at" | "equalTo" | "within" | "midpoint" | "perpendicular" | "side">>): SegmentSpec {
    const m = { ...this, ...o };
    return new SegmentSpec(this.ends, m.at, m.equalTo, m.within, m.midpoint, m.perpendicular, m.side);
  }
  /** It starts at this point (one of its ends): "at the point A, AL …". */
  from(point: string): SegmentSpec {
    return this.with({ at: point });
  }
  /** It is equal to this segment. */
  equals(other: string): SegmentSpec {
    return this.with({ equalTo: other });
  }
  /** It lies on this line, from one of its ends: "AE, cut off from AB". */
  on(line: string): SegmentSpec {
    return this.with({ within: line });
  }
  /** As a conclusion: it has been cut in half at this point. */
  bisectedAt(point: string): SegmentSpec {
    return this.with({ midpoint: point });
  }
  /** It stands at right angles on this line (I.11, I.12). */
  perpendicularTo(line: string): SegmentSpec {
    return this.with({ perpendicular: line });
  }
  /** Drawn on the side of the line where this point is (I.13's BE, on A's side of CD). */
  toward(point: string): SegmentSpec {
    return this.with({ side: point });
  }
}

export class CircleSpec {
  readonly kind = "circle";
  constructor(
    readonly center: string,
    readonly throughPoint?: string,
    readonly name?: string,
  ) {}
  /** The circle passes through this point (its radius is the distance to the centre). */
  through(point: string): CircleSpec {
    return new CircleSpec(this.center, point, this.name);
  }
  /** Name the circle, e.g. "α". */
  as(name: string): CircleSpec {
    return new CircleSpec(this.center, this.throughPoint, name);
  }
}

/**
 * A point where two objects meet: `point("C").on("α").on("β").leftOf("AB")`. When they meet in
 * several points, choices say which one (each is an entry of CHOICES in the model).
 */
export class PointSpec {
  readonly kind = "point";
  constructor(
    readonly name: string,
    readonly onObjects: readonly string[] = [],
    readonly choices: readonly Choice[] = [],
  ) {}
  /** The point lies on this circle or line. */
  on(id: string): PointSpec {
    return new PointSpec(this.name, [...this.onObjects, id], this.choices);
  }
  /** Any choice, including ones without a method of their own. */
  where(choice: Choice): PointSpec {
    return new PointSpec(this.name, this.onObjects, [...this.choices, choice]);
  }
  /** The one on the left of the direction A → B ("AB"), on screen. */
  leftOf(direction: string): PointSpec {
    const [from, to] = [...direction];
    return this.where({ kind: "leftOf", from, to });
  }
  /** The one on the line past this point. */
  beyond(point: string): PointSpec {
    return this.where({ kind: "beyond", point });
  }
  /** The one that is not this point. */
  otherThan(point: string): PointSpec {
    return this.where({ kind: "otherThan", point });
  }
  /** On the other side of a line from this point (I.12: D, across AB from C). */
  awayFrom(point: string, line: string): PointSpec {
    const [from, to] = [...line];
    return this.where({ kind: "awayFrom", point, from, to });
  }
}

export class ExtendSpec {
  readonly kind = "extend";
  constructor(
    readonly from: string,
    readonly through: string,
    readonly end?: string,
  ) {}
  /** Name the end of the produced line ("produce DA to E"). The line is then called DE. */
  to(end: string): ExtendSpec {
    return new ExtendSpec(this.from, this.through, end);
  }
}

/**
 * A triangle: constructed by a proposition, `triangle("D", "A", "B").equilateral()` (D is new,
 * on the segment AB, on the left of A → B as I.1 places it), or concluded.
 */
export class TriangleSpec {
  readonly kind = "triangle";
  constructor(
    readonly vertices: [string, string, string],
    readonly isEquilateral = false,
    readonly away?: string,
    readonly congruent?: TriangleSpec,
  ) {}
  equilateral(): TriangleSpec {
    return new TriangleSpec(this.vertices, true, this.away);
  }
  /** Constructed on the side of its line away from this point (DEF away from A, in I.9). */
  awayFrom(point: string): TriangleSpec {
    return new TriangleSpec(this.vertices, this.isEquilateral, point);
  }
  /** As a conclusion: equal to this triangle in every part, vertex to vertex in order (I.4). */
  congruentTo(other: TriangleSpec): TriangleSpec {
    return new TriangleSpec(this.vertices, this.isEquilateral, this.away, other);
  }
}

/**
 * An angle, named as Euclid names it: a point on one arm, the vertex, a point on the other
 * (`angle("B", "A", "C")`). Given, it brings its two arms; as a conclusion or a construction,
 * `.bisectedBy("AF")`; a bisecting line that runs on to a line already drawn, `.meeting("AB")`.
 */
export class AngleSpec {
  readonly kind = "angle";
  constructor(
    readonly points: [string, string, string],
    readonly by?: string,
    readonly meets?: string,
    readonly equalTo?: string,
  ) {}
  get vertex(): string {
    return this.points[1];
  }
  get arms(): [string, string] {
    return [this.points[0], this.points[2]];
  }
  get name(): string {
    return this.points.join("");
  }
  /** It is cut in two equal angles by this straight line, from its vertex. */
  bisectedBy(line: string): AngleSpec {
    return new AngleSpec(this.points, line, this.meets, this.equalTo);
  }
  /** The bisecting line ends where it meets this line. */
  meeting(line: string): AngleSpec {
    return new AngleSpec(this.points, this.by, line, this.equalTo);
  }
  /** As a conclusion: it is equal to this angle (I.8: `angle("B", "A", "C").equals("EDF")`). */
  equals(other: string): AngleSpec {
    return new AngleSpec(this.points, this.by, this.meets, other);
  }
}

export const segment = (a: string, b: string): SegmentSpec => new SegmentSpec([a, b]);
export const angle = (a: string, vertex: string, b: string): AngleSpec => new AngleSpec([a, vertex, b]);
export const circle = (center: string): CircleSpec => new CircleSpec(center);
export const point = (name: string): PointSpec => new PointSpec(name);
/** Produce the straight line from → through beyond `through` (Post. 2). */
export const extend = (from: string, through: string): ExtendSpec => new ExtendSpec(from, through);
export const triangle = (a: string, b: string, c: string): TriangleSpec => new TriangleSpec([a, b, c]);

// ---- Reasons ----------------------------------------------------------------------
// Typed, so a reason that doesn't exist is caught as it is written: by(Post[3]), by(Def[15]),
// by(CN[1]), by(I1).

/** Euclid's postulates. */
export const Post = { 1: "Post. 1", 2: "Post. 2", 3: "Post. 3" } as const satisfies Record<number, RefName>;
/** Euclid's definitions. */
export const Def = { 10: "Def. 10", 15: "Def. 15" } as const satisfies Record<number, RefName>;
/** Euclid's common notions. */
export const CN = { 1: "C.N. 1", 2: "C.N. 2", 3: "C.N. 3", 4: "C.N. 4", 5: "C.N. 5" } as const satisfies Record<number, RefName>;
/** Propositions cited for what they state (a theorem used in a claim, like I.4 in I.10). */
export const Prop = { 4: "I.4", 5: "I.5", 7: "I.7", 8: "I.8", 13: "I.13", 15: "I.15", 16: "I.16", 18: "I.18", 19: "I.19" } as const satisfies Record<number, RefName>;

/** A reference given as a proposition (`by(I1)`): what it constructs is brought in as one step. */
export type ByProposition = Justification & { proof: ProofModel };

/** The reason for a step: a postulate, definition or common notion (Post[3]), or a proposition (I1). */
export function by(ref: ProofModel): ByProposition;
export function by(ref: RefName): Justification;
export function by(ref: RefName | ProofModel): Justification | ByProposition {
  return typeof ref === "string" ? { kind: "by", ref } : { kind: "by", ref: ref.id, proof: ref };
}
/** What Euclid takes for granted without stating it: assumed("continuity"). */
export const assumed = (reason: AssumptionName): Justification => ({ kind: "unstated", reason });
/** A point taken anywhere on a line: Euclid's "at random". */
export const atRandom = (): Justification => ({ kind: "atRandom" });

/** "△ABC": a triangle as a magnitude, in a claim (I.6: the triangle DBC equal to the triangle ACB). */
export const TRIANGLE = "△";
export const eq = (left: string | TriangleSpec, right: string | TriangleSpec): Equality => {
  const name = (x: string | TriangleSpec) => (typeof x === "string" ? x : TRIANGLE + x.vertices.join(""));
  return { kind: "eq", left: name(left), right: name(right) };
};
/** Angles taken together, as one side of an equality: `sum("CBA", "ABE")`. */
export const sum = (...angles: string[]): string => sumOf(angles);
/** Two right angles, as one side of an equality (I.13). */
export const twoRightAngles = sumOf([RIGHT, RIGHT]);
/** Three points in a straight line: `straight("C", "B", "D")`, CB in a straight line with BD (I.14). */
export const straight = (a: string, b: string, c: string): Straight => ({ kind: "straight", points: [a, b, c] });
/** That no other point is as C is (I.7), as a conclusion: `only("C")`. */
export const only = (point: string) => ({ kind: "onlyOne" as const, point });
/** The case that it is not so, to be supposed and ruled out: `not(straight("C", "B", "D"))`. */
export const not = (s: Straight): Straight => ({ ...s, not: !s.not });
/** A hypothesis: the first line is greater than the second (I.3: `greater("AB", "CF")`). */
export const greater = (line: string, than: string): Unequal => ({ kind: "greater", greater: line, less: than });
/** One thing less than another, as a claim: `less(sum("ABC", "BCA"), twoRightAngles)` (I.17). */
export const less = (what: string, than: string): Unequal => ({ kind: "greater", greater: than, less: what, said: "less" });
/** Two adjacent angles, each right (Def. 10): `rightAngles("DCF", "ECF")`. */
export interface RightAngles {
  kind: "right";
  angles: [string, string];
}
export const rightAngles = (a: string, b: string): RightAngles => ({ kind: "right", angles: [a, b] });

// ---- The builder -------------------------------------------------------------

class ProofBuilder {
  private objects: GeoObject[] = [];
  private steps: Step[] = [];
  private positions: Record<string, [number, number]> | null = null;
  /** After a figure is moved onto another (I.4): which points and lines now coincide. */
  private coincident = { points: new Map<string, string>(), lines: [] as [string, string][] };
  /** Inside a case the figure cannot have (I.14): the points placed otherwise, until it ends. */
  private supposing: GeoObject[] | undefined;

  /** The figure as it stands, or as supposed, inside a case. */
  private scene(): Scene {
    return evaluate({ objects: this.objects }, {}, undefined, this.supposing);
  }

  constructor(
    private readonly id: string,
    private readonly title: string,
  ) {}

  /**
   * Where the given points start, on the author's figure. It comes first: each step is checked
   * on that figure as it is written, so a mistake is reported at the line that makes it.
   */
  layout(positions: Record<string, [number, number]>): this {
    if (this.steps.length) throw new Error("layout: place the points before .given(...)");
    this.positions = positions;
    return this;
  }

  /**
   * What the proposition is given: points, segments, an angle, triangles. Their points are the free
   * (draggable) ones, unless conditions hold them (I.4: `eq("AB", "DE")`, `eq("BAC", "EDF")`): then
   * a point is placed from them, at a given distance and, when an angle says so, in a given
   * direction; see `holdBy`.
   */
  given(
    specs: SegmentSpec | PointSpec | AngleSpec | TriangleSpec | (SegmentSpec | PointSpec | AngleSpec | TriangleSpec)[],
    ...said: (Equality | Greater)[]
  ): this {
    const conditions = said.filter((c): c is Equality => c.kind === "eq");
    const hypotheses = said.filter((c): c is Greater => c.kind === "greater");
    const at = this.steps.length;
    const positions = this.positions;
    if (!positions) throw new Error("given: place the points first, with .layout({ A: [x, y], … })");
    const list = Array.isArray(specs) ? specs : [specs];
    const pointsOf = (s: SegmentSpec | PointSpec | AngleSpec | TriangleSpec) =>
      s.kind === "point" ? [s.name] : s.kind === "angle" ? s.points : s.kind === "triangle" ? s.vertices : s.ends;
    // A given point on a given line (I.11's C on AB) is placed along it, once the line is there.
    const onLine = new Set(list.flatMap((s) => (s.kind === "point" && s.onObjects.length ? [s.name] : [])));
    const names = [...new Set(list.flatMap(pointsOf))];
    // The apex of two equal angles at different points (I.6's A, of ABC and ACB) waits for those points.
    const arm = (n: string, p: string) => n.length === 3 && (n[0] === p || n[2] === p);
    const waits = (p: string) => conditions.some((c) => arm(c.left, p) && arm(c.right, p) && c.left[1] !== c.right[1]);
    const order = [...names.filter((p) => !waits(p)), ...names.filter(waits)];
    for (const p of order) {
      if (this.find(p) || onLine.has(p)) continue;
      const held = this.holdBy(p, conditions, at);
      if (held) continue;
      const pos = positions[p];
      if (!pos) throw new Error(`layout: no position for point ${p}`);
      this.add({ kind: "point", id: p, introducedAt: at, initial: vec(pos[0], pos[1]) });
    }
    const ids = list.map((s) => {
      if (s.kind === "point" && s.onObjects.length === 2) {
        this.crossing(s.name, s.onObjects as [string, string], at);
        return s.name;
      }
      if (s.kind === "point" && s.onObjects.length) {
        if (s.onObjects.length !== 1) throw new Error(`given ${s.name}: a given point lies on one line, or where two cut one another`);
        if (!this.findSegment(s.onObjects[0])) throw new Error(`given ${s.name}: give the line ${s.onObjects[0]} before the point on it`);
        this.placeOn(s.name, s.onObjects[0], at);
        return s.name;
      }
      if (s.kind === "point") return s.name;
      if (s.kind === "angle") {
        // "Let the angle BAC be the given rectilineal angle": its vertex, its arms, and the angle. An
        // arm may be part of a given line (I.13's BC, of CD).
        for (const arm of s.arms) {
          if (this.findSegment(s.vertex + arm)) continue;
          try {
            this.lineOrPart(s.vertex + arm, at);
          } catch {
            this.addSegment(new SegmentSpec([s.vertex, arm]), at);
          }
        }
        return this.addAngle(s.name, at);
      }
      if (s.kind === "triangle") {
        const [a, b, c] = s.vertices;
        for (const [x, y] of [[a, b], [b, c], [c, a]]) if (!this.findSegment(x + y)) this.addSegment(new SegmentSpec([x, y]), at);
        this.add({ kind: "triangle", id: s.vertices.join(""), introducedAt: at, vertices: s.vertices });
        return s.vertices.join("");
      }
      return this.addSegment(s, at);
    });
    // The conditions, by the objects they speak of; each must hold on the figure as placed.
    const held = conditions.map((c): Equality => {
      const [left, right] = [c.left, c.right].map((n) =>
        n.includes(SUM) ? this.magnitude(n, at, `given ${c.left} = ${c.right}`) : n.length === 3 ? (this.findAngle(n) ?? this.addAngle(n, at)) : this.segmentByName(n).id,
      );
      return { kind: "eq", left, right };
    });
    const scene = this.scene();
    for (const [c, h] of conditions.map((c, i) => [c, held[i]] as const)) {
      if (!this.measuresEqual(h, scene)) throw new Error(`given: ${c.left} = ${c.right} does not hold: no condition places a point to make it so`);
    }
    // Hypotheses, by the lines they compare; they must hold on the figure as placed.
    const named = (n: string) => {
      if (n.length !== 3) return this.segmentByName(n).id;
      // An angle of a given triangle (I.19's ABC) is given with it.
      const ofTriangle = this.objects.some((o) => o.kind === "triangle" && [...n].every((p) => o.vertices.includes(p)));
      const a = this.findAngle(n) ?? (ofTriangle ? this.addAngle(n, this.steps.length) : undefined);
      if (!a) throw new Error(`given: the angle ${n} is not given`);
      return a;
    };
    const assumed = hypotheses.map((h): Greater => ({ kind: "greater", greater: named(h.greater), less: named(h.less) }));
    const placed = this.scene();
    for (const h of assumed) if (!holds(h, placed)) throw new Error(`layout: ${h.greater} is not greater than ${h.less}`);
    const written = conditions.map((c) => [c.left, c.right] as [string, string]);
    const hypothesesWritten = hypotheses.map((h) => [h.greater, h.less] as [string, string]);
    this.steps.push({
      kind: "given",
      objects: ids,
      ...(held.length ? { conditions: held, written } : {}),
      ...(assumed.length ? { hypotheses: assumed, hypothesesWritten } : {}),
      justification: { kind: "given" },
    });
    return this;
  }

  /** "Let the straight lines AB, CD cut one another at the point E": where they cross, as placed. */
  private crossing(name: string, lines: [string, string], at: number): void {
    const [l1, l2] = lines.map((l) => this.segmentByName(l));
    this.add({ kind: "meet", id: name, introducedAt: at, on: [l1.id, l2.id], choose: [] });
    const scene = this.scene();
    const e = scene.get(name);
    const within = (l: string) => {
      const s = scene.get(l);
      return e?.kind === "point" && s?.kind === "segment" && Math.abs(dist(s.a, e.p) + dist(e.p, s.b) - dist(s.a, s.b)) < 1e-6 * dist(s.a, s.b);
    };
    if (!within(l1.id) || !within(l2.id)) throw new Error(`layout: ${lines.join(" and ")} do not cut one another`);
  }

  /**
   * Place a given point from the conditions, if they hold it: at the distance of a known line from
   * a known point (E: DE = AB), and turned from a known line by a known angle (F: EDF = BAC), or
   * else in the direction the layout gives it, which the reader can turn.
   */
  private holdBy(p: string, conditions: Equality[], at: number): boolean {
    const known = (n: string) => [...n].every((x) => x !== p && this.find(x));
    // Equal angles at the ends of a known line, p their common arm's end (I.6's A: ABC = ACB):
    // raised over the line on the side the layout puts it, by one angle, the layout's two averaged.
    for (const c of conditions) {
      const [x, y] = [c.left, c.right];
      if (x.length !== 3 || y.length !== 3 || x[1] === y[1] || !known(x[1]) || !known(y[1])) continue;
      const ends = (n: string) => [n[0], n[2]];
      if (!ends(x).includes(p) || !ends(y).includes(p) || !ends(x).includes(y[1]) || !ends(y).includes(x[1])) continue;
      const base: [string, string] = [x[1], y[1]];
      const [pos, b0, b1] = [this.positions?.[p], this.positions?.[base[0]], this.positions?.[base[1]]];
      if (!pos || !b0 || !b1) throw new Error(`layout: no position for point ${p}`);
      const angles = this.raisedAngles(base, pos);
      const t = (angles[0] + angles[1]) / 2;
      this.add({ kind: "raised", id: p, introducedAt: at, base, angles: [t, t] });
      return true;
    }
    // Two angles at one point, on either side of a line, together two right angles (I.14's ABC, ABD):
    // p is in a straight line with the other outer arm, as far from the vertex as the layout puts it.
    for (const c of conditions) for (const [angles, rights] of [[c.left, c.right], [c.right, c.left]]) {
      const parts = partsOf(angles);
      if (rights !== sumOf([RIGHT, RIGHT]) || parts.length !== 2 || parts.some((x) => x.length !== 3) || parts[0][1] !== parts[1][1]) continue;
      const vertex = parts[0][1];
      const arms = parts.map((x) => [x[0], x[2]]);
      const common = arms[0].find((x) => arms[1].includes(x));
      const outer = arms.map((a) => a.find((x) => x !== common)!);
      if (!common || !outer.includes(p) || !known(vertex) || !known(common)) continue;
      const other = outer.find((x) => x !== p)!;
      if (!known(other)) continue;
      const [pos, v] = [this.positions?.[p], this.positions?.[vertex]];
      if (!pos || !v) throw new Error(`layout: no position for point ${p}`);
      this.add({ kind: "polar", id: p, introducedAt: at, center: vertex, length: Math.hypot(pos[0] - v[0], pos[1] - v[1]), direction: { kind: "opposite", of: other, turn: 0 } });
      return true;
    }
    const sides = conditions.flatMap((c) => [[c.left, c.right], [c.right, c.left]] as [string, string][]);
    const lengths = sides.filter(([mine, other]) => mine.length === 2 && mine.includes(p) && known(mine.replace(p, "")) && other.length === 2 && known(other));
    const length = lengths[0];
    if (!length) return false;
    const center = length[0].replace(p, "");
    // Two lengths from two known points (I.8's F: DF = AC, EF = BC): the apex of a triangle on the
    // line between them, on the side the layout puts it.
    const second = lengths.find(([mine]) => mine.replace(p, "") !== center);
    if (second) {
      const base: [string, string] = [center, second[0].replace(p, "")];
      const pos = this.positions?.[p];
      if (!pos) throw new Error(`layout: no position for point ${p}, held by ${length[0]} and ${second[0]}`);
      const scene = this.scene();
      const [b0, b1] = base.map((x) => scene.get(x));
      if (b0?.kind !== "point" || b1?.kind !== "point") throw new Error(`given: ${base.join(" and ")} are not placed`);
      const left = isLeftOf(vec(pos[0], pos[1]), b0.p, b1.p);
      this.add({ kind: "apex", id: p, introducedAt: at, base, lengths: [[...length[1]], [...second[1]]] as [[string, string], [string, string]], left });
      if (this.scene().get(p) == null) throw new Error(`given: no point is at ${length[0]} = ${length[1]} and ${second[0]} = ${second[1]}`);
      return true;
    }
    const turned = sides.find(([mine, other]) => mine.length === 3 && mine[1] === center && mine.includes(p) && known(mine.replace(p, "")) && other.length === 3 && known(other));
    let direction: Extract<GeoObject, { kind: "polar" }>["direction"];
    if (turned) {
      const [mine, other] = turned;
      // Arm to arm, in the order written: the turn from the known arm to p is the other angle's, the same way.
      const from = mine[0] === p ? mine[2] : mine[0];
      const angle = (mine[2] === p ? [...other] : [...other].reverse()) as [string, string, string];
      direction = { kind: "turned", from, angle };
    } else {
      const pos = this.positions?.[p];
      if (!pos) throw new Error(`layout: no position for point ${p}, which turns about ${center}`);
      const c = this.scene().get(center);
      if (c?.kind !== "point") throw new Error(`given: ${center} is not placed`);
      direction = { kind: "free", t: Math.atan2(pos[1] - c.p.y, pos[0] - c.p.x) };
    }
    this.add({ kind: "polar", id: p, introducedAt: at, center, length: [...length[1]] as [string, string], direction });
    return true;
  }

  /** The signed angles at the ends of a base to a point, as a raised point keeps them (see RaisedPoint). */
  private raisedAngles(base: [string, string], p: [number, number]): [number, number] {
    const scene = this.scene();
    const [b0, b1] = base.map((id) => {
      const s = scene.get(id);
      if (s?.kind === "point") return s.p;
      const q = this.positions?.[id];
      return q ? vec(q[0], q[1]) : vec(0, 0);
    });
    const turn = (t: number) => Math.atan2(Math.sin(t), Math.cos(t));
    const d = Math.atan2(b1.y - b0.y, b1.x - b0.x);
    const a0 = turn(Math.atan2(p[1] - b0.y, p[0] - b0.x) - d);
    const a1 = turn(Math.PI + d - Math.atan2(p[1] - b1.y, p[0] - b1.x));
    return [a0, a1];
  }

  /** Whether two lines have one length, or two angles one size (or angles taken together), on a figure. */
  private measuresEqual(e: Equality, scene: Scene): boolean {
    const size = (id: string) => partsOf(id).reduce((t, p) => t + (p === RIGHT ? Math.PI / 2 : measure(scene.get(p))), 0);
    const [l, r] = [e.left, e.right].map(size);
    return Math.abs(l - r) < 1e-6 * Math.max(1, l);
  }

  /**
   * "Let the triangle ABC be applied to the triangle DEF, A placed on D and AB on DE": one figure
   * moved onto another, vertex to vertex in the order written. What then coincides is said step
   * by step, with `coincide`.
   */
  superpose(moving: TriangleSpec, onto: TriangleSpec, justification: Justification): this {
    const at = this.steps.length;
    const [m, o] = [moving.vertices, onto.vertices];
    for (const p of [...m, ...o]) this.expectPoint(p);
    const id = `${m.join("")}→${o.join("")}`;
    this.add({ kind: "superposition", id, introducedAt: at, moving: m, onto: o });
    this.coincident.points.set(m[0], o[0]);
    this.coincident.lines.push([this.segmentByName(m[0] + m[1]).id, this.segmentByName(o[0] + o[1]).id]);
    this.steps.push({ kind: "superpose", superposition: id, objects: [id], justification });
    return this;
  }

  /**
   * Say that two points, or two lines, coincide, once a figure is moved onto another. Why is found
   * and checked: a point at the end of lines that coincide and are equal (B on E: AB on DE, and AB
   * = DE); a line from a point that coincides, at equal angles to lines that coincide (AC on DF);
   * a line whose ends both coincide (BC on EF), which Euclid rests on two straight lines not
   * enclosing a space: say so with `assumed`.
   */
  coincide([a, b]: [string, string], justification?: Justification): this {
    const at = this.steps.length;
    const facts = this.established();
    const scene = this.scene();
    const same = this.sameness(facts, scene);
    const on = (x: string) => this.coincident.points.get(x);
    const said = `coincide ${a} with ${b}`;
    let grounds: CoincidenceGrounds;
    let objects: string[];

    if (a.length === 1 && b.length === 1 && justification?.kind === "by" && justification.ref === "I.7") {
      // A vertex, once the base coincides (I.8: A on D, BC on EF): its two sides equal to the
      // other's, from ends that coincide. On that side of the base no other point has them (I.7).
      const ends = [...this.coincident.points].filter(([x, y]) => this.findSegment(a + x) && this.findSegment(b + y));
      const sides = ends.flatMap(([x, y]) => {
        const [l, r] = [this.segmentByName(a + x), this.segmentByName(b + y)];
        return same.equal(l.id, r.id, scene) ? [{ e: { kind: "eq", left: l.id, right: r.id } as Equality, written: [x + a, y + b] as [string, string], base: [x, y] }] : [];
      });
      if (sides.length < 2) throw new Error(`${said}: ${a} and ${b} need two sides shown equal, from ends that coincide`);
      // Written as one path through the vertex: BA, AC on ED, DF.
      const [s1, s2] = [sides[0], { ...sides[1], written: [a + sides[1].base[0], b + sides[1].base[1]] as [string, string] }];
      const base = this.findSegment(s1.base[1] + s2.base[1]);
      if (!base) throw new Error(`${said}: there is no line ${s1.base[1]}${s2.base[1]} for them to stand on`);
      grounds = { kind: "apex", sides: [s1.e, s2.e], written: [s1.written, s2.written], base: base.id };
      this.coincident.points.set(a, b);
      for (const s of [s1, s2]) this.coincident.lines.push([s.e.left, s.e.right]);
      objects = [a, b, s1.e.left, s1.e.right, s2.e.left, s2.e.right];
    } else if (a.length === 1 && b.length === 1) {
      // A point at the far end of two lines that coincide, if they are equal.
      const line = this.coincident.lines.find(([l, r]) => {
        const [x, y] = [this.segmentByName(l), this.segmentByName(r)];
        return x.ends.includes(a) && y.ends.includes(b) && on(x.ends.find((e) => e !== a)!) === y.ends.find((e) => e !== b);
      });
      if (!line) throw new Error(`${said}: no lines that coincide end at ${a} and ${b}`);
      if (!same.equal(line[0], line[1], scene)) throw new Error(`${said}: ${line[0]} and ${line[1]} are not shown equal`);
      // Written from the point that already coincides: AB = DE, AC = DF.
      const [x, y] = [this.segmentByName(line[0]), this.segmentByName(line[1])];
      const written: [string, string] = [x.ends.find((e) => e !== a)! + a, y.ends.find((e) => e !== b)! + b];
      grounds = { kind: "equal", fact: { kind: "eq", left: line[0], right: line[1] }, written };
      this.coincident.points.set(a, b);
      objects = [a, b, ...line];
    } else {
      const [x, y] = [this.segmentByName(a), this.segmentByName(b)];
      if (x.ends.every((e) => on(e) && y.ends.includes(on(e)!))) {
        if (justification?.kind !== "unstated") throw new Error(`${said}: both ends coincide; Euclid rests this on two straight lines not enclosing a space: say so, assumed(...)`);
        grounds = { kind: "ends" };
      } else {
        // A line from a point that coincides, at equal angles to lines that coincide.
        const start = x.ends.find((e) => on(e) && y.ends.includes(on(e)!));
        if (!start) throw new Error(`${said}: neither end of ${a} coincides with an end of ${b}`);
        const [p, q] = [x.ends.find((e) => e !== start)!, y.ends.find((e) => e !== on(start))!];
        const along = this.coincident.lines.find(([l, r]) => this.segmentByName(l).ends.includes(start) && this.segmentByName(r).ends.includes(on(start)!));
        if (!along) throw new Error(`${said}: no line from ${start} coincides yet`);
        const [r1, r2] = [this.segmentByName(along[0]).ends.find((e) => e !== start)!, this.segmentByName(along[1]).ends.find((e) => e !== on(start))!];
        const [u, v] = [`${r1}${start}${p}`, `${r2}${on(start)}${q}`];
        if (!same.equalAngles(u, v)) throw new Error(`${said}: the angles ${u} and ${v} are not shown equal`);
        const ids = [u, v].map((n) => this.findAngle(n) ?? this.addAngle(n, at));
        grounds = { kind: "equal", fact: { kind: "eq", left: ids[0], right: ids[1] } };
      }
      this.coincident.lines.push([x.id, y.id]);
      objects = [x.id, y.id];
    }
    const j: Justification = justification ?? { kind: "given" };
    this.steps.push({ kind: "coincide", what: [a, b], grounds, objects, justification: j });
    return this;
  }

  /** Construct by a proposition: `construct(triangle("D", "A", "B").equilateral(), by(I1))`. */
  construct(spec: TriangleSpec | SegmentSpec | AngleSpec, justification: ByProposition): this;
  construct(
    specs: CircleSpec | SegmentSpec | ExtendSpec | (CircleSpec | SegmentSpec | ExtendSpec)[],
    justification: Justification,
  ): this;
  construct(
    specs: TriangleSpec | AngleSpec | CircleSpec | SegmentSpec | ExtendSpec | (CircleSpec | SegmentSpec | ExtendSpec)[],
    justification: Justification | ByProposition,
  ): this {
    if ("proof" in justification) return this.reuse(justification.proof, specs);
    if (!Array.isArray(specs) && specs.kind === "angle") {
      throw new Error(`construct angle ${specs.name}: say which proposition constructs it, e.g. by(I9)`);
    }
    if (!Array.isArray(specs) && specs.kind === "triangle") {
      throw new Error(`construct triangle ${specs.vertices.join("")}: say which proposition constructs it, e.g. by(I1)`);
    }
    const at = this.steps.length;
    const ids = (Array.isArray(specs) ? specs : [specs]).map((s) =>
      s.kind === "segment" ? this.addSegment(s, at) : s.kind === "circle" ? this.addCircle(s, at) : this.addExtension(s, at),
    );
    this.steps.push({ kind: "construct", objects: ids, justification });
    return this;
  }

  /** Name a point where two objects meet. Exactly one meeting point must be left by the choices. */
  let(spec: PointSpec, justification: Justification): this {
    const at = this.steps.length;
    const name = spec.name;
    if (spec.onObjects.length === 1 && justification.kind === "atRandom") return this.takeOn(name, spec.onObjects[0], at);
    const away = spec.choices.find((c) => c.kind === "awayFrom");
    if (spec.onObjects.length === 0 && justification.kind === "atRandom" && away?.kind === "awayFrom") return this.takeAcross(name, away, at);
    if (spec.onObjects.length === 1) throw new Error(`let ${name}: a point on one line only is taken anywhere on it: atRandom()`);
    if (spec.onObjects.length !== 2) throw new Error(`let ${name}: a point must be on exactly two objects`);
    const on = spec.onObjects.map((id) => this.findCurve(id)) as [GeoObject, GeoObject];
    const circles = on.filter((o) => o.kind === "circle").length;
    if (circles === 0) throw new Error(`let ${name}: two straight lines meeting is not supported yet`);
    for (const c of spec.choices) {
      choicePoints(c).forEach((p) => this.expectPoint(p));
      if (choiceNeedsLine(c) && circles === 2) throw new Error(`let ${name}: .${c.kind}() needs a line among ${spec.onObjects.join(" and ")}`);
    }
    const point: GeoObject = { kind: "meet", id: name, introducedAt: at, on: [on[0].id, on[1].id], choose: [...spec.choices] };
    this.add(point);

    // Checked on the figure as the author places it: exactly one meeting point must be left.
    const scene = this.scene();
    const left = chosen(point, scene) ?? [];
    const where = `${spec.onObjects.join(" and ")} meet`;
    if (left.length !== 1) {
      const all = chosen({ ...point, choose: [] }, scene)?.length ?? 0;
      const hint = circles === 2 ? `e.g. .leftOf("${this.firstSegmentName()}")` : `e.g. .beyond(point)`;
      if (left.length > 1) throw new Error(`let ${name}: ${where} in ${left.length} points; say which, ${hint}`);
      throw new Error(
        all ? `let ${name}: no point where ${where} is left by the choices` : `let ${name}: ${where} nowhere in the figure as placed`,
      );
    }
    this.steps.push({ kind: "let", objects: [name], justification });
    return this;
  }

  /** "Let a point D be taken at random on AB": where the author placed it, on the line. */
  private takeOn(name: string, lineName: string, at: number): this {
    this.placeOn(name, lineName, at);
    this.steps.push({ kind: "let", objects: [name], justification: { kind: "atRandom" } });
    return this;
  }

  /** A point anywhere on a line, or on a part of one (AC of AB), where the author placed it. */
  private placeOn(name: string, lineName: string, at: number): void {
    const line = this.lineOrPart(lineName, at);
    const p = this.positions?.[name];
    if (!p) throw new Error(`layout: no position for point ${name}, taken on ${lineName}`);
    const scene = this.scene();
    const [a, b] = line.ends.map((e) => scene.get(e));
    if (a?.kind !== "point" || b?.kind !== "point") throw new Error(`let ${name}: ${lineName} is not drawn`);
    const ab = { x: b.p.x - a.p.x, y: b.p.y - a.p.y };
    const t = ((p[0] - a.p.x) * ab.x + (p[1] - a.p.y) * ab.y) / (ab.x * ab.x + ab.y * ab.y);
    if (t <= 0 || t >= 1) throw new Error(`layout: ${name} is not on ${lineName}, between its ends`);
    this.add({ kind: "along", id: name, introducedAt: at, line: line.id, t });
  }

  /** "Let a point D be taken at random on the other side of AB": where the author placed it, kept there. */
  private takeAcross(name: string, away: Extract<Choice, { kind: "awayFrom" }>, at: number): this {
    const line = this.segmentByName(away.from + away.to);
    this.expectPoint(away.point);
    const p = this.positions?.[name];
    if (!p) throw new Error(`layout: no position for point ${name}, taken across ${line.id}`);
    const scene = this.scene();
    const probe = { kind: "across", id: name, introducedAt: at, line: line.id, from: away.point, s: 0, d: 0 } as const;
    const { x: s, y: d } = placeAcross(probe, scene, vec(p[0], p[1]));
    const [a, b, c] = [line.ends[0], line.ends[1], away.point].map((x) => scene.get(x));
    if (a?.kind !== "point" || b?.kind !== "point" || c?.kind !== "point") throw new Error(`let ${name}: ${line.id} or ${away.point} is not placed`);
    if (cross(a.p, b.p, vec(p[0], p[1])) * cross(a.p, b.p, c.p) >= 0) throw new Error(`layout: ${name} is not on the other side of ${line.id} from ${away.point}`);
    this.add({ ...probe, s, d });
    this.steps.push({ kind: "let", objects: [name], justification: { kind: "atRandom" } });
    return this;
  }

  /**
   * Reuse a proposition by calling it, as one step. What is asked for is written as that
   * proposition concludes it, and matched against its capabilities (from the registry):
   * - I.1: `triangle("D", "A", "B").equilateral()`. The one new vertex is the point it gives back;
   *   the others, in the order written, are the ends of the line it takes (I.1's A, B, C → A, B, D).
   * - I.2: `segment("A", "D").from("A").equals("CF")`. A is the point it takes, CF the line, in the
   *   order written, and D the end it gives back (I.2's A, B, C, L → A, C, F, D).
   * - I.3: `segment("A", "E").on("AC").equals("DA")`. AC is the greater line, from the end A they
   *   share; DA the less, in the order written; E the end it gives back.
   * - I.9: `angle("A", "C", "B").bisectedBy("CD").meeting("AB")`. The angle's arms are lines already
   *   drawn; D is where the bisecting line meets AB.
   * Nothing of it is copied: the step calls it with these points.
   */
  private reuse(proof: ProofModel, spec: unknown): this {
    const cap = register(proof).capabilities;
    const c = proof.conclusion;
    const what = {
      equilateral: "an equilateral triangle on a given straight line",
      placedEqual: "a straight line placed equal to another",
      cutOff: "a straight line cut off equal to another",
      bisectedAngle: "the bisector of an angle",
      bisectedLine: "the midpoint of a straight line",
      congruent: "nothing: it proves triangles equal",
      equalAngles: "nothing: it proves angles equal",
      angleSum: "nothing: it proves angles equal to two right angles",
      unequal: "nothing: it proves one thing greater than another",
      straight: "nothing: it proves two lines in a straight line",
      equalSides: "nothing: it proves two sides equal",
      onlyOne: "nothing: it proves no other point can be so",
      perpendicular: "a straight line at right angles to another",
    }[c.kind];
    const fail = (why: string): never => {
      throw new Error(`by(${proof.id}): ${proof.id} constructs ${what}; ${why}`);
    };
    const theirFresh = cap.gives.points;
    const bound = (inputs: Record<string, string>) => {
      if (cap.inputs.some((p) => !inputs[p])) fail("cannot match what it takes yet");
      return inputs;
    };

    if (c.kind === "equilateral") {
      if (!(spec instanceof TriangleSpec) || !spec.isEquilateral) return fail('ask for one, e.g. triangle("D", "A", "B").equilateral()');
      const line = cap.takes.length === 1 && cap.takes[0].kind === "segment" ? cap.takes[0] : fail("cannot match what it takes yet");
      const fresh = spec.vertices.filter((v) => !this.find(v));
      const ends = spec.vertices.filter((v) => this.find(v));
      const name = spec.vertices.join("");
      if (fresh.length !== 1 || ends.length !== 2 || theirFresh.length !== 1) {
        fail(`the triangle ${name} must have one new point and the ends of a line`);
      }
      try {
        this.lineOrPart(ends.join(""), this.steps.length);
      } catch {
        fail(`there is no line ${ends.join("")} to construct it on; join ${ends.join(" and ")} first`);
      }
      const inputs = bound({ [line.ends[0]]: ends[0], [line.ends[1]]: ends[1] });
      const triangle = proof.objects.find((o) => o.kind === "triangle")!.id;
      // Which side of the line, when the proposition leaves it open (I.1: above or below AB); here
      // the side away from the point named. Only what its capabilities offer can be chosen.
      let choose: Record<string, Choice[]> | undefined;
      if (spec.away) {
        this.expectPoint(spec.away);
        const open = cap.open.find((o) => o.point === theirFresh[0]);
        if (!open) return fail(`it does not leave open which side of ${ends.join("")} the triangle is on`);
        const [from, to] = open.side.line;
        choose = { [open.point]: [{ kind: "awayFrom", point: OUTSIDE + spec.away, from, to }] };
      }
      this.call(proof, inputs, { [theirFresh[0]]: fresh[0] }, { [triangle]: name }, choose);
      const placed = this.scene().get(fresh[0]);
      if (placed?.kind !== "point") fail(`there is no triangle on ${ends.join("")} away from ${spec.away} in the figure as placed`);
      return this;
    }

    if (c.kind === "placedEqual") {
      if (!(spec instanceof SegmentSpec) || !spec.at || !spec.equalTo) {
        return fail('ask for one, e.g. segment("A", "D").from("A").equals("CF")');
      }
      const name = spec.ends.join("");
      if (!spec.ends.includes(spec.at)) fail(`${spec.at} is not an end of ${name}`);
      const fresh = spec.ends.find((e) => e !== spec.at)!;
      if (this.find(fresh)) fail(`${fresh} must be a new point, the other end of ${name}`);
      this.expectPoint(spec.at);
      if (!this.findSegment(spec.equalTo)) fail(`there is no line ${spec.equalTo}`);
      const given = this.segmentByName(spec.equalTo);
      const [u, v] = [...spec.equalTo];
      const theirs = proof.objects.find((o) => o.id === c.equalTo);
      if (theirs?.kind !== "segment" || given.ends.length !== 2) fail("cannot match what it takes yet");
      const [t0, t1] = (theirs as Extract<GeoObject, { kind: "segment" }>).ends;
      const inputs = bound({ [c.point]: spec.at, [t0]: u, [t1]: v });
      return this.call(proof, inputs, { [theirFresh[0]]: fresh }, {});
    }

    if (c.kind === "cutOff") {
      if (!(spec instanceof SegmentSpec) || !spec.within || !spec.equalTo) {
        return fail('ask for one, e.g. segment("A", "E").on("AC").equals("DA")');
      }
      const name = spec.ends.join("");
      const greater = this.lineOrPart(spec.within, this.steps.length);
      const start = spec.ends.find((e) => greater.ends.includes(e));
      if (!start) fail(`${name} must start at an end of ${spec.within}`);
      const fresh = spec.ends.find((e) => e !== start)!;
      if (this.find(fresh)) fail(`${fresh} must be a new point, the other end of ${name}`);
      // The less line may be part of another (AD of AB): it is named, not drawn.
      if (!this.findSegment(spec.equalTo)) this.addOverlay(spec.equalTo, this.steps.length);
      const [g0, g1] = [start!, greater.ends.find((e) => e !== start)!];
      // The less line's end at the start goes last: I.2 then places at the start a line from the
      // other end, which it can; from the start itself it would have no line to stand on.
      const less = [...spec.equalTo];
      const [l0, l1] = less[0] === start ? [less[1], less[0]] : less;
      const theirGreater = proof.objects.find((o) => o.id === c.from);
      const theirLess = proof.objects.find((o) => o.id === c.equalTo);
      const theirSeg = proof.objects.find((o) => o.id === c.segment);
      if (theirGreater?.kind !== "segment" || theirLess?.kind !== "segment" || theirSeg?.kind !== "segment") {
        return fail("cannot match what it takes yet");
      }
      const theirStart = theirSeg.ends.find((e) => theirGreater.ends.includes(e))!;
      const theirOther = theirGreater.ends.find((e) => e !== theirStart)!;
      const inputs = bound({ [theirStart]: g0, [theirOther]: g1, [theirLess.ends[0]]: l0, [theirLess.ends[1]]: l1 });
      return this.call(proof, inputs, { [theirFresh[0]]: fresh }, { [c.from]: spec.within, [c.equalTo]: spec.equalTo });
    }

    if (c.kind === "bisectedAngle") {
      if (!(spec instanceof AngleSpec) || !spec.by || !spec.meets) {
        return fail('ask for one, e.g. angle("A", "C", "B").bisectedBy("CD").meeting("AB")');
      }
      const taken = cap.takes.find((t) => t.kind === "angle");
      if (!taken || taken.kind !== "angle") return fail("cannot match what it takes yet");
      for (const arm of spec.arms) {
        if (!this.findSegment(spec.vertex + arm)) fail(`the arm ${spec.vertex}${arm} of the angle ${spec.name} is not drawn`);
      }
      const [from, end] = [...spec.by];
      if (from !== spec.vertex) fail(`the bisecting line ${spec.by} must start at the vertex ${spec.vertex}`);
      if (this.find(end)) fail(`${end} must be a new point, where ${spec.by} meets ${spec.meets}`);
      const meets = this.segmentByName(spec.meets);
      const at = this.steps.length;
      // The angle as named here stands for the angle it bisects.
      const angleHere = this.findAngle(spec.name) ?? this.addAngle(spec.name, at);
      const inputs = bound({ [taken.vertex]: spec.vertex, [taken.arms[0]]: spec.arms[0], [taken.arms[1]]: spec.arms[1] });
      this.call(proof, inputs, {}, { [c.angle]: angleHere });
      const step = this.steps[at] as Extract<Step, { kind: "apply" }>;
      // Its bisecting line, inside the call, runs on until it meets the line named.
      const inner = step.renaming[c.by];
      this.add({ kind: "meet", id: end, introducedAt: at, on: [inner, meets.id], choose: [] });
      if (!chosen(this.find(end) as Extract<GeoObject, { kind: "meet" }>, this.scene())?.length) {
        fail(`the bisecting line does not meet ${spec.meets} in the figure as placed`);
      }
      const line = this.addSegment(new SegmentSpec([spec.vertex, end]), at);
      step.objects.push(end, line);
      return this;
    }

    if (c.kind === "bisectedLine") {
      if (!(spec instanceof SegmentSpec) || !spec.midpoint) return fail('ask for one, e.g. segment("E", "G").bisectedAt("H")');
      const name = spec.ends.join("");
      const fresh = spec.midpoint;
      if (this.find(fresh)) fail(`${fresh} must be a new point, the middle of ${name}`);
      const line = cap.takes.length === 1 && cap.takes[0].kind === "segment" ? cap.takes[0] : fail("cannot match what it takes yet");
      this.lineOrPart(name, this.steps.length);
      const inputs = bound({ [line.ends[0]]: spec.ends[0], [line.ends[1]]: spec.ends[1] });
      return this.call(proof, inputs, { [c.at]: fresh }, {});
    }

    if (c.kind === "perpendicular") {
      // I.11: `segment("B", "E").perpendicularTo("CD").toward("A")`, from B on CD, E the end it gives back.
      if (!(spec instanceof SegmentSpec) || !spec.perpendicular) return fail('ask for one, e.g. segment("B", "E").perpendicularTo("CD")');
      if (!cap.inputs.includes(c.foot)) return fail("only from a point on the line, so far");
      const name = spec.ends.join("");
      const foot = spec.ends.find((e) => this.find(e));
      const fresh = spec.ends.find((e) => e !== foot);
      if (!foot || !fresh || this.find(fresh)) return fail(`${name} must run from a point on ${spec.perpendicular} to a new point`);
      const to = this.segmentByName(spec.perpendicular);
      const scene = this.scene();
      const [f, a, b] = [foot, ...to.ends].map((x) => scene.get(x));
      if (f?.kind !== "point" || a?.kind !== "point" || b?.kind !== "point" || Math.abs(dist(a.p, f.p) + dist(f.p, b.p) - dist(a.p, b.p)) > 1e-6 * dist(a.p, b.p)) {
        fail(`${foot} is not on ${spec.perpendicular}, between its ends`);
      }
      const theirs = proof.objects.find((o) => o.id === c.to);
      if (theirs?.kind !== "segment") return fail("cannot match what it takes yet");
      const inputs = bound({ [theirs.ends[0]]: to.ends[0], [theirs.ends[1]]: to.ends[1], [c.foot]: foot });
      // Which side of the line, when it leaves that open (I.11's F, from I.1): here, the side of the point named.
      let choose: Record<string, Choice[]> | undefined;
      if (spec.side) {
        this.expectPoint(spec.side);
        const open = this.openSide(proof, theirFresh[0]);
        if (!open) return fail(`it does not leave open which side of ${spec.perpendicular} ${fresh} is on`);
        choose = { [open.path]: [{ kind: "toward", point: OUTSIDE.repeat(open.depth) + spec.side, from: open.line[0], to: open.line[1] }] };
      }
      this.call(proof, inputs, { [theirFresh[0]]: fresh }, { [c.line]: name }, choose);
      if (this.scene().get(fresh)?.kind !== "point") fail(`there is no ${name} toward ${spec.side} in the figure as placed`);
      return this;
    }

    throw new Error(`by(${proof.id}): cannot reuse ${proof.id} yet`);
  }

  /**
   * Where a proof leaves open which side of a line a point it gives back is on: a point of its own
   * (I.1's C), or one given back by a proposition it calls, open there (I.11's F, I.1's C): the
   * choice's key ("I.1/C"), the line in that proof's names, and how many calls deep it is.
   */
  private openSide(proof: ProofModel, point: string): { path: string; line: [string, string]; depth: number } | undefined {
    const own = register(proof).capabilities.open.find((o) => o.point === point);
    if (own) return { path: point, line: own.side.line, depth: 1 };
    const o = proof.objects.find((x) => x.id === point);
    if (o?.kind !== "result") return undefined;
    const call = proof.objects.find((x) => x.id === o.call);
    if (call?.kind !== "call") return undefined;
    const inner = this.openSide(call.proof, o.of);
    return inner && { path: `${call.id}/${inner.path}`, line: inner.line, depth: inner.depth + 1 };
  }

  /**
   * One step that calls a proposition: its given points bound to `inputs`, the points it gives
   * back named by `outputs`, and what its conclusion states (the triangle's sides, the triangle,
   * the placed line) named here too: by `named`, or by their points. Everything else it builds
   * stays inside the call ("I.1/α").
   */
  private call(
    proof: ProofModel,
    inputs: Record<string, string>,
    outputs: Record<string, string>,
    named: Record<string, string>,
    choose?: Record<string, Choice[]>,
  ): this {
    const at = this.steps.length;
    const cap = register(proof).capabilities;
    for (const ours of Object.values(inputs)) this.expectPoint(ours);
    const id = this.find(proof.id) ? `${proof.id}·${at + 1}` : proof.id;
    const bound = Object.fromEntries(cap.inputs.map((p) => [p, inputs[p]]));
    this.add({ kind: "call", id, introducedAt: at, proof, inputs: bound, ...(choose ? { choose } : {}) });

    // Its names → names here: given points, points given back, what its conclusion states; the rest inside the call.
    const renaming: Record<string, string> = { ...inputs, ...outputs };
    for (const [theirs, ours] of Object.entries(named)) if (this.find(ours)) renaming[theirs] = ours;
    const created: string[] = [];
    for (const [theirs, ours] of Object.entries(outputs)) {
      this.add({ kind: "result", id: ours, introducedAt: at, call: id, of: theirs });
      created.push(ours);
    }
    const n = (x: string) => renaming[x] ?? `${id}/${x}`;
    for (const o of proof.objects) {
      if (renaming[o.id] || !cap.gives.objects.includes(o.id)) continue;
      if (o.kind === "segment") {
        const own: [string, string] = [n(o.ends[0]), n(o.ends[1])];
        // Named as asked (BE, where I.11 has FC), when that names the same line.
        const want = named[o.id];
        const ends: [string, string] = want && [...want].sort().join("") === [...own].sort().join("") ? ([...want] as [string, string]) : own;
        const existing = this.findSegment(ends.join(""));
        // Named there only (I.10's halves): named here, over the line they lie on.
        renaming[o.id] = existing?.id ?? (o.overlay ? this.addOverlay(ends.join(""), at) : this.addSegment(new SegmentSpec(ends), at));
        if (!existing) created.push(renaming[o.id]);
      } else if (o.kind === "triangle") {
        const vertices = o.vertices.map(n) as [string, string, string];
        const name = named[o.id] ?? vertices.join("");
        this.add({ kind: "triangle", id: name, introducedAt: at, vertices });
        renaming[o.id] = name;
        created.push(name);
      }
    }
    // Its lines between points shared with this proof (its given line, AB), and the rest by its place in the call.
    const shared = (p: string) => renaming[p] !== undefined && !renaming[p].includes("/");
    for (const o of proof.objects) {
      if (renaming[o.id]) continue;
      // A line here, or a line produced here that runs between them (I.5's AE).
      const ends = o.kind === "segment" && o.ends.every(shared) ? o.ends.map(n) : undefined;
      const produced = ends && this.objects.find((x) => x.kind === "extension" && [x.from, this.endOf(x.id)].sort().join("") === [...ends].sort().join(""));
      renaming[o.id] = (ends && this.findSegment(ends.join(""))?.id) ?? produced?.id ?? n(o.id);
    }
    // A line asked for under a name its id reads backwards (AC, the triangle's CA): said as asked.
    const written = Object.fromEntries(
      Object.entries(named).flatMap(([theirs, ours]) => {
        const here = renaming[theirs];
        return here && here !== ours && this.findSegment(ours)?.id === here ? [[here, ours]] : [];
      }),
    );
    this.steps.push({
      kind: "apply", proof, renaming, ...(Object.keys(written).length ? { written } : {}), names: {}, objects: created, justification: { kind: "by", ref: proof.id },
    });
    // What it requires must hold here, on the figure as placed (I.9: AD shorter than AC, for I.3).
    const scene = this.scene();
    for (const r of cap.requires) {
      // What it requires of a call of its own (I.10's of I.9) is named inside that call here.
      const [g, l] = [renaming[r.greater] ?? n(r.greater), renaming[r.less] ?? n(r.less)];
      if (!holds({ kind: "greater", greater: g, less: l }, scene)) throw new Error(`by(${proof.id}): it needs ${g} greater than ${l}, which the figure as placed does not have`);
    }
    return this;
  }

  /**
   * Claim two segments are equal. Segments never drawn (e.g. BG) are added as overlays. Why it
   * holds is found from the reason and checked: see `ground`.
   */
  claim(claim: Equality | RightAngles | Unequal, justification: Justification): this {
    if (claim.kind === "right") return this.right(claim, justification);
    if (claim.kind === "greater") return this.compare(claim, justification);
    const at = this.steps.length;
    const written: [string, string] = [claim.left, claim.right];
    const [left, right] = written.map((n) => this.magnitude(n, at, `claim ${written.join(" = ")}`));
    const eq: Equality = { kind: "eq", left, right };
    const grounds = this.ground(eq, justification, written);
    const objects = [...new Set([left, right].flatMap(partsOf).filter((p) => p !== RIGHT))];
    this.steps.push({ kind: "claim", claim: eq, written, ...(grounds ? { grounds } : {}), objects, justification });
    return this;
  }

  /** A triangle the text names (I.6's DBC, I.20's DCB): one drawn on these points, or drawn now. */
  private triangleOn(vs: [string, string, string], at: number): string {
    for (const v of vs) this.expectPoint(v);
    const known = this.objects.find((o) => o.kind === "triangle" && [...o.vertices].sort().join() === [...vs].sort().join());
    if (known) return known.id;
    this.add({ kind: "triangle", id: vs.join(""), introducedAt: at, vertices: vs });
    return vs.join("");
  }

  /** A side of a claim by its name: an angle (DAF), a line (DA), or angles taken together (CBA+ABE, ⊾+⊾). */
  private magnitude(n: string, at: number, said: string): string {
    // Three letters name an angle (DAF); two, a line; angles taken together, a sum (CBA+ABE).
    const one = (x: string) => (x.length === 3 ? (this.findAngle(x) ?? this.addAngle(x, at)) : (this.findSegment(x)?.id ?? this.addOverlay(x, at)));
    // A triangle, as a whole (I.6's DBC): one drawn on these points, or drawn now.
    if (n.startsWith(TRIANGLE)) return this.triangleOn([...n.slice(TRIANGLE.length)] as [string, string, string], at);
    if (!n.includes(SUM)) return n === RIGHT ? n : one(n);
    // Angles taken together, or lines (I.20's BA, AC): not the one with the other.
    const parts = partsOf(n);
    const lines = parts.every((p) => p.length === 2);
    if (!lines && parts.some((p) => p !== RIGHT && p.length !== 3)) throw new Error(`${said}: lines are taken together with lines, angles with angles`);
    return sumOf(parts.map((p) => (p === RIGHT ? p : one(p))));
  }

  /**
   * "The angle ACD is greater than the angle BAE": why, found from the reason and checked. C.N. 5,
   * the whole and a part (or what the part equals); I.16, an exterior angle; unstated, equals added
   * to unequals, or one of two equals put in the other's place.
   */
  /**
   * "Similarly it can be proved that …" (I.16, I.17, I.20): the cases Euclid leaves to be proved as
   * the one written out. Each must hold on the figure; none is proved here, so none is used later.
   */
  similarly(...claims: Unequal[]): this {
    if (!claims.length) throw new Error("similarly: say what can be proved similarly");
    const at = this.steps.length;
    const ids = claims.map((c) => {
      const said = `similarly ${c.greater} > ${c.less}`;
      const [g, l] = [c.greater, c.less].map((n) => this.magnitude(n, at, said));
      return { g, l, said };
    });
    // Measured once its angles are drawn: angles or lines taken together, two right angles.
    const scene = this.scene();
    const size = (id: string) => partsOf(id).reduce((t, p) => t + (p === RIGHT ? Math.PI / 2 : measure(scene.get(p))), 0);
    for (const { g, l, said } of ids) if (!(size(g) > size(l))) throw new Error(`${said}: it does not hold on the figure`);
    this.steps.push({
      kind: "similarly",
      claims: claims.map((c, i) => ({ ...c, greater: ids[i].g, less: ids[i].l })),
      written: claims.map((c) => [c.greater, c.less] as [string, string]),
      objects: [...new Set(ids.flatMap(({ g, l }) => [...partsOf(g), ...partsOf(l)].filter((p) => p !== RIGHT)))],
      justification: { kind: "similarly" },
    });
    return this;
  }

  private compare(claim: Unequal, j: Justification): this {
    const at = this.steps.length;
    const said = `claim ${claim.greater} > ${claim.less}`;
    const [g, l] = [claim.greater, claim.less].map((n) => this.magnitude(n, at, said));
    const sums = this.sums();
    const facts = this.established();
    const unequals = this.unequals();
    const scene = this.scene();
    let grounds: CompareGrounds | undefined;
    const isAngle = (id: string) => this.find(id)?.kind === "angle";

    if (j.kind === "by" && j.ref === "C.N. 5") {
      if (!isAngle(g) || !isAngle(l)) throw new Error(`${said}: C.N. 5 compares a whole angle and a part, so far`);
      if (sums.contains(g, l)) grounds = { kind: "part", whole: g, part: l };
      for (const f of facts) for (const [p, q] of [[f.left, f.right], [f.right, f.left]]) {
        if (!grounds && isAngle(p) && sums.equal(q, l) && sums.contains(g, p)) grounds = { kind: "part", whole: g, part: p, equal: { kind: "eq", left: p, right: l } };
      }
      // The claimed whole equal to one the part lies in (I.7: ACD = ADC, and ACD holds DCB).
      for (const f of facts) for (const [p, q] of [[f.left, f.right], [f.right, f.left]]) {
        if (!grounds && isAngle(p) && sums.equal(q, g) && sums.contains(p, l)) grounds = { kind: "part", whole: p, part: l, equal: { kind: "eq", left: p, right: g } };
      }
      // "Much greater": the part already shown greater than the claimed one (I.18).
      for (const u of unequals) {
        if (!grounds && isAngle(u.greater) && sums.equal(u.less, l) && sums.contains(g, u.greater)) grounds = { kind: "part", whole: g, part: u.greater, through: u };
      }
      if (!grounds) throw new Error(`${said}: ${claim.less} is not part of ${claim.greater}, nor shown equal to a part of it, nor less than one`);
    } else if (j.kind === "by" && j.ref === "I.16") {
      const [x, y] = [this.find(g), this.find(l)];
      if (x?.kind !== "angle" || y?.kind !== "angle") throw new Error(`${said}: I.16 compares two angles`);
      const pt = (id: string) => {
        const s = scene.get(id);
        return s?.kind === "point" ? s.p : null;
      };
      const way = (v: string, p: string, q: string) => {
        // +1: p lies the way of q from v; -1: the opposite way; 0: neither.
        const [V, P, Q] = [v, p, q].map(pt);
        if (!V || !P || !Q || Math.abs(cross(V, P, Q)) > 1e-6 * dist(V, P) * dist(V, Q)) return 0;
        return (P.x - V.x) * (Q.x - V.x) + (P.y - V.y) * (Q.y - V.y) > 0 ? 1 : -1;
      };
      if (x.vertex === y.vertex) throw new Error(`${said}: no triangle has ${claim.greater} outside and ${claim.less} inside, opposite`);
      // The triangle: the two vertices, and a third point whose sides are drawn (I.18's BCD, D on AC).
      const drawn = (a: string, b: string) => {
        const [A, B] = [pt(a), pt(b)];
        return !!A && !!B && this.objects.some((o) => {
          const sc = (o.kind === "segment" && !o.overlay) || o.kind === "extension" ? scene.get(o.id) : undefined;
          const [P, Q] = sc?.kind === "segment" ? [sc.a, sc.b] : sc?.kind === "ray" ? [sc.a, sc.end] : [];
          return !!P && !!Q && [A, B].every((m) => Math.abs(dist(P, m) + dist(m, Q) - dist(P, Q)) < 1e-6 * dist(P, Q));
        });
      };
      const thirds = this.objects.filter((o) => o.kind !== "call" && scene.get(o.id)?.kind === "point" && o.id !== x.vertex && o.id !== y.vertex).map((o) => o.id);
      const fits = (z: string) => {
        const exterior = [[y.vertex, z], [z, y.vertex]].some(([u, w]) =>
          [x.arms, [...x.arms].reverse()].some(([p, q]) => way(x.vertex, p, u) === 1 && way(x.vertex, q, w) === -1),
        );
        return exterior && sameAngle(scene.get(y.id), this.angleShape(x.vertex + y.vertex + z, scene));
      };
      const z = thirds.find((t) => fits(t) && drawn(x.vertex, t) && drawn(y.vertex, t) && drawn(x.vertex, y.vertex));
      if (!z) throw new Error(`${said}: ${claim.greater} is not an exterior angle of a triangle drawn with ${claim.less} inside, opposite`);
      grounds = { kind: "exterior", triangle: this.triangleOn([x.vertex, y.vertex, z].sort() as [string, string, string], this.steps.length) };
    } else if (j.kind === "by" && j.ref === "I.19") {
      // Two sides from one point (DB, BC from B): the angles opposite them, at C and at D, shown unequal.
      const [sg, sl] = [this.find(g), this.find(l)];
      if (sg?.kind !== "segment" || sl?.kind !== "segment") throw new Error(`${said}: I.19 compares two sides of a triangle`);
      const shared = sg.ends.find((e) => sl.ends.includes(e));
      if (!shared || sg.ends.every((e) => sl.ends.includes(e))) throw new Error(`${said}: ${claim.greater} and ${claim.less} do not meet at a point`);
      const far = sg.ends.find((e) => e !== shared)!;
      const opp = sl.ends.find((e) => e !== shared)!;
      // Opposite the greater, at the far end of the less ("BCD"); opposite the less, at the far end of the greater ("BDC").
      const [ng, nl] = [shared + opp + far, shared + far + opp];
      const [sh, sk] = [this.angleShape(ng, scene), this.angleShape(nl, scene)];
      const angles = [...this.hypotheses(), ...unequals].find((u) => sameAngle(scene.get(u.greater), sh) && sameAngle(scene.get(u.less), sk));
      if (!angles) throw new Error(`${said}: the angle ${ng} is not shown greater than the angle ${nl}`);
      grounds = { kind: "opposite", triangle: this.triangleOn([far, opp, shared], this.steps.length), angles, written: [ng, nl] };
    } else if (j.kind === "unstated" && j.reason === "unequalsAdded") {
      const [pg, pl] = [partsOf(g), partsOf(l)];
      const added = sums.common(pg, pl);
      const from = added.length ? unequals.find((u) => sums.equal(u.greater, sumOf(sums.minus(pg, added)!)) && sums.equal(u.less, sumOf(sums.minus(pl, added)!))) : undefined;
      if (!from) throw new Error(`${said}: the same angles are not added to each side of an inequality shown`);
      grounds = { kind: "added", from, added };
    } else if (j.kind === "unstated" && j.reason === "trichotomy") {
      // The other two cases of the same two magnitudes, each ruled out.
      const refuted = this.steps.flatMap((s) => (s.kind === "refute" ? [s.case] : []));
      const of = (c: Equality | Unequal, a: string, b: string) =>
        c.kind === "eq" ? (c.left === a && c.right === b) || (c.left === b && c.right === a) : c.greater === a && c.less === b;
      const equal = refuted.find((c) => c.kind === "eq" && of(c, g, l));
      const less = refuted.find((c) => c.kind === "greater" && of(c, l, g));
      if (!equal || !less) throw new Error(`${said}: ${claim.greater} is not yet shown neither equal to ${claim.less} nor less`);
      grounds = { kind: "remaining", refuted: [equal, less] };
    } else if (j.kind === "unstated" && j.reason === "equalsReplaced") {
      const linked = (e: Equality, a: string, b: string) => (sums.equal(e.left, a) && sums.equal(e.right, b)) || (sums.equal(e.left, b) && sums.equal(e.right, a));
      for (const u of unequals) for (const e of facts) {
        if (grounds) break;
        if ((sums.equal(u.less, l) && linked(e, u.greater, g)) || (sums.equal(u.greater, g) && linked(e, u.less, l))) grounds = { kind: "substituted", from: u, equal: e };
      }
      // A part of the greater replaced by what it equals (I.20: DB is BA and AD, and AD = AC, so BA, AC > BC).
      const pg = partsOf(g);
      for (const u of unequals) for (const e of facts) for (const [p, q] of [[e.left, e.right], [e.right, e.left]]) {
        if (grounds || !sums.equal(u.less, l) || !pg.includes(q)) continue;
        if (sums.composes(u.greater, pg.map((x) => (x === q ? p : x)))) grounds = { kind: "substituted", from: u, equal: { kind: "eq", left: p, right: q }, whole: true };
      }
      if (!grounds) throw new Error(`${said}: no inequality shown has one side equal to this`);
    } else {
      throw new Error(`${said}: by(CN[5]), by(Prop[16]), assumed("unequalsAdded"), assumed("equalsReplaced") or assumed("trichotomy")`);
    }
    // The part a whole is compared through is shown too (I.18's ABD, inside ABC).
    const through = grounds.kind === "part" ? [grounds.part] : grounds.kind === "opposite" ? [grounds.angles.greater, grounds.angles.less] : [];
    const objects = [...new Set([g, l, ...through].flatMap(partsOf).filter((p) => p !== RIGHT))];
    const c: Unequal = { kind: "greater", greater: g, less: l, ...(claim.said ? { said: claim.said } : {}) };
    this.steps.push({ kind: "compare", claim: c, written: [claim.greater, claim.less], grounds, objects, justification: j });
    return this;
  }

  /**
   * "For, if not, AC is either equal to AB or less": the cases other than the one to be shown,
   * supposed so as to rule each out (I.19). They compare the same two magnitudes.
   */
  suppose(...cases: (Equality | Unequal | Straight)[]): this {
    const at = this.steps.length;
    const bent = cases.find((c): c is Straight => c.kind === "straight");
    if (bent) {
      if (cases.length !== 1 || !bent.not) throw new Error(`suppose: a straight line is supposed not straight, alone: suppose(not(straight(...)))`);
      return this.supposeBent(bent);
    }
    const plain = cases as (Equality | Unequal)[];
    // Lines to a point not drawn (I.7's D: AD = AC, DB = CB): another point, supposed.
    const unknown = [...new Set(plain.flatMap((c) => (c.kind === "eq" ? [...c.left, ...c.right] : [])).filter((p) => !this.find(p)))];
    if (unknown.length) {
      if (unknown.length !== 1 || plain.some((c) => c.kind !== "eq")) throw new Error(`suppose: one point not yet drawn, at lengths equal to drawn lines`);
      return this.supposeAnother(unknown[0], plain as Equality[]);
    }
    const holdsHere = (c: Equality | Unequal) => {
      if (c.kind !== "greater") return true;
      const [x, y] = [c.greater, c.less].map((n) => (n.length === 2 ? this.findSegment(n)?.id : this.findAngle(n)));
      return !x || !y || holds({ kind: "greater", greater: x, less: y }, this.scene());
    };
    // One case the figure cannot have, while the givens hold a point (I.6: AB greater than AC): drawn.
    if (plain.length === 1 && plain[0].kind === "greater" && !holdsHere(plain[0])) return this.supposeAgainst(plain[0]);
    const written = plain.map((c): [string, string] => (c.kind === "eq" ? [c.left, c.right] : c.said === "less" ? [c.less, c.greater] : [c.greater, c.less]));
    const said = `suppose ${written.map((w) => w.join(" ? ")).join(", ")}`;
    if (!cases.length) throw new Error(`${said}: suppose at least one case`);
    const ids = written.map((w) => w.map((n) => this.magnitude(n, at, said)) as [string, string]);
    const pair = [...ids[0]].sort().join();
    if (ids.some((p) => [...p].sort().join() !== pair)) throw new Error(`${said}: the cases must compare the same two things`);
    const named = plain.map((c, i): Equality | Unequal => {
      const [x, y] = ids[i];
      return c.kind === "eq" ? { kind: "eq", left: x, right: y } : c.said === "less" ? { kind: "greater", greater: y, less: x, said: "less" } : { kind: "greater", greater: x, less: y };
    });
    this.steps.push({ kind: "suppose", cases: named, written, objects: [...ids[0]], justification: { kind: "supposed" } });
    return this;
  }

  /**
   * "For, if possible, let BD not be in a straight line with BC" (I.14): the point a given condition
   * held in a straight line, placed off it as the layout draws it, while the case lasts.
   */
  /**
   * "For, if AB is unequal to AC, one of them is greater. Let AB be greater" (I.6): the case drawn,
   * the point the givens held by equal angles raised by the angles the layout draws instead.
   */
  private supposeAgainst(c: Unequal): this {
    const at = this.steps.length;
    const said = `suppose ${c.greater} > ${c.less}`;
    const written: [string, string] = c.said === "less" ? [c.less, c.greater] : [c.greater, c.less];
    const [g, l] = [c.greater, c.less].map((n) => this.magnitude(n, at, said));
    const held = this.objects.filter((o) => o.kind === "raised");
    if (!held.length) throw new Error(`${said}: it does not hold, and no given point can be placed otherwise to show it`);
    this.supposing = held.map((o) => {
      const pos = this.positions?.[o.id];
      if (o.kind !== "raised" || !pos) throw new Error(`layout: no position for point ${o.id}`);
      return { ...o, angles: this.raisedAngles(o.base, pos) };
    });
    const unequal: Unequal = { kind: "greater", greater: g, less: l, ...(c.said ? { said: c.said } : {}) };
    if (!holds(unequal, this.scene())) throw new Error(`layout: draw ${c.greater} greater than ${c.less}, as the case supposes it`);
    this.steps.push({ kind: "suppose", cases: [unequal], written: [written], relaxes: this.supposing, objects: [g, l], justification: { kind: "supposed" } });
    return this;
  }

  /**
   * "For, if possible, let two other straight lines AD, DB be constructed on AB, on the same side
   * of it, meeting in another point D, equal to AC, CB" (I.7): D where the lengths put it, which is
   * where C is, and, while the case lasts, where the layout draws it; its lines drawn.
   */
  private supposeAnother(p: string, cases: Equality[]): this {
    const at = this.steps.length;
    const said = `suppose ${cases.map((c) => `${c.left} = ${c.right}`).join(", ")}`;
    // Each case: a line from a known point to p, equal to a drawn line from that point.
    const legs = cases.map((c) => {
      const [mine, theirs] = c.left.includes(p) ? [c.left, c.right] : [c.right, c.left];
      const from = mine.replace(p, "");
      if (mine.length !== 2 || !theirs.includes(from) || !this.findSegment(theirs)) throw new Error(`${said}: ${mine} must be equal to a drawn line from ${from}`);
      return { from, mine, theirs, twin: theirs.replace(from, "") };
    });
    if (legs.length !== 2 || legs[0].twin !== legs[1].twin) throw new Error(`${said}: two lines, from the ends of a line to ${p}, equal to two lines from them to one point`);
    const base: [string, string] = [legs[0].from, legs[1].from];
    const twin = legs[0].twin;
    const scene = this.scene();
    const [b0, b1, t] = [...base, twin].map((x) => scene.get(x));
    const pos = this.positions?.[p];
    if (b0?.kind !== "point" || b1?.kind !== "point" || t?.kind !== "point") throw new Error(`${said}: ${base.join(", ")} and ${twin} are not placed`);
    if (!pos) throw new Error(`layout: no position for point ${p}, as the case supposes it`);
    const left = isLeftOf(t.p, b0.p, b1.p);
    if (isLeftOf(vec(pos[0], pos[1]), b0.p, b1.p) !== left || dist(vec(pos[0], pos[1]), t.p) < 20) {
      throw new Error(`layout: put ${p} apart from ${twin}, on the same side of ${base.join("")}, as the case supposes it`);
    }
    const lengths = legs.map((l) => [...l.theirs] as [string, string]) as [[string, string], [string, string]];
    this.add({ kind: "apex", id: p, introducedAt: at, base, lengths, left });
    this.supposing = [{ kind: "point", id: p, introducedAt: at, initial: vec(pos[0], pos[1]) }];
    const lines = legs.map((l) => this.addSegment(new SegmentSpec([l.from, p] as [string, string]), at));
    const assumes = legs.map((l, i): Equality => ({ kind: "eq", left: lines[i], right: this.findSegment(l.theirs)!.id }));
    this.steps.push({
      kind: "suppose", cases: assumes, written: legs.map((l) => [l.mine, l.theirs] as [string, string]), relaxes: this.supposing, assumes,
      objects: [p, ...lines], justification: { kind: "supposed" },
    });
    return this;
  }

  private supposeBent(s: Straight): this {
    const [a, b, c] = s.points;
    const said = `suppose not(straight(${a}${b}${c}))`;
    const held = this.objects.find(
      (o) => o.kind === "polar" && o.direction.kind === "opposite" && o.center === b && ((o.id === c && o.direction.of === a) || (o.id === a && o.direction.of === c)),
    );
    if (held?.kind !== "polar" || held.direction.kind !== "opposite") throw new Error(`${said}: no given holds ${a}${b}${c} in a straight line`);
    const scene = this.scene();
    const [v, of] = [scene.get(b), scene.get(held.direction.of)];
    const pos = this.positions?.[held.id];
    if (v?.kind !== "point" || of?.kind !== "point" || !pos) throw new Error(`${said}: ${b} and ${held.direction.of} are not placed`);
    const t = Math.atan2(pos[1] - v.p.y, pos[0] - v.p.x) - Math.atan2(v.p.y - of.p.y, v.p.x - of.p.x);
    const turn = Math.atan2(Math.sin(t), Math.cos(t));
    if (Math.abs(turn) < 0.05) throw new Error(`layout: put ${held.id} off the line ${held.direction.of}${b}, as the case supposes it`);
    this.supposing = [{ ...held, direction: { ...held.direction, turn } }];
    const [mine, theirs] = [b + held.id, b + held.direction.of];
    const objects = [mine, theirs].map((n) => (this.findSegment(n) ?? this.findSegment([...n].reverse().join("")))?.id).filter((x): x is string => !!x);
    this.steps.push({ kind: "suppose", cases: [s], written: [[mine, theirs]], relaxes: this.supposing, objects, justification: { kind: "supposed" } });
    return this;
  }

  /**
   * "The less to the greater: which is impossible" (C.N. 5): inside a case supposed, an equality
   * shown between a whole angle and a part of it, in the figure as supposed. It ends the case.
   */
  absurd(j: Justification): this {
    if (!this.supposing) throw new Error("absurd: no case is supposed");
    const from = this.steps.map((s) => s.kind).lastIndexOf("suppose");
    const sums = this.sums();
    // "But it was also proved much greater than it: which is impossible" (I.7): equal, and greater, at once.
    if (j.kind === "unstated" && j.reason === "trichotomy") {
      const inside = this.steps.slice(from + 1);
      for (const s of [...inside].reverse()) {
        if (s.kind !== "claim") continue;
        const u = inside.find((x) => x.kind === "compare" && [x.claim.greater, x.claim.less].sort().join() === [s.claim.left, s.claim.right].sort().join());
        if (u?.kind !== "compare") continue;
        const w: [string, string] = u.written;
        this.steps.push({ kind: "absurd", equal: s.claim, whole: u.claim.greater, part: u.claim.less, written: w, both: true, objects: [u.claim.greater, u.claim.less], justification: j });
        this.supposing = undefined;
        return this;
      }
      throw new Error("absurd: nothing shown in this case is both equal to another and greater");
    }
    if (j.kind !== "by" || j.ref !== "C.N. 5") throw new Error(`absurd: by(CN[5]), the whole greater than the part, or assumed("trichotomy"), equal and greater at once`);
    let found: { equal: Equality; whole: string; part: string; written: [string, string] } | undefined;
    for (const s of this.steps.slice(from + 1).reverse()) {
      if (found || s.kind !== "claim") continue;
      const { left, right } = s.claim;
      const [wl, wr] = s.written;
      if (sums.contains(left, right)) found = { equal: s.claim, whole: left, part: right, written: [wl, wr] };
      else if (sums.contains(right, left)) found = { equal: s.claim, whole: right, part: left, written: [wr, wl] };
    }
    if (!found) throw new Error("absurd: nothing shown in this case makes a whole equal to its part");
    this.steps.push({ kind: "absurd", ...found, objects: [found.whole, found.part], justification: j });
    this.supposing = undefined;
    return this;
  }

  /**
   * "Now AC is not equal to AB; for then the angle ABC would also have been equal to the angle
   * ACB [I.5]; but it is not": a case supposed, ruled out. For two sides of a triangle, I.5 (were
   * they equal) or I.18 (were one the greater) would say how the angles opposite them compare;
   * what is given or shown of those angles says otherwise.
   */
  refute(what: Equality | Unequal, j: Justification): this {
    const at = this.steps.length;
    const written: [string, string] = what.kind === "eq" ? [what.left, what.right] : what.said === "less" ? [what.less, what.greater] : [what.greater, what.less];
    const said = `refute ${written.join(what.kind === "eq" ? " = " : what.said === "less" ? " < " : " > ")}`;
    const [x, y] = written.map((n) => this.magnitude(n, at, said));
    const supposed = this.steps.flatMap((s) => (s.kind === "suppose" ? s.cases.filter((x): x is Equality | Unequal => x.kind !== "straight") : []));
    const c: Equality | Unequal =
      what.kind === "eq" ? { kind: "eq", left: x, right: y } : what.said === "less" ? { kind: "greater", greater: y, less: x, said: "less" } : { kind: "greater", greater: x, less: y };
    const same = (a: Equality | Unequal, b: Equality | Unequal) => JSON.stringify(a) === JSON.stringify(b) || (a.kind === "eq" && b.kind === "eq" && a.left === b.right && a.right === b.left);
    if (!supposed.some((s) => same(s, c))) throw new Error(`${said}: it is not supposed`);
    if (j.kind !== "by" || (j.ref !== "I.5" && j.ref !== "I.18")) throw new Error(`${said}: by(Prop[5]) or by(Prop[18]), for two sides of a triangle`);
    if (c.kind === "eq" ? j.ref !== "I.5" : j.ref !== "I.18") throw new Error(`${said}: ${j.ref} says nothing of this case`);
    // Two sides from one point, the apex: PQ (x) and PR (y). The angle opposite x is at R, named P·R·Q; opposite y, at Q.
    const [sx, sy] = [this.find(x), this.find(y)];
    if (sx?.kind !== "segment" || sy?.kind !== "segment") throw new Error(`${said}: two sides of a triangle, so far`);
    const apex = sx.ends.find((e) => sy.ends.includes(e));
    if (!apex || sx.ends.every((e) => sy.ends.includes(e))) throw new Error(`${said}: ${written[0]} and ${written[1]} do not meet at a point`);
    const q = sx.ends.find((e) => e !== apex)!;
    const r = sy.ends.find((e) => e !== apex)!;
    const scene = this.scene();
    const named = (n: string) => {
      const shape = this.angleShape(n, scene);
      return this.findAngle(n) ?? this.objects.find((o) => o.kind === "angle" && sameAngle(scene.get(o.id), shape))?.id ?? this.addAngle(n, at);
    };
    // Opposite x (at R, "ABC" for x = AC) and opposite y (at Q, "ACB"), as Heath names them.
    const [ox, oy] = [apex + r + q, apex + q + r];
    const [ax, ay] = [named(ox), named(oy)];
    // I.5: x = y would make the angles opposite equal; I.18: x < y would make the angle opposite x the less.
    const would: Equality | Unequal = c.kind === "eq" ? { kind: "eq", left: ax, right: ay } : c.greater === x ? { kind: "greater", greater: ax, less: ay } : { kind: "greater", greater: ay, less: ax, said: "less" };
    // Named as the claim is: an equality's sides in turn, an inequality's greater first.
    const wouldWritten: [string, string] = would.kind === "greater" && would.greater === ay ? [oy, ox] : [ox, oy];
    const known = [...this.hypotheses(), ...this.unequals()];
    const sizes = this.sums();
    const against = known.find((u) =>
      would.kind === "eq"
        ? (sizes.equal(u.greater, ax) && sizes.equal(u.less, ay)) || (sizes.equal(u.greater, ay) && sizes.equal(u.less, ax))
        : sizes.equal(u.greater, would.less) && sizes.equal(u.less, would.greater),
    );
    if (!against) throw new Error(`${said}: nothing given or shown of ${ox} and ${oy} says otherwise`);
    this.steps.push({ kind: "refute", case: c, written, would, wouldWritten, against, objects: [x, y, ax, ay], justification: j });
    return this;
  }

  /** What the givens assume (I.19: ABC the greater angle). */
  private hypotheses(): Unequal[] {
    const g = this.steps[0];
    return g?.kind === "given" ? (g.hypotheses ?? []) : [];
  }

  /** Inequalities shown so far. */
  private unequals(): Unequal[] {
    return this.steps.flatMap((s) => (s.kind === "compare" ? [s.claim] : []));
  }

  /**
   * "Each of the angles DCF, ECF is right" (Def. 10): two angles at one vertex, with one arm in
   * common and the others running on opposite ways along one straight line, already shown equal.
   */
  private right(claim: RightAngles, justification: Justification): this {
    const said = `claim ${claim.angles.join(", ")} right`;
    const drawn = "proof" in justification ? (justification as ByProposition).proof : undefined;
    let x: string | undefined, y: string | undefined;
    let fact: Equality | undefined;
    if (drawn) {
      // "Let BE be drawn at right angles to CD [I.11]; therefore the angles CBE, EBD are right."
      if (drawn.conclusion.kind !== "perpendicular") throw new Error(`${said}: ${drawn.id} does not draw a perpendicular`);
      const apply = this.steps.find((s): s is Extract<Step, { kind: "apply" }> => s.kind === "apply" && s.proof === drawn);
      if (!apply) throw new Error(`${said}: nothing is drawn by ${drawn.id} yet`);
      const n = (id: string) => apply.renaming[id] ?? id;
      const theirs = drawn.conclusion.angles.map(n) as [string, string];
      [x, y] = claim.angles.map((a) => this.findAngle(a) ?? this.addAngle(a, this.steps.length));
      const scene = this.scene();
      const is = (a: string, b: string) => sameAngle(scene.get(a), scene.get(b));
      if (!((is(x, theirs[0]) && is(y, theirs[1])) || (is(x, theirs[1]) && is(y, theirs[0])))) {
        throw new Error(`${said}: these are not the angles ${drawn.id} makes right`);
      }
      fact = { kind: "eq", left: theirs[0], right: theirs[1] };
    } else {
      if (justification.kind !== "by" || justification.ref !== "Def. 10") throw new Error(`${said}: by(Def[10])`);
      [x, y] = claim.angles.map((n) => this.findAngle(n));
      if (!x || !y) throw new Error(`${said}: show the angles equal first`);
      const scene = this.scene();
      const facts = this.established();
      const same = this.sameness(facts, scene);
      fact = facts.find((f) => (same.equal(f.left, x!, scene) && same.equal(f.right, y!, scene)) || (same.equal(f.left, y!, scene) && same.equal(f.right, x!, scene)));
      if (!fact) throw new Error(`${said}: the angles ${claim.angles.join(" and ")} are not shown equal`);
    }
    const { on } = this.sideBySide(x, y, said);
    this.steps.push({ kind: "right", angles: [x, y], fact, on, objects: [x, y], justification });
    return this;
  }

  /**
   * Two angles side by side on a straight line: one vertex, one arm in common, and the others
   * running opposite ways along a drawn line. The arm in common, and that line.
   */
  private sideBySide(x: string, y: string, said: string): { common: string; vertex: string; on: string } {
    const scene = this.scene();
    const [l, r] = [x, y].map((id) => this.find(id) as Angle);
    const common = l.arms.find((p) => r.arms.includes(p));
    if (l.vertex !== r.vertex || !common) throw new Error(`${said}: the angles are not adjacent`);
    const [p, q] = [l.arms.find((a) => a !== common)!, r.arms.find((a) => a !== common)!];
    const at = (id: string) => {
      const s = scene.get(id);
      return s?.kind === "point" ? s.p : null;
    };
    const [P, V, Q] = [p, l.vertex, q].map(at);
    if (!P || !V || !Q || Math.abs(dist(P, V) + dist(V, Q) - dist(P, Q)) > 1e-6 * dist(P, Q)) {
      throw new Error(`${said}: ${p}${l.vertex}${q} is not a straight line, with ${l.vertex} between`);
    }
    // The line they stand on: a drawn line through both outer arms, or a line produced (I.17's BD).
    const on = this.objects.find((o) => {
      const s = (o.kind === "segment" && !o.overlay) || o.kind === "extension" ? scene.get(o.id) : undefined;
      const [a, b] = s?.kind === "segment" ? [s.a, s.b] : s?.kind === "ray" ? [s.a, s.end] : [];
      return !!a && !!b && [P, Q].every((m) => Math.abs(dist(a, m) + dist(m, b) - dist(a, b)) < 1e-6 * dist(a, b));
    });
    if (!on) throw new Error(`${said}: no line is drawn through ${p} and ${q}`);
    return { common, vertex: l.vertex, on: on.id };
  }

  /** Equalities established so far: earlier claims, and what called propositions conclude. */
  private established(): Equality[] {
    const facts: Equality[] = [];
    // What is shown inside a case supposed and ended in absurdity no longer stands.
    const ended = casesOf({ steps: this.steps }).filter((c) => this.steps[c.to]?.kind === "absurd");
    for (const [i, s] of this.steps.entries()) {
      if (ended.some((c) => i >= c.from && i <= c.to)) continue;
      if (s.kind === "suppose" && s.assumes) facts.push(...s.assumes);
      if (s.kind === "claim") facts.push(s.claim);
      if (s.kind === "given" && s.conditions) facts.push(...s.conditions);
      // Each right, and the two together two right angles.
      if (s.kind === "right") {
        facts.push(
          { kind: "eq", left: sumOf(s.angles), right: sumOf([RIGHT, RIGHT]) },
          ...s.angles.map((a): Equality => ({ kind: "eq", left: a, right: RIGHT })),
        );
      }
      // What a called proposition establishes, as it declares it, in this proof's names.
      if (s.kind === "apply") {
        const n = (x: string) => s.renaming[x] ?? x;
        for (const f of register(s.proof).capabilities.facts) facts.push({ kind: "eq", left: n(f.left), right: n(f.right) });
      }
    }
    return facts;
  }

  /**
   * Why a claim holds, by its reason: Def. 15, two radii of one circle; C.N. 1, both equal to the
   * same thing; C.N. 3, equals taken from equals. Throws when the reason doesn't fit.
   */
  private ground(eq: Equality, j: Justification, written: [string, string]): Grounds | undefined {
    if (j.kind !== "by") return undefined;
    const claimed = `claim ${written.join(" = ")} by ${j.ref}`;
    const ends = (id: string) => this.segmentByName(id).ends;
    const facts = this.established();

    if (j.ref === "Def. 15") {
      const [l, r] = [ends(eq.left), ends(eq.right)];
      for (const o of this.objects) {
        if (o.kind !== "circle") continue;
        const radius = (e: [string, string]) =>
          (e[0] === o.center && liesOn(this.objects, e[1], o as Circle)) || (e[1] === o.center && liesOn(this.objects, e[0], o as Circle));
        if (radius(l) && radius(r)) return { kind: "radii", circle: o.id, center: o.center };
      }
      throw new Error(`${claimed}: ${written[0]} and ${written[1]} are not radii of one circle`);
    }

    const sums = this.sums();

    if (j.ref === "C.N. 1") {
      const to = (x: string) => facts.flatMap((f) => (sums.equal(f.left, x) ? [f.right] : sums.equal(f.right, x) ? [f.left] : []));
      const common = to(eq.left).find((x) => to(eq.right).some((y) => sums.equal(x, y)));
      if (!common) throw new Error(`${claimed}: nothing established is equal to both`);
      // Right angles said last: "… = ∠CBE + ∠EBD and ∠CBE + ∠EBD = 180°".
      const rights = partsOf(eq.right).every((p) => p === RIGHT);
      return {
        kind: "equalities",
        facts: [{ kind: "eq", left: eq.left, right: common }, rights ? { kind: "eq", left: common, right: eq.right } : { kind: "eq", left: eq.right, right: common }],
      };
    }

    if (j.ref === "C.N. 2" && this.find(eq.left)?.kind === "segment") {
      // Equals added to equals (My own 1): DH of DC and CH, EK of EC and CK, with CD = CE and CH = CK.
      const scene = this.scene();
      const at = (p: string) => {
        const s = scene.get(p);
        return s?.kind === "point" ? s.p : null;
      };
      /** The two parts of a line, meeting at a point between its ends that is joined to both. */
      const parts = (whole: string): [string, string][] => {
        const [x, z] = ends(whole);
        const [X, Z] = [at(x), at(z)];
        return this.objects.flatMap((o) => {
          if (scene.get(o.id)?.kind !== "point" || o.id === x || o.id === z) return [];
          const Y = at(o.id);
          const [a, b] = [this.findSegment(x + o.id), this.findSegment(o.id + z)];
          if (!X || !Y || !Z || !a || !b || Math.abs(dist(X, Y) + dist(Y, Z) - dist(X, Z)) > 1e-6 * Math.max(1, dist(X, Z))) return [];
          return [[a.id, b.id] as [string, string]];
        });
      };
      const shown = (a: string, b: string) => facts.find((f) => (f.left === a && f.right === b) || (f.left === b && f.right === a));
      for (const [l1, l2] of parts(eq.left)) for (const [r1, r2] of parts(eq.right)) {
        for (const [p, q] of [[r1, r2], [r2, r1]]) {
          const [f1, f2] = [shown(l1, p), shown(l2, q)];
          if (f1 && f2) return { kind: "equalities", facts: [f1, f2] };
        }
      }
      throw new Error(`${claimed}: ${written[0]} and ${written[1]} are not made of parts shown equal`);
    }

    if (j.ref === "C.N. 2") {
      // "Since CBE = CBA + ABE, let EBD be added to each": what both sides have, added to what is equal.
      const [l, r] = [partsOf(eq.left), partsOf(eq.right)];
      const added = sums.common(l, r);
      const [bl, br] = [sums.minus(l, added)!, sums.minus(r, added)!];
      if (!added.length || !bl.length || !br.length) throw new Error(`${claimed}: the same angles are not added to each side`);
      const base: Equality = { kind: "eq", left: sumOf(bl), right: sumOf(br) };
      if (facts.some((f) => (sums.equal(f.left, base.left) && sums.equal(f.right, base.right)) || (sums.equal(f.left, base.right) && sums.equal(f.right, base.left)))) {
        return { kind: "added", base, whole: false, added };
      }
      if ((bl.length === 1 && sums.composes(bl[0], br)) || (br.length === 1 && sums.composes(br[0], bl))) return { kind: "added", base, whole: true, added };
      throw new Error(`${claimed}: ${base.left} and ${base.right} are not shown equal, nor is one made of the others`);
    }

    if (j.ref === "C.N. 3" && [eq.left, eq.right, ...facts.flatMap((f) => [f.left, f.right])].some((x) => x.includes(SUM))) {
      // "Let AED be subtracted from each": an equality of sums, less the same angles on each side.
      for (const f of facts) for (const [fl, fr] of [[f.left, f.right], [f.right, f.left]]) {
        const [tl, tr] = [sums.minus(partsOf(fl), partsOf(eq.left)), sums.minus(partsOf(fr), partsOf(eq.right))];
        if (tl?.length && tr?.length === tl.length && sums.minus(tl, tr)?.length === 0) return { kind: "taken", from: { kind: "eq", left: fl, right: fr }, taken: tl };
      }
      if (this.find(eq.left)?.kind !== "segment") throw new Error(`${claimed}: no equals taken from equals leave ${written[0]} and ${written[1]}`);
    }

    if (j.ref === "I.15") {
      // "The angle AEB = the angle FEC, for they are vertical angles."
      const [x, y] = [this.find(eq.left), this.find(eq.right)];
      const scene = this.scene();
      const pt = (id: string) => {
        const s = scene.get(id);
        return s?.kind === "point" ? s.p : null;
      };
      const between = (p: string, v: string, q: string) => {
        const [P, V, Q] = [p, v, q].map(pt);
        return !!P && !!V && !!Q && Math.abs(dist(P, V) + dist(V, Q) - dist(P, Q)) < 1e-6 * dist(P, Q);
      };
      const vertical =
        x?.kind === "angle" && y?.kind === "angle" && x.vertex === y.vertex &&
        [y.arms, [...y.arms].reverse()].some(([p, q]) => between(x.arms[0], x.vertex, p) && between(x.arms[1], x.vertex, q));
      if (!vertical) throw new Error(`${claimed}: ${written[0]} and ${written[1]} are not vertical angles`);
      return { kind: "vertical", angles: [eq.left, eq.right] };
    }

    if (j.ref === "I.5") {
      // "The angle ADB = the angle ABD, since AB = AD": each angle at an end of a base, the third point the apex.
      const [x, y] = [this.find(eq.left), this.find(eq.right)];
      if (x?.kind !== "angle" || y?.kind !== "angle" || x.vertex === y.vertex) throw new Error(`${claimed}: I.5 shows two angles at a base equal`);
      const apexOf = (a: Angle, other: string) => (a.arms.includes(other) ? a.arms.find((p) => p !== other) : undefined);
      const apex = apexOf(x, y.vertex);
      if (!apex || apex !== apexOf(y, x.vertex)) throw new Error(`${claimed}: ${written[0]} and ${written[1]} are not the angles at the base of one triangle`);
      const seg = (a: string, b: string) => (this.findSegment(a + b) ?? this.findSegment(b + a))?.id;
      const [s1, s2] = [seg(apex, y.vertex), seg(apex, x.vertex)];
      const same = this.sameness(facts, this.scene());
      if (!s1 || !s2 || !same.equal(s1, s2, this.scene())) throw new Error(`${claimed}: ${apex}${y.vertex} and ${apex}${x.vertex} are not shown equal`);
      return { kind: "isosceles", apex, sides: { kind: "eq", left: s1, right: s2 } };
    }

    if (j.ref === "I.13") {
      // "Since AE stands on CD, making the angles CEA, AED, they are equal to two right angles."
      const two = (x: string) => partsOf(x).length === 2 && partsOf(x).every((p) => p === RIGHT);
      const angles = two(eq.right) ? partsOf(eq.left) : two(eq.left) ? partsOf(eq.right) : [];
      if (angles.length !== 2 || angles.some((a) => this.find(a)?.kind !== "angle")) throw new Error(`${claimed}: I.13 shows two angles equal to two right angles`);
      const { common, vertex, on } = this.sideBySide(angles[0], angles[1], claimed);
      const standing = this.lineOrPart(common + vertex, this.steps.length).id;
      return { kind: "onLine", angles: angles as [string, string], standing, on };
    }

    if (j.ref === "C.N. 3") {
      // The remainder of a whole XZ once the part XY is taken away: YZ, with Y between X and Z.
      const scene = this.scene();
      const at = (p: string) => {
        const s = scene.get(p);
        return s?.kind === "point" ? s.p : null;
      };
      const remainder = (whole: string, part: string, rest: string) => {
        if ([whole, part, rest].some((id) => this.find(id)?.kind !== "segment")) return false;
        const [w, p, r] = [ends(whole), ends(part), ends(rest)];
        const x = w.find((e) => p.includes(e));
        if (!x) return false;
        const z = w.find((e) => e !== x)!;
        const y = p.find((e) => e !== x)!;
        if (!(r.includes(y) && r.includes(z))) return false;
        const [X, Y, Z] = [at(x), at(y), at(z)];
        return !!X && !!Y && !!Z && Math.abs(dist(X, Y) + dist(Y, Z) - dist(X, Z)) < 1e-6 * Math.max(1, dist(X, Z));
      };
      const both = (f: Equality): [string, string][] => [[f.left, f.right], [f.right, f.left]];
      for (const whole of facts) for (const [w1, w2] of both(whole)) {
        for (const part of facts) for (const [p1, p2] of both(part)) {
          if (part === whole) continue;
          if (remainder(w1, p1, eq.left) && remainder(w2, p2, eq.right)) {
            return { kind: "equalities", facts: [{ kind: "eq", left: w1, right: w2 }, { kind: "eq", left: p1, right: p2 }] };
          }
        }
      }
      // Angles: the whole made of the part and the remainder (ABG of CBG and ABC).
      if (this.find(eq.left)?.kind === "angle") {
        for (const whole of facts) for (const [w1, w2] of both(whole)) {
          for (const part of facts) for (const [p1, p2] of both(part)) {
            if (part === whole) continue;
            if (sums.composes(w1, [p1, eq.left]) && sums.composes(w2, [p2, eq.right])) {
              return { kind: "equalities", facts: [{ kind: "eq", left: w1, right: w2 }, { kind: "eq", left: p1, right: p2 }] };
            }
          }
        }
      }
      throw new Error(`${claimed}: no equals taken from equals leave ${written[0]} and ${written[1]}`);
    }

    if (j.ref === "C.N. 4") {
      // Things which coincide: two lines whose ends do, or two angles whose vertex and arms do.
      const pointsOf = (id: string) => {
        const o = this.find(id);
        return o?.kind === "segment" ? [...o.ends] : o?.kind === "angle" ? [o.arms[0], o.vertex, o.arms[1]] : [];
      };
      const [l, r] = [pointsOf(eq.left), pointsOf(eq.right)];
      const image = l.map((p) => this.coincident.points.get(p));
      const onto = (order: string[]) => order.length > 0 && image.every((q, i) => q === order[i]);
      if (!onto(r) && !onto([...r].reverse())) throw new Error(`${claimed}: ${written[0]} and ${written[1]} are not shown to coincide`);
      return { kind: "coincide", points: l.map((p, i) => [p, image[i]!] as [string, string]) };
    }

    // "And the triangle DBC will be equal to the triangle ACB": the triangles I.4 has just compared.
    if (j.ref === "I.4" && this.find(eq.left)?.kind === "triangle") {
      const set = (id: string) => {
        const t = this.find(id);
        return t?.kind === "triangle" ? [...t.vertices].sort().join() : id;
      };
      const pair = [set(eq.left), set(eq.right)].sort().join("|");
      const g = [...this.steps].reverse().find((s) => s.kind === "claim" && s.grounds?.kind === "triangles" && s.grounds.triangles.map((t) => [...t].sort().join()).sort().join("|") === pair);
      if (g?.kind !== "claim" || g.grounds?.kind !== "triangles") throw new Error(`${claimed}: I.4 has not compared the triangles ${written[0]} and ${written[1]}`);
      return g.grounds;
    }
    if (j.ref === "I.8" || j.ref === "I.4") return this.triangles(eq, j.ref, written, facts);
    return undefined;
  }

  /**
   * Two triangles compared (I.4: side, angle, side; I.8: side, side, side), each side or angle
   * either common to both or established equal. For I.8 the claim is the angles at the two
   * vertices (DAF = EAF); for I.4, the bases (AD = BD), found opposite a vertex.
   */
  private triangles(eq: Equality, ref: "I.4" | "I.8", written: [string, string], facts: Equality[]): Grounds {
    const claimed = `claim ${written.join(" = ")} by ${ref}`;
    const scene = this.scene();
    const same = this.sameness(facts, scene);
    const side = (a: string, b: string, c: string, d: string): Equality | null => {
      const [x, y] = [this.findSegment(a + b), this.findSegment(c + d)];
      if (new Set([a, b, c, d]).size === 2 && x) return { kind: "eq", left: x.id, right: x.id };
      return x && y && same.equal(x.id, y.id, scene) ? { kind: "eq", left: x.id, right: y.id } : null;
    };
    const angleOf = (v: string, a: string, b: string) => `${a}${v}${b}`;

    if (ref === "I.8") {
      const [l, r] = [this.find(eq.left), this.find(eq.right)];
      if (l?.kind !== "angle" || r?.kind !== "angle") throw new Error(`${claimed}: I.8 shows two angles equal`);
      const [v, w] = [l.vertex, r.vertex];
      const [a1, b1] = l.arms;
      // The other angle's arms matched either way (CHG and EHC: HC with HC, HG with HE).
      for (const [a2, b2] of [r.arms, [...r.arms].reverse()]) {
        const s1 = side(v, a1, w, a2);
        const s2 = side(v, b1, w, b2);
        const base = side(a1, b1, a2, b2);
        if (s1 && s2 && base) return { kind: "triangles", triangles: [a1 + v + b1, a2 + w + b2], sides: [s1, s2], base };
      }
      throw new Error(`${claimed}: the triangles ${a1}${v}${b1} and ${r.arms[0]}${w}${r.arms[1]} do not have their three sides equal`);
    }

    // Two angles at one vertex, seen to be one angle (FAC and GAB, with F on AB and G on AC): one id.
    const angleIds = (x: string, y: string): [string, string] => {
      const at = this.steps.length;
      const first = this.findAngle(x) ?? this.addAngle(x, at);
      const shape = this.angleShape(y, this.scene());
      if (sameAngle(this.scene().get(first), shape)) return [first, first];
      return [first, this.findAngle(y) ?? this.addAngle(y, at)];
    };

    // I.4, for angles (ACF = ABG): the triangles they are angles of, compared at another vertex,
    // where two sides and the angle between are equal; the claimed angles are opposite the same sides.
    if (this.find(eq.left)?.kind === "angle") {
      const [l, r] = [this.find(eq.left), this.find(eq.right)] as Angle[];
      const found: { triangles: [string, string]; at: string; vertex: [number, number] }[] = [];
      for (const arms of [r.arms, [...r.arms].reverse()]) {
        const [t1, t2] = [[l.vertex, ...l.arms], [r.vertex, ...arms]];
        for (const [i, j] of [[1, 2], [2, 1]]) {
          const s1 = side(t1[i], t1[j], t2[i], t2[j]);
          const s2 = side(t1[i], t1[0], t2[i], t2[0]);
          const [x, y] = [angleOf(t1[i], t1[j], t1[0]), angleOf(t2[i], t2[j], t2[0])];
          if (s1 && s2 && same.equalAngles(x, y)) found.push({ triangles: [t1[j] + t1[i] + t1[0], t2[j] + t2[i] + t2[0]], at: t1[i], vertex: [i, j] });
        }
      }
      // "And the remaining angles to the remaining angles": the triangles just compared, at the same vertex, if they serve.
      const last = this.steps.at(-1);
      const before = last?.kind === "claim" && last.grounds?.kind === "triangles" && !last.grounds.base ? last.grounds.triangles[0][1] : undefined;
      const pick = found.find((f) => f.at === before) ?? found[0];
      if (pick) {
        const [a1, v, b1] = [...pick.triangles[0]];
        const [a2, w, b2] = [...pick.triangles[1]];
        const [ax, ay] = angleIds(angleOf(v, a1, b1), angleOf(w, a2, b2));
        return { kind: "triangles", triangles: pick.triangles, sides: [side(v, a1, w, a2)!, side(v, b1, w, b2)!], angle: { kind: "eq", left: ax, right: ay } };
      }
      throw new Error(`${claimed}: the triangles of ${written[0]} and ${written[1]} do not have two sides and the angle between equal`);
    }

    // I.4: the claim is two bases; look for the vertex of each triangle opposite its base.
    const [l, r] = [this.segmentByName(eq.left), this.segmentByName(eq.right)];
    const points = this.objects.filter((o) => isPoint(o)).map((o) => o.id);
    for (const [a2, b2] of [r.ends, [...r.ends].reverse()]) {
      const [a1, b1] = l.ends;
      for (const v of points) for (const w of points) {
        if ([a1, b1].includes(v) || [a2, b2].includes(w)) continue;
        const s1 = side(v, a1, w, a2);
        const s2 = side(v, b1, w, b2);
        if (!s1 || !s2) continue;
        const [x, y] = [angleOf(v, a1, b1), angleOf(w, a2, b2)];
        if (!same.equalAngles(x, y)) continue;
        const [ax, ay] = angleIds(x, y);
        return {
          kind: "triangles",
          triangles: [a1 + v + b1, a2 + w + b2],
          sides: [s1, s2],
          angle: { kind: "eq", left: ax, right: ay },
        };
      }
    }
    throw new Error(`${claimed}: no two triangles on ${written[0]} and ${written[1]} have two sides and the angle between equal`);
  }

  /**
   * Sums of angles, on the figure as placed: the same angle under two names (EBA, ABE; or one a
   * call draws) is one part.
   */
  private sums() {
    const scene = this.scene();
    const same = (p: string, q: string) => p === q || sameAngle(scene.get(p), scene.get(q));
    /** xs less ys, part by part; null when ys are not all in xs. */
    const minus = (xs: string[], ys: string[]): string[] | null => {
      const rest = [...xs];
      for (const y of ys) {
        const i = rest.findIndex((x) => same(x, y));
        if (i < 0) return null;
        rest.splice(i, 1);
      }
      return rest;
    };
    const common = (xs: string[], ys: string[]): string[] => {
      const rest = [...ys];
      return xs.filter((x) => {
        const i = rest.findIndex((y) => same(x, y));
        if (i >= 0) rest.splice(i, 1);
        return i >= 0;
      });
    };
    /** Whether a whole angle is made of the parts, side by side, filling it (CBE of CBA and ABE). */
    const composes = (whole: string, parts: string[]): boolean => {
      const w = scene.get(whole);
      // A line made of lines along it, end to end (DB of BA and AD).
      if (w?.kind === "segment") {
        const len = dist(w.a, w.b);
        const at = (p: Vec) => ((p.x - w.a.x) * (w.b.x - w.a.x) + (p.y - w.a.y) * (w.b.y - w.a.y)) / len;
        const on = (p: Vec) => Math.abs(dist(w.a, p) + dist(p, w.b) - len) < 1e-6 * len;
        const ps = parts.map((p) => scene.get(p));
        if (ps.some((p) => p?.kind !== "segment" || !on(p.a) || !on(p.b))) return false;
        const spans = (ps as Extract<Shape, { kind: "segment" }>[]).map((p) => [Math.min(at(p.a), at(p.b)), Math.max(at(p.a), at(p.b))]).sort((m, n) => m[0] - n[0]);
        const eps = 1e-6 * len;
        return spans.every(([lo], i) => Math.abs(lo - (i ? spans[i - 1][1] : 0)) < eps) && Math.abs(spans.at(-1)![1] - len) < eps;
      }
      const ps = parts.map((p) => scene.get(p));
      if (w?.kind !== "angle" || ps.some((p) => p?.kind !== "angle" || dist(p.v, w.v) > 1e-6)) return false;
      const dir = (p: Vec) => Math.atan2(p.y - w.v.y, p.x - w.v.x);
      const turn = (t: number) => Math.atan2(Math.sin(t), Math.cos(t));
      const a0 = dir(w.a);
      const sign = Math.sign(turn(dir(w.b) - a0));
      const size = angleSize(w);
      const spans = ps
        .map((p) => {
          const q = p as Extract<Shape, { kind: "angle" }>;
          const [t1, t2] = [q.a, q.b].map((x) => sign * turn(dir(x) - a0));
          return [Math.min(t1, t2), Math.max(t1, t2)];
        })
        .sort((m, n) => m[0] - n[0]);
      const eps = 1e-6;
      return spans.every(([lo, hi], i) => lo > -eps && hi < size + eps && Math.abs(lo - (i ? spans[i - 1][1] : 0)) < eps) && Math.abs(spans.at(-1)![1] - size) < eps;
    };
    /** Whether a part angle lies inside a whole one, at its vertex, and is less. */
    const contains = (whole: string, part: string): boolean => {
      const [w, p] = [scene.get(whole), scene.get(part)];
      // A triangle inside another, not the same (I.6's DBC in ACB).
      if (w?.kind === "triangle" && p?.kind === "triangle") {
        const inside = (q: Vec) => {
          const s = [0, 1, 2].map((i) => cross(w.pts[i], w.pts[(i + 1) % 3], q));
          const tol = 1e-6 * Math.max(...s.map(Math.abs), 1);
          return s.every((x) => x >= -tol) || s.every((x) => x <= tol);
        };
        const same = p.pts.every((q) => w.pts.some((r) => dist(q, r) < 1e-6));
        return !same && p.pts.every(inside);
      }
      if (w?.kind !== "angle" || p?.kind !== "angle" || dist(w.v, p.v) > 1e-6 || sameAngle(w, p)) return false;
      const dir = (x: Vec) => Math.atan2(x.y - w.v.y, x.x - w.v.x);
      const turn = (t: number) => Math.atan2(Math.sin(t), Math.cos(t));
      const a0 = dir(w.a);
      const sign = Math.sign(turn(dir(w.b) - a0));
      const size = angleSize(w);
      return [p.a, p.b].every((x) => {
        const t = sign * turn(dir(x) - a0);
        return t > -1e-6 && t < size + 1e-6;
      });
    };
    return {
      minus,
      common,
      composes,
      contains,
      /** Two sums of the same parts, in any order. */
      equal: (x: string, y: string) => {
        const [px, py] = [partsOf(x), partsOf(y)];
        return px.length === py.length && minus(px, py)?.length === 0;
      },
    };
  }

  /**
   * Equality as far as it is established: segments by the claims and facts joining them, angles
   * also under another name (DAF is BAF when D lies on AB).
   */
  private sameness(facts: Equality[], scene: Scene) {
    const parent = new Map<string, string>();
    const find = (x: string): string => {
      const p = parent.get(x) ?? x;
      return p === x ? x : find(p);
    };
    for (const f of facts) parent.set(find(f.left), find(f.right));
    const ids = [...new Set(facts.flatMap((f) => [f.left, f.right]))];
    const shapeOf = (name: string) => {
      const known = scene.get(name);
      if (known) return known;
      const [a, v, b] = [...name].map((p) => scene.get(p));
      return a?.kind === "point" && v?.kind === "point" && b?.kind === "point" ? { kind: "angle" as const, v: v.p, a: a.p, b: b.p } : null;
    };
    const classes = (x: string, sc: Scene) => {
      const sx = sc.get(x) ?? shapeOf(x);
      return new Set(ids.filter((i) => i === x || (sx?.kind === "angle" && sameAngle(sc.get(i), sx))).map(find));
    };
    const equal = (x: string, y: string, sc: Scene) => {
      const cx = classes(x, sc);
      return [...classes(y, sc)].some((c) => cx.has(c));
    };
    return {
      equal,
      /** Two angles by their names here (ACD, BCD), whether or not they are objects yet. */
      equalAngles: (x: string, y: string) => {
        const sc = new Map(scene);
        for (const n of [x, y]) if (!sc.has(n)) sc.set(n, shapeOf(n));
        return sameAngle(sc.get(x), sc.get(y)) || equal(x, y, sc);
      },
    };
  }

  /**
   * What the proof establishes, and the finished model: `triangle("A", "B", "C").equilateral()`,
   * or `segment("A", "L").from("A").equals("BC")`.
   */
  /** `also`: further angles concluded equal with the first two (I.5's angles under the base). */
  concludes(what: TriangleSpec | SegmentSpec | AngleSpec | Equality | Unequal | Straight | { kind: "onlyOne"; point: string }, ...also: AngleSpec[]): ProofModel {
    if (also.length && !(what instanceof AngleSpec && what.equalTo)) throw new Error("concludes: only angles equal can be concluded with others");
    let conclusion: Conclusion;
    const facts = this.established();
    const scene = this.scene();
    const same = this.sameness(facts, scene);
    if (!(what instanceof TriangleSpec || what instanceof SegmentSpec || what instanceof AngleSpec) && what.kind === "onlyOne") {
      // "Therefore there cannot be another point" (I.7): another supposed, at C's lengths, and found absurd.
      const found = casesOf({ steps: this.steps }).find(({ from, to }) => {
        const s = this.steps[from];
        return this.steps[to]?.kind === "absurd" && s.kind === "suppose" && !!s.assumes && s.written.every(([, theirs]) => theirs.includes(what.point));
      });
      const s = found && this.steps[found.from];
      if (s?.kind !== "suppose") throw new Error(`concludes only(${what.point}): no other point like it is supposed and found absurd`);
      const base = s.written.map(([, theirs]) => theirs.replace(what.point, "")) as [string, string];
      conclusion = { kind: "onlyOne", point: what.point, base };
    } else if (!(what instanceof TriangleSpec || what instanceof SegmentSpec || what instanceof AngleSpec) && what.kind === "straight") {
      // "Therefore CB is in a straight line with BD": its denial supposed, and ended in absurdity.
      const [a, b, c] = what.points;
      const denied = this.steps.some(
        (s, i) =>
          s.kind === "suppose" && s.cases.some((x) => x.kind === "straight" && x.not && x.points[1] === b && [x.points[0], x.points[2]].sort().join() === [a, c].sort().join()) &&
          casesOf({ steps: this.steps }).some((k) => k.from === i && this.steps[k.to]?.kind === "absurd"),
      );
      if (!denied || what.not) throw new Error(`concludes ${a}${b}${c} straight: it is not shown, by supposing it not and finding that absurd`);
      conclusion = { kind: "straight", points: what.points };
    } else if (!(what instanceof TriangleSpec || what instanceof SegmentSpec || what instanceof AngleSpec) && what.kind === "greater") {
      // "The angle ACD is greater than the angle BAC": shown so, under these names or others for the same angles.
      const said = `concludes ${what.greater} > ${what.less}`;
      // An angle already drawn under another name (BAE for BAC, E on AC) is that angle.
      const angle = (p: string) => {
        const shape = this.findAngle(p) ? undefined : this.angleShape(p, scene);
        const drawn = shape && this.objects.find((o) => o.kind === "angle" && sameAngle(scene.get(o.id), shape));
        return this.findAngle(p) ?? drawn?.id ?? this.addAngle(p, this.steps.length - 1);
      };
      const one = (p: string) => (p.length === 2 ? this.magnitude(p, this.steps.length - 1, said) : angle(p));
      const [g, l] = [what.greater, what.less].map((n) => (n.includes(SUM) ? sumOf(partsOf(n).map((p) => (p === RIGHT ? p : one(p)))) : one(n)));
      const sums = this.sums();
      if (!this.unequals().some((u) => sums.equal(u.greater, g) && sums.equal(u.less, l))) throw new Error(`${said}: it is not shown`);
      conclusion = { kind: "unequal", claim: { kind: "greater", greater: g, less: l, ...(what.said ? { said: what.said } : {}) }, written: [what.greater, what.less] };
    } else if (!(what instanceof TriangleSpec || what instanceof SegmentSpec || what instanceof AngleSpec) && what.kind === "eq" && what.left.length === 2) {
      // "AB is not unequal to AC; it is therefore equal to it" (I.6): one greater than the other supposed, and found absurd.
      const said = `concludes ${what.left} = ${what.right}`;
      const [x, y] = [what.left, what.right].map((n) => this.segmentByName(n).id);
      const refuted = casesOf({ steps: this.steps }).some(({ from, to }) => {
        const s = this.steps[from];
        return this.steps[to]?.kind === "absurd" && s.kind === "suppose" && s.cases.some((c) => c.kind === "greater" && [c.greater, c.less].sort().join() === [x, y].sort().join());
      });
      if (!refuted) throw new Error(`${said}: neither is shown not greater than the other`);
      conclusion = { kind: "equalSides", sides: [x, y], written: [what.left, what.right] };
    } else if (!(what instanceof TriangleSpec || what instanceof SegmentSpec || what instanceof AngleSpec) && what.kind === "eq") {
      // "The angles CBA, ABD are equal to two right angles" (I.13).
      const said = `concludes ${what.left} = ${what.right}`;
      if (what.right !== sumOf([RIGHT, RIGHT])) throw new Error(`${said}: only two angles equal to two right angles, so far`);
      const angles = partsOf(what.left).map((n) => this.findAngle(n));
      if (angles.length !== 2 || angles.some((a) => !a)) throw new Error(`${said}: name two angles drawn, e.g. sum("CBA", "ABD")`);
      const [x, y] = angles as [string, string];
      const sums = this.sums();
      if (!facts.some((f) => (sums.equal(f.left, sumOf([x, y])) && f.right === what.right) || (sums.equal(f.right, sumOf([x, y])) && f.left === what.right))) {
        throw new Error(`${said}: they are not shown equal to two right angles`);
      }
      const { common, vertex, on } = this.sideBySide(x, y, said);
      conclusion = { kind: "angleSum", angles: [x, y], standing: this.lineOrPart(common + vertex, this.steps.length - 1).id, on } satisfies AngleSum;
    } else if (what instanceof AngleSpec && what.equalTo) {
      // "The angle BAC is equal to the angle EDF": shown so.
      const pair = (a: AngleSpec) => {
        const [x, y] = [this.findAngle(a.name), this.findAngle(a.equalTo!)];
        if (!x || !y) throw new Error(`concludes: there is no angle ${x ? a.equalTo : a.name}`);
        if (!facts.some((f) => (f.left === x && f.right === y) || (f.left === y && f.right === x))) {
          throw new Error(`concludes: the angles ${a.name} and ${a.equalTo} are not shown equal`);
        }
        const written: [string, string] = [a.name, a.equalTo!];
        return { angles: [x, y] as [string, string], ...(written.join() !== [x, y].map((n) => n.slice(1)).join() ? { written } : {}) };
      };
      if (also.some((a) => !a.equalTo)) throw new Error("concludes: name each further pair, e.g. angle(\"F\", \"B\", \"C\").equals(\"GCB\")");
      const more = also.map(pair);
      conclusion = { kind: "equalAngles", ...pair(what), ...(more.length ? { also: more } : {}) } satisfies EqualAngles;
    } else if (what instanceof AngleSpec) {
      // "The angle BAC has been bisected by AF": two angles shown equal, each between AF and an arm.
      const whole = this.findAngle(what.name);
      if (!whole) throw new Error(`concludes: there is no angle ${what.name}`);
      if (!what.by) throw new Error(`concludes: say what bisects ${what.name}, e.g. .bisectedBy("${what.vertex}F")`);
      const by = this.segmentByName(what.by);
      const end = by.ends.find((e) => e !== what.vertex)!;
      const [h1, h2] = what.arms.map((arm) => `${arm}${what.vertex}${end}`);
      const fact = facts.find(
        (f) => (same.equalAngles(f.left, h1) && same.equalAngles(f.right, h2)) || (same.equalAngles(f.left, h2) && same.equalAngles(f.right, h1)),
      );
      const holds = fact && [fact.left, fact.right].every((id) => this.find(id)?.kind === "angle");
      if (!fact || !holds) throw new Error(`concludes: the angles ${h1} and ${h2} are not shown equal`);
      // In the order of the arms written: the half at B first.
      const halves: [string, string] = sameAngle(scene.get(fact.left), this.angleShape(h1, scene)) ? [fact.left, fact.right] : [fact.right, fact.left];
      conclusion = { kind: "bisectedAngle", angle: whole, by: by.id, halves } satisfies BisectedAngle;
    } else if (what instanceof TriangleSpec && what.congruent) {
      // "The base BC is equal to the base EF, … and the remaining angles to the remaining angles":
      // each part not given, shown equal.
      const [m, o] = [what.vertices, what.congruent.vertices];
      const given = new Set((this.steps[0].kind === "given" ? (this.steps[0].conditions ?? []) : []).flatMap((c) => [c.left, c.right]));
      const shown = (x: string, y: string) => facts.some((f) => (same.equal(f.left, x, scene) && same.equal(f.right, y, scene)) || (same.equal(f.left, y, scene) && same.equal(f.right, x, scene)));
      const sides = ([[0, 1], [1, 2], [2, 0]] as const).map(([i, j]) => [this.segmentByName(m[i] + m[j]).id, this.segmentByName(o[i] + o[j]).id] as [string, string]);
      const angles = ([[2, 0, 1], [0, 1, 2], [1, 2, 0]] as const).map(([i, v, j]) =>
        [this.findAngle(m[i] + m[v] + m[j]), this.findAngle(o[i] + o[v] + o[j])] as [string | undefined, string | undefined],
      );
      const notGiven = <T extends [string | undefined, string | undefined]>(pairs: T[]) => pairs.filter(([x, y]) => !(x && given.has(x) && y && given.has(y)));
      const base = notGiven(sides);
      const rest = notGiven(angles);
      if (base.length !== 1) throw new Error(`concludes: the triangles must be given two sides each, and the angle between`);
      for (const [x, y] of [...base, ...rest]) {
        if (!x || !y || !shown(x, y)) throw new Error(`concludes: ${x ?? "an angle"} and ${y ?? "its match"} are not shown equal`);
      }
      conclusion = {
        kind: "congruent",
        triangles: [m.join(""), o.join("")],
        base: base[0],
        angles: rest as [string, string][],
      } satisfies Congruent;
    } else if (what instanceof TriangleSpec) {
      if (!what.isEquilateral) throw new Error(`concludes: say what the triangle ${what.vertices.join("")} is, e.g. .equilateral()`);
      const [a, b, c] = what.vertices;
      for (const p of [a, b, c]) this.expectPoint(p);
      conclusion = { kind: "equilateral", vertices: [a, b, c] } satisfies Equilateral;
      // The triangle appears with the last step, which establishes it.
      this.add({ kind: "triangle", id: a + b + c, introducedAt: this.steps.length - 1, vertices: [a, b, c] });
    } else if (what.perpendicular) {
      // "CF has been drawn at right angles to AB": it makes with AB adjacent angles shown right.
      const name = what.ends.join("");
      const line = this.lineOrPart(name, this.steps.length);
      const to = this.segmentByName(what.perpendicular);
      // The foot at one end (I.11's CF from C), or inside it, on a line produced through it: FC to G,
      // and that again to I (My own 1). The points on a produced line: those of the line it continues.
      const on = (id: string): string[] => {
        const o = this.find(id);
        if (o?.kind === "segment") return [...o.ends];
        if (o?.kind !== "extension") return [];
        const base = this.objects.find((b) => (b.kind === "segment" && !b.overlay && b.ends.includes(o.from) && b.ends.includes(o.through)) || (b.kind === "extension" && [b.from, this.endOf(b.id)].sort().join() === [o.from, o.through].sort().join()));
        return [...new Set([...(base ? on(base.id) : [o.from, o.through]), this.endOf(o.id)!])];
      };
      const points = on(line.id);
      const through = (v: string) => points.includes(v) && !line.ends.includes(v);
      const right = this.steps.find((s): s is Extract<Step, { kind: "right" }> => {
        if (s.kind !== "right" || s.on !== to.id) return false;
        const [l, r] = s.angles.map((id) => this.find(id) as Angle);
        if (line.ends.includes(l.vertex)) {
          const end = line.ends.find((e) => e !== l.vertex);
          return !!end && l.arms.includes(end) && r.arms.includes(end);
        }
        return through(l.vertex) && points.some((e) => e !== l.vertex && l.arms.includes(e) && r.arms.includes(e));
      });
      if (!right) throw new Error(`concludes: ${name} is not shown to make right angles with ${what.perpendicular}`);
      const foot = (this.find(right.angles[0]) as Angle).vertex;
      conclusion = { kind: "perpendicular", line: line.id, to: to.id, foot, angles: right.angles } satisfies Perpendicular;
    } else if (what.midpoint) {
      // "AB has been bisected at D": its two parts shown equal.
      const name = what.ends.join("");
      const whole = this.segmentByName(name);
      const d = what.midpoint;
      const [p1, p2] = what.ends.map((e) => this.findSegment(e + d));
      const halves = p1 && p2 && facts.some((f) => same.equal(f.left, p1.id, scene) && same.equal(f.right, p2.id, scene) || same.equal(f.left, p2.id, scene) && same.equal(f.right, p1.id, scene));
      if (!halves) throw new Error(`concludes: ${what.ends[0]}${d} and ${d}${what.ends[1]} are not shown equal`);
      conclusion = { kind: "bisectedLine", segment: whole.id, at: d, halves: [p1!.id, p2!.id] } satisfies BisectedLine;
    } else if (what.within) {
      // "From AB the greater, AE has been cut off equal to CF the less."
      const name = what.ends.join("");
      const seg = this.segmentByName(name);
      const from = this.segmentByName(what.within);
      if (!seg.ends.some((e) => from.ends.includes(e))) throw new Error(`concludes: ${name} does not start at an end of ${what.within}`);
      if (!what.equalTo) throw new Error(`concludes: say what ${name} equals, e.g. .equals("CF")`);
      const equalTo = this.segmentByName(what.equalTo);
      conclusion = { kind: "cutOff", segment: seg.id, from: from.id, equalTo: equalTo.id } satisfies CutOff;
    } else {
      const name = what.ends.join("");
      const seg = this.segmentByName(name);
      if (!what.at || !what.ends.includes(what.at)) throw new Error(`concludes: say which end of ${name} is placed, e.g. .from("${what.ends[0]}")`);
      if (!what.equalTo) throw new Error(`concludes: say what ${name} equals, e.g. .equals("BC")`);
      const equalTo = this.segmentByName(what.equalTo);
      conclusion = { kind: "placedEqual", point: what.at, segment: seg.id, equalTo: equalTo.id } satisfies PlacedEqual;
    }
    const unused = Object.keys(this.positions ?? {}).filter((p) => !this.find(p));
    if (unused.length) throw new Error(`layout: ${unused.join(", ")} ${unused.length > 1 ? "are" : "is"} not in the proof`);
    // Now that every name of this proof is known, name what each call builds inside without clashes.
    for (const s of this.steps) if (s.kind === "apply") s.names = displayNames(s, this.objects);
    return {
      id: this.id,
      title: this.title,
      objects: this.objects,
      steps: this.steps,
      conclusion,
    };
  }

  // ---- helpers ----

  private add(o: GeoObject): void {
    if (this.objects.some((x) => x.id === o.id)) throw new Error(`Duplicate object ${o.id}`);
    this.objects.push(o);
  }

  private find(id: string): GeoObject | undefined {
    return this.objects.find((o) => o.id === id);
  }

  /** A circle by its name, or a line by its two points in either order ("DF" or "FD"). */
  private findCurve(id: string): GeoObject {
    const o = this.find(id) ?? this.findSegment(id) ?? this.find([...id].reverse().join(""));
    if (!o || (o.kind !== "circle" && o.kind !== "segment" && o.kind !== "extension")) throw new Error(`Unknown object ${id}`);
    return o;
  }

  /** For error hints: a segment's name, as an example. */
  private firstSegmentName(): string {
    return this.objects.find((o) => o.kind === "segment")?.id ?? "AB";
  }

  private expectPoint(id: string): void {
    const o = this.find(id);
    if (!o) throw new Error(`Unknown point ${id}`);
    if (!isPoint(o)) throw new Error(`${id} is not a point`);
  }

  /** "AB" and "BA" both name the segment between A and B. */
  private findSegment(name: string) {
    const seg = this.objects.find(
      (o) => o.kind === "segment" && (o.ends.join("") === name || [...o.ends].reverse().join("") === name),
    );
    return seg?.kind === "segment" ? seg : undefined;
  }

  private segmentByName(name: string) {
    const seg = this.findSegment(name);
    if (!seg) throw new Error(`Unknown segment ${name}`);
    return seg;
  }

  /**
   * A line by its name, or a part of one not drawn as such (AC of AB, with C on AB): named, and drawn
   * over the line it lies on. Both its ends must lie on that line, between its ends, as placed.
   */
  private lineOrPart(name: string, at: number) {
    const known = this.findSegment(name);
    if (known) return known;
    const ends = [...name];
    if (ends.length !== 2) throw new Error(`Unknown segment ${name}`);
    for (const p of ends) this.expectPoint(p);
    const scene = this.scene();
    const [p, q] = ends.map((e) => scene.get(e));
    const onLine = (x: Vec, s: Extract<Shape, { kind: "segment" }>) => Math.abs(dist(s.a, x) + dist(x, s.b) - dist(s.a, s.b)) < 1e-6 * dist(s.a, s.b);
    // A produced line, from its first point to its end (I.5's AE), stands for itself as a line.
    const produced = this.objects.find((o) => o.kind === "extension" && [o.from, this.endOf(o.id)].sort().join("") === [...ends].sort().join(""));
    if (produced) return { kind: "segment" as const, id: produced.id, introducedAt: produced.introducedAt, ends: ends as [string, string] };
    const whole = this.objects.find((o) => {
      const s = (o.kind === "segment" && !o.overlay) || o.kind === "extension" ? scene.get(o.id) : undefined;
      const seg = s?.kind === "ray" ? { kind: "segment" as const, a: s.a, b: s.end } : s;
      return seg?.kind === "segment" && p?.kind === "point" && q?.kind === "point" && onLine(p.p, seg) && onLine(q.p, seg);
    });
    if (!whole) throw new Error(`Unknown segment ${name}`);
    this.addOverlay(name, at);
    return this.segmentByName(name);
  }

  /** The named end of a produced line. */
  private endOf(line: string): string | undefined {
    return this.objects.find((o) => o.kind === "end" && o.line === line)?.id;
  }

  private addOverlay(name: string, at: number): string {
    const ends = [...name];
    if (ends.length !== 2) throw new Error(`Unknown segment ${name}`);
    for (const p of ends) this.expectPoint(p);
    this.add({ kind: "segment", id: name, introducedAt: at, ends: ends as [string, string], overlay: true });
    return name;
  }

  /** An angle by its name: the vertex in the middle, its arm points in either order (BAC or CAB). */
  private findAngle(name: string): string | undefined {
    const [a, v, b] = [...name];
    return this.objects.find((o) => o.kind === "angle" && o.vertex === v && o.arms.includes(a) && o.arms.includes(b))?.id;
  }

  private addAngle(name: string, at: number): string {
    const [a, v, b] = [...name];
    for (const p of [a, v, b]) this.expectPoint(p);
    // "∠ABC": the angle ABC, apart from the triangle ABC.
    const id = ANGLE + name;
    this.add({ kind: "angle", id, introducedAt: at, vertex: v, arms: [a, b] } satisfies Angle);
    return id;
  }

  private angleShape(name: string, scene: Scene) {
    const [a, v, b] = [...name].map((p) => scene.get(p));
    return a?.kind === "point" && v?.kind === "point" && b?.kind === "point" ? { kind: "angle" as const, v: v.p, a: a.p, b: b.p } : null;
  }

  private addExtension(e: ExtendSpec, at: number): string {
    if (!e.end) throw new Error(`extend(${e.from}, ${e.through}): missing .to(name)`);
    this.expectPoint(e.from);
    this.expectPoint(e.through);
    const id = e.from + e.end;
    // Produced as far as the layout puts its end, if it does (I.5's D), measured past `through`.
    const pos = this.positions?.[e.end];
    let reach: number | undefined;
    if (pos) {
      const scene = this.scene();
      const [a, b] = [e.from, e.through].map((x) => scene.get(x));
      if (a?.kind !== "point" || b?.kind !== "point") throw new Error(`extend(${e.from}, ${e.through}): its points are not placed`);
      const ab = { x: b.p.x - a.p.x, y: b.p.y - a.p.y };
      const len2 = ab.x * ab.x + ab.y * ab.y;
      reach = ((pos[0] - b.p.x) * ab.x + (pos[1] - b.p.y) * ab.y) / len2;
      if (reach <= 0) throw new Error(`layout: ${e.end} is not beyond ${e.through}, on ${e.from}${e.through} produced`);
    }
    this.add({ kind: "extension", id, introducedAt: at, from: e.from, through: e.through, ...(reach !== undefined ? { reach } : {}) });
    this.add({ kind: "end", id: e.end, introducedAt: at, line: id });
    return id;
  }

  private addSegment(seg: SegmentSpec, at: number): string {
    for (const p of seg.ends) this.expectPoint(p);
    const id = seg.ends.join("");
    this.add({ kind: "segment", id, introducedAt: at, ends: seg.ends });
    return id;
  }

  private addCircle(c: CircleSpec, at: number): string {
    if (!c.throughPoint) throw new Error(`circle(${c.center}): missing .through(point)`);
    if (!c.name) throw new Error(`circle(${c.center}): missing .as(name)`);
    this.expectPoint(c.center);
    this.expectPoint(c.throughPoint);
    this.add({ kind: "circle", id: c.name, introducedAt: at, center: c.center, through: c.throughPoint });
    return c.name;
  }
}

/**
 * Start a proof: its number and a short title. What it sets out to do is said by each wording
 * (Euclid's statement in Heath's words, or a modern one); the proof says it once, in .concludes.
 */
export const proof = (id: string, options: { title: string }): ProofBuilder => new ProofBuilder(id, options.title);
