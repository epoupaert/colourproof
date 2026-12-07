// The written proof, generated from the model, in a wording (see wordings.ts).

import { tones, type Tone } from "./figure";
import { isFree, OUTSIDE, partsOf, RIGHT, SUM, type Extension, type Justification, type ProofModel, type Step } from "./model";
import { register } from "./registry";
import { placeOf } from "./book";
import { euclid, isTheorem, type Kit, type Wording } from "./wordings";
import type { Equality } from "./model";

/** A piece of text: plain, or a mention of a figure object (shown in its colour). */
/** `label` is how the object is written here when it differs from its id (BA for the segment AB). */
/** `eq`: an equals sign, and the two things it says are equal. */
/** `points`: the text is made of point names (a triangle, DAF), renamed with them. */
export type Run = { text: string; eq?: [string, string]; points?: boolean } | { ref: string; tone: Tone; label?: string };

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
  /** What the proposition sets out to do, in this wording. */
  statement: string;
  steps: ProseStep[];
  conclusion: Run[];
  /** The mark that closes it: Q.E.F., ∎. */
  close: string;
}

/** The written proof, in a wording (Euclid's, by default). */
export function prose(model: ProofModel, wording: Wording = euclid): Prose {
  return { statement: wording.statement(model), ...write(model, wording), close: wording.close(model) };
}

function write(model: ProofModel, wording: Wording): { steps: ProseStep[]; conclusion: Run[] } {
  let tone = tones(model);
  const byId = new Map(model.objects.map((o) => [o.id, o]));

  const ref = (id: string, label?: string): Run =>
    label && label !== id ? { ref: id, tone: tone.get(id) ?? "ink", label } : { ref: id, tone: tone.get(id) ?? "ink" };
  const t = (text: string): Run => ({ text });
  const list = (items: Run[][]): Run[] =>
    items.flatMap((item, i) => [...(i === 0 ? [] : [t(i === items.length - 1 ? " and " : ", ")]), ...item]);
  const segmentId = (a: string, b: string) =>
    [...byId.values()].find(
      (o) => o.kind === "segment" && ((o.ends[0] === a && o.ends[1] === b) || (o.ends[0] === b && o.ends[1] === a)),
    )?.id ?? a + b;
  /** One side of an equality or inequality, its angles named as written there (`label`: "ACD+BCA"). */
  const side = (kit: Kit, id: string, label?: string): Run[] => {
    const names = label?.split(SUM) ?? [];
    const as = new Map(kit.as);
    // Angles, and lines taken together (BA for the side AB), named as written.
    partsOf(id).forEach((p, j) => names[j] && (names[j].length === 3 ? byId.get(p)?.kind === "angle" : id.includes(SUM)) && as.set(p, names[j]));
    const here: Kit = { ...kit, as };
    // A triangle as a whole: "the triangle ACB", as written.
    if (byId.get(id)?.kind === "triangle") return [{ text: wording.id === "euclid" ? "the triangle " : "triangle " }, ref(id, label?.replace(/^△/, ""))];
    return id.includes(SUM) || id === RIGHT ? wording.sum(partsOf(id), here) : byId.get(id)?.kind === "angle" ? wording.angle(id, here) : [ref(id, label)];
  };
  // How each equality was written where it was established, step by step.
  const writings = model.steps.map((s): { e: Equality; written: [string, string] }[] => {
    if (s.kind === "claim") return [{ e: s.claim, written: s.written }];
    if (s.kind === "given") return (s.conditions ?? []).map((e, i) => ({ e, written: s.written?.[i] ?? [e.left, e.right] }));
    if (s.kind === "suppose" && s.assumes) return s.assumes.map((e, i) => ({ e, written: s.written[i] }));
    if (s.kind === "apply") {
      // What the proposition establishes, in this proof's names, as the author asked for them (AC for CA).
      const n = (id: string) => s.renaming[id] ?? id;
      const w = (id: string) => s.written?.[id] ?? id;
      // Only those it was asked for by name: an id alone says nothing of how the author writes it.
      return register(s.proof).capabilities.facts.flatMap((f) => {
        const e: Equality = { kind: "eq", left: n(f.left), right: n(f.right) };
        return s.written?.[e.left] || s.written?.[e.right] ? [{ e, written: [w(e.left), w(e.right)] as [string, string] }] : [];
      });
    }
    return [];
  });
  /** The step being written: what was shown before it can be quoted as it was written. */
  let writing = model.steps.length;
  const shown = (e: Equality): [string, string] | undefined => {
    for (let i = Math.min(writing, writings.length) - 1; i >= 0; i--) {
      for (const x of writings[i]) {
        if (x.e.left === e.left && x.e.right === e.right) return x.written;
        if (x.e.left === e.right && x.e.right === e.left) return [x.written[1], x.written[0]];
      }
    }
    return undefined;
  };
  // Non-breaking spaces keep an equality on one line.
  // Angles are named as the wording names them ("the angle DAF", "∠DAF").
  const eqIn = (kit: Kit) => (e: Equality, written?: [string, string]): Run[] => [
    ...side(kit, e.left, written?.[0]),
    { text: "\u00a0=\u00a0", eq: [e.left, e.right] },
    ...side(kit, e.right, written?.[1]),
  ];
  const k: Kit = {
    model,
    byId,
    t,
    ref,
    list,
    refs: (ids) => list(ids.map((id) => [ref(id)])),
    distance: (a, b) => ref(segmentId(a, b), a + b),
    eq: (e, written) => eqIn(k)(e, written ?? shown(e)),
    shown,
    magnitude: (id, written) => side(k, id, written),
    endOf: (line) => model.objects.find((e) => e.kind === "end" && e.line === line)!.id,
  };

  /** A kit naming angles as a step writes them (DBA, ABC), not by their ids (∠ABD, ∠CBA). */
  const namedAs = (ids: string[], written: string[]): Kit => {
    const as = new Map<string, string>();
    ids.forEach((id, i) => {
      const names = written[i].split(SUM);
      partsOf(id).forEach((p, j) => names[j]?.length === 3 && byId.get(p)?.kind === "angle" && as.set(p, names[j]));
    });
    const named: Kit = { ...k, as };
    named.eq = (e, written) => eqIn(named)(e, written ?? shown(e));
    named.magnitude = (id) => side(named, id);
    return named;
  };

  const sentence = (step: Step): Run[] => {
    switch (step.kind) {
      case "given":
        return wording.given(step.objects.map((id) => byId.get(id)!), k);
      case "construct": {
        const objs = step.objects.map((id) => byId.get(id)!);
        if (objs.every((o) => o.kind === "segment")) return wording.join(step.objects, k);
        if (objs.every((o) => o.kind === "extension")) return wording.extend(objs as Extension[], k);
        if (objs.length === 1 && objs[0].kind === "circle") return wording.circle(objs[0], k);
        throw new Error("Cannot word this construction");
      }
      case "let": {
        const o = byId.get(step.objects[0])!;
        if (o.kind === "along") return wording.take(o, k);
        if (o.kind === "across") return wording.across(o, k);
        if (o.kind !== "meet") throw new Error(`No sentence for letting a ${o.kind}`);
        return wording.meet(o, k);
      }
      case "claim":
        return wording.claim(step, namedAs([step.claim.left, step.claim.right], step.written));
      case "similarly":
        return wording.similarly(step, k);
      case "compare":
        // Each side named as written: the same angle may be written two ways (ACB, BCA in I.17).
        return wording.compare(step, k);
      case "suppose":
        return wording.suppose(step, k);
      case "refute":
        return wording.refute(step, k);
      case "absurd":
        return wording.absurd(step, k);
      case "apply":
        return wording.reuse(step, k);
      case "superpose":
        return wording.superpose(step, k);
      case "coincide":
        return wording.coincide(step, k);
      case "right":
        return wording.right(step, k);
    }
  };

  /** A reused proposition's own proof, in the same wording, with this proof's names and colours. */
  const reused = (step: Step): Reused | undefined => {
    if (step.kind !== "apply") return undefined;
    const n = (id: string) => step.renaming[id] ?? id;
    const rename = (r: Run): Run => {
      if ("text" in r && r.points) return { ...r, text: r.text.replace(/[A-Z]/g, (p) => step.names[p] ?? p) };
      if ("text" in r) return r.eq ? { ...r, eq: [n(r.eq[0]), n(r.eq[1])] } : r;
      // A point of this proof, named inside the call by a choice made here ("../A").
      if (r.ref.startsWith(OUTSIDE)) return { ref: r.ref.slice(OUTSIDE.length), tone: tone.get(r.ref.slice(OUTSIDE.length)) ?? "ink" };
      const id = n(r.ref);
      // Keep how the reused proof writes it ("α", "BA"), with its names here (C → D, and inside the call D → H).
      const label = r.label ? r.label.replace(/[A-Z]/g, (p) => step.names[p] ?? p) : (step.names[r.ref] ?? id);
      // In the reused proof's own colours (α blue, DA as its radius), as it is drawn when opened.
      return label !== id ? { ref: id, tone: r.tone, label } : { ref: id, tone: r.tone };
    };
    // Written with the choices this proof made for it (I.1's C away from A, not on the left).
    const call = model.objects.find((o) => o.kind === "call" && o.proof === step.proof && step.objects.some((id) => {
      const x = byId.get(id);
      return x?.kind === "result" && x.call === o.id;
    }));
    const choose = call?.kind === "call" ? call.choose : undefined;
    const asCalled = choose
      ? { ...step.proof, objects: step.proof.objects.map((o) => (o.kind === "meet" && choose[o.id] ? { ...o, choose: choose[o.id] } : o)) }
      : step.proof;
    const own = write(asCalled, wording);
    return {
      id: step.proof.id,
      title: step.proof.title,
      statement: wording.statement(step.proof),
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
        // What it rests on is shown on the chip's slip.
        return { label: "Unstated", unstated: true, reason: j.reason };
      case "atRandom":
        return { label: "Any point", unstated: false };
      case "supposed":
        return { label: "Suppose", unstated: false };
      case "similarly":
        return { label: "Similarly", unstated: false };
    }
  };

  const steps = model.steps.map((s, i) => {
    writing = i;
    const written: ProseStep = { runs: sentence(s), chip: chip(s) };
    const r = reused(s);
    return r ? { ...written, reused: r } : written;
  });
  writing = model.steps.length;
  // In the colours of the conclusion, where what it shows equal is one colour.
  tone = tones(model, true);
  return { steps, conclusion: wording.conclusion(model.conclusion, k) };
}

/** Plain text of some runs, e.g. for tests and accessibility. */
export const plain = (runs: Run[]): string =>
  runs.map((r) => ("text" in r ? r.text : (r.label ?? r.ref))).join("").replace(/ /g, " ");

// ---- Page text around the proof ------------------------------------------------

/** "Book I · Proposition 1 · Problem" */
export function eyebrow(model: ProofModel): string {
  const { book, number } = placeOf(model.id);
  return `${book.name} · Proposition ${number} · ${isTheorem(model) ? "Theorem" : "Problem"}`;
}

/** "Drag A or B …", "Drag A, B or C …": the free points, which the reader can move. */
export function dragHint(model: ProofModel): string {
  const free = model.objects.filter(isFree).map((o) => o.id).sort();
  const names = free.length > 1 ? `${free.slice(0, -1).join(", ")} or ${free[free.length - 1]}` : free[0];
  return `Drag ${names} to reshape the figure.`;
}
