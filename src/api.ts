// The fluent API used to write a proof. It builds a ProofModel (plain data).

import { dist, vec } from "./geometry";
import {
  choiceNeedsLine,
  choicePoints,
  chosen,
  evaluate,
  isPoint,
  liesOn,
  renameChoice,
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

  /** Name a point where two objects meet. Exactly one meeting point must be left by the choices. */
  let(spec: PointSpec, justification: Justification): this {
    const at = this.steps.length;
    const name = spec.name;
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
        case "meet": {
          this.add({
            ...o,
            id: name(o.id),
            introducedAt: at,
            on: [name(o.on[0]), name(o.on[1])],
            choose: o.choose.map((c) => renameChoice(c, name)),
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

  /**
   * Claim two segments are equal. Segments never drawn (e.g. BG) are added as overlays. Why it
   * holds is found from the reason and checked: see `ground`.
   */
  claim(claim: Equality, justification: Justification): this {
    const at = this.steps.length;
    const written: [string, string] = [claim.left, claim.right];
    const [left, right] = written.map((n) => this.findSegment(n)?.id ?? this.addOverlay(n, at));
    const eq: Equality = { kind: "eq", left, right };
    const grounds = this.ground(eq, justification, written);
    this.steps.push({ kind: "claim", claim: eq, written, ...(grounds ? { grounds } : {}), objects: [left, right], justification });
    return this;
  }

  /** Equalities established so far: earlier claims, and what reused propositions conclude. */
  private established(): Equality[] {
    const facts: Equality[] = [];
    for (const s of this.steps) {
      if (s.kind === "claim") facts.push(s.claim);
      if (s.kind === "apply" && s.proof.conclusion.kind === "equilateral") {
        const [a, b, c] = s.proof.conclusion.vertices.map((v) => s.renaming[v]);
        const sides = [[a, b], [a, c], [b, c]].map(([x, y]) => this.findSegment(x + y)?.id);
        if (sides.every(Boolean)) {
          const [ab, ac, bc] = sides as string[];
          facts.push({ kind: "eq", left: ac, right: bc }, { kind: "eq", left: ab, right: ac }, { kind: "eq", left: ab, right: bc });
        }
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
    return undefined;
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
