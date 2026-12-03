// The fluent API used to write a proof. It builds a ProofModel (plain data).

import { vec } from "./geometry";
import type {
  Equality,
  Equilateral,
  GeoObject,
  Justification,
  ProofModel,
  Step,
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
    readonly onCircles: readonly string[] = [],
    readonly leftOfSegment?: string,
  ) {}
  /** The point lies on this circle. */
  on(circle: string): PointSpec {
    return new PointSpec(this.name, [...this.onCircles, circle], this.leftOfSegment);
  }
  /**
   * Of the two intersections, take the one on the left of the directed segment
   * (visually above it when the segment runs left to right).
   */
  above(segment: string): PointSpec {
    return new PointSpec(this.name, this.onCircles, segment);
  }
}

export const segment = (a: string, b: string): SegmentSpec => ({ kind: "segment", ends: [a, b] });
export const circle = (center: string): CircleSpec => new CircleSpec(center);
export const point = (name: string): PointSpec => new PointSpec(name);

export const by = (ref: string): Justification => ({ kind: "by", ref });
export const unstated = (reason: string): Justification => ({ kind: "unstated", reason });

export const eq = (left: string, right: string): Equality => ({ kind: "eq", left, right });
export const equilateral = (a: string, b: string, c: string): Equilateral => ({
  kind: "equilateral",
  vertices: [a, b, c],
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

  /** The given segment; its endpoints become the free (draggable) points. */
  given(seg: SegmentSpec, positions: Record<string, [number, number]>): this {
    const at = this.steps.length;
    for (const p of seg.ends) {
      const pos = positions[p];
      if (!pos) throw new Error(`given: no position for point ${p}`);
      this.add({ kind: "point", id: p, introducedAt: at, initial: vec(pos[0], pos[1]) });
    }
    const id = this.addSegment(seg, at);
    this.steps.push({ kind: "given", objects: [id], justification: { kind: "given" } });
    return this;
  }

  construct(specs: CircleSpec | SegmentSpec | (CircleSpec | SegmentSpec)[], justification: Justification): this {
    const at = this.steps.length;
    const ids = (Array.isArray(specs) ? specs : [specs]).map((s) =>
      s.kind === "segment" ? this.addSegment(s, at) : this.addCircle(s, at),
    );
    this.steps.push({ kind: "construct", objects: ids, justification });
    return this;
  }

  let(spec: PointSpec, justification: Justification): this {
    const at = this.steps.length;
    if (spec.onCircles.length !== 2) {
      throw new Error(`let ${spec.name}: a point must be on exactly two circles`);
    }
    const [c1, c2] = spec.onCircles;
    for (const c of [c1, c2]) this.expect(c, "circle");
    if (!spec.leftOfSegment) {
      throw new Error(`let ${spec.name}: say which intersection with .above(segment)`);
    }
    this.segmentByName(spec.leftOfSegment);
    // The segment's name gives the direction, e.g. "AB" means A → B.
    const [from, to] = spec.leftOfSegment.split("") as [string, string];
    this.add({ kind: "intersection", id: spec.name, introducedAt: at, circles: [c1, c2], leftOf: { from, to } });
    this.steps.push({ kind: "let", objects: [spec.name], justification });
    return this;
  }

  claim(claim: Equality, justification: Justification, options: { because?: string } = {}): this {
    const objects = [this.segmentByName(claim.left).id, this.segmentByName(claim.right).id];
    this.steps.push({ kind: "claim", claim, because: options.because, objects, justification });
    return this;
  }

  /** Conclude the problem (quod erat faciendum) and return the finished model. */
  qef(conclusion: Equilateral): ProofModel {
    const [a, b, c] = conclusion.vertices;
    for (const p of [a, b, c]) this.expectPoint(p);
    // The triangle appears with the last step, which establishes it.
    this.add({ kind: "triangle", id: a + b + c, introducedAt: this.steps.length - 1, vertices: [a, b, c] });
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

  private expect(id: string, kind: GeoObject["kind"]): void {
    const o = this.find(id);
    if (!o) throw new Error(`Unknown object ${id}`);
    if (o.kind !== kind) throw new Error(`${id} is a ${o.kind}, expected a ${kind}`);
  }

  private expectPoint(id: string): void {
    const o = this.find(id);
    if (!o) throw new Error(`Unknown point ${id}`);
    if (o.kind !== "point" && o.kind !== "intersection") throw new Error(`${id} is not a point`);
  }

  /** "AB" and "BA" both name the segment between A and B. */
  private segmentByName(name: string) {
    const seg = this.objects.find(
      (o) =>
        o.kind === "segment" &&
        (o.ends.join("") === name || [...o.ends].reverse().join("") === name),
    );
    if (!seg || seg.kind !== "segment") throw new Error(`Unknown segment ${name}`);
    return seg;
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
