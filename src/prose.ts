// The written proof, generated from the model: English templates per step kind.

import { tones, type Tone } from "./figure";
import type { GeoObject, Justification, ProofModel, Step } from "./model";

/** A piece of text: plain, or a mention of a figure object (shown in its colour). */
/** `label` is how the object is written here when it differs from its id (BA for the segment AB). */
export type Run = { text: string } | { ref: string; tone: Tone; label?: string };

export interface ProseStep {
  runs: Run[];
  chip: { label: string; unstated: boolean };
}

export interface Prose {
  steps: ProseStep[];
  conclusion: Run[];
  footnotes: string[];
}

/** Statements of the references used when a claim gives no reason of its own. */
const STATEMENTS: Record<string, string> = {
  "C.N. 1": "Things equal to the same thing are equal to one another",
};

export function prose(model: ProofModel): Prose {
  const tone = tones(model);
  const byId = new Map(model.objects.map((o) => [o.id, o]));
  const footnotes: string[] = [];

  const ref = (id: string, label?: string): Run =>
    label && label !== id ? { ref: id, tone: tone.get(id) ?? "ink", label } : { ref: id, tone: tone.get(id) ?? "ink" };
  const t = (text: string): Run => ({ text });

  /** Turn free text into runs, recognising object names as whole words. */
  const mention = (text: string): Run[] => {
    const ids = [...byId.keys()].sort((a, b) => b.length - a.length).map(escape);
    const re = new RegExp(`(?<![\\p{L}\\d])(${ids.join("|")})(?![\\p{L}\\d])`, "gu");
    const runs: Run[] = [];
    let last = 0;
    for (const m of text.matchAll(re)) {
      if (m.index > last) runs.push(t(text.slice(last, m.index)));
      runs.push(ref(m[1]));
      last = m.index + m[1].length;
    }
    if (last < text.length) runs.push(t(text.slice(last)));
    return runs;
  };

  /** "X", "X and Y", "X, Y and Z" */
  const list = (ids: string[]): Run[] =>
    ids.flatMap((id, i) => [
      ...(i === 0 ? [] : [t(i === ids.length - 1 ? " and " : ", ")]),
      ref(id),
    ]);

  const describe = (o: GeoObject): Run[] => {
    switch (o.kind) {
      case "circle":
        return [
          t("With centre "), ref(o.center), t(" and distance "), ref(segmentId(o.center, o.through), o.center + o.through),
          t(", describe the circle "), ref(o.id), t("."),
        ];
      default:
        throw new Error(`No sentence for constructing a ${o.kind}`);
    }
  };

  // A distance is written by its endpoints in order ("BA"), and linked to the segment if one exists.
  const segmentId = (a: string, b: string) =>
    [...byId.values()].find(
      (o) => o.kind === "segment" && ((o.ends[0] === a && o.ends[1] === b) || (o.ends[0] === b && o.ends[1] === a)),
    )?.id ?? a + b;

  const sentence = (step: Step): Run[] => {
    switch (step.kind) {
      case "given":
        return [t("Let "), ref(step.objects[0]), t(" be the given finite straight line.")];
      case "construct": {
        const objs = step.objects.map((id) => byId.get(id)!);
        if (objs.every((o) => o.kind === "segment")) return [t("Join "), ...list(step.objects), t(".")];
        if (objs.length === 1) return describe(objs[0]);
        throw new Error("Cannot describe this construction");
      }
      case "let": {
        const o = byId.get(step.objects[0])!;
        if (o.kind !== "intersection") throw new Error(`No sentence for letting a ${o.kind}`);
        return [t("Let "), ref(o.id), t(" be a point where "), ...list(o.circles), t(" cut one another.")];
      }
      case "claim": {
        // Non-breaking spaces keep an equality on one line.
        const eq = [ref(step.claim.left), t("\u00a0=\u00a0"), ref(step.claim.right)];
        if (step.because) return [t("Since "), ...mention(step.because), t(", "), ...eq, t(".")];
        const j = step.justification;
        const statement = j.kind === "by" ? STATEMENTS[j.ref] : undefined;
        return statement ? [t(`${statement}, so `), ...eq, t(".")] : [t("Therefore "), ...eq, t(".")];
      }
      case "apply":
        throw new Error("No sentence yet for reusing a proposition"); // I.2, milestone 4
    }
  };

  const chip = (j: Justification): ProseStep["chip"] => {
    switch (j.kind) {
      case "given":
        return { label: "Given", unstated: false };
      case "by":
        return { label: j.ref, unstated: false };
      case "unstated":
        footnotes.push(`Euclid takes this for granted; it rests on ${j.reason}.`);
        return { label: "Unstated" + "*".repeat(footnotes.length), unstated: true };
    }
  };

  const steps = model.steps.map((s) => ({ runs: sentence(s), chip: chip(s.justification) }));
  if (model.conclusion.kind !== "equilateral") throw new Error("No sentence yet for this conclusion"); // I.2, milestone 4
  const [a, b, c] = model.conclusion.vertices;
  const conclusion = [t("Therefore the triangle "), ref(a + b + c), t(" is equilateral.")];

  return { steps, conclusion, footnotes: footnotes.map((f, i) => "*".repeat(i + 1) + " " + f) };
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Plain text of some runs, e.g. for tests and accessibility. */
export const plain = (runs: Run[]): string =>
  runs.map((r) => ("text" in r ? r.text : (r.label ?? r.ref))).join("").replace(/\u00a0/g, " ");

// ---- Page text around the proof ------------------------------------------------

/** "Book I · Proposition 1 · Problem" */
export function eyebrow(model: ProofModel): string {
  const [book, number] = model.id.split(".");
  // Every proposition so far ends in Q.E.F.: a problem (a construction), not a theorem.
  return `Book ${book} · Proposition ${number} · Problem`;
}

/** "Drag A or B", "Drag A, B or C": the free points, which the reader can move. */
export function dragHint(model: ProofModel): string {
  const free = model.objects.filter((o) => o.kind === "point").map((o) => o.id);
  const names = free.length > 1 ? `${free.slice(0, -1).join(", ")} or ${free[free.length - 1]}` : free[0];
  return `Drag ${names} — the construction follows`;
}
