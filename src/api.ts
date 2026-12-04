// The fluent API used to write a proof. It builds a ProofModel (plain data).

import { dist, vec } from "./geometry";
import type { AssumptionName, RefName } from "./references";
import { register } from "./registry";
import {
  displayNames,
  type CutOff,
  choiceNeedsLine,
  choicePoints,
  chosen,
  evaluate,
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
  ) {}
  /** It starts at this point (one of its ends): "at the point A, AL …". */
  from(point: string): SegmentSpec {
    return new SegmentSpec(this.ends, point, this.equalTo, this.within);
  }
  /** It is equal to this segment. */
  equals(other: string): SegmentSpec {
    return new SegmentSpec(this.ends, this.at, other, this.within);
  }
  /** It lies on this line, from one of its ends: "AE, cut off from AB". */
  on(line: string): SegmentSpec {
    return new SegmentSpec(this.ends, this.at, this.equalTo, line);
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
  ) {}
  equilateral(): TriangleSpec {
    return new TriangleSpec(this.vertices, true);
  }
}

export const segment = (a: string, b: string): SegmentSpec => new SegmentSpec([a, b]);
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
export const Def = { 15: "Def. 15" } as const satisfies Record<number, RefName>;
/** Euclid's common notions. */
export const CN = { 1: "C.N. 1", 3: "C.N. 3" } as const satisfies Record<number, RefName>;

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

export const eq = (left: string, right: string): Equality => ({ kind: "eq", left, right });

// ---- The builder -------------------------------------------------------------

class ProofBuilder {
  private objects: GeoObject[] = [];
  private steps: Step[] = [];
  private positions: Record<string, [number, number]> | null = null;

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

  /** What the proposition is given: points and segments. Their points are the free (draggable) ones. */
  given(specs: SegmentSpec | PointSpec | (SegmentSpec | PointSpec)[]): this {
    const at = this.steps.length;
    const positions = this.positions;
    if (!positions) throw new Error("given: place the points first, with .layout({ A: [x, y], … })");
    const named = new Set<string>();
    const freePoint = (p: string) => {
      named.add(p);
      if (this.find(p)) return;
      const pos = positions[p];
      if (!pos) throw new Error(`layout: no position for point ${p}`);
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
    const extra = Object.keys(positions).filter((p) => !named.has(p));
    if (extra.length) throw new Error(`layout: ${extra.join(", ")} ${extra.length > 1 ? "are" : "is"} not given`);
    this.steps.push({ kind: "given", objects: ids, justification: { kind: "given" } });
    return this;
  }

  /** Construct by a proposition: `construct(triangle("D", "A", "B").equilateral(), by(I1))`. */
  construct(spec: TriangleSpec | SegmentSpec, justification: ByProposition): this;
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
   * Reuse a proposition by calling it, as one step. What is asked for is written as that
   * proposition concludes it, and matched against its capabilities (from the registry):
   * - I.1: `triangle("D", "A", "B").equilateral()`. The one new vertex is the point it gives back;
   *   the others, in the order written, are the ends of the line it takes (I.1's A, B, C → A, B, D).
   * - I.2: `segment("A", "D").from("A").equals("CF")`. A is the point it takes, CF the line, in the
   *   order written, and D the end it gives back (I.2's A, B, C, L → A, C, F, D).
   * Nothing of it is copied: the step calls it with these points.
   */
  private reuse(proof: ProofModel, spec: unknown): this {
    const cap = register(proof).capabilities;
    const c = proof.conclusion;
    const what = {
      equilateral: "an equilateral triangle on a given straight line",
      placedEqual: "a straight line placed equal to another",
      cutOff: "a straight line cut off equal to another",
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
      if (!this.findSegment(ends.join(""))) fail(`there is no line ${ends.join("")} to construct it on; join ${ends.join(" and ")} first`);
      const inputs = bound({ [line.ends[0]]: ends[0], [line.ends[1]]: ends[1] });
      const triangle = proof.objects.find((o) => o.kind === "triangle")!.id;
      return this.call(proof, inputs, { [theirFresh[0]]: fresh[0] }, { [triangle]: name });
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
  ): this {
    const at = this.steps.length;
    const cap = register(proof).capabilities;
    for (const ours of Object.values(inputs)) this.expectPoint(ours);
    const id = this.find(proof.id) ? `${proof.id}·${at + 1}` : proof.id;
    this.add({ kind: "call", id, introducedAt: at, proof, inputs: Object.fromEntries(cap.inputs.map((p) => [p, inputs[p]])) });

    // Its names → names here: given points, points given back, what its conclusion states; the rest inside the call.
    const renaming: Record<string, string> = { ...inputs, ...outputs };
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
        renaming[o.id] = existing?.id ?? this.addSegment(new SegmentSpec(ends), at);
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

  /** Equalities established so far: earlier claims, and what called propositions conclude. */
  private established(): Equality[] {
    const facts: Equality[] = [];
    for (const s of this.steps) {
      if (s.kind === "claim") facts.push(s.claim);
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
    return undefined;
  }

  /**
   * What the proof establishes, and the finished model: `triangle("A", "B", "C").equilateral()`,
   * or `segment("A", "L").from("A").equals("BC")`.
   */
  concludes(what: TriangleSpec | SegmentSpec): ProofModel {
    let conclusion: Conclusion;
    if (what instanceof TriangleSpec) {
      if (!what.isEquilateral) throw new Error(`concludes: say what the triangle ${what.vertices.join("")} is, e.g. .equilateral()`);
      const [a, b, c] = what.vertices;
      for (const p of [a, b, c]) this.expectPoint(p);
      conclusion = { kind: "equilateral", vertices: [a, b, c] } satisfies Equilateral;
      // The triangle appears with the last step, which establishes it.
      this.add({ kind: "triangle", id: a + b + c, introducedAt: this.steps.length - 1, vertices: [a, b, c] });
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

/**
 * Start a proof: its number and a short title. What it sets out to do is said by each wording
 * (Euclid's statement in Heath's words, or a modern one); the proof says it once, in .concludes.
 */
export const proof = (id: string, options: { title: string }): ProofBuilder => new ProofBuilder(id, options.title);
