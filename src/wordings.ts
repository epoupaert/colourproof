// Ways of wording a proof. The proof files describe the mathematics once; a wording turns each
// step into a sentence. Euclid's is T. L. Heath's English (1908); the modern one says the same in
// today's terms. Others (Byrne's, with signs for letters) can be added as another entry.

import type { Circle, Conclusion, Equality, Extension, GeoObject, MeetPoint, ProofModel, Step } from "./model";
import type { Run } from "./prose";

type Claim = Extract<Step, { kind: "claim" }>;
type Apply = Extract<Step, { kind: "apply" }>;

/** What a wording builds its sentences with: plain text, mentions of objects, lists. */
export interface Kit {
  model: ProofModel;
  byId: Map<string, GeoObject>;
  t(text: string): Run;
  /** A mention of an object, written `label` when that differs from its id. */
  ref(id: string, label?: string): Run;
  /** "X", "X and Y", "X, Y and Z" */
  list(items: Run[][]): Run[];
  refs(ids: string[]): Run[];
  /** A distance by its endpoints in order ("BA"), linked to the segment if one exists. */
  distance(a: string, b: string): Run;
  /** An equality, its sign pointing at both sides. */
  eq(e: Equality, written?: [string, string]): Run[];
  /** The named end of a produced line (E for DE). */
  endOf(line: string): string;
}

export interface Wording {
  id: "euclid" | "modern";
  /** Its name on the page's switch. */
  label: string;
  /** What the proposition sets out to do. */
  statement(model: ProofModel): string;
  /** The mark that closes a proof. */
  close: string;
  given(objects: GeoObject[], k: Kit): Run[];
  join(segments: string[], k: Kit): Run[];
  circle(c: Circle, k: Kit): Run[];
  extend(lines: Extension[], k: Kit): Run[];
  meet(p: MeetPoint, k: Kit): Run[];
  reuse(step: Apply, k: Kit): Run[];
  claim(step: Claim, k: Kit): Run[];
  conclusion(c: Conclusion, k: Kit): Run[];
}

/** The triangle a reused proposition constructs, and the line it stands on, in this proof's names. */
const reusedTriangle = (step: Apply) => {
  const n = (id: string) => step.renaming[id] ?? id;
  return {
    base: n(step.proof.steps[0].objects[0]),
    triangle: n(step.proof.objects.find((o) => o.kind === "triangle")!.id),
  };
};

/** The line a reused I.2 places, in this proof's names: at which point, and equal to what. */
const placedBy = (step: Apply) => {
  const c = step.proof.conclusion;
  if (c.kind !== "placedEqual") return null;
  const n = (id: string) => step.renaming[id] ?? id;
  return { point: n(c.point), segment: n(c.segment), equalTo: n(c.equalTo) };
};

const circlesOf = (p: MeetPoint, k: Kit) => p.on.filter((id) => k.byId.get(id)?.kind === "circle");

// ---- Euclid, in Heath's English -----------------------------------------------------

/** Heath's statements of the propositions. */
const HEATH: Record<string, string> = {
  "I.1": "On a given finite straight line to construct an equilateral triangle.",
  "I.2": "To place at a given point (as an extremity) a straight line equal to a given straight line.",
  "I.3": "Given two unequal straight lines, to cut off from the greater a straight line equal to the less.",
};

/** The common notions whose statement replaces "since …" in a claim. */
const SAID: Record<string, string> = {
  "C.N. 1": "Things equal to the same thing are equal to one another",
};

export const euclid: Wording = {
  id: "euclid",
  label: "Euclid",
  // Heath's own words where we have them; otherwise said in his manner, from what it concludes.
  statement: (model) =>
    HEATH[model.id] ??
    {
      equilateral: "On a given straight line to construct an equilateral triangle.",
      placedEqual: "To place at a given point a straight line equal to a given straight line.",
      cutOff: "Given two unequal straight lines, to cut off from the greater a straight line equal to the less.",
    }[model.conclusion.kind],
  close: "Q.E.F.",

  // "Let A be the given point, and BC the given straight line."
  given(objects, k) {
    // "Let AB, CF be the two given unequal straight lines, and let AB be the greater of them."
    const c = k.model.conclusion;
    if (c.kind === "cutOff") {
      return [
        k.t("Let "), ...k.list(objects.map((o) => [k.ref(o.id)])), k.t(" be the two given unequal straight lines, and let "),
        k.ref(c.from), k.t(" be the greater of them."),
      ];
    }
    // The given lines are called what the statement calls them ("a given finite straight line").
    const line = euclid.statement(k.model).includes("finite straight line") ? "finite straight line" : "straight line";
    const parts = objects.map((o, i) => [k.ref(o.id), k.t(`${i === 0 ? " be" : ""} the given ${o.kind === "segment" ? line : "point"}`)]);
    return [k.t("Let "), ...parts.flatMap((p, i) => [...(i === 0 ? [] : [k.t(", and ")]), ...p]), k.t(".")];
  },
  // "Join CA and CB."
  join: (segments, k) => [k.t("Join "), ...k.refs(segments), k.t(".")],
  // "With centre A and distance AB, describe the circle α."
  circle: (c, k) => [
    k.t("With centre "), k.ref(c.center), k.t(" and distance "), k.distance(c.center, c.through),
    k.t(", describe the circle "), k.ref(c.id), k.t("."),
  ],
  // "Produce DA and DB in straight lines to E and F."
  extend: (lines, k) => [
    k.t("Produce "), ...k.list(lines.map((l) => [k.distance(l.from, l.through)])),
    k.t(lines.length > 1 ? " in straight lines to " : " in a straight line to "), ...k.refs(lines.map((l) => k.endOf(l.id))), k.t("."),
  ],
  meet(p, k) {
    const circles = circlesOf(p, k);
    // "Let C be a point where α and β cut one another."
    if (circles.length === 2) return [k.t("Let "), k.ref(p.id), k.t(" be a point where "), ...k.refs(p.on), k.t(" cut one another.")];
    // "Let G be the point where γ meets DF."
    const line = p.on.find((id) => !circles.includes(id))!;
    return [k.t("Let "), k.ref(p.id), k.t(" be the point where "), k.ref(circles[0]), k.t(" meets "), k.ref(line), k.t(".")];
  },
  // "On AB construct the equilateral triangle DAB." / "At the point A let AD be placed equal to CF."
  reuse(step, k) {
    const placed = placedBy(step);
    if (placed) {
      return [
        k.t("At the point "), k.ref(placed.point), k.t(" let "), k.ref(placed.segment), k.t(" be placed equal to the straight line "),
        k.ref(placed.equalTo), k.t("."),
      ];
    }
    const { base, triangle } = reusedTriangle(step);
    return [k.t("On "), k.ref(base), k.t(" construct the equilateral triangle "), k.ref(triangle), k.t(".")];
  },
  claim(step, k) {
    const eq = k.eq(step.claim, step.written);
    const g = step.grounds;
    // "Since A is the centre of α, CA = AB."
    if (g?.kind === "radii") return [k.t("Since "), k.ref(g.center), k.t(" is the centre of "), k.ref(g.circle), k.t(", "), ...eq, k.t(".")];
    const j = step.justification;
    const said = j.kind === "by" ? SAID[j.ref] : undefined;
    // "Things equal to the same thing are equal to one another, so CA = CB."
    if (said) return [k.t(`${said}, so `), ...eq, k.t(".")];
    // "Since DL = DG and DA = DB, AL = BG."
    if (g?.kind === "equalities") return [k.t("Since "), ...k.list(g.facts.map((f) => k.eq(f))), k.t(", "), ...eq, k.t(".")];
    return [k.t("Therefore "), ...eq, k.t(".")];
  },
  conclusion: (c, k) =>
    c.kind === "equilateral"
      ? [k.t("Therefore the triangle "), k.ref(c.vertices.join("")), k.t(" is equilateral.")]
      : c.kind === "placedEqual"
        ? [
            k.t("Therefore at the given point "), k.ref(c.point), k.t(" the straight line "), k.ref(c.segment),
            k.t(" is placed equal to "), k.ref(c.equalTo), k.t("."),
          ]
        : [
            k.t("Therefore from "), k.ref(c.from), k.t(" the greater "), k.ref(c.segment),
            k.t(" has been cut off equal to "), k.ref(c.equalTo), k.t(" the less."),
          ],
};

// ---- Modern --------------------------------------------------------------------------

/** How a choice among meeting points is said: "on the left of AB", "beyond B", "other than G". */
const choiceWords = (p: MeetPoint, k: Kit): Run[] =>
  k.list(
    p.choose.map((c) => {
      switch (c.kind) {
        case "leftOf":
          return [k.t("on the left of "), k.distance(c.from, c.to)];
        case "beyond":
          return [k.t("beyond "), k.ref(c.point)];
        case "otherThan":
          return [k.t("other than "), k.ref(c.point)];
      }
    }),
  );

export const modern: Wording = {
  id: "modern",
  label: "Modern",
  statement: (model) =>
    ({
      equilateral: "Construct an equilateral triangle on a given segment.",
      placedEqual: "From a given point, construct a segment equal to a given segment.",
      cutOff: "Given two segments, cut off from the longer a segment equal to the shorter.",
    })[model.conclusion.kind],
  close: "∎",

  // "Let A be a point and BC a segment."
  given(objects, k) {
    // "Let AB and CF be segments, AB the longer."
    const c = k.model.conclusion;
    if (c.kind === "cutOff") return [k.t("Let "), ...k.refs(objects.map((o) => o.id)), k.t(" be segments, "), k.ref(c.from), k.t(" the longer.")];
    const parts = objects.map((o, i) => [
      k.ref(o.id),
      k.t(`${i === 0 ? " be" : ""} a ${o.kind === "segment" ? "segment" : "point"}`),
    ]);
    return [k.t("Let "), ...k.list(parts), k.t(".")];
  },
  // "Draw the segments CA and CB."
  join: (segments, k) => [k.t(segments.length > 1 ? "Draw the segments " : "Draw the segment "), ...k.refs(segments), k.t(".")],
  // "Draw the circle α with centre A through B."
  circle: (c, k) => [
    k.t("Draw the circle "), k.ref(c.id), k.t(" with centre "), k.ref(c.center), k.t(" through "), k.ref(c.through), k.t("."),
  ],
  // "Extend DA beyond A to E, and DB beyond B to F."
  extend: (lines, k) => [
    k.t("Extend "),
    ...lines.flatMap((l, i) => [
      ...(i === 0 ? [] : [k.t(i === lines.length - 1 ? ", and " : ", ")]),
      k.distance(l.from, l.through), k.t(" beyond "), k.ref(l.through), k.t(" to "), k.ref(k.endOf(l.id)),
    ]),
    k.t("."),
  ],
  // "Let C be the intersection of α and β on the left of AB."
  meet(p, k) {
    const choice = p.choose.length ? [k.t(" "), ...choiceWords(p, k)] : [];
    return [k.t("Let "), k.ref(p.id), k.t(" be the intersection of "), ...k.refs(p.on), ...choice, k.t(".")];
  },
  // "Construct the equilateral triangle DAB on AB." / "From A, construct the segment AD equal to CF."
  reuse(step, k) {
    const placed = placedBy(step);
    if (placed) {
      return [k.t("From "), k.ref(placed.point), k.t(", construct the segment "), k.ref(placed.segment), k.t(" equal to "), k.ref(placed.equalTo), k.t(".")];
    }
    const { base, triangle } = reusedTriangle(step);
    return [k.t("Construct the equilateral triangle "), k.ref(triangle), k.t(" on "), k.ref(base), k.t(".")];
  },
  claim(step, k) {
    const eq = k.eq(step.claim, step.written);
    const g = step.grounds;
    // "CA = AB, as radii of α."
    if (g?.kind === "radii") return [...eq, k.t(", as radii of "), k.ref(g.circle), k.t(".")];
    if (g?.kind === "equalities") {
      const j = step.justification;
      // "Subtracting DA = DB from DL = DG leaves AL = BG."
      if (j.kind === "by" && j.ref === "C.N. 3") {
        const [whole, part] = g.facts;
        return [k.t("Subtracting "), ...k.eq(part), k.t(" from "), ...k.eq(whole), k.t(" leaves "), ...eq, k.t(".")];
      }
      // "Since AL = BG and BC = BG, AL = BC."
      return [k.t("Since "), ...k.list(g.facts.map((f) => k.eq(f))), k.t(", "), ...eq, k.t(".")];
    }
    return [k.t("So "), ...eq, k.t(".")];
  },
  conclusion: (c, k) =>
    c.kind === "equilateral"
      ? [k.t("Hence the triangle "), k.ref(c.vertices.join("")), k.t(" is equilateral.")]
      : c.kind === "placedEqual"
        ? [k.t("Hence the segment "), k.ref(c.segment), k.t(", from "), k.ref(c.point), k.t(", is equal to "), k.ref(c.equalTo), k.t(".")]
        : [k.t("Hence "), k.ref(c.segment), k.t(", cut off from "), k.ref(c.from), k.t(", is equal to "), k.ref(c.equalTo), k.t(".")],
};

export const WORDINGS = { euclid, modern } as const;
export type WordingId = keyof typeof WORDINGS;
