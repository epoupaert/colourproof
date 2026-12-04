// Every proof, once, with what it can do worked out from its model. Another proof reuses one by
// calling it, not by copying it: its recipe is `evaluate`, run on the caller's points.

import { evaluate, type Choice, type Equality, type GeoObject, type ProofModel, type Scene } from "./model";
import type { Vec } from "./geometry";

/** What a proof takes, what it gives back, and what it establishes, in its own names. */
export interface Capabilities {
  /** Its givens: points, and segments by their ends. */
  takes: ({ kind: "point"; id: string } | { kind: "segment"; id: string; ends: [string, string] })[];
  /** Its given points, the ones a caller binds. */
  inputs: string[];
  /** What it concludes: the kind, and the objects that state it (a triangle and its sides…). */
  gives: { kind: ProofModel["conclusion"]["kind"]; points: string[]; objects: string[] };
  /** The equalities its conclusion establishes. */
  facts: Equality[];
  /** The choices among meeting points that fix which way round it is built ("left of A→B"). */
  orientation: Choice[];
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
    if (o.kind === "point") return { kind: "point", id };
    throw new Error(`${proof.id}: cannot take a ${o.kind}`);
  });
  const inputs = proof.objects.filter((o) => o.kind === "point").map((o) => o.id);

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
  } else {
    const placed = byId.get(c.segment) as Extract<GeoObject, { kind: "segment" }>;
    gives = { kind: c.kind, points: placed.ends.filter((x) => !inputs.includes(x)), objects: [c.segment] };
    facts = [{ kind: "eq", left: c.segment, right: c.equalTo }];
  }
  const orientation = proof.objects.flatMap((o) =>
    o.kind === "meet" ? o.choose.filter((x) => x.kind === "leftOf") : [],
  );
  return { takes, inputs, gives, facts, orientation };
}
