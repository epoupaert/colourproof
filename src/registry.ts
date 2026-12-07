// Every proof, once, with what it can do worked out from its model. Another proof reuses one by
// calling it, not by copying it: its recipe is `evaluate`, run on the caller's points.

import { evaluate, RIGHT, sumOf, type Equality, type GeoObject, type Greater, type ProofModel, type Scene } from "./model";
import type { Vec } from "./geometry";

/** What a proof takes, what it gives back, and what it establishes, in its own names. */
export interface Capabilities {
  /** Its givens: points, and segments by their ends. */
  takes: (
    | { kind: "point"; id: string }
    | { kind: "segment"; id: string; ends: [string, string] }
    | { kind: "angle"; id: string; vertex: string; arms: [string, string] }
    | { kind: "triangle"; id: string; vertices: [string, string, string] }
  )[];
  /** Its given points, the ones a caller binds. */
  inputs: string[];
  /** What it concludes: the kind, and the objects that state it (a triangle and its sides…). */
  gives: { kind: ProofModel["conclusion"]["kind"]; points: string[]; objects: string[] };
  /** The equalities its conclusion establishes. */
  facts: Equality[];
  /**
   * What it leaves open for a caller to choose: a point it gives back that may lie on either side
   * of a given line (I.1's C, where the circles cut one another, above or below AB). Standing
   * alone it takes the one on the left of `line`, in that direction.
   */
  open: { point: string; side: { line: [string, string] } }[];
  /**
   * What must hold for it to go through: its hypotheses (I.3: AB the greater), and those of the
   * propositions it calls, in its own names (I.9 needs AD shorter than AC, for I.3).
   */
  requires: Greater[];
}

export interface Registered {
  proof: ProofModel;
  capabilities: Capabilities;
  /** Run its recipe on the caller's positions for its given points. */
  call(inputs: Record<string, Vec>): Scene;
}

const REGISTRY = new Map<string, Registered>();

/** A proof's entry, registering it the first time. A different proof under the same id is refused. */
export function register(proof: ProofModel): Registered {
  const known = REGISTRY.get(proof.id);
  if (known) {
    if (known.proof !== proof) throw new Error(`register: another proof is already ${proof.id}`);
    return known;
  }
  const entry: Registered = {
    proof,
    capabilities: capabilitiesOf(proof),
    call: (inputs) => evaluate(proof, inputs),
  };
  REGISTRY.set(proof.id, entry);
  return entry;
}

/** A registered proof by its id ("I.1"). */
export function lookup(id: string): Registered | undefined {
  return REGISTRY.get(id);
}

function capabilitiesOf(proof: ProofModel): Capabilities {
  const byId = new Map(proof.objects.map((o) => [o.id, o]));
  const segmentBetween = (a: string, b: string) =>
    proof.objects.find((o) => o.kind === "segment" && o.ends.includes(a) && o.ends.includes(b))?.id;

  const takes = proof.steps[0].objects.map((id): Capabilities["takes"][number] => {
    const o = byId.get(id)!;
    if (o.kind === "segment") return { kind: "segment", id, ends: o.ends };
    // A given point on a given line (I.11's C) is a point it takes.
    // So is where two given lines cut one another (I.15's E), placed by them.
    if (o.kind === "point" || o.kind === "along" || o.kind === "meet") return { kind: "point", id };
    if (o.kind === "angle") return { kind: "angle", id, vertex: o.vertex, arms: o.arms };
    if (o.kind === "triangle") return { kind: "triangle", id, vertices: o.vertices };
    throw new Error(`${proof.id}: cannot take a ${o.kind}`);
  });
  // Its given points, and a given point on a given line (I.11's C), which a caller places.
  const inputs = proof.objects.filter((o) => o.kind === "point" || (o.kind === "along" && o.introducedAt === 0)).map((o) => o.id);

  const c = proof.conclusion;
  let gives: Capabilities["gives"];
  let facts: Equality[];
  if (c.kind === "equilateral") {
    const [a, b, v] = c.vertices;
    const [ab, av, bv] = [segmentBetween(a, b)!, segmentBetween(a, v)!, segmentBetween(b, v)!];
    const triangle = proof.objects.find((o) => o.kind === "triangle" && c.vertices.every((x) => o.vertices.includes(x)))!.id;
    gives = { kind: c.kind, points: c.vertices.filter((x) => !inputs.includes(x)), objects: [av, bv, triangle] };
    facts = [
      { kind: "eq", left: av, right: bv },
      { kind: "eq", left: ab, right: av },
      { kind: "eq", left: ab, right: bv },
    ];
  } else if (c.kind === "bisectedAngle") {
    // It gives back a point on the bisecting line (I.9's F); a caller draws its own line through it.
    const by = byId.get(c.by) as Extract<GeoObject, { kind: "segment" }>;
    gives = { kind: c.kind, points: by.ends.filter((x) => !inputs.includes(x)), objects: [] };
    facts = [{ kind: "eq", left: c.halves[0], right: c.halves[1] }];
  } else if (c.kind === "congruent") {
    // A theorem: it builds nothing, and establishes the base and the remaining angles.
    gives = { kind: c.kind, points: [], objects: [] };
    facts = [c.base, ...c.angles].map(([left, right]) => ({ kind: "eq", left, right }));
  } else if (c.kind === "equalAngles") {
    // A theorem: it builds nothing, and establishes the two angles equal.
    gives = { kind: c.kind, points: [], objects: [] };
    facts = [c.angles, ...(c.also ?? []).map((a) => a.angles)].map(([left, right]) => ({ kind: "eq", left, right }));
  } else if (c.kind === "equalSides") {
    // A theorem: it builds nothing, and establishes the two sides equal.
    gives = { kind: c.kind, points: [], objects: [] };
    facts = [{ kind: "eq", left: c.sides[0], right: c.sides[1] }];
  } else if (c.kind === "unequal" || c.kind === "straight" || c.kind === "onlyOne") {
    // A theorem: it builds nothing, and establishes no equality.
    gives = { kind: c.kind, points: [], objects: [] };
    facts = [];
  } else if (c.kind === "angleSum") {
    // A theorem: it builds nothing, and establishes the two angles equal to two right angles.
    gives = { kind: c.kind, points: [], objects: [] };
    facts = [{ kind: "eq", left: sumOf(c.angles), right: sumOf([RIGHT, RIGHT]) }];
  } else if (c.kind === "perpendicular") {
    // It gives back the end of the line it draws that it was not given (I.11's F, I.12's H).
    // The line drawn, or a line produced (My own 1's FC to G), from its first point to its end.
    const line = byId.get(c.line)!;
    const ends =
      line.kind === "segment" ? line.ends : line.kind === "extension" ? [line.from, proof.objects.find((o) => o.kind === "end" && o.line === line.id)!.id] : [];
    gives = { kind: c.kind, points: ends.filter((x) => !inputs.includes(x)), objects: [c.line] };
    facts = [{ kind: "eq", left: c.angles[0], right: c.angles[1] }];
  } else if (c.kind === "bisectedLine") {
    gives = { kind: c.kind, points: [c.at], objects: [...c.halves] };
    facts = [{ kind: "eq", left: c.halves[0], right: c.halves[1] }];
  } else {
    const placed = byId.get(c.segment) as Extract<GeoObject, { kind: "segment" }>;
    gives = { kind: c.kind, points: placed.ends.filter((x) => !inputs.includes(x)), objects: [c.segment] };
    facts = [{ kind: "eq", left: c.segment, right: c.equalTo }];
  }
  // A point given back whose one choice is a side of a given line: the side is open.
  const given = takes.flatMap((t) => (t.kind === "segment" ? [t.ends] : []));
  const open = gives.points.flatMap((id) => {
    const o = byId.get(id);
    if (o?.kind !== "meet" || o.choose.length !== 1 || o.choose[0].kind !== "leftOf") return [];
    const { from, to } = o.choose[0];
    return given.some((e) => e.includes(from) && e.includes(to)) ? [{ point: id, side: { line: [from, to] as [string, string] } }] : [];
  });
  const own = proof.steps[0].kind === "given" ? (proof.steps[0].hypotheses ?? []) : [];
  const called = proof.steps.flatMap((s, at) => {
    if (s.kind !== "apply") return [];
    // Names inside the call's own calls ("I.9/AD" in I.10) are inside this call too: "I.10/I.9/AD".
    const call = proof.objects.find((o) => o.kind === "call" && o.introducedAt === at)?.id;
    const n = (id: string) => s.renaming[id] ?? (call ? `${call}/${id}` : id);
    return register(s.proof).capabilities.requires.map((r): Greater => ({ kind: "greater", greater: n(r.greater), less: n(r.less) }));
  });
  return { takes, inputs, gives, facts, open, requires: [...own, ...called] };
}
