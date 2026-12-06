// The fluent API used to write a proof. It builds a ProofModel (plain data).

import { cross, dist, isLeftOf, vec, type Vec } from "./geometry";
import type { AssumptionName, RefName } from "./references";
import type { Perpendicular } from "./model";
import { register } from "./registry";
import {
  ANGLE,
  displayNames,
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
  ) {}
  /** It starts at this point (one of its ends): "at the point A, AL …". */
  from(point: string): SegmentSpec {
    return new SegmentSpec(this.ends, point, this.equalTo, this.within, this.midpoint, this.perpendicular);
  }
  /** It is equal to this segment. */
  equals(other: string): SegmentSpec {
    return new SegmentSpec(this.ends, this.at, other, this.within, this.midpoint, this.perpendicular);
  }
  /** It lies on this line, from one of its ends: "AE, cut off from AB". */
  on(line: string): SegmentSpec {
    return new SegmentSpec(this.ends, this.at, this.equalTo, line, this.midpoint, this.perpendicular);
  }
  /** As a conclusion: it has been cut in half at this point. */
  bisectedAt(point: string): SegmentSpec {
    return new SegmentSpec(this.ends, this.at, this.equalTo, this.within, point, this.perpendicular);
  }
  /** As a conclusion: it stands at right angles on this line (I.11, I.12). */
  perpendicularTo(line: string): SegmentSpec {
    return new SegmentSpec(this.ends, this.at, this.equalTo, this.within, this.midpoint, line);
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
export const CN = { 1: "C.N. 1", 3: "C.N. 3", 4: "C.N. 4" } as const satisfies Record<number, RefName>;
/** Propositions cited for what they state (a theorem used in a claim, like I.4 in I.10). */
export const Prop = { 4: "I.4", 7: "I.7", 8: "I.8" } as const satisfies Record<number, RefName>;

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

export const eq = (left: string, right: string): Equality => ({ kind: "eq", left, right });
/** A hypothesis: the first line is greater than the second (I.3: `greater("AB", "CF")`). */
export const greater = (line: string, than: string): Greater => ({ kind: "greater", greater: line, less: than });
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
    for (const p of names) {
      if (this.find(p) || onLine.has(p)) continue;
      const held = this.holdBy(p, conditions, at);
      if (held) continue;
      const pos = positions[p];
      if (!pos) throw new Error(`layout: no position for point ${p}`);
      this.add({ kind: "point", id: p, introducedAt: at, initial: vec(pos[0], pos[1]) });
    }
    const ids = list.map((s) => {
      if (s.kind === "point" && s.onObjects.length) {
        if (s.onObjects.length !== 1) throw new Error(`given ${s.name}: a given point lies on one line`);
        if (!this.findSegment(s.onObjects[0])) throw new Error(`given ${s.name}: give the line ${s.onObjects[0]} before the point on it`);
        this.placeOn(s.name, s.onObjects[0], at);
        return s.name;
      }
      if (s.kind === "point") return s.name;
      if (s.kind === "angle") {
        // "Let the angle BAC be the given rectilineal angle": its vertex, its arms, and the angle.
        for (const arm of s.arms) if (!this.findSegment(s.vertex + arm)) this.addSegment(new SegmentSpec([s.vertex, arm]), at);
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
      const [left, right] = [c.left, c.right].map((n) => (n.length === 3 ? (this.findAngle(n) ?? this.addAngle(n, at)) : this.segmentByName(n).id));
      return { kind: "eq", left, right };
    });
    const scene = evaluate({ objects: this.objects });
    for (const [c, h] of conditions.map((c, i) => [c, held[i]] as const)) {
      if (!this.measuresEqual(h, scene)) throw new Error(`given: ${c.left} = ${c.right} does not hold: no condition places a point to make it so`);
    }
    // Hypotheses, by the lines they compare; they must hold on the figure as placed.
    const assumed = hypotheses.map((h): Greater => ({ kind: "greater", greater: this.segmentByName(h.greater).id, less: this.segmentByName(h.less).id }));
    for (const h of assumed) if (!holds(h, scene)) throw new Error(`layout: ${h.greater} is not greater than ${h.less}`);
    const written = conditions.map((c) => [c.left, c.right] as [string, string]);
    this.steps.push({
      kind: "given",
      objects: ids,
      ...(held.length ? { conditions: held, written } : {}),
      ...(assumed.length ? { hypotheses: assumed } : {}),
      justification: { kind: "given" },
    });
    return this;
  }

  /**
   * Place a given point from the conditions, if they hold it: at the distance of a known line from
   * a known point (E: DE = AB), and turned from a known line by a known angle (F: EDF = BAC), or
   * else in the direction the layout gives it, which the reader can turn.
   */
  private holdBy(p: string, conditions: Equality[], at: number): boolean {
    const known = (n: string) => [...n].every((x) => x !== p && this.find(x));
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
      const scene = evaluate({ objects: this.objects });
      const [b0, b1] = base.map((x) => scene.get(x));
      if (b0?.kind !== "point" || b1?.kind !== "point") throw new Error(`given: ${base.join(" and ")} are not placed`);
      const left = isLeftOf(vec(pos[0], pos[1]), b0.p, b1.p);
      this.add({ kind: "apex", id: p, introducedAt: at, base, lengths: [[...length[1]], [...second[1]]] as [[string, string], [string, string]], left });
      if (evaluate({ objects: this.objects }).get(p) == null) throw new Error(`given: no point is at ${length[0]} = ${length[1]} and ${second[0]} = ${second[1]}`);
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
      const c = evaluate({ objects: this.objects }).get(center);
      if (c?.kind !== "point") throw new Error(`given: ${center} is not placed`);
      direction = { kind: "free", t: Math.atan2(pos[1] - c.p.y, pos[0] - c.p.x) };
    }
    this.add({ kind: "polar", id: p, introducedAt: at, center, length: [...length[1]] as [string, string], direction });
    return true;
  }

  /** Whether two lines have one length, or two angles one size, on a figure. */
  private measuresEqual(e: Equality, scene: Scene): boolean {
    const size = (id: string) => {
      const sh = scene.get(id);
      if (sh?.kind === "segment") return dist(sh.a, sh.b);
      if (sh?.kind === "angle") {
        const a = Math.atan2(sh.a.y - sh.v.y, sh.a.x - sh.v.x) - Math.atan2(sh.b.y - sh.v.y, sh.b.x - sh.v.x);
        return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      }
      return NaN;
    };
    return Math.abs(size(e.left) - size(e.right)) < 1e-6 * Math.max(1, size(e.left));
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
    const scene = evaluate({ objects: this.objects });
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
    const scene = evaluate({ objects: this.objects });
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
    const scene = evaluate({ objects: this.objects });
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
    const scene = evaluate({ objects: this.objects });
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
      const placed = evaluate({ objects: this.objects }).get(fresh[0]);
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
      return this.call(proof, inputs, { [theirFresh[0]]: fresh }, {});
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
      if (!chosen(this.find(end) as Extract<GeoObject, { kind: "meet" }>, evaluate({ objects: this.objects }))?.length) {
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

    throw new Error(`by(${proof.id}): cannot reuse ${proof.id} yet`);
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
        const ends: [string, string] = [n(o.ends[0]), n(o.ends[1])];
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
      const seg = o.kind === "segment" && o.ends.every(shared) ? this.findSegment(o.ends.map(n).join("")) : undefined;
      renaming[o.id] = seg?.id ?? n(o.id);
    }
    this.steps.push({ kind: "apply", proof, renaming, names: {}, objects: created, justification: { kind: "by", ref: proof.id } });
    // What it requires must hold here, on the figure as placed (I.9: AD shorter than AC, for I.3).
    const scene = evaluate({ objects: this.objects });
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
  claim(claim: Equality | RightAngles, justification: Justification): this {
    if (claim.kind === "right") return this.right(claim, justification);
    const at = this.steps.length;
    const written: [string, string] = [claim.left, claim.right];
    // Three letters name an angle (DAF); two, a line.
    const [left, right] = written.map((n) =>
      n.length === 3 ? (this.findAngle(n) ?? this.addAngle(n, at)) : (this.findSegment(n)?.id ?? this.addOverlay(n, at)),
    );
    const eq: Equality = { kind: "eq", left, right };
    const grounds = this.ground(eq, justification, written);
    this.steps.push({ kind: "claim", claim: eq, written, ...(grounds ? { grounds } : {}), objects: [left, right], justification });
    return this;
  }

  /**
   * "Each of the angles DCF, ECF is right" (Def. 10): two angles at one vertex, with one arm in
   * common and the others running on opposite ways along one straight line, already shown equal.
   */
  private right(claim: RightAngles, justification: Justification): this {
    const said = `claim ${claim.angles.join(", ")} right`;
    if (justification.kind !== "by" || justification.ref !== "Def. 10") throw new Error(`${said}: by(Def[10])`);
    const [x, y] = claim.angles.map((n) => this.findAngle(n));
    if (!x || !y) throw new Error(`${said}: show the angles equal first`);
    const scene = evaluate({ objects: this.objects });
    const facts = this.established();
    const same = this.sameness(facts, scene);
    const fact = facts.find((f) => (same.equal(f.left, x, scene) && same.equal(f.right, y, scene)) || (same.equal(f.left, y, scene) && same.equal(f.right, x, scene)));
    if (!fact) throw new Error(`${said}: the angles ${claim.angles.join(" and ")} are not shown equal`);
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
    // The line they stand on: a drawn line through both outer arms.
    const on = this.objects.find((o) => {
      const s = o.kind === "segment" && !o.overlay ? scene.get(o.id) : undefined;
      return s?.kind === "segment" && [P, Q].every((m) => Math.abs(cross(s.a, s.b, m)) < 1e-6 * dist(s.a, s.b) ** 2);
    });
    if (!on) throw new Error(`${said}: no line is drawn through ${p} and ${q}`);
    this.steps.push({ kind: "right", angles: [x, y], fact, on: on.id, objects: [x, y], justification });
    return this;
  }

  /** Equalities established so far: earlier claims, and what called propositions conclude. */
  private established(): Equality[] {
    const facts: Equality[] = [];
    for (const s of this.steps) {
      if (s.kind === "claim") facts.push(s.claim);
      if (s.kind === "given" && s.conditions) facts.push(...s.conditions);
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

    if (j.ref === "C.N. 1") {
      const to = (x: string) => facts.flatMap((f) => (f.left === x ? [f.right] : f.right === x ? [f.left] : []));
      const common = to(eq.left).find((x) => to(eq.right).includes(x));
      if (!common) throw new Error(`${claimed}: nothing established is equal to both`);
      return {
        kind: "equalities",
        facts: [{ kind: "eq", left: eq.left, right: common }, { kind: "eq", left: eq.right, right: common }],
      };
    }

    if (j.ref === "C.N. 3") {
      // The remainder of a whole XZ once the part XY is taken away: YZ, with Y between X and Z.
      const scene = evaluate({ objects: this.objects });
      const at = (p: string) => {
        const s = scene.get(p);
        return s?.kind === "point" ? s.p : null;
      };
      const remainder = (whole: string, part: string, rest: string) => {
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
    const scene = evaluate({ objects: this.objects });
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
        const angleIds = [x, y].map((n) => this.findAngle(n) ?? this.addAngle(n, this.steps.length)) as [string, string];
        return {
          kind: "triangles",
          triangles: [a1 + v + b1, a2 + w + b2],
          sides: [s1, s2],
          angle: { kind: "eq", left: angleIds[0], right: angleIds[1] },
        };
      }
    }
    throw new Error(`${claimed}: no two triangles on ${written[0]} and ${written[1]} have two sides and the angle between equal`);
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
  concludes(what: TriangleSpec | SegmentSpec | AngleSpec): ProofModel {
    let conclusion: Conclusion;
    const facts = this.established();
    const scene = evaluate({ objects: this.objects });
    const same = this.sameness(facts, scene);
    if (what instanceof AngleSpec && what.equalTo) {
      // "The angle BAC is equal to the angle EDF": shown so.
      const [x, y] = [this.findAngle(what.name), this.findAngle(what.equalTo)];
      if (!x || !y) throw new Error(`concludes: there is no angle ${x ? what.equalTo : what.name}`);
      if (!facts.some((f) => (f.left === x && f.right === y) || (f.left === y && f.right === x))) {
        throw new Error(`concludes: the angles ${what.name} and ${what.equalTo} are not shown equal`);
      }
      conclusion = { kind: "equalAngles", angles: [x, y] } satisfies EqualAngles;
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
      const line = this.segmentByName(name);
      const to = this.segmentByName(what.perpendicular);
      const right = this.steps.find((s): s is Extract<Step, { kind: "right" }> => {
        if (s.kind !== "right" || s.on !== to.id) return false;
        const [l, r] = s.angles.map((id) => this.find(id) as Angle);
        const end = line.ends.find((e) => e !== l.vertex);
        return line.ends.includes(l.vertex) && !!end && l.arms.includes(end) && r.arms.includes(end);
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
    const scene = evaluate({ objects: this.objects });
    const [p, q] = ends.map((e) => scene.get(e));
    const onLine = (x: Vec, s: Extract<Shape, { kind: "segment" }>) => Math.abs(dist(s.a, x) + dist(x, s.b) - dist(s.a, s.b)) < 1e-6 * dist(s.a, s.b);
    const whole = this.objects.find((o) => {
      const s = o.kind === "segment" && !o.overlay ? scene.get(o.id) : undefined;
      return s?.kind === "segment" && p?.kind === "point" && q?.kind === "point" && onLine(p.p, s) && onLine(q.p, s);
    });
    if (!whole) throw new Error(`Unknown segment ${name}`);
    this.addOverlay(name, at);
    return this.segmentByName(name);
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
    this.add({ kind: "extension", id, introducedAt: at, from: e.from, through: e.through });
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
