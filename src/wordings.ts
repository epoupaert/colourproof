// Ways of wording a proof. The proof files describe the mathematics once; a wording turns each
// step into a sentence. Euclid's is T. L. Heath's English (1908); the modern one says the same in
// today's terms. Others (Byrne's, with signs for letters) can be added as another entry.

import { ANGLE, angleName, OUTSIDE, partsOf, RIGHT, SUM, sumOf } from "./model";
import type { AcrossPoint, AlongPoint, Circle, Conclusion, Equality, Unequal, Extension, GeoObject, MeetPoint, Perpendicular, ProofModel, Step } from "./model";
import type { Run } from "./prose";

type Claim = Extract<Step, { kind: "claim" }>;
type Apply = Extract<Step, { kind: "apply" }>;
type Superpose = Extract<Step, { kind: "superpose" }>;
type Coincide = Extract<Step, { kind: "coincide" }>;
type Right = Extract<Step, { kind: "right" }>;
type Compare = Extract<Step, { kind: "compare" }>;
type Suppose = Extract<Step, { kind: "suppose" }>;
type Refute = Extract<Step, { kind: "refute" }>;
type Absurd = Extract<Step, { kind: "absurd" }>;

/** An equality or inequality between two magnitudes, as written, in the order said ("AC < AB"). */
const relation = (c: Equality | Unequal, written: [string, string], k: Kit, words: boolean): Run[] =>
  c.kind === "eq"
    ? [...k.magnitude(c.left, written[0]), { text: words ? " is equal to " : "\u00a0=\u00a0", eq: [c.left, c.right] }, ...k.magnitude(c.right, written[1])]
    : unequal(c, k, words, c.said === "less" ? [written[1], written[0]] : written);

/** The two sides of a case as said: the first named first (AC, for "AC is less than AB"). */
const termsOf = (c: Equality | Unequal): [string, string] =>
  c.kind === "eq" ? [c.left, c.right] : c.said === "less" ? [c.less, c.greater] : [c.greater, c.less];

/** A line by its name, either way round ("BC" for the segment CB). */
const seg = (k: Kit, name: string) =>
  k.model.objects.find((o) => o.kind === "segment" && [...o.ends].sort().join("") === [...name].sort().join(""))?.id ?? name;

/**
 * Two angles given together equal to two right angles (I.14's ABC, ABD), as written: the line they
 * share (AB), its point (B), and the two lines on either side (BC, BD).
 */
const adjacentRights = (k: Kit) => {
  const g = k.model.steps[0];
  if (g.kind !== "given" || g.conditions?.length !== 1) return undefined;
  const [c, w] = [g.conditions[0], g.written?.[0]];
  const rights = sumOf([RIGHT, RIGHT]);
  const side = c.right === rights ? 0 : c.left === rights ? 1 : -1;
  if (side < 0 || !w) return undefined;
  const parts = w[side as 0 | 1].split(SUM);
  if (parts.length !== 2 || parts.some((p) => p.length !== 3) || parts[0][1] !== parts[1][1]) return undefined;
  const v = parts[0][1];
  const common = [parts[0][0], parts[0][2]].find((x) => parts[1].includes(x));
  if (!common) return undefined;
  const outer = parts.map((p) => [p[0], p[2]].find((x) => x !== common)!);
  return { angles: partsOf(side === 0 ? c.left : c.right), written: parts, line: common + v, at: v, lines: outer.map((o) => v + o) };
};

/** Which of a proof's refutations this is: 0 for the first. */
const refutationIndex = (step: Refute, k: Kit) => k.model.steps.filter((s) => s.kind === "refute").indexOf(step);

/** A theorem shows something about what it is given; a problem builds something. */
export const isTheorem = (model: ProofModel): boolean => ["congruent", "equalAngles", "angleSum", "unequal", "straight", "equalSides", "onlyOne"].includes(model.conclusion.kind);

/**
 * The triangle moved, and the one it is moved onto, by their names (ABC, even when B goes first),
 * with the vertex and side placed first.
 */
const superposed = (step: Superpose, k: Kit) => {
  const o = k.byId.get(step.superposition);
  if (o?.kind !== "superposition") throw new Error("no superposition");
  const [m, d] = [o.moving, o.onto];
  const named = (v: string[]) =>
    [...k.byId.values()].find((t) => t.kind === "triangle" && v.every((x) => t.vertices.includes(x)))?.id ?? v.join("");
  return { moving: named(m), onto: named(d), point: [m[0], d[0]], line: [m[0] + m[1], d[0] + d[1]] };
};

/** A given condition as the author wrote it (AC = DF, not the sides' ids CA = FD). */
const writtenOf = (k: Kit, i: number): [string, string] | undefined => {
  const g = k.model.steps[0];
  return g.kind === "given" ? g.written?.[i] : undefined;
};

/** Runs that open a sentence: "the angle AEB …" → "The angle AEB …". */
const upper = (runs: Run[]): Run[] =>
  runs.map((r, i) => (i === 0 && "text" in r ? { ...r, text: r.text.charAt(0).toUpperCase() + r.text.slice(1) } : r));

/** Runs opened with some words: "Let " + "the angle BAC". */
const cap = (runs: Run[], before: string): Run[] => [{ text: before }, ...runs];

/** A line by the name written in the step (AC, DF), linked to its segment. */
const line = (name: string, k: Kit): Run => k.distance(name[0], name[1]);
/** A line by its points: a line produced through a point, by all three (I.14's CBE). */
const through = (id: string, k: Kit): Run => {
  const o = k.byId.get(id);
  return o?.kind === "extension" ? k.ref(id, o.from + o.through + k.endOf(id)) : k.ref(id);
};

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
  /** An equality, its sign pointing at both sides; named as `written`, or else as where it was shown. */
  eq(e: Equality, written?: [string, string]): Run[];
  /**
   * How an equality was written where it was established, before the step being written: "BD …
   * equal to AC" (I.6's I.3), so the reasons that quote it later name it so.
   */
  shown(e: Equality): [string, string] | undefined;
  /** The named end of a produced line (E for DE). */
  endOf(line: string): string;
  /** How the step being written names angles, where it differs from their ids (DBA for ∠ABD). */
  as?: Map<string, string>;
  /** A line, an angle or angles taken together, as the wording names them (as `written`, if given). */
  magnitude(id: string, written?: string): Run[];
}

/** Whether a magnitude is several things (angles taken together, two right angles): "are", not "is". */
const many = (id: string) => partsOf(id).length > 1;

/**
 * An inequality as it is claimed: "X is greater than Y", or "Y is less than X" (I.17); the words
 * or sign in the middle point at both sides.
 */
const unequal = (c: Unequal, k: Kit, words: boolean, written?: [string, string]): Run[] => {
  const less = c.said === "less";
  const [first, second] = less ? [c.less, c.greater] : [c.greater, c.less];
  const [w1, w2] = written ? (less ? [written[1], written[0]] : written) : [];
  const verb = words ? `${many(first) ? "are" : "is"} ${less ? "less" : "greater"} than` : less ? "<" : ">";
  return [...k.magnitude(first, w1), { text: `\u00a0${verb}\u00a0`, eq: [first, second] }, ...k.magnitude(second, w2)];
};

/** An angle's name as the step writes it: "DBA". */
const nameOf = (id: string, k: Kit) => k.as?.get(id) ?? angleName(id);

/** Whether a magnitude is a line (a segment, or a line produced), not an angle. */
const isLine = (id: string, k: Kit) => {
  const o = k.model.objects.find((x) => x.id === id);
  return o?.kind === "segment" || o?.kind === "extension";
};

type Triangles = Extract<NonNullable<Claim["grounds"]>, { kind: "triangles" }>;

export interface Wording {
  id: "euclid" | "modern";
  /** Its name on the page's switch. */
  label: string;
  /** What the proposition sets out to do. */
  statement(model: ProofModel): string;
  /** The mark that closes a proof: of a problem (something built) or a theorem (something shown). */
  close(model: ProofModel): string;
  given(objects: GeoObject[], k: Kit): Run[];
  join(segments: string[], k: Kit): Run[];
  circle(c: Circle, k: Kit): Run[];
  extend(lines: Extension[], k: Kit): Run[];
  meet(p: MeetPoint, k: Kit): Run[];
  /** A point taken anywhere on a line. */
  take(p: AlongPoint, k: Kit): Run[];
  /** A point taken anywhere on the other side of a line from a point. */
  across(p: AcrossPoint, k: Kit): Run[];
  /** An angle, as it is named in a sentence: "the angle BAC", "∠BAC". */
  angle(id: string, k: Kit): Run[];
  /** Angles taken together: "the angles CBA, ABE", "two right angles"; "∠CBA + ∠ABE", "180°". */
  sum(parts: string[], k: Kit): Run[];
  reuse(step: Apply, k: Kit): Run[];
  superpose(step: Superpose, k: Kit): Run[];
  coincide(step: Coincide, k: Kit): Run[];
  claim(step: Claim, k: Kit): Run[];
  /** Two adjacent angles shown equal, so right (Def. 10). */
  right(step: Right, k: Kit): Run[];
  /** One magnitude greater than another. */
  compare(step: Compare, k: Kit): Run[];
  /** "Similarly it can be proved that …": the cases not written out. */
  similarly(step: Extract<Step, { kind: "similarly" }>, k: Kit): Run[];
  /** "If not": the other cases, supposed. */
  suppose(step: Suppose, k: Kit): Run[];
  /** A case supposed, ruled out. */
  refute(step: Refute, k: Kit): Run[];
  /** A case supposed, ended in an absurdity. */
  absurd(step: Absurd, k: Kit): Run[];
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

/** The line a reused I.3 cuts off, in this proof's names: from which line, equal to what. */
const cutBy = (step: Apply) => {
  const c = step.proof.conclusion;
  if (c.kind !== "cutOff") return null;
  const n = (id: string) => step.renaming[id] ?? id;
  return { segment: n(c.segment), from: n(c.from), equalTo: n(c.equalTo) };
};

/** The angle a reused I.9 bisects, in this proof's names, and the line that bisects it here (CD). */
const bisectedBy = (step: Apply, k: Kit) => {
  const c = step.proof.conclusion;
  if (c.kind !== "bisectedAngle") return null;
  const line = step.objects.find((id) => k.byId.get(id)?.kind === "segment")!;
  const end = step.objects.find((id) => k.byId.get(id)?.kind === "meet")!;
  const meets = (k.byId.get(end) as MeetPoint).on[1];
  return { angle: step.renaming[c.angle] ?? c.angle, line, end, meets };
};

/** The line a reused I.10 bisects, in this proof's names, and its middle point. */
const middleOf = (step: Apply) => {
  const c = step.proof.conclusion;
  if (c.kind !== "bisectedLine") return null;
  const n = (id: string) => step.renaming[id] ?? id;
  return { segment: n(c.segment), at: n(c.at) };
};

/** The point a reused I.1 builds away from, if it says so (DEF away from A). */
const awayFrom = (step: Apply, k: Kit) => {
  const result = k.byId.get(step.objects[0]);
  const call = result?.kind === "result" ? k.byId.get(result.call) : undefined;
  if (call?.kind !== "call") return undefined;
  const away = Object.values(call.choose ?? {}).flat().find((c) => c.kind === "awayFrom");
  return away?.kind === "awayFrom" ? away.point.slice(OUTSIDE.length) : undefined;
};

/** Each side of two triangles compared, as written from their vertices: AD and AE, AF common… */
const sidesOf = (g: Triangles, k: Kit) => {
  const [[a1, v, b1], [a2, w, b2]] = g.triangles.map((t) => [...t]);
  // A side equal to another: as it was written where that was shown. A common side: as the triangles name it.
  const as = (e: Equality, own: [string, string]): [string, string] => (e.left !== e.right && k.shown(e)) || own;
  return {
    sides: [
      { e: g.sides[0], written: as(g.sides[0], [v + a1, w + a2]) },
      { e: g.sides[1], written: as(g.sides[1], [v + b1, w + b2]) },
    ],
    base: g.base ? { e: g.base, written: as(g.base, [a1 + b1, a2 + b2]) } : null,
  };
};

/** Whether a proposition draws a perpendicular at a given point on the line (I.11), not from one off it (I.12). */
const onLine = (model: ProofModel) => model.conclusion.kind === "perpendicular" && model.steps[0].objects.includes(model.conclusion.foot);
/** Whether a perpendicular stands at a given point (I.11's C), or is let fall from one (I.12's C). */
const footGiven = (c: Perpendicular, k: Kit) => k.model.steps[0].objects.includes(c.foot);
/** The end of a perpendicular away from its foot. */
const otherEnd = (c: Perpendicular, k: Kit) => {
  const s = k.byId.get(c.line);
  return s?.kind === "segment" ? s.ends.find((e) => e !== c.foot)! : c.line;
};

/** The line a reused I.11 draws, in this proof's names, and the point it is drawn from. */
const raisedBy = (step: Apply) => {
  const c = step.proof.conclusion;
  if (c.kind !== "perpendicular") return null;
  const n = (id: string) => step.renaming[id] ?? id;
  return { line: n(c.line), to: n(c.to), foot: n(c.foot) };
};

/** A line standing on another (I.13's AB on CD, at B): a given point on a given line, and a line from it. */
const standing = (objects: GeoObject[]) => {
  const foot = objects.find((o) => o.kind === "along");
  const line = objects.find((o) => o.kind === "segment" && foot && o.ends.includes(foot.id));
  const on = objects.find((o) => o.kind === "segment" && o !== line);
  const angles = objects.filter((o) => o.kind === "angle");
  return foot && line && on && angles.length ? { foot, line, on, angles } : null;
};

/** Two lines given cutting one another (I.15's AB, CD at E). */
const crossingOf = (objects: GeoObject[]) => {
  const at = objects.find((o): o is MeetPoint => o.kind === "meet");
  return at ? { at, lines: at.on } : null;
};

/** Angles in a sum, but not right angles. */
const anglesIn = (id: string) => partsOf(id).filter((p) => p !== RIGHT);

const circlesOf = (p: MeetPoint, k: Kit) => p.on.filter((id) => k.byId.get(id)?.kind === "circle");

// ---- Euclid, in Heath's English -----------------------------------------------------

/** Heath's statements of the propositions. */
const HEATH: Record<string, string> = {
  "I.1": "On a given finite straight line to construct an equilateral triangle.",
  "I.2": "To place at a given point (as an extremity) a straight line equal to a given straight line.",
  "I.3": "Given two unequal straight lines, to cut off from the greater a straight line equal to the less.",
  "I.4":
    "If two triangles have the two sides equal to two sides respectively, and have the angles contained by the equal " +
    "straight lines equal, they will also have the base equal to the base, the triangle will be equal to the triangle, " +
    "and the remaining angles will be equal to the remaining angles respectively, namely those which the equal sides subtend.",
  "I.8":
    "If two triangles have the two sides equal to two sides respectively, and have also the base equal to the base, " +
    "they will also have the angles equal which are contained by the equal straight lines.",
  "I.9": "To bisect a given rectilineal angle.",
  "I.10": "To bisect a given finite straight line.",
  "I.11": "To draw a straight line at right angles to a given straight line from a given point on it.",
  "I.12": "To a given infinite straight line, from a given point which is not on it, to draw a perpendicular straight line.",
  "I.13": "If a straight line set up on a straight line make angles, it will make either two right angles or angles equal to two right angles.",
  "I.15": "If two straight lines cut one another, they make the vertical angles equal to one another.",
  "I.16":
    "In any triangle, if one of the sides be produced, the exterior angle is greater than either of the interior and " +
    "opposite angles.",
  "I.17": "In any triangle two angles taken together in any manner are less than two right angles.",
  "I.18": "In any triangle the greater side subtends the greater angle.",
  "I.19": "In any triangle the greater angle is subtended by the greater side.",
  "I.20": "In any triangle two sides taken together in any manner are greater than the remaining one.",
  "I.7":
    "Given two straight lines constructed on a straight line (from its extremities) and meeting in a point, there cannot " +
    "be constructed on the same straight line (from its extremities), and on the same side of it, two other straight " +
    "lines meeting in another point and equal to the former two respectively, namely each to that which has the same " +
    "extremity with it.",
  "I.6": "If in a triangle two angles be equal to one another, the sides which subtend the equal angles will also be equal to one another.",
  "I.14":
    "If with any straight line, and at a point on it, two straight lines not lying on the same side make the " +
    "adjacent angles equal to two right angles, the two straight lines will be in a straight line with one another.",
  "I.5":
    "In isosceles triangles the angles at the base are equal to one another, and, if the equal straight lines be " +
    "produced further, the angles under the base will be equal to one another.",
};

/** The common notions whose statement replaces "since …" in a claim. */
const SAID: Record<string, string> = {
  "C.N. 1": "Things equal to the same thing are equal to one another",
  "C.N. 4": "Since they coincide",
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
      bisectedAngle: "To bisect a given rectilineal angle.",
      bisectedLine: "To bisect a given finite straight line.",
      congruent: "If two triangles have two sides and the angle between them equal, they are equal in every part.",
      equalAngles: "If two triangles have their three sides equal, they have the angles equal.",
      // From a given point on it (I.11), or not on it (I.12).
      perpendicular: onLine(model)
        ? "To draw a straight line at right angles to a given straight line from a given point on it."
        : "To draw a straight line perpendicular to a given straight line from a given point not on it.",
      angleSum: "If a straight line set up on a straight line make angles, they are equal to two right angles.",
      unequal: "One thing is greater than another.",
      straight: "Two straight lines are in a straight line with one another.",
      equalSides: "Two sides are equal.",
      onlyOne: "There is no other such point.",
    }[model.conclusion.kind],
  close: (model) => (isTheorem(model) ? "Q.E.D." : "Q.E.F."),
  angle: (id, k) => [k.t("the angle "), k.ref(id, nameOf(id, k))],
  sum(parts, k) {
    if (parts.length === 1) return parts[0] === RIGHT ? [k.t("a right angle")] : euclid.angle(parts[0], k);
    if (parts.every((p) => p === RIGHT)) return [k.t(`${["two", "three", "four"][parts.length - 2] ?? parts.length} right angles`)];
    // Lines taken together: "BA, AC".
    if (parts.every((p) => isLine(p, k))) return parts.flatMap((p, i) => [...(i ? [k.t(", ")] : []), k.ref(p, k.as?.get(p))]);
    return [k.t("the angles "), ...parts.flatMap((p, i) => [...(i ? [k.t(", ")] : []), k.ref(p, nameOf(p, k))])];
  },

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
    // "Let ABC be an isosceles triangle having the side AB equal to the side AC."
    const conditions = k.model.steps[0].kind === "given" ? k.model.steps[0].conditions : undefined;
    // "Let ABC be a triangle having the angle ABC equal to the angle ACB."
    if (conditions?.length === 1 && objects.length === 1 && objects[0].kind === "triangle" && k.model.objects.find((o) => o.id === conditions[0].left)?.kind === "angle") {
      const [l, r] = writtenOf(k, 0) ?? [conditions[0].left, conditions[0].right];
      return [
        k.t("Let "), k.ref(objects[0].id), k.t(" be a triangle having "), ...k.magnitude(conditions[0].left, l), { text: " equal to ", eq: [conditions[0].left, conditions[0].right] },
        ...k.magnitude(conditions[0].right, r), k.t("."),
      ];
    }
    if (conditions?.length === 1 && objects.length === 1 && objects[0].kind === "triangle") {
      const [l, r] = writtenOf(k, 0) ?? [conditions[0].left, conditions[0].right];
      return [
        k.t("Let "), k.ref(objects[0].id), k.t(" be an isosceles triangle having the side "), k.ref(conditions[0].left, l),
        k.t(" equal to the side "), k.ref(conditions[0].right, r), k.t("."),
      ];
    }
    // "Let ABC, DEF be two triangles having AB = DE, AC = DF, and the angle BAC = the angle EDF."
    if (conditions && objects.every((o) => o.kind === "triangle")) {
      return [
        k.t("Let "), ...k.list(objects.map((o) => [k.ref(o.id)])).map((r) => ("text" in r && r.text === " and " ? k.t(", ") : r)),
        k.t(` be ${objects.length === 2 ? "two" : objects.length} triangles having `),
        ...k.list(conditions.map((c, i) => k.eq(c, writtenOf(k, i)))).map((r) => ("text" in r && r.text === " and " ? k.t(", and ") : r)), k.t("."),
      ];
    }
    // "Let AC, CB be two straight lines constructed on the straight line AB and meeting at the point C."
    const c7 = k.model.conclusion;
    if (c7.kind === "onlyOne") {
      const [a, b] = c7.base;
      const p = c7.point;
      return [
        k.t("Let "), k.ref(seg(k, a + p), a + p), k.t(", "), k.ref(seg(k, p + b), p + b), k.t(" be two straight lines constructed on the straight line "),
        k.ref(seg(k, a + b), a + b), k.t(" and meeting at the point "), k.ref(p), k.t("."),
      ];
    }
    // "Let the angle BAC be the given rectilineal angle."
    if (objects.length === 1 && objects[0].kind === "angle") {
      return [...cap(euclid.angle(objects[0].id, k), "Let "), k.t(" be the given rectilineal angle.")];
    }
    // "Let ABC be a triangle."
    // A triangle with one side the greater (I.18).
    const hypotheses = k.model.steps[0].kind === "given" ? k.model.steps[0].hypotheses : undefined;
    if (objects.length === 1 && objects[0].kind === "triangle" && hypotheses?.length === 1 && !conditions?.length) {
      const h = hypotheses[0];
      const [gw, lw] = k.model.steps[0].kind === "given" ? (k.model.steps[0].hypothesesWritten?.[0] ?? []) : [];
      // "having the side AC greater than AB" (I.18); "having the angle ABC greater than the angle BCA" (I.19).
      const angles = k.model.objects.find((o) => o.id === h.greater)?.kind === "angle";
      const [g, l] = angles ? [k.magnitude(h.greater, gw), k.magnitude(h.less, lw)] : [[k.t("the side "), k.ref(h.greater, gw)], [k.ref(h.less, lw)]];
      return [k.t("Let "), k.ref(objects[0].id), k.t(" be a triangle having "), ...g, { text: " greater than ", eq: [h.greater, h.less] }, ...l, k.t(".")];
    }
    if (objects.length === 1 && objects[0].kind === "triangle" && !conditions?.length) return [k.t("Let "), k.ref(objects[0].id), k.t(" be a triangle.")];
    // "With any straight line AB, and at the point B on it, let the two straight lines BC, BD not lying on the
    // same side make the adjacent angles ABC, ABD equal to two right angles."
    const rights = adjacentRights(k);
    if (rights) {
      const as = new Map(rights.angles.map((a, i) => [a, rights.written[i]]));
      return [
        k.t("With any straight line "), k.ref(seg(k, rights.line), rights.line), k.t(", and at the point "), k.ref(rights.at), k.t(" on it, let the two straight lines "),
        k.ref(seg(k, rights.lines[0]), rights.lines[0]), k.t(", "), k.ref(seg(k, rights.lines[1]), rights.lines[1]),
        k.t(" not lying on the same side make the adjacent angles "),
        ...rights.angles.flatMap((a, i) => [...(i ? [k.t(", ")] : []), k.ref(a, as.get(a))]), { text: " equal to ", eq: [sumOf(rights.angles), sumOf([RIGHT, RIGHT])] },
        k.t("two right angles."),
      ];
    }
    // "Let any straight line AB set up on the straight line CD make the angles CBA, ABD."
    const stands = standing(objects);
    if (stands) {
      return [
        k.t("Let any straight line "), k.ref(stands.line.id), k.t(" set up on the straight line "), k.ref(stands.on.id), k.t(" make "),
        ...euclid.sum(stands.angles.map((a) => a.id), k), k.t("."),
      ];
    }
    // "Let the straight lines AB, CD cut one another at the point E."
    const crossing = crossingOf(objects);
    if (crossing) {
      return [k.t("Let the straight lines "), k.ref(crossing.lines[0]), k.t(", "), k.ref(crossing.lines[1]), k.t(" cut one another at the point "), k.ref(crossing.at.id), k.t(".")];
    }
    // The given lines are called what the statement calls them ("a given finite straight line").
    const statement = euclid.statement(k.model);
    const line = statement.includes("infinite straight line")
      ? "infinite straight line"
      : statement.includes("finite straight line")
        ? "finite straight line"
        : "straight line";
    // A given point said with the given line: on it (I.11), or not (I.12).
    const where = (o: GeoObject) =>
      o.kind === "along" ? " on it" : k.model.conclusion.kind === "perpendicular" && objects.some((x) => x.kind === "segment") ? " which is not on it" : "";
    const parts = objects.map((o, i) => [k.ref(o.id), k.t(`${i === 0 ? " be" : ""} the given ${o.kind === "segment" ? line : "point"}${o.kind === "segment" ? "" : where(o)}`)]);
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
    // "Let G be the point where γ meets DF." Where it meets it twice: "a point", then "the other point".
    const line = p.on.find((id) => !circles.includes(id))!;
    const which = p.choose.some((c) => c.kind === "otherThan") ? "the other point" : p.choose.some((c) => c.kind === "leftOf") ? "a point" : "the point";
    return [k.t("Let "), k.ref(p.id), k.t(` be ${which} where `), k.ref(circles[0]), k.t(" meets "), k.ref(line), k.t(".")];
  },
  // "Let a point D be taken at random on AB."
  take: (p, k) => [k.t("Let a point "), k.ref(p.id), k.t(" be taken at random on "), k.ref(p.line), k.t(".")],
  // "Let a point D be taken at random on the other side of the straight line AB."
  across: (p, k) => [k.t("Let a point "), k.ref(p.id), k.t(" be taken at random on the other side of the straight line "), k.ref(p.line), k.t(".")],
  // "On AB construct the equilateral triangle DAB." / "At the point A let AD be placed equal to CF."
  reuse(step, k) {
    const placed = placedBy(step);
    if (placed) {
      return [
        k.t("At the point "), k.ref(placed.point), k.t(" let "), k.ref(placed.segment), k.t(" be placed equal to the straight line "),
        k.ref(placed.equalTo), k.t("."),
      ];
    }
    // "Let AE be cut off from AC equal to AD."
    const cut = cutBy(step);
    if (cut) {
      return [k.t("Let "), k.ref(cut.segment), k.t(" be cut off from "), k.ref(cut.from, step.written?.[cut.from]), k.t(" equal to "), k.ref(cut.equalTo, step.written?.[cut.equalTo]), k.t(".")];
    }
    // "Let the angle ACB be bisected by the straight line CD."
    const bisect = bisectedBy(step, k);
    if (bisect) return [...cap(euclid.angle(bisect.angle, k), "Let "), k.t(" be bisected by the straight line "), k.ref(bisect.line), k.t(".")];
    // "Let the straight line EG be bisected at H."
    const middle = middleOf(step);
    if (middle) return [k.t("Let the straight line "), k.ref(middle.segment), k.t(" be bisected at "), k.ref(middle.at), k.t(".")];
    // "Let BE be drawn from the point B at right angles to CD."
    const raised = raisedBy(step);
    if (raised) return [k.t("Let "), k.ref(raised.line), k.t(" be drawn from the point "), k.ref(raised.foot), k.t(" at right angles to "), k.ref(raised.to), k.t(".")];
    const { base, triangle } = reusedTriangle(step);
    return [k.t("On "), k.ref(base), k.t(" construct the equilateral triangle "), k.ref(triangle), k.t(".")];
  },
  // "Let the triangle ABC be applied to the triangle DEF, the point A being placed on the point D and AB on DE."
  superpose(step, k) {
    const s = superposed(step, k);
    return [
      k.t("Let the triangle "), k.ref(s.moving), k.t(" be applied to the triangle "), k.ref(s.onto), k.t(", the point "),
      k.ref(s.point[0]), k.t(" being placed on the point "), k.ref(s.point[1]), k.t(" and the straight line "),
      line(s.line[0], k), k.t(" on "), line(s.line[1], k), k.t("."),
    ];
  },
  coincide(step, k) {
    const [a, b] = step.what;
    const g = step.grounds;
    // "Then BA, AC will also coincide with ED, DF; otherwise two other straight lines equal to them would
    // stand on EF, on the same side, meeting in another point, which cannot be."
    if (g.kind === "apex") {
      const [[x1, y1], [x2, y2]] = g.written;
      return [
        k.t("Then "), line(x1, k), k.t(", "), line(x2, k), k.t(" will also coincide with "), line(y1, k), k.t(", "), line(y2, k),
        k.t("; otherwise two other straight lines equal to them would stand on "), k.ref(g.base),
        k.t(", on the same side, meeting in another point, which cannot be."),
      ];
    }
    // "The point B will coincide with E, because AB = DE."
    if (a.length === 1) return [k.t("The point "), k.ref(a), k.t(" will coincide with "), k.ref(b), k.t(", because "), ...(g.kind === "equal" ? k.eq(g.fact, g.written) : []), k.t(".")];
    // "BC will coincide with EF: two straight lines cannot enclose a space."
    if (g.kind === "ends") return [k.t("The straight line "), line(a, k), k.t(" will coincide with "), line(b, k), k.t(", for two straight lines cannot enclose a space.")];
    // "The straight line AC will coincide with DF, because the angle BAC = the angle EDF."
    return [k.t("The straight line "), line(a, k), k.t(" will coincide with "), line(b, k), k.t(", because "), ...k.eq(g.fact), k.t(".")];
  },
  claim(step, k) {
    const eq = k.eq(step.claim, step.written);
    const g = step.grounds;
    // "Since A is the centre of α, CA = AB."
    if (g?.kind === "radii") return [k.t("Since "), k.ref(g.center), k.t(" is the centre of "), k.ref(g.circle), k.t(", "), ...eq, k.t(".")];
    // "Since AD = AE, AF is common, and the base DF = the base EF, the angle DAF = the angle EAF."
    if (g?.kind === "triangles") {
      const { sides, base } = sidesOf(g, k);
      const said = (s: { e: Equality; written: [string, string] }) =>
        s.e.left === s.e.right ? [k.ref(s.e.left, s.written[0]), k.t(" is common")] : k.eq(s.e, s.written);
      // "… and the angle FAC is common" (I.5: one angle of both triangles).
      const last = base
        ? [k.t("the base "), ...k.eq(base.e, base.written).flatMap((r, i) => (i === 2 ? [k.t("the base "), r] : [r]))]
        : g.angle!.left === g.angle!.right
          ? [...euclid.angle(g.angle!.left, k), k.t(" is common")]
          : k.eq(g.angle!);
      // What I.4 shows of the bases: "the base FC = the base GB"; of angles, as they are.
      const bases = !base && k.byId.get(step.claim.left)?.kind === "segment";
      const result = bases ? [k.t("the base "), ...eq.flatMap((r, i) => (i === 2 ? [k.t("the base "), r] : [r]))] : eq;
      return [k.t("Since "), ...said(sides[0]), k.t(", "), ...said(sides[1]), k.t(", and "), ...last, k.t(", "), ...result, k.t(".")];
    }
    // "The angle AEB = the angle FEC, for they are vertical angles."
    if (g?.kind === "vertical") return [...upper(eq), k.t(", for they are vertical angles.")];
    // "Since AB = AD, the angle ADB = the angle ABD."
    if (g?.kind === "isosceles") return [k.t("Since "), ...k.eq(g.sides), k.t(", "), ...eq, k.t(".")];
    // "Since the angle CBE = the angles CBA, ABE, let the angle EBD be added to each; therefore …"
    if (g?.kind === "added") {
      return [k.t("Since "), ...k.eq(g.base), k.t(", let "), ...euclid.sum(g.added, k), k.t(" be added to each; therefore "), ...eq, k.t(".")];
    }
    // "Let the angle AED be subtracted from each; therefore the remaining angle CEA = the remaining angle BED."
    if (g?.kind === "taken") {
      const remaining = eq.map((r) => ("text" in r && r.text === "the angle " ? k.t("the remaining angle ") : r));
      return [k.t("Let "), ...euclid.sum(g.taken, k), k.t(" be subtracted from each; therefore "), ...remaining, k.t(".")];
    }
    // "Since the straight line AE stands on the straight line CD, making the angles CEA, AED, the angles CEA, AED = two right angles."
    if (g?.kind === "onLine") {
      return [
        k.t("Since the straight line "), k.ref(g.standing), k.t(" stands on the straight line "), through(g.on, k), k.t(", making "),
        ...euclid.sum(g.angles, k), k.t(", "), ...eq, k.t("."),
      ];
    }
    const j = step.justification;
    // "Since CD = CE and CH = CK, the whole DH = the whole EK."
    if (g?.kind === "equalities" && j.kind === "by" && j.ref === "C.N. 2") {
      const [l, r] = [step.claim.left, step.claim.right];
      return [k.t("Since "), ...k.list(g.facts.map((f) => k.eq(f))), k.t(", the whole "), k.ref(l), k.t(" = the whole "), k.ref(r), k.t(".")];
    }
    const said = j.kind === "by" ? SAID[j.ref] : undefined;
    // "Things equal to the same thing are equal to one another, so CA = CB."
    if (said && g?.kind === "coincide") return [k.t(`${said}, `), ...eq, k.t(".")];
    if (said) return [k.t(`${said}, so `), ...eq, k.t(".")];
    // "Since DL = DG and DA = DB, AL = BG."
    if (g?.kind === "equalities") return [k.t("Since "), ...k.list(g.facts.map((f) => k.eq(f))), k.t(", "), ...eq, k.t(".")];
    return [k.t("Therefore "), ...eq, k.t(".")];
  },
  // "And they are adjacent; so each of the angles DCF, ECF is right."
  right: (step, k) =>
    // "Therefore the angles CBE, EBD are two right angles": as the line drawn (I.11) makes them.
    step.justification.kind === "by" && step.justification.ref !== "Def. 10"
      ? [k.t("Therefore "), ...euclid.sum(step.angles, k), k.t(" are two right angles.")]
      : [
    k.t("And they are adjacent angles; therefore each of the angles "), k.ref(step.angles[0], angleName(step.angles[0])), k.t(", "),
    k.ref(step.angles[1], angleName(step.angles[1])), k.t(" is right."),
  ],
  // "Similarly it can be proved that the angle ACD is also greater than the angle ABC."
  similarly: (step, k) => [
    k.t("Similarly it can be proved that "),
    ...step.claims.flatMap((c, i) => [
      ...(i ? [k.t(i === step.claims.length - 1 ? ", and that " : ", that ")] : []),
      // "… is also greater than …", as the case written out showed it of other magnitudes.
      ...unequal(c, k, true, step.written[i]).map((r) => ("eq" in r && r.eq ? { ...r, text: r.text.replace(/\b(is|are) /, "$1 also ") } : r)),
    ]),
    k.t("."),
  ],
  compare(step, k) {
    const said = unequal(step.claim, k, true, step.written);
    const g = step.grounds;
    switch (g.kind) {
      // "But the angle ACD is greater than the angle ECF; therefore the angle ACD is greater than the angle BAE."
      case "part":
        // "Therefore the angle ABC is much greater than the angle ACB."
        if (g.through) return [k.t("Therefore "), ...said.map((r) => ("eq" in r ? { ...r, text: r.text.replace("greater", "much greater") } : r)), k.t(".")];
        return g.equal
          ? [k.t("But "), ...unequal({ kind: "greater", greater: g.whole, less: g.part }, k, true), k.t("; therefore "), ...said, k.t(".")]
          : [...upper(said), k.t(", the whole than the part.")];
      // "Since the angle ACD is an exterior angle of the triangle ABC, it is greater than the interior and opposite angle ABC."
      case "exterior":
        return [
          k.t("Since "), ...euclid.angle(step.claim.greater, k), k.t(" is an exterior angle of the triangle "), k.ref(g.triangle),
          k.t(", it is greater than the interior and opposite angle "), k.ref(step.claim.less, nameOf(step.claim.less, k)), k.t("."),
        ];
      // "Let the angle ACB be added to each; therefore the angles ACD, ACB are greater than the angles ABC, BCA."
      case "added":
        return [k.t("Let "), ...euclid.sum(g.added, k), k.t(" be added to each; therefore "), ...said, k.t(".")];
      // "Therefore the angles ABC, BCA are less than two right angles."; "But DA = AC; therefore BA, AC are greater than BC."
      case "substituted":
        return g.whole ? [k.t("But "), ...k.eq(g.equal), k.t("; therefore "), ...said, k.t(".")] : [k.t("Therefore "), ...said, k.t(".")];
      // "Therefore AC is greater than AB."
      case "remaining":
        return [k.t("Therefore "), ...said, k.t(".")];
      // "Since DCB is a triangle having the angle BCD greater than the angle BDC, DB is greater than BC."
      case "opposite":
        return [
          k.t("Since "), k.ref(g.triangle), k.t(" is a triangle having "),
          ...unequal(g.angles, k, true, g.written).map((r) => ("eq" in r ? { ...r, text: " greater than " } : r)),
          k.t(", "), ...said, k.t("."),
        ];
    }
  },
  suppose(step, k) {
    // "For, if possible, let BD not be in a straight line with BC."
    if (step.cases[0].kind === "straight") {
      const [mine, theirs] = step.written[0];
      return [k.t("For, if possible, let "), k.ref(seg(k, mine), mine), k.t(" not be in a straight line with "), k.ref(seg(k, theirs), theirs), k.t(".")];
    }
    // "For, if possible, let two other straight lines AD, DB be constructed on AB, on the same side of it, meeting in
    // another point D, so that AD is equal to AC, and DB to CB."
    if (step.assumes) {
      const [[m0, t0], [m1, t1]] = step.written;
      const [a0, a1] = step.assumes;
      const p = step.objects[0];
      const base = m0.replace(p, "") + m1.replace(p, "");
      return [
        k.t("For, if possible, let two other straight lines "), k.ref(a0.left, m0), k.t(", "), k.ref(a1.left, m1), k.t(" be constructed on "), k.ref(seg(k, base), base),
        k.t(", on the same side of it, meeting in another point "), k.ref(p), k.t(", so that "), k.ref(a0.left, m0), { text: " is equal to ", eq: [a0.left, a0.right] },
        k.ref(a0.right, t0), k.t(", and "), k.ref(a1.left, m1), { text: " to ", eq: [a1.left, a1.right] }, k.ref(a1.right, t1), k.t("."),
      ];
    }
    const cases = step.cases as (Equality | Unequal)[];
    // "For, if AB is unequal to AC, one of them is greater. Let AB be greater."
    if (step.relaxes && cases.length === 1 && cases[0].kind === "greater") {
      const [x, y] = termsOf(cases[0]);
      const [wx, wy] = step.written[0];
      return [
        k.t("For, if "), ...k.magnitude(x, wx), { text: " is unequal to ", eq: [x, y] }, ...k.magnitude(y, wy), k.t(", one of them is greater. Let "),
        ...k.magnitude(x, wx), k.t(" be greater."),
      ];
    }
    // "For, if not, AC is either equal to AB or less."
    const [subject, first] = [termsOf(cases[0])[0], step.written[0]];
    const ways = cases.map((c, i): Run[] => {
      const [x, y] = termsOf(c);
      const other = step.written[i][1];
      if (c.kind === "eq") return [{ text: "equal to ", eq: [x, y] }, ...k.magnitude(y, other)];
      const word = c.said === "less" ? "less" : "greater";
      // The second named already: "or less".
      return i > 0 && other === first[1] ? [{ text: word, eq: [x, y] }] : [{ text: `${word} than `, eq: [x, y] }, ...k.magnitude(y, other)];
    });
    return [
      k.t("For, if not, "), ...k.magnitude(subject, first[0]), k.t(ways.length > 1 ? " is either " : " is "),
      ...ways.flatMap((w, i) => (i === 0 ? w : [k.t(" or "), ...w])), k.t("."),
    ];
  },
  absurd(step, k) {
    // "But it was also proved much greater than it: which is impossible."
    if (step.both) {
      return [
        k.t("But "), ...k.magnitude(step.whole, step.written[0]), { text: " was also shown greater than ", eq: [step.whole, step.part] },
        ...k.magnitude(step.part, step.written[1]), k.t(": which is impossible."),
      ];
    }
    // "Thus the angle ABE, the less, is equal to the angle ABD, the greater: which is impossible."
    return [
      k.t("Thus "), ...k.magnitude(step.part, step.written[1]), k.t(", the less, "), { text: "is equal to", eq: [step.part, step.whole] }, k.t(" "),
      ...k.magnitude(step.whole, step.written[0]), k.t(", the greater: which is impossible."),
    ];
  },
  refute(step, k) {
    // "Now AC is not equal to AB; for then the angle ABC would also have been equal to the angle ACB; but it is not."
    // "Neither is AC less than AB, for then the angle ABC would also have been less than the angle ACB; but it is not."
    const c = step.case;
    const [x, y] = termsOf(c);
    const rel = c.kind === "eq" ? "equal to" : c.said === "less" ? "less than" : "greater than";
    const w = step.would;
    const [wx, wy] = termsOf(w);
    const [nx, ny] = w.kind === "eq" || w.said !== "less" ? step.wouldWritten : [step.wouldWritten[1], step.wouldWritten[0]];
    const wrel = w.kind === "eq" ? "equal to" : w.said === "less" ? "less than" : "greater than";
    const then: Run[] = [...k.magnitude(wx, nx), { text: ` would also have been ${wrel} `, eq: [wx, wy] }, ...k.magnitude(wy, ny), k.t("; but it is not.")];
    const [subject, object] = [k.magnitude(x, step.written[0]), k.magnitude(y, step.written[1])];
    return refutationIndex(step, k) === 0
      ? [k.t("Now "), ...subject, { text: ` is not ${rel} `, eq: [x, y] }, ...object, k.t("; for then "), ...then]
      : [k.t("Neither is "), ...subject, { text: ` ${rel} `, eq: [x, y] }, ...object, k.t(", for then "), ...then];
  },
  conclusion(c, k) {
    switch (c.kind) {
      case "unequal":
        return [k.t("Therefore "), ...unequal(c.claim, k, true, c.written), k.t(".")];
      // "Therefore on AB, on the same side of it, no other point than C has its lines to A and B equal to CA, CB."
      case "onlyOne": {
        const [a, b] = c.base;
        return [
          k.t("Therefore on "), k.ref(seg(k, a + b), a + b), k.t(", on the same side of it, no other point than "), k.ref(c.point), k.t(" has its straight lines to "),
          k.ref(a), k.t(" and "), k.ref(b), k.t(" equal to "), k.ref(seg(k, a + c.point), c.point + a), k.t(", "), k.ref(seg(k, b + c.point), c.point + b), k.t("."),
        ];
      }
      // "Therefore AB is not unequal to AC; it is therefore equal to it."
      case "equalSides": {
        const [x, y] = c.sides;
        return [k.t("Therefore "), k.ref(x, c.written[0]), { text: " is not unequal to ", eq: [x, y] }, k.ref(y, c.written[1]), k.t("; it is therefore equal to it.")];
      }
      // "Therefore CB is in a straight line with BD."
      case "straight": {
        const [a, b, d] = c.points;
        return [k.t("Therefore "), k.ref(seg(k, a + b), a + b), k.t(" is in a straight line with "), k.ref(seg(k, b + d), b + d), k.t(".")];
      }
      case "equilateral":
        return [k.t("Therefore the triangle "), k.ref(c.vertices.join("")), k.t(" is equilateral.")];
      case "placedEqual":
        return [
          k.t("Therefore at the given point "), k.ref(c.point), k.t(" the straight line "), k.ref(c.segment),
          k.t(" is placed equal to "), k.ref(c.equalTo), k.t("."),
        ];
      case "cutOff":
        return [
          k.t("Therefore from "), k.ref(c.from), k.t(" the greater "), k.ref(c.segment),
          k.t(" has been cut off equal to "), k.ref(c.equalTo), k.t(" the less."),
        ];
      case "bisectedAngle":
        return [
          k.t("Therefore the given rectilineal angle "), k.ref(c.angle, angleName(c.angle)), k.t(" has been bisected by the straight line "),
          k.ref(c.by), k.t("."),
        ];
      case "bisectedLine":
        return [k.t("Therefore the given finite straight line "), k.ref(c.segment), k.t(" has been bisected at "), k.ref(c.at), k.t(".")];
      case "congruent":
        return [
          k.t("Therefore the base "), k.ref(c.base[0]), k.t(" is equal to the base "), k.ref(c.base[1]), k.t(", the triangle "),
          k.ref(c.triangles[0]), k.t(" to the triangle "), k.ref(c.triangles[1]), k.t(", and the remaining angles to the remaining angles, "),
          ...k.list(c.angles.map(([x, y]) => [...euclid.angle(x, k), k.t(" to "), ...euclid.angle(y, k)])), k.t("."),
        ];
      case "equalAngles": {
        // Named as the author wrote the conclusion (I.15: AEC, not CEA), or else as where it was shown.
        const w = c.written ?? k.shown({ kind: "eq", left: c.angles[0], right: c.angles[1] });
        // "… and the angle FBC to the angle GCB" (I.5, under the base).
        const more = (c.also ?? []).flatMap((a) => {
          const v = a.written ?? k.shown({ kind: "eq", left: a.angles[0], right: a.angles[1] });
          return [k.t(", and "), ...k.magnitude(a.angles[0], v?.[0]), k.t(" to "), ...k.magnitude(a.angles[1], v?.[1])];
        });
        return [k.t("Therefore "), ...k.magnitude(c.angles[0], w?.[0]), k.t(" is equal to "), ...k.magnitude(c.angles[1], w?.[1]), ...more, k.t(".")];
      }
      case "angleSum":
        return [k.t("Therefore "), ...euclid.sum(c.angles, k), k.t(" are equal to two right angles.")];
      case "perpendicular": {
        // I.11: "… at right angles to the given straight line AB from the given point C on it."
        // I.12: "… perpendicular to the given infinite straight line AB from the given point C which is not on it."
        const from = footGiven(c, k) ? c.foot : otherEnd(c, k);
        return footGiven(c, k)
          ? [
              k.t("Therefore the straight line "), k.ref(c.line), k.t(" has been drawn at right angles to the given straight line "), k.ref(c.to),
              k.t(" from the given point "), k.ref(from), k.t(" on it."),
            ]
          : [
              k.t("Therefore "), k.ref(c.line), k.t(" has been drawn perpendicular to the given infinite straight line "), k.ref(c.to),
              k.t(" from the given point "), k.ref(from), k.t(" which is not on it."),
            ];
      }
    }
  },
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
        case "awayFrom":
          return [k.t("on the side of "), k.distance(c.from, c.to), k.t(" away from "), k.ref(c.point)];
        case "toward":
          return [k.t("on the side of "), k.distance(c.from, c.to), k.t(" where "), k.ref(c.point), k.t(" is")];
      }
    }),
  );

/** Modern statements, where the one said from the conclusion's kind is not enough. */
const MODERN: Record<string, string> = {
  "I.8": "If two triangles have their three sides equal, the angles between equal sides are equal.",
  "I.11": "Draw the perpendicular to a given line at a given point on it.",
  "I.12": "Draw the perpendicular to a given line from a given point not on it.",
  "I.15": "Where two lines cross, the opposite angles are equal.",
  "I.5": "In a triangle with two equal sides, the angles opposite them are equal.",
  "I.16": "Extend a side of a triangle: the angle outside is greater than either angle inside opposite it.",
  "I.17": "Any two angles of a triangle add up to less than 180°.",
  "I.18": "In a triangle, the longer side faces the wider angle.",
  "I.19": "In a triangle, the wider angle faces the longer side.",
  "I.20": "Any two sides of a triangle add up to more than the third.",
  "I.7": "On one side of a segment, only one point has given distances from its two ends.",
  "I.6": "In a triangle with two equal angles, the sides opposite them are equal.",
  "I.14": "Two lines from a point, on either side of a third, making 180° with it, form one straight line.",
};

export const modern: Wording = {
  id: "modern",
  label: "Modern",
  statement: (model) =>
    MODERN[model.id] ??
    {
      equilateral: "Construct an equilateral triangle on a given segment.",
      placedEqual: "From a given point, construct a segment equal to a given segment.",
      cutOff: "Given two segments, cut off from the longer a segment equal to the shorter.",
      bisectedAngle: "Bisect a given angle.",
      bisectedLine: "Bisect a given segment.",
      congruent: "If two triangles have two sides and the angle between them equal, the third sides are equal and so are the other two angles.",
      equalAngles: "If two triangles have their three sides equal, their angles are equal.",
      perpendicular: onLine(model) ? "Draw the perpendicular to a given line at a given point on it." : "Draw the perpendicular to a given line from a given point not on it.",
      angleSum: "A line standing on a straight line makes two angles that add up to 180°.",
      unequal: "One thing is greater than another.",
      straight: "Two lines continue one another in a straight line.",
      equalSides: "Two sides are equal.",
      onlyOne: "There is no other such point.",
    }[model.conclusion.kind],
  close: () => "∎",
  angle: (id, k) => [k.ref(id, ANGLE + nameOf(id, k))],
  sum(parts, k) {
    const rights = parts.filter((p) => p === RIGHT).length;
    if (rights === parts.length) return [k.t(`${90 * rights}°`)];
    if (parts.every((p) => isLine(p, k))) return parts.flatMap((p, i) => [...(i ? [k.t(" + ")] : []), k.ref(p, k.as?.get(p))]);
    return parts.flatMap((p, i) => [...(i ? [k.t(" + ")] : []), ...modern.angle(p, k)]);
  },

  // "Let A be a point and BC a segment."
  given(objects, k) {
    // "Let AB and CF be segments, AB the longer."
    const c = k.model.conclusion;
    if (c.kind === "cutOff") return [k.t("Let "), ...k.refs(objects.map((o) => o.id)), k.t(" be segments, "), k.ref(c.from), k.t(" the longer.")];
    // "Let ABC and DEF be triangles with AB = DE, AC = DF and ∠BAC = ∠EDF." / "Let ABC be a triangle with AB = AC."
    const conditions = k.model.steps[0].kind === "given" ? k.model.steps[0].conditions : undefined;
    if (conditions?.length === 1 && objects.length === 1 && objects[0].kind === "triangle") {
      return [k.t("Let "), k.ref(objects[0].id), k.t(" be a triangle with "), ...k.eq(conditions[0], writtenOf(k, 0)), k.t(".")];
    }
    if (conditions && objects.every((o) => o.kind === "triangle")) {
      return [k.t("Let "), ...k.refs(objects.map((o) => o.id)), k.t(" be triangles with "), ...k.list(conditions.map((c, i) => k.eq(c, writtenOf(k, i)))), k.t(".")];
    }
    // "Let ABC be a triangle."
    // A triangle with one side the greater (I.18).
    const hypotheses = k.model.steps[0].kind === "given" ? k.model.steps[0].hypotheses : undefined;
    if (objects.length === 1 && objects[0].kind === "triangle" && hypotheses?.length === 1 && !conditions?.length) {
      const h = hypotheses[0];
      const [gw, lw] = k.model.steps[0].kind === "given" ? (k.model.steps[0].hypothesesWritten?.[0] ?? []) : [];
      return [k.t("Let "), k.ref(objects[0].id), k.t(" be a triangle with "), ...k.magnitude(h.greater, gw), { text: "\u00a0>\u00a0", eq: [h.greater, h.less] }, ...k.magnitude(h.less, lw), k.t(".")];
    }
    if (objects.length === 1 && objects[0].kind === "triangle" && !conditions?.length) return [k.t("Let "), k.ref(objects[0].id), k.t(" be a triangle.")];
    // "Let AC and CB be drawn from the ends of AB, meeting at C."
    const c7 = k.model.conclusion;
    if (c7.kind === "onlyOne") {
      const [a, b] = c7.base;
      const p = c7.point;
      return [
        k.t("Let "), k.ref(seg(k, a + p), a + p), k.t(" and "), k.ref(seg(k, p + b), p + b), k.t(" be drawn from the ends of "), k.ref(seg(k, a + b), a + b),
        k.t(", meeting at "), k.ref(p), k.t("."),
      ];
    }
    // "Let ∠BAC be an angle."
    if (objects.length === 1 && objects[0].kind === "angle") return [k.t("Let "), ...modern.angle(objects[0].id, k), k.t(" be an angle.")];
    // "Let BC and BD, on either side of AB, make ∠ABC + ∠ABD = 180°."
    const rights = adjacentRights(k);
    if (rights) {
      const as = new Map(rights.angles.map((a, i) => [a, rights.written[i]]));
      return [
        k.t("Let "), k.ref(seg(k, rights.lines[0]), rights.lines[0]), k.t(" and "), k.ref(seg(k, rights.lines[1]), rights.lines[1]), k.t(", on either side of "),
        k.ref(seg(k, rights.line), rights.line), k.t(", make "), ...modern.sum(rights.angles, { ...k, as }),
        { text: "\u00a0=\u00a0", eq: [sumOf(rights.angles), sumOf([RIGHT, RIGHT])] }, k.t("180°."),
      ];
    }
    // "Let AB stand on the line CD at B, making ∠CBA and ∠ABD."
    const stands = standing(objects);
    if (stands) {
      return [
        k.t("Let "), k.ref(stands.line.id), k.t(" stand on the line "), k.ref(stands.on.id), k.t(" at "), k.ref(stands.foot.id), k.t(", making "),
        ...k.list(stands.angles.map((a) => modern.angle(a.id, k))), k.t("."),
      ];
    }
    // "Let the lines AB and CD cross at E."
    const crossing = crossingOf(objects);
    if (crossing) return [k.t("Let the lines "), ...k.refs(crossing.lines), k.t(" cross at "), k.ref(crossing.at.id), k.t(".")];
    // "Let AB be a line and C a point on it." / "… and C a point not on it."
    const perpendicular = k.model.conclusion.kind === "perpendicular";
    const where = (o: GeoObject) => (o.kind === "along" ? " on it" : perpendicular ? " not on it" : "");
    const parts = objects.map((o, i) => [
      k.ref(o.id),
      k.t(`${i === 0 ? " be" : ""} a ${o.kind === "segment" ? (perpendicular ? "line" : "segment") : `point${where(o)}`}`),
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
  // "Let D be any point on AB."
  take: (p, k) => [k.t("Let "), k.ref(p.id), k.t(" be any point on "), k.ref(p.line), k.t(".")],
  // "Let D be any point on the other side of AB from C."
  across: (p, k) => [k.t("Let "), k.ref(p.id), k.t(" be any point on the other side of "), k.ref(p.line), k.t(" from "), k.ref(p.from), k.t(".")],
  // "Construct the equilateral triangle DAB on AB." / "From A, construct the segment AD equal to CF."
  reuse(step, k) {
    const placed = placedBy(step);
    if (placed) {
      return [k.t("From "), k.ref(placed.point), k.t(", construct the segment "), k.ref(placed.segment), k.t(" equal to "), k.ref(placed.equalTo), k.t(".")];
    }
    // "Mark AE on AC equal to AD."
    const cut = cutBy(step);
    if (cut) return [k.t("Mark "), k.ref(cut.segment), k.t(" on "), k.ref(cut.from, step.written?.[cut.from]), k.t(" equal to "), k.ref(cut.equalTo, step.written?.[cut.equalTo]), k.t(".")];
    // "Bisect ∠ACB by CD, meeting AB at D."
    const bisect = bisectedBy(step, k);
    // "Let H be the midpoint of EG."
    const middle = middleOf(step);
    if (middle) return [k.t("Let "), k.ref(middle.at), k.t(" be the midpoint of "), k.ref(middle.segment), k.t(".")];
    // "Draw BE perpendicular to CD at B."
    const raised = raisedBy(step);
    if (raised) return [k.t("Draw "), k.ref(raised.line), k.t(" perpendicular to "), k.ref(raised.to), k.t(" at "), k.ref(raised.foot), k.t(".")];
    if (bisect) {
      return [
        k.t("Bisect "), ...modern.angle(bisect.angle, k), k.t(" by "), k.ref(bisect.line), k.t(", meeting "), k.ref(bisect.meets),
        k.t(" at "), k.ref(bisect.end), k.t("."),
      ];
    }
    const { base, triangle } = reusedTriangle(step);
    const away = awayFrom(step, k);
    const side = away ? [k.t(", on the side away from "), k.ref(away)] : [];
    return [k.t("Construct the equilateral triangle "), k.ref(triangle), k.t(" on "), k.ref(base), ...side, k.t(".")];
  },
  // "Move the triangle ABC onto DEF, A onto D and AB along DE."
  superpose(step, k) {
    const s = superposed(step, k);
    return [
      k.t("Move the triangle "), k.ref(s.moving), k.t(" onto "), k.ref(s.onto), k.t(", "), k.ref(s.point[0]), k.t(" onto "),
      k.ref(s.point[1]), k.t(" and "), line(s.line[0], k), k.t(" along "), line(s.line[1], k), k.t("."),
    ];
  },
  coincide(step, k) {
    const [a, b] = step.what;
    const g = step.grounds;
    // "A lands on D: BA = ED and CA = FD, and on one side of EF only one point is that far from E and F."
    if (g.kind === "apex") {
      const [b0, b1] = [...g.base];
      return [
        k.ref(a), k.t(" lands on "), k.ref(b), k.t(": "), ...k.eq(g.sides[0], g.written[0]), k.t(" and "), ...k.eq(g.sides[1], g.written[1]),
        k.t(", and on one side of "), k.ref(g.base), k.t(" only one point is that far from "), k.ref(b0), k.t(" and "), k.ref(b1), k.t("."),
      ];
    }
    // "B lands on E, since AB = DE."
    if (a.length === 1) return [k.ref(a), k.t(" lands on "), k.ref(b), k.t(", since "), ...(g.kind === "equal" ? k.eq(g.fact, g.written) : []), k.t(".")];
    // "BC lies on EF: only one straight line joins two points."
    if (g.kind === "ends") return [line(a, k), k.t(" lies on "), line(b, k), k.t(": only one straight line joins two points.")];
    // "AC lies along DF, since ∠BAC = ∠EDF."
    return [line(a, k), k.t(" lies along "), line(b, k), k.t(", since "), ...k.eq(g.fact), k.t(".")];
  },
  claim(step, k) {
    const eq = k.eq(step.claim, step.written);
    const g = step.grounds;
    // "They coincide, so BC = EF."
    if (g?.kind === "coincide") return [k.t("They coincide, so "), ...eq, k.t(".")];
    // "CA = AB, as radii of α."
    if (g?.kind === "radii") return [...eq, k.t(", as radii of "), k.ref(g.circle), k.t(".")];
    // "Triangles DAF and EAF have AD = AE, AF in common and DF = EF, so ∠DAF = ∠EAF."
    if (g?.kind === "triangles") {
      const { sides, base } = sidesOf(g, k);
      const said = (s: { e: Equality; written: [string, string] }) =>
        s.e.left === s.e.right ? [k.ref(s.e.left, s.written[0]), k.t(" in common")] : k.eq(s.e, s.written);
      const last = base ? k.eq(base.e, base.written) : g.angle!.left === g.angle!.right ? [...modern.angle(g.angle!.left, k), k.t(" in common")] : k.eq(g.angle!);
      return [
        k.t("Triangles "), { text: g.triangles[0], points: true }, k.t(" and "), { text: g.triangles[1], points: true }, k.t(" have "),
        ...said(sides[0]), k.t(", "), ...said(sides[1]), k.t(" and "), ...last, k.t(", so "), ...eq, k.t("."),
      ];
    }
    // "∠CBE is made of ∠CBA and ∠ABE; adding ∠EBD to both, ∠CBE + ∠EBD = ∠CBA + ∠ABE + ∠EBD."
    if (g?.kind === "added") {
      const [l, r] = [anglesIn(g.base.left), anglesIn(g.base.right)];
      const made = g.whole ? (l.length === 1 ? { whole: l[0], parts: r } : { whole: r[0], parts: l }) : null;
      const added = [...k.list(g.added.map((a) => modern.angle(a, k)))];
      return made
        ? [...modern.angle(made.whole, k), k.t(" is made of "), ...k.list(made.parts.map((a) => modern.angle(a, k))), k.t("; adding "), ...added, k.t(" to both, "), ...eq, k.t(".")]
        : [k.t("Adding "), ...added, k.t(" to both sides of "), ...k.eq(g.base), k.t(" gives "), ...eq, k.t(".")];
    }
    // "∠AEB = ∠FEC, as vertical angles."
    if (g?.kind === "vertical") return [...eq, k.t(", as vertical angles.")];
    // "AB = AD, so ∠ADB = ∠ABD, the base angles."
    if (g?.kind === "isosceles") return [...k.eq(g.sides), k.t(", so "), ...eq, k.t(", the base angles.")];
    // "Taking ∠AED from both sides leaves ∠CEA = ∠DEB."
    if (g?.kind === "taken") return [k.t("Taking "), ...k.list(g.taken.map((a) => modern.angle(a, k))), k.t(" from both sides leaves "), ...eq, k.t(".")];
    // "AE stands on the line CD, so ∠CEA + ∠AED = 180°."
    if (g?.kind === "onLine") return [k.ref(g.standing), k.t(" stands on the line "), through(g.on, k), k.t(", so "), ...eq, k.t(".")];
    if (g?.kind === "equalities") {
      const j = step.justification;
      // "Subtracting DA = DB from DL = DG leaves AL = BG."
      if (j.kind === "by" && j.ref === "C.N. 3") {
        const [whole, part] = g.facts;
        return [k.t("Subtracting "), ...k.eq(part), k.t(" from "), ...k.eq(whole), k.t(" leaves "), ...eq, k.t(".")];
      }
      // "Adding CH = CK to CD = CE gives DH = EK."
      if (j.kind === "by" && j.ref === "C.N. 2") {
        const [first, then] = g.facts;
        return [k.t("Adding "), ...k.eq(then), k.t(" to "), ...k.eq(first), k.t(" gives "), ...eq, k.t(".")];
      }
      // "Since AL = BG and BC = BG, AL = BC."
      return [k.t("Since "), ...k.list(g.facts.map((f) => k.eq(f))), k.t(", "), ...eq, k.t(".")];
    }
    return [k.t("So "), ...eq, k.t(".")];
  },
  // "∠DCF and ∠ECF are equal and side by side on AB, so each is a right angle."
  right: (step, k) =>
    // "So ∠CBE and ∠EBD are right angles": as the line drawn (I.11) makes them.
    step.justification.kind === "by" && step.justification.ref !== "Def. 10"
      ? [k.t("So "), ...modern.angle(step.angles[0], k), k.t(" and "), ...modern.angle(step.angles[1], k), k.t(" are right angles.")]
      : [
    ...modern.angle(step.angles[0], k), k.t(" and "), ...modern.angle(step.angles[1], k), k.t(" are equal and side by side on "), k.ref(step.on),
    k.t(", so each is a right angle."),
  ],
  // "In the same way, ∠ACD > ∠ABC."
  similarly: (step, k) => [k.t("In the same way, "), ...k.list(step.claims.map((c, i) => unequal(c, k, false, step.written[i]))), k.t(".")],
  compare(step, k) {
    const said = unequal(step.claim, k, false, step.written);
    const g = step.grounds;
    switch (g.kind) {
      // "∠ACD > ∠ECF, the whole than its part, and ∠ECF = ∠BAE, so ∠ACD > ∠BAE."
      case "part":
        // "∠ABC > ∠ABD, the whole than its part, and ∠ABD > ∠ACB, so ∠ABC > ∠ACB."
        if (g.through) {
          return [
            ...unequal({ kind: "greater", greater: g.whole, less: g.part }, k, false), k.t(", the whole than its part, and "),
            ...unequal(g.through, k, false), k.t(", so "), ...said, k.t("."),
          ];
        }
        return g.equal
          ? [...unequal({ kind: "greater", greater: g.whole, less: g.part }, k, false), k.t(", the whole than its part, and "), ...k.eq(g.equal), k.t(", so "), ...said, k.t(".")]
          : [...said, k.t(": the whole is greater than its part.")];
      // "∠ACD is an exterior angle of ABC, so ∠ACD > ∠ABC."
      case "exterior":
        return [...modern.angle(step.claim.greater, k), k.t(" is an exterior angle of "), k.ref(g.triangle), k.t(", so "), ...said, k.t(".")];
      // "Adding ∠ACB to both, ∠ACD + ∠ACB > ∠ABC + ∠BCA."
      case "added":
        return [k.t("Adding "), ...k.list(g.added.map((a) => modern.angle(a, k))), k.t(" to both, "), ...said, k.t(".")];
      // "Since ∠ACD + ∠ACB = 180°, ∠ABC + ∠BCA < 180°."; "DB = BA + AD and AD = AC, so BA + AC > BC."
      case "substituted":
        return g.whole
          ? [
              ...k.magnitude(g.from.greater), k.t("\u00a0=\u00a0"),
              ...k.magnitude(sumOf(partsOf(step.claim.greater).map((x) => (x === g.equal.right ? g.equal.left : x))), step.written[0].split(SUM).map((x, i) => (partsOf(step.claim.greater)[i] === g.equal.right ? g.equal.left : x)).join(SUM)),
              k.t(" and "), ...k.eq(g.equal), k.t(", so "), ...said, k.t("."),
            ]
          : [k.t("Since "), ...k.eq(g.equal), k.t(", "), ...said, k.t(".")];
      // "So AC > AB, the only case left."
      case "remaining":
        return [k.t("So "), ...said, k.t(", the only case left.")];
      // "In DCB, ∠BCD > ∠BDC, so DB > BC: the wider angle faces the longer side."
      case "opposite":
        return [k.t("In "), k.ref(g.triangle), k.t(", "), ...unequal(g.angles, k, false, g.written), k.t(", so "), ...said, k.t(": the wider angle faces the longer side.")];
    }
  },
  suppose(step, k) {
    // "Suppose BD does not continue CB in a straight line."
    if (step.cases[0].kind === "straight") {
      const [mine, theirs] = step.written[0];
      const back = [...theirs].reverse().join("");
      return [k.t("Suppose "), k.ref(seg(k, mine), mine), k.t(" does not continue "), k.ref(seg(k, theirs), back), k.t(" in a straight line.")];
    }
    // "Suppose another point D, on the same side of AB, had AD = AC and DB = CB."
    if (step.assumes) {
      const p = step.objects[0];
      const [m0, m1] = step.written.map(([m]) => m);
      const base = m0.replace(p, "") + m1.replace(p, "");
      return [
        k.t("Suppose another point "), k.ref(p), k.t(", on the same side of "), k.ref(seg(k, base), base), k.t(", had "),
        ...k.list(step.assumes.map((a, i) => k.eq(a, step.written[i]))), k.t("."),
      ];
    }
    // "Suppose AB ≠ AC, say AB > AC."
    if (step.relaxes && step.cases.length === 1 && step.cases[0].kind === "greater") {
      const c = step.cases[0];
      const [x, y] = termsOf(c);
      const [wx, wy] = step.written[0];
      return [k.t("Suppose "), ...k.magnitude(x, wx), { text: "\u00a0≠\u00a0", eq: [x, y] }, ...k.magnitude(y, wy), k.t(", say "), ...relation(c, step.written[0], k, false), k.t(".")];
    }
    return [k.t("Suppose not: then "), ...(step.cases as (Equality | Unequal)[]).flatMap((c, i) => [...(i ? [k.t(" or ")] : []), ...relation(c, step.written[i], k, false)]), k.t(".")];
  },
  absurd(step, k) {
    // "But ∠CDB > ∠DCB was shown too: they cannot be both equal and unequal."
    if (step.both) {
      return [
        k.t("But "), ...unequal({ kind: "greater", greater: step.whole, less: step.part }, k, false, step.written),
        k.t(" was shown too: they cannot be both equal and unequal, so the supposition is impossible."),
      ];
    }
    // "But ∠ABE is only part of ∠ABD, so they cannot be equal: impossible."
    return [
      k.t("But "), ...k.magnitude(step.part, step.written[1]), k.t(" is only part of "), ...k.magnitude(step.whole, step.written[0]),
      { text: ", so they cannot be equal", eq: [step.part, step.whole] }, k.t(": the supposition is impossible."),
    ];
  },
  refute(step, k) {
    // "If AC = AB, then ∠ABC = ∠ACB, but ∠ABC > ∠BCA: so AC ≠ AB."
    const c = step.case;
    const [x, y] = termsOf(c);
    const not = c.kind === "eq" ? "\u00a0≠\u00a0" : c.said === "less" ? " is not less than " : " is not greater than ";
    const w = step.would;
    const wouldAs: [string, string] = w.kind === "eq" || w.said !== "less" ? step.wouldWritten : [step.wouldWritten[1], step.wouldWritten[0]];
    return [
      k.t("If "), ...relation(c, step.written, k, false), k.t(", then "), ...relation(w, wouldAs, k, false), k.t(", but "),
      ...unequal(step.against, k, false), k.t(": so "), ...k.magnitude(x, step.written[0]), { text: not, eq: [x, y] }, ...k.magnitude(y, step.written[1]), k.t("."),
    ];
  },
  conclusion(c, k) {
    switch (c.kind) {
      case "unequal":
        return [k.t("Hence "), ...unequal(c.claim, k, false, c.written), k.t(".")];
      // "Hence C is the only point on this side of AB at these distances from A and B."
      case "onlyOne": {
        const [a, b] = c.base;
        return [k.t("Hence "), k.ref(c.point), k.t(" is the only point on this side of "), k.ref(seg(k, a + b), a + b), k.t(" at these distances from "), k.ref(a), k.t(" and "), k.ref(b), k.t(".")];
      }
      // "Hence AB = AC."
      case "equalSides":
        return [k.t("Hence "), k.ref(c.sides[0], c.written[0]), { text: "\u00a0=\u00a0", eq: c.sides }, k.ref(c.sides[1], c.written[1]), k.t(".")];
      // "Hence CB and BD make one straight line."
      case "straight": {
        const [a, b, d] = c.points;
        return [k.t("Hence "), k.ref(seg(k, a + b), a + b), k.t(" and "), k.ref(seg(k, b + d), b + d), k.t(" make one straight line.")];
      }
      case "equilateral":
        return [k.t("Hence the triangle "), k.ref(c.vertices.join("")), k.t(" is equilateral.")];
      case "placedEqual":
        return [k.t("Hence the segment "), k.ref(c.segment), k.t(", from "), k.ref(c.point), k.t(", is equal to "), k.ref(c.equalTo), k.t(".")];
      case "cutOff":
        return [k.t("Hence "), k.ref(c.segment), k.t(", cut off from "), k.ref(c.from), k.t(", is equal to "), k.ref(c.equalTo), k.t(".")];
      case "bisectedAngle":
        return [k.t("Hence "), k.ref(c.by), k.t(" bisects "), ...modern.angle(c.angle, k), k.t(".")];
      case "bisectedLine":
        return [k.t("Hence "), k.ref(c.at), k.t(" is the midpoint of "), k.ref(c.segment), k.t(".")];
      case "congruent":
        return [
          k.t("Hence "), ...k.list([k.eq({ kind: "eq", left: c.base[0], right: c.base[1] }), ...c.angles.map(([x, y]) => k.eq({ kind: "eq", left: x, right: y }))]),
          k.t(": the triangles are congruent."),
        ];
      case "equalAngles":
        return [
          k.t("Hence "),
          ...k.list([c, ...(c.also ?? [])].map((a) => k.eq({ kind: "eq", left: a.angles[0], right: a.angles[1] }, a.written))),
          k.t("."),
        ];
      case "angleSum":
        return [k.t("Hence "), ...modern.sum(c.angles, k), k.t(" = 180°.")];
      case "perpendicular":
        // "Hence CF is perpendicular to AB at C." / "Hence CH, from C, is perpendicular to AB."
        return footGiven(c, k)
          ? [k.t("Hence "), k.ref(c.line), k.t(" is perpendicular to "), k.ref(c.to), k.t(" at "), k.ref(c.foot), k.t(".")]
          : [k.t("Hence "), k.ref(c.line), k.t(", from "), k.ref(otherEnd(c, k)), k.t(", is perpendicular to "), k.ref(c.to), k.t(".")];
    }
  },
};

export const WORDINGS = { euclid, modern } as const;
export type WordingId = keyof typeof WORDINGS;
