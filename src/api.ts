// The fluent API used to write a proof. It builds a ProofModel (plain data).

import { vec } from "./geometry";
import {
  isPoint,
  type Conclusion,
  type Equality,
  type Equilateral,
  type GeoObject,
  type Justification,
  type PlacedEqual,
  type ProofModel,
  type Step,
} from "./model";

// ---- Specs: descriptions of objects before they enter a proof --------------

export interface SegmentSpec {
  kind: "segment";
  ends: [string, string];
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

export class PointSpec {
  readonly kind = "point";
  constructor(
    readonly name: string,
    readonly onObjects: readonly string[] = [],
    readonly leftOfSegment?: string,
    readonly beyondPoint?: string,
  ) {}
  /** The point lies on this circle or line. */
  on(id: string): PointSpec {
    return new PointSpec(this.name, [...this.onObjects, id], this.leftOfSegment, this.beyondPoint);
  }
  /**
   * Of two circles' intersections, take the one on the left of the directed segment
   * (visually above it when the segment runs left to right).
   */
  above(segment: string): PointSpec {
    return new PointSpec(this.name, this.onObjects, segment, this.beyondPoint);
  }
  /** Where a circle meets a line: take the meeting point on the line past this point. */
  beyond(point: string): PointSpec {
    return new PointSpec(this.name, this.onObjects, this.leftOfSegment, point);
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

/** A triangle to construct by a proposition: `triangle("D", "A", "B").equilateral().on("AB")`. */
export class TriangleSpec {
  readonly kind = "triangle";
  constructor(
    readonly vertices: [string, string, string],
    readonly isEquilateral = false,
    readonly onObjects: readonly string[] = [],
  ) {}
  equilateral(): TriangleSpec {
    return new TriangleSpec(this.vertices, true, this.onObjects);
  }
  /** What it is constructed on: the given objects of the proposition that constructs it. */
  on(...ids: string[]): TriangleSpec {
    return new TriangleSpec(this.vertices, this.isEquilateral, [...this.onObjects, ...ids]);
  }
}

export const segment = (a: string, b: string): SegmentSpec => ({ kind: "segment", ends: [a, b] });
export const circle = (center: string): CircleSpec => new CircleSpec(center);
export const point = (name: string): PointSpec => new PointSpec(name);
/** Produce the straight line from → through beyond `through` (Post. 2). */
export const extend = (from: string, through: string): ExtendSpec => new ExtendSpec(from, through);
export const triangle = (a: string, b: string, c: string): TriangleSpec => new TriangleSpec([a, b, c]);

/** A reference given as a proposition (`by(I1)`): what it constructs is brought in as one step. */
export type ByProposition = Justification & { proof: ProofModel };

/** The reason for a step: a postulate, definition or common notion ("Post. 3"), or a proposition (I1). */
export function by(ref: ProofModel): ByProposition;
export function by(ref: string): Justification;
export function by(ref: string | ProofModel): Justification | ByProposition {
  return typeof ref === "string" ? { kind: "by", ref } : { kind: "by", ref: ref.id, proof: ref };
}
export const unstated = (reason: string): Justification => ({ kind: "unstated", reason });

export const eq = (left: string, right: string): Equality => ({ kind: "eq", left, right });
export const equilateral = (a: string, b: string, c: string): Equilateral => ({
  kind: "equilateral",
  vertices: [a, b, c],
});
/** "At the point A, the straight line AL is placed equal to BC." */
export const placedEqual = (point: string, segment: string, equalTo: string): PlacedEqual => ({
  kind: "placedEqual",
  point,
  segment,
  equalTo,
});

// ---- The builder -------------------------------------------------------------

class ProofBuilder {
  private objects: GeoObject[] = [];
  private steps: Step[] = [];

  constructor(
    private readonly id: string,
    private readonly statement: string,
    private readonly title: string,
  ) {}

  /**
   * What the proposition is given: points and segments. Their points are the free
   * (draggable) ones, placed at `positions` to start with.
   */
  given(specs: SegmentSpec | PointSpec | (SegmentSpec | PointSpec)[], positions: Record<string, [number, number]>): this {
    const at = this.steps.length;
    const freePoint = (p: string) => {
      if (this.find(p)) return;
      const pos = positions[p];
      if (!pos) throw new Error(`given: no position for point ${p}`);
      this.add({ kind: "point", id: p, introducedAt: at, initial: vec(pos[0], pos[1]) });
    };
    const ids = (Array.isArray(specs) ? specs : [specs]).map((s) => {
      if (s.kind === "point") {
        freePoint(s.name);
        return s.name;
      }
      s.ends.forEach(freePoint);
      return this.addSegment(s, at);
    });
    this.steps.push({ kind: "given", objects: ids, justification: { kind: "given" } });
    return this;
  }

  /** Construct by a proposition: `construct(triangle("D","A","B").equilateral().on("AB"), by(I1))`. */
  construct(spec: TriangleSpec, justification: ByProposition): this;
  construct(
    specs: CircleSpec | SegmentSpec | ExtendSpec | (CircleSpec | SegmentSpec | ExtendSpec)[],
    justification: Justification,
  ): this;
  construct(
    specs: TriangleSpec | CircleSpec | SegmentSpec | ExtendSpec | (CircleSpec | SegmentSpec | ExtendSpec)[],
    justification: Justification | ByProposition,
  ): this {
    if ("proof" in justification) return this.reuse(justification.proof, specs);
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

  let(spec: PointSpec, justification: Justification): this {
    const at = this.steps.length;
    if (spec.onObjects.length !== 2) throw new Error(`let ${spec.name}: a point must be on exactly two objects`);
    const on = spec.onObjects.map((id) => {
      const o = this.find(id);
      if (!o) throw new Error(`Unknown object ${id}`);
      return o;
    });
    const circles = on.filter((o) => o.kind === "circle");
    const lines = on.filter((o) => o.kind === "extension" || o.kind === "segment");

    if (circles.length === 2) {
      if (!spec.leftOfSegment) throw new Error(`let ${spec.name}: say which intersection with .above(segment)`);
      this.segmentByName(spec.leftOfSegment);
      // The segment's name gives the direction, e.g. "AB" means A → B.
      const [from, to] = spec.leftOfSegment.split("") as [string, string];
      this.add({
        kind: "intersection",
        id: spec.name,
        introducedAt: at,
        circles: [circles[0].id, circles[1].id],
        leftOf: { from, to },
      });
    } else if (circles.length === 1 && lines.length === 1) {
      if (!spec.beyondPoint) throw new Error(`let ${spec.name}: say which meeting point with .beyond(point)`);
      this.expectPoint(spec.beyondPoint);
      this.add({
        kind: "circleLine",
        id: spec.name,
        introducedAt: at,
        circle: circles[0].id,
        line: lines[0].id,
        beyond: spec.beyondPoint,
      });
    } else {
      throw new Error(`let ${spec.name}: a point must be on two circles, or on a circle and a line`);
    }
    this.steps.push({ kind: "let", objects: [spec.name], justification });
    return this;
  }

  /**
   * Bring in what a proposition constructs, as one step. What is asked for is matched against
   * the proposition: its givens against `.on(...)`, its conclusion against the object asked for.
   * That gives the names of its points here (I.1's C is I.2's D); its own circles become helpers.
   */
  private reuse(proof: ProofModel, spec: unknown): this {
    const c = proof.conclusion;
    const what =
      c.kind === "equilateral" ? "an equilateral triangle on a given straight line" : "a straight line placed equal to another";
    const fail = (why: string): never => {
      throw new Error(`by(${proof.id}): ${proof.id} constructs ${what}; ${why}`);
    };
    if (c.kind !== "equilateral") throw new Error(`by(${proof.id}): cannot reuse ${proof.id} yet`);
    if (!(spec instanceof TriangleSpec) || !spec.isEquilateral) return fail("ask for one, e.g. triangle(\"D\", \"A\", \"B\").equilateral().on(\"AB\")");

    // Its givens, matched in order with what the triangle is constructed on.
    const givens = proof.steps[0].objects;
    if (spec.onObjects.length !== givens.length) fail(`say what it is constructed on, e.g. .on("AB")`);
    const renaming: Record<string, string> = {};
    givens.forEach((g, i) => {
      const theirs = proof.objects.find((o) => o.id === g)!;
      const id = spec.onObjects[i];
      if (theirs.kind === "segment") {
        const ours = this.segmentByName(id);
        renaming[theirs.ends[0]] = ours.ends[0];
        renaming[theirs.ends[1]] = ours.ends[1];
      } else {
        this.expectPoint(id);
        renaming[g] = id;
      }
    });

    // Its conclusion, matched with the triangle asked for: the vertex not given is the new point.
    const known = new Set(Object.values(renaming));
    const fresh = spec.vertices.filter((v) => !known.has(v));
    const theirFresh = c.vertices.filter((v) => !(v in renaming));
    if (fresh.length !== 1 || theirFresh.length !== 1) {
      fail(`the triangle ${spec.vertices.join("")} must have the ends of ${spec.onObjects.join(", ")} and one new point`);
    }
    if (this.find(fresh[0])) fail(`${fresh[0]} is already in this proof; name the new point`);
    renaming[theirFresh[0]] = fresh[0];
    return this.bringIn(proof, renaming, spec.vertices.join(""));
  }

  private bringIn(proof: ProofModel, renaming: Record<string, string>, triangleName: string): this {
    const at = this.steps.length;
    const full: Record<string, string> = {};
    const name = (id: string) => {
      const n = full[id];
      if (!n) throw new Error(`by(${proof.id}): no name here for ${id}`);
      return n;
    };

    // Points first: given ones must exist, constructed ones must be named.
    for (const o of proof.objects) {
      if (!isPoint(o)) continue;
      const n = renaming[o.id];
      if (!n) throw new Error(`by(${proof.id}): no name here for its point ${o.id}`);
      if (o.kind === "point") this.expectPoint(n);
      full[o.id] = n;
    }

    const created: string[] = [];
    for (const o of proof.objects) {
      switch (o.kind) {
        case "point":
          break;
        case "circle": {
          full[o.id] = `${proof.id}/${o.id}`;
          this.add({ ...o, id: full[o.id], center: name(o.center), through: name(o.through), introducedAt: at, helper: true });
          break;
        }
        case "intersection": {
          this.add({
            ...o,
            id: name(o.id),
            introducedAt: at,
            circles: [name(o.circles[0]), name(o.circles[1])],
            leftOf: { from: name(o.leftOf.from), to: name(o.leftOf.to) },
          });
          created.push(name(o.id));
          break;
        }
        case "segment": {
          const ends: [string, string] = [name(o.ends[0]), name(o.ends[1])];
          const existing = this.findSegment(ends.join(""));
          if (existing) {
            full[o.id] = existing.id;
          } else {
            full[o.id] = this.addSegment({ kind: "segment", ends }, at);
            created.push(full[o.id]);
          }
          break;
        }
        case "triangle": {
          const vertices = o.vertices.map(name) as [string, string, string];
          // Named as asked: "the triangle DAB".
          const id = triangleName;
          full[o.id] = id;
          this.add({ kind: "triangle", id, introducedAt: at, vertices });
          created.push(id);
          break;
        }
        default:
          throw new Error(`by(${proof.id}): cannot bring in a ${o.kind} yet`);
      }
    }
    this.steps.push({ kind: "apply", proof, renaming: full, objects: created, justification: by(proof.id) });
    return this;
  }

  /** Claim two segments are equal. Segments never drawn (e.g. BG) are added as overlays. */
  claim(claim: Equality, justification: Justification, options: { because?: string } = {}): this {
    const at = this.steps.length;
    const objects = [claim.left, claim.right].map((n) => this.findSegment(n)?.id ?? this.addOverlay(n, at));
    this.steps.push({ kind: "claim", claim, because: options.because, objects, justification });
    return this;
  }

  /** Conclude the problem (quod erat faciendum) and return the finished model. */
  qef(conclusion: Conclusion): ProofModel {
    if (conclusion.kind === "equilateral") {
      const [a, b, c] = conclusion.vertices;
      for (const p of [a, b, c]) this.expectPoint(p);
      // The triangle appears with the last step, which establishes it.
      this.add({ kind: "triangle", id: a + b + c, introducedAt: this.steps.length - 1, vertices: [a, b, c] });
    } else {
      this.expectPoint(conclusion.point);
      this.segmentByName(conclusion.segment);
      this.segmentByName(conclusion.equalTo);
    }
    return {
      id: this.id,
      statement: this.statement,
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

  private addOverlay(name: string, at: number): string {
    const ends = [...name];
    if (ends.length !== 2) throw new Error(`Unknown segment ${name}`);
    for (const p of ends) this.expectPoint(p);
    this.add({ kind: "segment", id: name, introducedAt: at, ends: ends as [string, string], overlay: true });
    return name;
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

export const proof = (id: string, statement: string, options: { title: string }): ProofBuilder =>
  new ProofBuilder(id, statement, options.title);
