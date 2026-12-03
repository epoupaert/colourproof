// The written proof, generated from the model: English templates per step kind.

import { tones, type Tone } from "./figure";
import type { GeoObject, Justification, ProofModel, Step } from "./model";

/** A piece of text: plain, or a mention of a figure object (shown in its colour). */
/** `label` is how the object is written here when it differs from its id (BA for the segment AB). */
export type Run = { text: string } | { ref: string; tone: Tone; label?: string };

export interface ProseStep {
  runs: Run[];
  /** `link`: the proposition this step reuses, which the chip opens. */
  chip: { label: string; unstated: boolean; link?: string; ref?: string; reason?: string };
  /** For a reused proposition: its own proof, with this proof's names. */
  reused?: Reused;
}

/** A proposition reused by a step, written with the names of the proof that reuses it. */
export interface Reused {
  id: string;
  title: string;
  statement: string;
  steps: ProseStep[];
  conclusion: Run[];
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

/** Footnotes shared by a proof and the propositions it reuses: one per distinct reason. */
class Footnotes {
  private reasons: string[] = [];
  mark(reason: string): string {
    if (!this.reasons.includes(reason)) this.reasons.push(reason);
    return "*".repeat(this.reasons.indexOf(reason) + 1);
  }
  get texts(): string[] {
    return this.reasons.map((r, i) => `${"*".repeat(i + 1)} Euclid takes this for granted; it rests on ${r}.`);
  }
}

export function prose(model: ProofModel): Prose {
  const notes = new Footnotes();
  const { steps, conclusion } = write(model, notes);
  return { steps, conclusion, footnotes: notes.texts };
}

function write(model: ProofModel, notes: Footnotes): { steps: ProseStep[]; conclusion: Run[] } {
  const tone = tones(model);
  const byId = new Map(model.objects.map((o) => [o.id, o]));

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
  const list = (items: Run[][]): Run[] =>
    items.flatMap((item, i) => [...(i === 0 ? [] : [t(i === items.length - 1 ? " and " : ", ")]), ...item]);
  const refs = (ids: string[]) => list(ids.map((id) => [ref(id)]));

  // A distance is written by its endpoints in order ("BA"), and linked to the segment if one exists.
  const segmentId = (a: string, b: string) =>
    [...byId.values()].find(
      (o) => o.kind === "segment" && ((o.ends[0] === a && o.ends[1] === b) || (o.ends[0] === b && o.ends[1] === a)),
    )?.id ?? a + b;
  const distance = (a: string, b: string) => ref(segmentId(a, b), a + b);

  // The given lines are called what the statement calls them ("a given finite straight line").
  const line = model.statement.includes("finite straight line") ? "finite straight line" : "straight line";

  const describe = (o: GeoObject): Run[] => {
    switch (o.kind) {
      case "circle":
        return [
          t("With centre "), ref(o.center), t(" and distance "), distance(o.center, o.through),
          t(", describe the circle "), ref(o.id), t("."),
        ];
      default:
        throw new Error(`No sentence for constructing a ${o.kind}`);
    }
  };

  const sentence = (step: Step): Run[] => {
    switch (step.kind) {
      case "given": {
        // "Let A be the given point, and BC the given straight line."
        const parts = step.objects.map((id, i) => {
          const what = byId.get(id)!.kind === "segment" ? line : "point";
          return [ref(id), t(`${i === 0 ? " be" : ""} the given ${what}`)];
        });
        return [t("Let "), ...parts.flatMap((p, i) => [...(i === 0 ? [] : [t(", and ")]), ...p]), t(".")];
      }
      case "construct": {
        const objs = step.objects.map((id) => byId.get(id)!);
        if (objs.every((o) => o.kind === "segment")) return [t("Join "), ...refs(step.objects), t(".")];
        if (objs.every((o) => o.kind === "extension")) {
          // "Produce DA and DB in straight lines to E and F."
          const ends = objs.map((o) => model.objects.find((e) => e.kind === "end" && e.line === o.id)!.id);
          const produced = objs.map((o) => (o.kind === "extension" ? [distance(o.from, o.through)] : []));
          const lines = objs.length > 1 ? "in straight lines" : "in a straight line";
          return [t("Produce "), ...list(produced), t(` ${lines} to `), ...refs(ends), t(".")];
        }
        if (objs.length === 1) return describe(objs[0]);
        throw new Error("Cannot describe this construction");
      }
      case "let": {
        const o = byId.get(step.objects[0])!;
        if (o.kind === "intersection") {
          return [t("Let "), ref(o.id), t(" be a point where "), ...refs(o.circles), t(" cut one another.")];
        }
        if (o.kind === "circleLine") {
          return [t("Let "), ref(o.id), t(" be the point where "), ref(o.circle), t(" meets "), ref(o.line), t(".")];
        }
        throw new Error(`No sentence for letting a ${o.kind}`);
      }
      case "claim": {
        // Non-breaking spaces keep an equality on one line.
        const eq = [ref(step.claim.left), t(" = "), ref(step.claim.right)];
        if (step.because) return [t("Since "), ...mention(step.because), t(", "), ...eq, t(".")];
        const j = step.justification;
        const statement = j.kind === "by" ? STATEMENTS[j.ref] : undefined;
        return statement ? [t(`${statement}, so `), ...eq, t(".")] : [t("Therefore "), ...eq, t(".")];
      }
      case "apply": {
        const reused = step.proof;
        if (reused.conclusion.kind !== "equilateral") throw new Error(`No sentence for applying ${reused.id}`);
        // "On AB construct the equilateral triangle DAB."
        const base = reused.steps[0].objects[0];
        const triangle = reused.objects.find((o) => o.kind === "triangle")!.id;
        const n = (id: string) => step.renaming[id] ?? id;
        return [t("On "), ref(n(base)), t(" construct the equilateral triangle "), ref(n(triangle)), t(".")];
      }
    }
  };

  /** A reused proposition's own proof, with this proof's names and colours. */
  const reused = (step: Step): Reused | undefined => {
    if (step.kind !== "apply") return undefined;
    const n = (id: string) => step.renaming[id] ?? id;
    const rename = (r: Run): Run => {
      if ("text" in r) return r;
      const id = n(r.ref);
      // Keep how the reused proof writes it ("α", "BA"), with points renamed (C → D).
      const shown = r.label ? r.label.replace(/[A-Z]/g, (p) => n(p)) : id;
      const label = id.includes("/") ? r.ref : shown;
      // In the reused proof's own colours (α blue, DA as its radius), as it is drawn when opened.
      return label !== id ? { ref: id, tone: r.tone, label } : { ref: id, tone: r.tone };
    };
    const own = write(step.proof, notes);
    return {
      id: step.proof.id,
      title: step.proof.title,
      statement: step.proof.statement,
      steps: own.steps.map((s) => ({ ...s, runs: s.runs.map(rename) })),
      conclusion: own.conclusion.map(rename),
    };
  };

  const chip = (step: Step): ProseStep["chip"] => {
    const j: Justification = step.justification;
    switch (j.kind) {
      case "given":
        return { label: "Given", unstated: false };
      case "by":
        return step.kind === "apply"
          ? { label: j.ref, unstated: false, link: j.ref }
          : { label: j.ref, unstated: false, ref: j.ref };
      case "unstated":
        return { label: "Unstated" + notes.mark(j.reason), unstated: true, reason: j.reason };
    }
  };

  const steps = model.steps.map((s) => {
    const written: ProseStep = { runs: sentence(s), chip: chip(s) };
    const r = reused(s);
    return r ? { ...written, reused: r } : written;
  });

  const c = model.conclusion;
  const conclusion =
    c.kind === "equilateral"
      ? [t("Therefore the triangle "), ref(c.vertices.join("")), t(" is equilateral.")]
      : [
          t("Therefore at the given point "), ref(c.point), t(" the straight line "), ref(c.segment),
          t(" is placed equal to "), ref(c.equalTo), t("."),
        ];

  return { steps, conclusion };
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Plain text of some runs, e.g. for tests and accessibility. */
export const plain = (runs: Run[]): string =>
  runs.map((r) => ("text" in r ? r.text : (r.label ?? r.ref))).join("").replace(/ /g, " ");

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
