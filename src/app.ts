import "./style.css";
import { PROOFS } from "../proofs";
import { createFigure, frameFor, HOME, sameCamera, tones, VIEW, type Box, type Camera, type Tone, type View } from "./figure";
import { dist, type Vec } from "./geometry";
import { ANGLE, casesOf, SUPPOSED, type Greater, conclusionSegments, evaluate, holds, within, partsOf, RIGHT, isFree, placeAcross, placeAlong, placePolar, placeRaised, supposedAt, type GeoObject, type ProofModel, type Scene } from "./model";
import { register } from "./registry";
import { optimise } from "./layout";
import { dragHint, eyebrow, prose, type ProseStep, type Reused, type Run } from "./prose";
import { REFERENCES, UNSTATED, type Reference } from "./references";
import { WORDINGS, type WordingId } from "./wordings";
import { renderContents } from "./contents";
import { BOOK_I, nameOf, placeOf } from "./book";
import { markFinished } from "./progress";

/**
 * Which wording the proof is written in: the one in the address (?wording=modern), else the one
 * last chosen, else Euclid's.
 */
const WORDING_KEY = "geo.wording";
const isWording = (w: string | null): w is WordingId => !!w && w in WORDINGS;
const wording = (): WordingId => {
  const asked = new URLSearchParams(location.search).get("wording");
  if (isWording(asked)) return asked;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(WORDING_KEY);
  } catch {
    // Private browsing: Euclid's.
  }
  return isWording(saved) ? saved : "euclid";
};

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node as T;
}

function h<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// ---- How to use the page, said on each proposition -------------------------------------
// One line under the figure says what can be done: drag the points, step with the arrow keys.
// Each sentence goes once the reader has done it, and comes back on the next proposition.

const learned = new Set<string>();
try {
  localStorage.removeItem("geo.learned"); // Kept forever before; now each proposition says it again.
} catch {
  // Private browsing.
}
/** Keys can be pressed only where there is a keyboard, which a fine pointer suggests. */
const hasKeys = window.matchMedia("(hover: hover) and (pointer: fine)");

/** Show the sentences not yet learned; fade out those just learned. */
function renderCaptions() {
  for (const p of document.querySelectorAll<HTMLElement>(".caption")) {
    let any = false;
    for (const s of p.querySelectorAll<HTMLElement>("[data-learn]")) {
      const what = s.dataset.learn!;
      const shown = !learned.has(what) && (what !== "keys" || hasKeys.matches);
      if (shown) {
        s.hidden = false;
        s.classList.remove("is-learned");
        any = true;
      } else if (!s.hidden && !s.classList.contains("is-learned")) {
        s.classList.add("is-learned");
        window.setTimeout(() => {
          s.hidden = true;
          if (![...p.querySelectorAll<HTMLElement>("[data-learn]")].some((x) => !x.hidden)) p.hidden = true;
        }, 600);
        any = true;
      }
    }
    if (any) p.hidden = false;
    else if (![...p.querySelectorAll<HTMLElement>("[data-learn]")].some((x) => !x.hidden)) p.hidden = true;
  }
}

function learn(what: string) {
  if (learned.has(what)) return;
  learned.add(what);
  renderCaptions();
  document.querySelectorAll(`.is-inviting[data-invite="${what}"]`).forEach((n) => n.classList.remove("is-inviting"));
}

/** What a mention does when pointed at: set by each mounted proposition. */
let onMention: (ids: string[] | null) => void = () => {};

/**
 * A name in the text that stands for an object of the figure: pointing at it shows that object.
 * An equals sign stands for both sides: pointing at it shows the pair.
 */
function mentionOf(node: HTMLElement, ids: string[]) {
  if (ids.length === 1) node.dataset.ref = ids[0];
  node.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && onMention(ids));
  node.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && onMention(null));
  // No hover on touch: a tap shows the object for a moment.
  node.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    onMention(ids);
    window.setTimeout(() => onMention(null), 1200);
  });
  return node;
}

/** Signs a screen reader may skip or misread, in words. */
const SPOKEN: Record<string, string> = { "=": "equals", ">": "is greater than", "<": "is less than", "≠": "is not equal to" };

function runsTo(parent: HTMLElement, runs: Run[]) {
  for (const r of runs) {
    if ("text" in r) {
      if (!r.eq) parent.append(r.text);
      else {
        // Pointing at it shows both sides: sums by their angles. The sign is "=", "<", or words ("is greater than").
        const said = r.text.replace(/^\u00a0|\u00a0$/g, "");
        const sign = mentionOf(h("span", "mention mention-eq"), r.eq.flatMap(partsOf).filter((p) => p !== RIGHT));
        // Read as words between the two names around it, which are read already: "AC is greater than AB".
        const spoken = SPOKEN[said];
        if (spoken) {
          const mark = h("span", "", said);
          mark.setAttribute("aria-hidden", "true");
          sign.append(mark, h("span", "sr-only", spoken));
        } else sign.append(said);
        parent.append(r.text.startsWith("\u00a0") ? "\u00a0" : "", sign, r.text.endsWith("\u00a0") ? "\u00a0" : "");
      }
    } else parent.append(mentionOf(h("i", `mention text-${r.tone}`, r.label ?? r.ref), [r.ref]));
  }
}

/** The statement, opening with a large red initial, as Byrne opens each proposition. */
function statementInto(node: HTMLElement, text: string) {
  const initial = h("span", "initial", text[0]);
  initial.setAttribute("aria-hidden", "true");
  const rest = h("span", "", text.slice(1));
  rest.setAttribute("aria-hidden", "true");
  node.replaceChildren(initial, rest);
  // Read as one sentence, not as a letter and a fragment.
  node.setAttribute("aria-label", text);
}

/** What a proof's conclusion claims: its segments, their ends, and the triangle or point it names. */
function claimedBy(model: ProofModel): Set<string> {
  const c = model.conclusion;
  const ids = new Set(conclusionSegments(model));
  for (const o of model.objects) if (o.kind === "segment" && ids.has(o.id)) o.ends.forEach((p) => ids.add(p));
  if (c.kind === "equilateral") {
    const tri = model.objects.find((o) => o.kind === "triangle" && c.vertices.every((v) => o.id.includes(v)));
    if (tri) ids.add(tri.id);
  } else if (c.kind === "placedEqual") ids.add(c.point);
  else if (c.kind === "bisectedAngle") [c.angle, ...c.halves].forEach((id) => ids.add(id));
  else if (c.kind === "bisectedLine") ids.add(c.at);
  else if (c.kind === "congruent") [...c.triangles, ...c.angles.flat()].forEach((id) => ids.add(id));
  else if (c.kind === "equalAngles") [c.angles, ...(c.also ?? []).map((a) => a.angles)].flat().forEach((id) => ids.add(id));
  else if (c.kind === "perpendicular") [c.foot, ...c.angles].forEach((id) => ids.add(id));
  else if (c.kind === "angleSum") [c.standing, ...c.angles].forEach((id) => ids.add(id));
  else if (c.kind === "unequal") [c.claim.greater, c.claim.less].flatMap(partsOf).forEach((id) => id !== RIGHT && ids.add(id));
  else if (c.kind === "onlyOne") {
    // The point, and its lines to the ends of the base.
    ids.add(c.point);
    for (const o of model.objects) if (o.kind === "segment" && o.ends.includes(c.point) && c.base.some((b) => o.ends.includes(b))) ids.add(o.id);
  } else if (c.kind === "equalSides") c.sides.forEach((id) => ids.add(id));
  else if (c.kind === "straight") {
    // The two lines, and the point they meet at.
    const [a, b, d] = c.points;
    for (const o of model.objects) if (o.kind === "segment" && o.ends.includes(b) && (o.ends.includes(a) || o.ends.includes(d))) ids.add(o.id);
    c.points.forEach((p) => ids.add(p));
  }
  return ids;
}

/** What a proof's statement speaks of: its givens (with the ends of given lines) and its claim. */
function statementOf(model: ProofModel): Set<string> {
  const ids = claimedBy(model);
  for (const id of model.steps[0].objects) {
    ids.add(id);
    const o = model.objects.find((x) => x.id === id);
    if (o?.kind === "segment") o.ends.forEach((p) => ids.add(p));
  }
  return ids;
}

/**
 * What a step speaks of, for highlighting: its mentions and objects, and the equalities a claim
 * rests on, even unnamed: for "things equal to the same thing" (C.N. 1), that same thing (AB,
 * when CA = AB and CB = AB give CA = CB).
 */
function spokenOf(model: ProofModel, n: number, runs: Run[]): Set<string> {
  const step = model.steps[n];
  const ids = new Set([...refsOf(runs), ...step.objects]);
  // Sums by their angles (CBA+ABE: CBA and ABE).
  const add = (id: string) => partsOf(id).forEach((p) => p !== RIGHT && ids.add(p));
  if (step.kind === "claim" && step.grounds?.kind === "equalities") {
    for (const f of step.grounds.facts) [f.left, f.right].forEach(add);
  }
  if (step.kind === "claim" && step.grounds?.kind === "added") [step.grounds.base.left, step.grounds.base.right, ...step.grounds.added].forEach(add);
  if (step.kind === "claim" && step.grounds?.kind === "taken") [step.grounds.from.left, step.grounds.from.right].forEach(add);
  if (step.kind === "claim" && step.grounds?.kind === "triangles") {
    const g = step.grounds;
    for (const f of [...g.sides, g.angle, g.base]) if (f) ids.add(f.left).add(f.right);
  }
  return ids;
}

const refsOf = (runs: Run[]) => runs.flatMap((r) => ("ref" in r ? [r.ref] : []));

/** "A", "A or B", "A, B or C" */
const either = (names: string[]) =>
  names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}` : (names[0] ?? "");

interface ListOps {
  go(n: number): void;
  hover(n: number | null): void;
  /** A step reusing a proposition: open it over this proof. */
  open?(n: number): void;
  /** Show or hide what a step's reason says. */
  card(n: number): void;
}

let slipIds = 0;

/**
 * One proof's steps and conclusion: the proposition's own, or a reused one's.
 * Index `steps.length` is the conclusion, the last stop.
 */
function stepList(steps: ProseStep[], conclusionRuns: Run[], close: string, list: HTMLOListElement, ops: ListOps) {
  const items = steps.map((step, n) => {
    const li = h("li", "step");
    const button = h("button", "step-main");
    button.type = "button";
    const text = h("span", "step-text");
    runsTo(text, step.runs);
    button.append(h("span", "num", String(n + 1)), text);
    button.dataset.stop = String(n);
    button.addEventListener("click", () => ops.go(n));
    button.addEventListener("focus", () => ops.hover(n));
    button.addEventListener("blur", () => ops.hover(null));
    li.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && ops.hover(n));
    li.addEventListener("pointerleave", () => ops.hover(null));

    let chip: HTMLElement;
    if (step.chip.link && ops.open) {
      // A reused proposition: the chip opens it here, over this proof.
      chip = h("button", "chip chip-link", step.chip.label);
      (chip as HTMLButtonElement).type = "button";
      chip.setAttribute("aria-label", `Open ${step.chip.label} here`);
      chip.setAttribute("aria-haspopup", "true");
      const arrow = h("span", "chip-arrow", "↗");
      arrow.setAttribute("aria-hidden", "true");
      chip.append(arrow);
      chip.addEventListener("click", () => ops.open!(n));
    } else {
      const ref: Reference | undefined = step.chip.ref
        ? REFERENCES[step.chip.ref]
        : step.chip.reason
          ? UNSTATED[step.chip.reason]
          : undefined;
      if (ref) {
        // A reason: the chip shows what it says, on a slip under the step.
        chip = h("button", step.chip.unstated ? "chip chip-ref is-unstated" : "chip chip-ref", step.chip.label);
        (chip as HTMLButtonElement).type = "button";
        chip.setAttribute("aria-label", `${step.chip.label}: ${ref.name}`);
        chip.addEventListener("click", () => ops.card(n));
        const slip = h("div", "slip");
        slip.id = `slip-${++slipIds}`;
        slip.hidden = true;
        chip.setAttribute("aria-controls", slip.id);
        chip.setAttribute("aria-expanded", "false");
        slip.append(h("p", "slip-name", ref.name), h("p", "slip-text", ref.text));
        if (ref.gloss) slip.append(h("p", "slip-gloss", ref.gloss));
        // A proposition cited for what it states (I.4 in I.10): once built, its proof is one click away.
        const proved = PROOFS.find((p) => p.id === step.chip.ref);
        if (proved) {
          const open = h("a", "slip-open", `Open the proof of ${ref.name}`);
          open.href = `#${proved.id}`;
          slip.append(open);
        }
        li.append(button, chip, slip);
        list.append(li);
        return li;
      }
      chip = h("span", step.chip.unstated ? "chip is-unstated" : "chip", step.chip.label);
    }
    li.append(button, chip);
    list.append(li);
    return li;
  });

  const end = h("div", "proof-end");
  const conclusion = h("button", "conclusion");
  conclusion.type = "button";
  conclusion.dataset.stop = String(steps.length);
  // Its words in one span, as a step's are, so the names in it are read as part of it.
  const said = h("span", "conclusion-text");
  runsTo(said, conclusionRuns);
  conclusion.append(said, " ", h("span", "qef", close));
  conclusion.addEventListener("click", () => ops.go(steps.length));
  conclusion.addEventListener("focus", () => ops.hover(steps.length));
  conclusion.addEventListener("blur", () => ops.hover(null));
  end.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && ops.hover(steps.length));
  end.addEventListener("pointerleave", () => ops.hover(null));
  end.append(conclusion);
  list.after(end);

  return {
    end,
    chipOf: (n: number) => items[n].querySelector<HTMLElement>(".chip-link"),
    render(cur: number, card: number | null = null) {
      items.forEach((li, n) => {
        const slip = li.querySelector<HTMLElement>(".slip");
        if (slip) {
          slip.hidden = n !== card;
          li.querySelector(".chip-ref")!.setAttribute("aria-expanded", String(n === card));
          li.classList.toggle("has-slip", n === card);
        }
        li.classList.toggle("is-active", n === cur);
        li.classList.toggle("is-future", n > cur);
        li.querySelector(".step-main")!.setAttribute("aria-current", n === cur ? "step" : "false");
      });
      end.classList.toggle("is-future", cur < steps.length - 1);
      end.classList.toggle("is-active", cur === steps.length);
      conclusion.setAttribute("aria-current", cur === steps.length ? "step" : "false");
    },
  };
}

// ---- The figure's own controls -----------------------------------------------------

const ICON_PREV = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>`;
const ICON_NEXT = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6" /></svg>`;
const ICON_RESET = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg>`;

interface Controls {
  reset: HTMLButtonElement;
  prev: HTMLButtonElement;
  next: HTMLButtonElement;
  label: HTMLElement;
  remove(): void;
}

/**
 * Laid in a figure's corners: Reset, once a point has moved, and on narrow screens (where the text
 * is below the figure, out of sight) a pair of arrows to step through the proof.
 */
function controlsIn(card: HTMLElement, ops: { reset(): void; step(d: number): void }): Controls {
  const button = (cls: string, html: string, label?: string) => {
    const b = h("button", cls);
    b.type = "button";
    b.innerHTML = html;
    if (label) b.setAttribute("aria-label", label);
    return b;
  };
  const reset = button("fig-ctl fig-reset", `${ICON_RESET}<span>Reset figure</span>`);
  reset.addEventListener("click", ops.reset);
  const prev = button("fig-ctl", ICON_PREV, "Previous step");
  const next = button("fig-ctl", ICON_NEXT, "Next step");
  prev.addEventListener("click", () => ops.step(-1));
  next.addEventListener("click", () => ops.step(1));
  const label = h("span", "fig-steps-label");
  const steps = h("div", "fig-steps");
  steps.append(prev, label, next);
  card.append(reset, steps);
  return { reset, prev, next, label, remove: () => (reset.remove(), steps.remove()) };
}

/** What the page's fixed parts (the statement) act on: the proposition on screen. */
interface Mounted {
  /** The statement is hovered or focused: show what it speaks of. */
  showStatement(on: boolean): void;
  /** Go back to the statement, the first stop. */
  toStatement(): void;
  /** Where the reader is, to keep it when the page is rebuilt (in another wording). */
  keep(): Kept;
  destroy(): void;
}

interface Kept {
  step: number;
  free: Record<string, Vec>;
}

/** Build the page for one proposition, where the reader was if `kept`. */
function mount(model: ProofModel, kept?: Kept): Mounted {
  // A new proposition says again how to use it; switching the wording is the same one.
  if (!kept) learned.clear();
  const written = prose(model, WORDINGS[wording()]);
  const last = model.steps.length - 1;
  /** The stop after the last step: the conclusion, with what it claims standing out. */
  const END = model.steps.length;

  const claimed = claimedBy(model);

  /**
   * The first stop, before step 1: the statement, with its givens drawn. Also a hover value: what
   * the statement speaks of, over whatever is drawn.
   */
  const STATEMENT = -1;
  const statementObjects = statementOf(model);

  /** Objects each step mentions in its sentence: what lights up when the step is in focus. */
  const mentions = written.steps.map((s, n) => spokenOf(model, n, s.runs));

  // ---- Reused propositions, opened over this one ----------------------------------
  // A step that reuses a proposition (I.1 in I.2) can be opened: a sheet is laid over the page,
  // like tracing paper. On it, the reused proof's text, and its construction drawn on this
  // figure's points, step by step, exactly over them; this page stays underneath, seen softly
  // through the sheet. The positions are shared: dragging A on the sheet moves A here.
  // Where the sheet can't be seen through (no blur, or a narrow screen) it covers the page fully.
  // Only one level for now: the reused proof's own references are not opened.

  interface Layer {
    at: number;
    reused: Reused;
    /** Per stop (each step, then the conclusion): what is drawn and what stands out. */
    frames: { visible: Set<string>; lit: Set<string> }[];
    /** What its statement speaks of, on this proof's names. */
    statement: Set<string>;
    /** Its own colours, on this proof's names. */
    tones: Map<string, Tone>;
    /** The free points it is drawn on (which the reader can still drag). */
    drag: string[];
    givens: string[];
  }
  const freeIds = new Set(model.objects.filter(isFree).map((o) => o.id));
  /** Where a dragged point goes: anywhere for a given point; along its line for one taken on a line. */
  const dragged = (id: string, p: { x: number; y: number }) => {
    const o = model.objects.find((x) => x.id === id);
    if (o?.kind === "along") return placeAlong(o, evaluate(model, state.free), p);
    if (o?.kind === "polar") return placePolar(o, evaluate(model, state.free), p);
    if (o?.kind === "raised") return placeRaised(o, evaluate(model, state.free), p);
    if (o?.kind === "across") return placeAcross(o, evaluate(model, state.free), p);
    return p;
  };
  const layers = new Map<number, Layer>();
  model.steps.forEach((s, at) => {
    const reused = written.steps[at].reused;
    if (s.kind !== "apply" || !reused) return;
    const n = (id: string) => s.renaming[id] ?? id;
    const mapped = new Set(s.proof.objects.map((o) => n(o.id)));
    const upTo = (k: number) => new Set(s.proof.objects.filter((o) => o.introducedAt <= k).map((o) => n(o.id)));
    const frames = s.proof.steps.map((_, k) => ({
      visible: upTo(k),
      lit: new Set([...spokenOf(s.proof, k, []), ...refsOf(reused.steps[k].runs)].map(n)),
    }));
    frames.push({ visible: upTo(Infinity), lit: new Set([...claimedBy(s.proof)].map(n)) });
    const drag = [...mapped].filter((id) => freeIds.has(id));
    const own = tones(s.proof);
    const colours = new Map([...own].map(([id, t]) => [n(id), t] as [string, Tone]));
    const statement = new Set([...statementOf(s.proof)].map(n));
    layers.set(at, { at, reused, frames, statement, tones: colours, drag, givens: s.proof.steps[0].objects.map(n) });
  });

  // ---- Shared state ----------------------------------------------------------
  // The figure and the text never talk to each other: both are drawn from this.

  // Trying the layout optimiser (?auto): the figure starts, and resets, where it places the points.
  const home: Record<string, Vec> = new URLSearchParams(location.search).has("auto") ? optimise(model).free : {};
  // At the conclusion, what it shows equal is one colour (I.6's AB and AC).
  const concludedTones = tones(model, true);
  const state = {
    free: (kept?.free ?? home) as Record<string, Vec>,
    /** The current stop: the statement at the start, then each step, then the conclusion. */
    step: kept?.step ?? STATEMENT,
    /** A step being hovered or focused in the text, which previews it. */
    hover: null as number | null,
    /** A reused proposition opened over this proof: at which step, and where the reader is in it. */
    layer: null as { at: number; step: number; hover: number | null; card: number | null } | null,
    /** A step whose reason is shown (its slip is open). */
    card: null as number | null,
    /** Objects pointed at: one by its name in the text or in the figure itself, two by an equals sign. */
    pointed: null as { ids: string[]; from: "text" | "figure" } | null,
  };

  const set = (patch: Partial<typeof state>) => {
    Object.assign(state, patch);
    update();
  };

  /** What the reader steps through: this proof, or the one opened over it. */
  const track = () =>
    state.layer
      ? { step: state.layer.step, end: layers.get(state.layer.at)!.frames.length - 1 }
      : { step: state.step, end: END };
  const moveTo = (n: number) => {
    const v = Math.min(Math.max(n, STATEMENT), track().end);
    // Moving on puts the reason's slip away.
    if (state.layer) set({ layer: { ...state.layer, step: v, card: null } });
    else set({ step: v, card: null });
  };
  /** Show what a step's reason says, on that step; again to put it away. */
  const toggleCard = (n: number) => {
    if (state.layer) {
      const card = state.layer.card === n ? null : n;
      set({ layer: { ...state.layer, step: n, card } });
    } else {
      set({ step: n, card: state.card === n ? null : n });
    }
  };
  const goTo = moveTo;
  /**
   * One stop on or back, from the keyboard or the figure's arrows; the stop is brought into view.
   * If the keyboard focus was on a stop, it follows, so the highlight and the focus stay together.
   */
  const stepBy = (d: number) => {
    const text = state.layer ? sheets.get(state.layer.at)!.proofHost : aside;
    const stops = ".statement, .step-main, .conclusion";
    const was = document.activeElement;
    const hadFocus = was instanceof HTMLElement && text.contains(was) && was.matches(stops);
    // From the stop that has the focus, if one has it; otherwise from the current one.
    const from = hadFocus ? Number(was.dataset.stop ?? STATEMENT) : track().step;
    moveTo(from + d);
    const now = text.querySelector<HTMLElement>(
      ".statement.is-active, .step.is-active .step-main, .proof-end.is-active .conclusion",
    );
    if (!now) return;
    if (hadFocus) now.focus({ preventScroll: true });
    now.scrollIntoView({ block: "nearest", behavior: reduceMotion.matches ? "auto" : "smooth" });
  };

  // Opening and closing. Opening adds a history entry, so the browser's Back closes the sheet.
  const openLayer = (at: number) => {
    history.pushState({ sheet: at }, "");
    // Like a proposition on its own page, it starts from its statement.
    set({ layer: { at, step: STATEMENT, hover: null, card: null }, hover: null, pointed: null, card: null });
    sheets.get(at)?.focusStart();
  };
  const finishClose = () => {
    if (!state.layer) return;
    const at = state.layer.at;
    set({ layer: null, pointed: null });
    root.chipOf(at)?.focus({ preventScroll: true });
  };
  const closeLayer = () => {
    if (!state.layer) return;
    if ((history.state as { sheet?: number } | null)?.sheet !== undefined) history.back();
    else finishClose();
  };
  const onPop = () => {
    if (state.layer && (history.state as { sheet?: number } | null)?.sheet === undefined) finishClose();
  };
  window.addEventListener("popstate", onPop);
  // Escape puts away what is on top: a reason's slip, then a sheet. The arrow keys step through
  // the proof on top.
  const onKey = (e: KeyboardEvent) => {
    // The contents is open over the page: its keys are its own.
    if (contents.open) return;
    if (e.key === "Escape") {
      if (state.layer?.card != null) set({ layer: { ...state.layer, card: null } });
      else if (!state.layer && state.card !== null) set({ card: null });
      else if (state.layer) closeLayer();
      return;
    }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if ((e.target as HTMLElement).closest?.("input, textarea, select, [contenteditable]")) return;
    e.preventDefault();
    learn("keys");
    stepBy(e.key === "ArrowRight" ? 1 : -1);
  };
  document.addEventListener("keydown", onKey);

  // ---- Header ----------------------------------------------------------------

  const { book, number } = placeOf(model.id);
  document.title = `${nameOf(model.id)} — Colourproof`;
  // "Elements / Book I / Proposition 5"; "My own / Proposition 1".
  el("crumb-work").hidden = el("crumb-work-sep").hidden = !book.within;
  if (book.within) el("crumb-work").textContent = book.within;
  el("crumb-book").textContent = book.name;
  el("crumb-current").textContent = `Proposition ${number}`;
  el("hint").textContent = dragHint(model);
  el("proof-eyebrow").textContent = eyebrow(model);
  statementInto(el("proof-title"), written.statement);

  // ---- Written proof -----------------------------------------------------------

  const layout = document.querySelector<HTMLElement>(".layout")!;
  const figureCol = document.querySelector<HTMLElement>(".layout > .figure-col")!;
  const aside = document.querySelector<HTMLElement>(".layout > .proof-col")!;
  const root = stepList(written.steps, written.conclusion, written.close, el("steps"), {
    go: goTo,
    hover: (n) => set({ hover: n }),
    open: openLayer,
    card: toggleCard,
  });

  // ---- What comes next ---------------------------------------------------------
  // Under the proof, like the foot of a page in a book: the next proposition, always there. It is
  // not part of the proof, so it is never dimmed as a step to come.
  const next = nextOf(model);
  if (next) root.end.after(next);

  // ---- Framing: after a drag, never during one ----------------------------------------
  // While a point moves, the frame stays put (what is under the finger stays under it). Once the
  // drag is over and has settled, the view moves once, smoothly, if the construction no longer
  // fits (or fits the author's framing again). The page and its sheets share one camera, so a
  // sheet's drawing stays exactly over the page's points.

  let camera: Camera = HOME;
  let fitTimer: number | undefined;
  let tween = 0;
  const FIT_DELAY = 700;
  const FIT_TIME = 420;
  const applyCamera = (c: Camera) => {
    camera = c;
    figure.setCamera(c);
    for (const S of sheets.values()) S.figure.setCamera(c);
  };
  const cancelFit = () => {
    window.clearTimeout(fitTimer);
    cancelAnimationFrame(tween);
  };
  const moveCamera = (target: Camera) => {
    cancelFit();
    if (sameCamera(camera, target)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return applyCamera(target);
    const from = camera;
    const start = performance.now();
    const ease = (t: number) => 1 - Math.pow(1 - t, 3);
    const step = (now: number) => {
      const t = Math.min((now - start) / FIT_TIME, 1);
      const k = ease(t);
      // Scale is eased in its logarithm, so zooming feels even.
      const s = Math.exp(Math.log(from.s) + (Math.log(target.s) - Math.log(from.s)) * k);
      // Keep the view's centre moving straight: interpolate the centre, not the origin.
      const centre = (c: Camera) => ({ x: c.ox + VIEW.width / 2 / c.s, y: c.oy + VIEW.height / 2 / c.s });
      const a = centre(from);
      const b = centre(target);
      const cx = a.x + (b.x - a.x) * k;
      const cy = a.y + (b.y - a.y) * k;
      applyCamera({ ox: cx - VIEW.width / 2 / s, oy: cy - VIEW.height / 2 / s, s });
      if (t < 1) tween = requestAnimationFrame(step);
    };
    tween = requestAnimationFrame(step);
  };
  const fitNow = () => {
    const boxes = [figure.bounds(), ...(state.layer ? [sheets.get(state.layer.at)!.figure.bounds()] : [])].filter(
      (b): b is Box => b !== null,
    );
    if (!boxes.length) return;
    const box = boxes.reduce((u, b) => ({
      x0: Math.min(u.x0, b.x0), y0: Math.min(u.y0, b.y0), x1: Math.max(u.x1, b.x1), y1: Math.max(u.y1, b.y1),
    }));
    moveCamera(frameFor(box, camera));
  };
  const onDragState = (dragging: boolean) => {
    cancelFit();
    if (!dragging) fitTimer = window.setTimeout(fitNow, FIT_DELAY);
  };
  /** Back to where the proof places its points, and to the author's framing. */
  const reset = () => {
    set({ free: home });
    moveCamera(HOME);
  };

  // ---- Controls in the figure: this page's, and one set on each sheet ------------------

  const baseControls = controlsIn(figureCol.querySelector<HTMLElement>(".figure-card")!, { reset, step: stepBy });
  /** Where the reader is, for screen readers. */
  const status = h("p", "sr-only");
  status.setAttribute("aria-live", "polite");
  document.body.append(status);

  // ---- Sheets: one per reused proposition ------------------------------------------

  interface Sheet {
    sheet: HTMLElement;
    figureHost: HTMLElement;
    proofHost: HTMLElement;
    figure: ReturnType<typeof createFigure>;
    notice: HTMLElement;
    title: HTMLElement;
    controls: Controls;
    render(cur: number, card: number | null): void;
    focusStart(): void;
  }
  const sheets = new Map<number, Sheet>();
  for (const L of layers.values()) {
    const { reused: r, at } = L;
    const sheet = h("section", "sheet");
    sheet.hidden = true;
    sheet.setAttribute("aria-label", `${r.id}, opened from step ${at + 1} of ${model.id}`);

    // Figure side: a card laid exactly over this page's figure, with its own controls.
    const figureHost = h("div", "sheet-figure");
    const card = h("div", "figure-card is-sheet");
    const figureEl = h("div", "figure");
    const notice = h("p", "notice");
    notice.setAttribute("role", "status");
    notice.hidden = true;
    card.append(figureEl, notice);
    // What is new here: the page underneath moves too.
    const caption = h("p", "caption");
    const said = h("span", "", `Drag ${either(L.drag)} to reshape both figures.`);
    said.dataset.learn = "sheet-drag";
    caption.append(said);
    figureHost.append(card, caption);
    const controls = controlsIn(card, { reset, step: stepBy });

    // Text side: where it comes from, and the reused proof.
    const proofHost = h("div", "sheet-proof");
    const crumbs = h("nav", "layer-crumbs");
    crumbs.setAttribute("aria-label", "Where you are");
    const back = h("button", "crumb-back", `Back to ${model.id}, step ${at + 1}`);
    back.type = "button";
    back.addEventListener("click", closeLayer);
    const close = h("button", "layer-close", "×");
    close.type = "button";
    close.setAttribute("aria-label", `Close ${r.id} and return to ${model.id}`);
    close.addEventListener("click", closeLayer);
    crumbs.append(back, close);
    const eyebrowEl = h("span", "eyebrow", `${r.id}, used in step ${at + 1} of ${model.id}`);
    // As on its own page: the statement is the first stop, and hovering it shows what it speaks of.
    const heading = h("h2", "proof-title");
    const title = h("button", "statement");
    (title as HTMLButtonElement).type = "button";
    statementInto(title, r.statement);
    heading.append(title);
    title.addEventListener("click", () => goTo(STATEMENT));
    const onStatement = (on: boolean) => state.layer && set({ layer: { ...state.layer, hover: on ? STATEMENT : null } });
    title.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && onStatement(true));
    title.addEventListener("pointerleave", () => onStatement(false));
    title.addEventListener("focus", () => onStatement(true));
    title.addEventListener("blur", () => onStatement(false));
    const list = h("ol", "steps");
    proofHost.append(crumbs, eyebrowEl, heading, list);
    const sub = stepList(r.steps, r.conclusion, written.close, list, {
      go: goTo,
      hover: (n) => state.layer && set({ layer: { ...state.layer, hover: n } }),
      card: toggleCard,
    });
    const own = h("a", "layer-own", `Open ${r.id} on its own`);
    own.href = `#${r.id}`;
    sub.end.append(own);

    sheet.append(figureHost, proofHost);
    layout.append(sheet);
    const figure = createFigure(
      figureEl,
      model,
      (id, p) => set({ free: { ...state.free, [id]: dragged(id, p) } }),
      (id) => set({ pointed: id ? { ids: [id], from: "figure" } : null }),
      (dragging) => {
        onDragState(dragging);
        if (!dragging) learn("sheet-drag");
      },
    );
    sheets.set(at, {
      sheet, figureHost, proofHost, figure, notice, title, controls,
      render: sub.render,
      focusStart: () => back.focus({ preventScroll: true }),
    });
  }

  /** Lay a sheet's parts exactly over this page's figure and proof, and size the sheet to hold them. */
  const placeSheet = (S: Sheet) => {
    // Offsets, not screen positions: they ignore the sheet's slide while it comes in.
    const at = (node: HTMLElement) => ({
      left: `${node.offsetLeft - S.sheet.offsetLeft - S.sheet.clientLeft}px`,
      top: `${node.offsetTop - S.sheet.offsetTop - S.sheet.clientTop}px`,
      width: `${node.getBoundingClientRect().width}px`,
    });
    Object.assign(S.figureHost.style, at(figureCol));
    Object.assign(S.proofHost.style, at(aside));
    const bottom = Math.max(
      S.figureHost.offsetTop + S.figureHost.offsetHeight,
      S.proofHost.offsetTop + S.proofHost.offsetHeight,
    );
    S.sheet.style.minHeight = `${bottom + 36}px`;
    layout.style.minHeight = `${S.sheet.offsetTop + bottom + 36}px`;
  };
  const seeThrough = () =>
    CSS.supports("backdrop-filter", "blur(2px)") && window.matchMedia("(min-width: 900px)").matches;
  const reflow = () => {
    for (const S of sheets.values()) if (!S.sheet.hidden) {
      S.sheet.classList.toggle("is-opaque", !seeThrough());
      placeSheet(S);
    }
  };
  const resizes = new ResizeObserver(reflow);
  resizes.observe(layout);
  window.addEventListener("resize", reflow);

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const renderProof = () => {
    root.render(state.step, state.card);
    el("proof-title").classList.toggle("is-active", state.step === STATEMENT);
    el("proof-title").setAttribute("aria-current", state.step === STATEMENT ? "step" : "false");
    const open = state.layer !== null;
    document.body.classList.toggle("has-sheet", open);
    // The page underneath can't be reached while a sheet lies on it.
    figureCol.inert = open;
    aside.inert = open;
    for (const [at, S] of sheets) {
      const shown = state.layer?.at === at;
      if (shown) {
        S.render(state.layer!.step, state.layer!.card);
        S.title.classList.toggle("is-active", state.layer!.step === STATEMENT);
        S.title.setAttribute("aria-current", state.layer!.step === STATEMENT ? "step" : "false");
        if (S.sheet.hidden) {
          S.sheet.hidden = false;
          S.sheet.classList.remove("is-leaving");
          S.sheet.classList.add("is-entering");
          S.sheet.addEventListener("animationend", () => S.sheet.classList.remove("is-entering"), { once: true });
        }
        S.sheet.classList.toggle("is-opaque", !seeThrough());
        placeSheet(S);
      } else if (!S.sheet.hidden && !S.sheet.classList.contains("is-leaving")) {
        // Slide it off, then put it away.
        const done = () => {
          S.sheet.hidden = true;
          S.sheet.classList.remove("is-leaving");
          if (!state.layer) layout.style.minHeight = "";
        };
        if (reduceMotion.matches) done();
        else {
          S.sheet.classList.add("is-leaving");
          S.sheet.addEventListener("animationend", done, { once: true });
        }
      }
    }
  };

  /** "Statement", "Step 3 of 12", "Conclusion": the stop, as the arrows and screen readers name it. */
  const stopName = (step: number, end: number) =>
    step === STATEMENT ? "Statement" : step === end ? "Conclusion" : `Step ${step + 1} of ${end}`;
  const renderControls = () => {
    const moved = state.free !== home;
    const into = (c: Controls, step: number, end: number) => {
      c.reset.hidden = !moved;
      c.prev.disabled = step === STATEMENT;
      c.next.disabled = step === end;
      c.label.textContent = stopName(step, end);
    };
    into(baseControls, state.step, END);
    if (state.layer) {
      const L = layers.get(state.layer.at)!;
      const end = L.frames.length - 1;
      into(sheets.get(state.layer.at)!.controls, state.layer.step, end);
      status.textContent = `${stopName(state.layer.step, end)} of ${L.reused.id}`;
    } else status.textContent = stopName(state.step, END);
  };

  // ---- When the figure can't be built --------------------------------------------
  // The ends of a line drawn between two free points (AB in I.1 and I.2, BC in I.2) must stay
  // apart: on top of each other, there is no line left to build on. Other free points may meet
  // (A on C changes nothing in I.2).

  const pairs = model.objects.flatMap((o) =>
    o.kind === "segment" && !o.overlay && o.ends.every((p) => freeIds.has(p)) ? [o] : [],
  );
  // Nor can it be built when a hypothesis no longer holds: its own (I.3: AB the greater), or one of a
  // proposition it calls (I.9 needs AD shorter than AC for I.3), named as the reader sees them.
  const hypotheses = [
    ...(model.steps[0].kind === "given" ? (model.steps[0].hypotheses ?? []) : []).map((h) => ({ h, by: null as string | null, at: 0, label: (id: string) => id })),
    ...model.steps.flatMap((s, at) => {
      if (s.kind !== "apply") return [];
      // Names inside the call's own calls ("I.9/AD" in I.10) are inside this call too.
      const call = model.objects.find((o) => o.kind === "call" && o.introducedAt === at)?.id;
      const n = (id: string) => s.renaming[id] ?? (call ? `${call}/${id}` : id);
      // Named as the reader sees them, or by their own letters when deeper inside.
      const name = (theirs: string) => s.names[theirs] ?? theirs.split("/").at(-1)!;
      return register(s.proof).capabilities.requires.map((r) => ({
        h: { kind: "greater" as const, greater: n(r.greater), less: n(r.less) },
        by: s.proof.id,
        at,
        label: (id: string) => (id === n(r.greater) ? name(r.greater) : name(r.less)),
      }));
    }),
  ];
  // Nor, inside a case, when its figure no longer shows what the case rests on: what it supposes
  // (I.6: AB the greater), and the whole and part its absurdity compares (I.14: ABD and ABE).
  const supposed = casesOf(model).flatMap(({ from, to }) => {
    const s = model.steps[from];
    const end = model.steps[to];
    const said = (written: [string, string] | undefined, h: Greater) => (id: string) => (written ? (id === h.greater ? written[0] : written[1]) : id);
    const own = s.kind === "suppose" ? s.cases.flatMap((c, i) => (c.kind === "greater" ? [{ h: c as Greater, at: from, label: said(c.said === "less" ? [s.written[i][1], s.written[i][0]] : s.written[i], c) }] : [])) : [];
    const rests = end?.kind === "absurd" ? [{ h: { kind: "greater" as const, greater: end.whole, less: end.part }, at: to, label: said(end.written, { kind: "greater", greater: end.whole, less: end.part }) }] : [];
    return [...own, ...rests];
  });
  // And every whole and part inside a case, which must stay so as the reader moves its point (I.7's
  // DCB inside ACD, while D is outside the triangle ACB; I.14's ABE inside ABD).
  const parts = casesOf(model).flatMap(({ from, to }) =>
    model.steps.slice(from, to + 1).flatMap((s, i) => {
      if (s.kind === "compare" && s.grounds.kind === "part") return [{ whole: s.grounds.whole, part: s.grounds.part, at: from + i }];
      if (s.kind === "absurd" && !s.both) return [{ whole: s.whole, part: s.part, at: from + i }];
      return [];
    }),
  );
  const notice = el("notice");
  /** Why the figure cannot be built as dragged, if it cannot, and how far it can still be drawn. */
  const blocked = (scene: Scene): { why: string; reach: number } | null => {
    const seg = pairs.find((seg) => {
      const [pa, pb] = seg.ends.map((p) => scene.get(p));
      return pa?.kind === "point" && pb?.kind === "point" && dist(pa.p, pb.p) < 10;
    });
    if (seg) return { why: `${seg.ends[0]} sits on ${seg.ends[1]}, so there is no line ${seg.id} to build on. Drag them apart.`, reach: 0 };
    // What a proposition needs inside a case supposed (I.6's I.3: AB the greater) holds on the figure as supposed.
    const at = (step: number) => {
      const supposing = supposedAt(model, step);
      return supposing ? evaluate(model, state.free, undefined, supposing) : scene;
    };
    const broken = hypotheses.find(({ h, at: step }) => !holds(h, at(step)));
    if (!broken) return null;
    const [g, l] = [broken.label(broken.h.greater), broken.label(broken.h.less)];
    const who = broken.by ? `${broken.by}, used here,` : "the proof";
    // Drawn up to the step before the proposition that needs it, so both lines are there to see.
    const more = broken.h.less.startsWith(ANGLE) ? "wider" : "longer";
    return { why: `${l} is now ${more} than ${g}, but ${who} needs ${g} to be the greater. Drag them back.`, reach: Math.max(broken.at - 1, 0) };
  };

  /**
   * Why the case drawn at this stop no longer shows what the proof needs of it, if so: what it
   * supposes (I.6: AB the greater), or a part no longer inside its whole (I.7's DCB in ACD). The
   * figure stays as the reader has it, so a point the case supposes can be dragged back.
   */
  const caseBroken = (reach: number, scene: Scene): string | null => {
    const now = casesOf(model).find((c) => c.from <= reach && reach <= c.to);
    if (!now) return null;
    const inCase = ({ at }: { at: number }) => now.from <= at && at <= now.to;
    const outside = parts.filter(inCase).find(({ whole, part }) => !within(whole, part, scene));
    if (outside) {
      const name = (id: string) => (model.objects.find((o) => o.id === id)?.kind === "angle" ? "∠" + id.replace(ANGLE, "") : id);
      return `In the case supposed, ${name(outside.part)} is no longer part of ${name(outside.whole)}, as the proof needs. Drag back.`;
    }
    const unsupposed = supposed.filter(inCase).find(({ h }) => !holds(h, scene));
    if (!unsupposed) return null;
    const kind = (id: string) => model.objects.find((o) => o.id === id)?.kind;
    // Named as the text names them: ∠CDB, triangle DBC, AB.
    const named = (id: string) => (kind(id) === "angle" ? "∠" : kind(id) === "triangle" ? "triangle " : "") + unsupposed.label(id);
    const [g, l] = [named(unsupposed.h.greater), named(unsupposed.h.less)];
    const more = kind(unsupposed.h.less) === "angle" ? "wider" : kind(unsupposed.h.less) === "triangle" ? "larger" : "longer";
    return `In the case supposed, ${l} is now ${more} than ${g}, but the proof needs ${g} to be the greater. Drag back.`;
  };

  // ---- Wiring --------------------------------------------------------------------

  const figure = createFigure(
    el("figure"),
    model,
    // A point the case drawn supposes (I.7's D) is put where the reader puts it, in the case only.
    (id, p) =>
      set({ free: drawnCase?.some((o) => o.id === id) ? { ...state.free, [SUPPOSED + id]: p } : { ...state.free, [id]: dragged(id, p) } }),
    (id) => set({ pointed: id ? { ids: [id], from: "figure" } : null }),
    (dragging) => {
      onDragState(dragging);
      if (!dragging) learn("drag");
    },
  );
  // Until the reader has dragged a point, the points that can be dragged invite it, once.
  el("figure").dataset.invite = "drag";
  el("figure").classList.toggle("is-inviting", !learned.has("drag"));
  renderCaptions();
  onMention = (ids) => set({ pointed: ids ? { ids, from: "text" } : null });
  const mentionNodes = () => document.querySelectorAll<HTMLElement>(".layout .mention");

  // A case the figure cannot have (I.14): while the reader is inside it, the points it frees are
  // drawn where it supposes them, and glide there and back as the reader enters and leaves it.
  const freed = [...new Set(casesOf(model).flatMap((c) => c.relaxes.map((o) => o.id)))];
  let drawnCase: GeoObject[] | undefined;
  let drawnScene: Scene | null = null;
  let gliding = 0;
  const glide = (from: Scene, to: Scene, view: View) => {
    cancelAnimationFrame(gliding);
    const at = (s: Scene, id: string) => {
      const p = s.get(id);
      return p?.kind === "point" ? p.p : null;
    };
    const ids = freed.filter((id) => at(from, id) && at(to, id));
    const start = performance.now();
    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / 450);
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      const placed = ids.map((id): GeoObject => {
        const [a, b] = [at(from, id)!, at(to, id)!];
        const o = model.objects.find((x) => x.id === id)!;
        return { kind: "point", id, introducedAt: o.introducedAt, initial: { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e } };
      });
      figure.render(t < 1 ? evaluate(model, state.free, undefined, placed) : to, view);
      if (t < 1) gliding = requestAnimationFrame(frame);
    };
    gliding = requestAnimationFrame(frame);
  };

  function update() {
    // Reaching the conclusion of this proposition (not of one opened over it) finishes it.
    if (state.step === END) markFinished(model.id);
    let scene = evaluate(model, state.free);
    const focus = state.hover ?? state.step;
    const stuck = blocked(scene);
    // Hovering a later step previews it. On the statement, and when the figure can't be built, only
    // what is given is drawn.
    // The conclusion is past the last step: past any case supposed there too (I.14), so drawn as it truly is.
    const concluded = focus === END && !stuck;
    const reach = concluded ? last + 1 : Math.min(Math.max(state.step, state.hover ?? -1, 0), last, stuck ? stuck.reach : Infinity);
    const supposing = supposedAt(model, reach);
    if (supposing) scene = evaluate(model, state.free, undefined, supposing);
    const pointed = state.pointed;
    const fromText = pointed?.from === "text";
    const plusPointed = (ids: Iterable<string>) => new Set([...ids, ...(pointed?.ids ?? [])]);

    // This page: always drawn as the reader left it (under a sheet, it is seen through it).
    const atEnd = concluded || focus === END;
    const atStatement = focus === STATEMENT;
    const view: View = {
      reach,
      // A name pointed at in the text: that object alone (an equals sign: the pair). At the conclusion, only what it claims
      // stands out; on the statement, also what is given.
      highlight: fromText && !state.layer
        ? new Set(pointed!.ids)
        : atStatement
          ? statementObjects
          : atEnd
            ? claimed
            : plusPointed([...mentions[focus], ...model.steps[focus].objects]),
      dim: !state.layer && (state.hover !== null || atEnd || fromText || state.card !== null),
      ...(concluded ? { tones: concludedTones } : {}),
      // The points the case drawn supposes, which the reader may move while it is drawn.
      movable: new Set((supposing ?? []).map((o) => o.id)),
      // Angles marked only where the stop names them, or the reader points at them.
      named: new Set([
        ...(atStatement ? statementObjects : atEnd ? claimed : [...mentions[focus], ...model.steps[focus].objects]),
        ...(pointed?.ids ?? []),
      ]),
      // A step that reuses a proposition, in focus: its construction lines, faintly.
    };
    const entering = supposing !== drawnCase && drawnScene && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (entering) glide(drawnScene!, scene, view);
    else {
      cancelAnimationFrame(gliding);
      figure.render(scene, view);
    }
    drawnCase = supposing;
    drawnScene = scene;

    // The sheet: the reused proposition's construction, on the same points, in its own colours.
    if (state.layer) {
      const L = layers.get(state.layer.at)!;
      const S = sheets.get(state.layer.at)!;
      const { step, hover } = state.layer;
      const k = hover ?? step;
      const lit = k === STATEMENT ? L.statement : L.frames[k].lit;
      S.figure.render(scene, {
        reach: last,
        only: stuck ? new Set() : L.frames[Math.max(step, hover ?? -1, 0)].visible,
        highlight: fromText ? new Set(pointed!.ids) : k === STATEMENT ? lit : plusPointed(lit),
        dim: hover !== null || k === L.frames.length - 1 || fromText || state.layer.card !== null,
        tones: L.tones,
      });
      S.notice.hidden = !stuck;
      if (stuck) S.notice.textContent = stuck.why;
    }
    const why = stuck?.why ?? (supposing ? caseBroken(reach, scene) : null);
    notice.hidden = !why;
    if (why) notice.textContent = why;
    // What is pointed at: every place the text names it.
    for (const node of mentionNodes()) node.classList.toggle("is-pointed", !!pointed?.ids.includes(node.dataset.ref ?? ""));
    renderProof();
    renderControls();
  }

  update();

  return {
    showStatement: (on) => !state.layer && set({ hover: on ? STATEMENT : null }),
    toStatement: () => !state.layer && goTo(STATEMENT),
    keep: () => ({ step: state.step, free: state.free }),
    destroy() {
      cancelFit();
      baseControls.remove();
      status.remove();
      onMention = () => {};
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("resize", reflow);
      resizes.disconnect();
      for (const S of sheets.values()) S.sheet.remove();
      figureCol.inert = false;
      aside.inert = false;
      layout.style.minHeight = "";
      document.body.classList.remove("has-sheet");
      for (const id of ["figure", "steps"]) el(id).replaceChildren();
      el("notice").hidden = true;
      root.end.remove();
      next?.remove();
    },
  };
}

// ---- Switching between propositions -------------------------------------------------
// The URL hash (#I.1, #I.2) says which proposition is on screen.

/** The way on from a proposition's conclusion: the next one, or word that it is still to come. */
function nextOf(model: ProofModel): HTMLElement | null {
  const { book: shelf, number } = placeOf(model.id);
  const n = number + 1;
  // In a book of one's own, the next one if there is one; nothing is announced to come.
  if (shelf.id !== BOOK_I.id) {
    const next = PROOFS.find((p) => p.id === `${shelf.id}.${n}`);
    if (!next) return null;
    const a = h("a", "next");
    a.href = `#${next.id}`;
    a.append(h("span", "next-label", "Next"), h("span", "next-title", `Proposition ${n}: ${next.title}`));
    return a;
  }
  if (n > BOOK_I.count) return null;
  const built = PROOFS.find((p) => p.id === `I.${n}`);
  if (built) {
    const a = h("a", "next");
    a.href = `#${built.id}`;
    a.append(h("span", "next-label", "Next"), h("span", "next-title", `Proposition ${n}: ${built.title}`));
    return a;
  }
  const p = h("p", "next is-to-come");
  const title = BOOK_I.toCome[n as keyof typeof BOOK_I.toCome];
  const book = h("button", "next-book", "See all of Book I");
  book.type = "button";
  book.addEventListener("click", () => el("open-contents").click());
  p.append(
    h("span", "next-label", "Next"),
    h("span", "next-title", `Proposition ${n}: ${title}, still to come.`),
    book,
  );
  return p;
}

const byHash = () => PROOFS.find((p) => `#${p.id}` === location.hash) ?? PROOFS[0];

let current: Mounted | null = null;

function show(kept?: Kept) {
  current?.destroy();
  current = mount(byHash(), kept);
}

// The contents: Book I, opened from the header. Drawn afresh each time, with the progress as it is.
const contents = el<HTMLDialogElement>("contents");
const openContents = el("open-contents");
openContents.addEventListener("click", () => {
  renderContents(contents, PROOFS, byHash().id);
  contents.showModal();
  openContents.setAttribute("aria-expanded", "true");
  // Start where the reader is: on the proposition on the page.
  (contents.querySelector<HTMLElement>(".tile.is-current") ?? contents.querySelector<HTMLElement>(".contents-close"))?.focus();
});
contents.addEventListener("close", () => openContents.setAttribute("aria-expanded", "false"));
// A click on the backdrop, outside the page of contents, closes it.
contents.addEventListener("click", (e) => e.target === contents && contents.close());

// The statement is the first stop. It speaks of the givens and of what is sought: hovering or
// focusing it shows them.
const statement = el("proof-title");
statement.addEventListener("click", () => current?.toStatement());
statement.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && current?.showStatement(true));
statement.addEventListener("pointerleave", () => current?.showStatement(false));
statement.addEventListener("focus", () => current?.showStatement(true));
statement.addEventListener("blur", () => current?.showStatement(false));
// The wording switch: the same proof, written another way, with the reader where they were.
const switchHost = el("wording");
const wordingButtons = (Object.keys(WORDINGS) as WordingId[]).map((id) => {
  const b = h("button", "wording-item", WORDINGS[id].label);
  b.type = "button";
  b.addEventListener("click", () => {
    if (id === wording()) return;
    try {
      localStorage.setItem(WORDING_KEY, id);
    } catch {
      // Private browsing: kept in the address only.
    }
    const url = new URL(location.href);
    url.searchParams.set("wording", id);
    history.replaceState(history.state, "", url);
    renderSwitch();
    show(current?.keep());
  });
  switchHost.append(b);
  return { b, id };
});
function renderSwitch() {
  for (const { b, id } of wordingButtons) b.setAttribute("aria-pressed", String(id === wording()));
}
renderSwitch();

window.addEventListener("hashchange", () => show());
show();
