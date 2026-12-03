import "./style.css";
import I1 from "../proofs/I.1";
import { createFigure, tones } from "./figure";
import { dist, type Vec } from "./geometry";
import { evaluate, type ProofModel, type Scene } from "./model";
import { prose, type Run } from "./prose";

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

const model: ProofModel = I1;
const written = prose(model);
const last = model.steps.length - 1;

/** Objects each step mentions in its sentence: what lights up when the step is in focus. */
const mentions = written.steps.map(
  (s) => new Set(s.runs.flatMap((r) => ("ref" in r ? [r.ref] : []))),
);

// ---- Shared state ------------------------------------------------------------
// The figure and the text never talk to each other: both are drawn from this.

const state = {
  free: {} as Record<string, Vec>,
  /** The current step; the whole proof is shown at the start. */
  step: last,
  /** A step being hovered or focused in the text, which previews it. */
  hover: null as number | null,
  playing: false,
};

let timer: number | undefined;

function set(patch: Partial<typeof state>) {
  Object.assign(state, patch);
  update();
}

function goTo(step: number) {
  stopPlaying();
  set({ step: Math.min(Math.max(step, 0), last) });
}

function stopPlaying() {
  if (timer !== undefined) clearInterval(timer);
  timer = undefined;
  state.playing = false;
}

function togglePlay() {
  if (state.playing) {
    stopPlaying();
    update();
    return;
  }
  // Start over when the proof is already complete.
  set({ playing: true, step: state.step >= last ? 0 : state.step + 1 });
  timer = window.setInterval(() => {
    if (state.step >= last) {
      stopPlaying();
      update();
    } else {
      set({ step: state.step + 1 });
    }
  }, 1300);
}

// ---- Header ------------------------------------------------------------------

el("proof-eyebrow").textContent = "Book I · Proposition 1 · Problem";
el("proof-title").textContent = model.statement;

// ---- Readout: the lengths of the segments the proof compares -------------------

function createReadout(container: HTMLElement) {
  const claimed = new Set(model.steps.flatMap((s) => (s.kind === "claim" ? s.objects : [])));
  const segments = model.objects.filter((o) => o.kind === "segment" && claimed.has(o.id));
  const tone = tones(model);
  const values = new Map<string, HTMLElement>();
  const items = new Map<string, { node: HTMLElement; introducedAt: number }>();

  for (const s of segments) {
    const item = h("span", "readout-item");
    const value = h("span", "readout-value");
    item.append(h("span", `swatch bg-${tone.get(s.id)}`), h("i", "readout-name", s.id), " = ", value);
    item.firstElementChild!.setAttribute("aria-hidden", "true");
    values.set(s.id, value);
    items.set(s.id, { node: item, introducedAt: s.introducedAt });
    container.append(item);
  }
  container.append(h("span", "readout-note", "Equal in every position you drag to."));

  return (scene: Scene, reach: number) => {
    for (const { node, introducedAt } of items.values()) node.classList.toggle("is-future", introducedAt > reach);
    for (const [id, node] of values) {
      const s = scene.get(id);
      node.textContent = s?.kind === "segment" ? (dist(s.a, s.b) / 100).toFixed(2) : "—";
    }
  };
}

// ---- Written proof -------------------------------------------------------------

function runsTo(parent: HTMLElement, runs: Run[]) {
  for (const r of runs) {
    if ("text" in r) {
      parent.append(r.text);
    } else {
      const i = h("i", `mention text-${r.tone}`, r.label ?? r.ref);
      i.dataset.ref = r.ref;
      parent.append(i);
    }
  }
}

function createProof(list: HTMLElement) {
  const buttons = written.steps.map((step, n) => {
    const li = document.createElement("li");
    const button = h("button", "step");
    button.type = "button";
    const text = h("span", "step-text");
    runsTo(text, step.runs);
    button.append(
      h("span", "num", String(n + 1)),
      text,
      h("span", step.chip.unstated ? "chip is-unstated" : "chip", step.chip.label),
    );
    button.addEventListener("click", () => goTo(n));
    button.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && set({ hover: n }));
    button.addEventListener("pointerleave", () => set({ hover: null }));
    button.addEventListener("focus", () => set({ hover: n }));
    button.addEventListener("blur", () => set({ hover: null }));
    li.append(button);
    list.append(li);
    return button;
  });

  const end = h("div", "proof-end");
  const conclusion = h("p", "conclusion");
  runsTo(conclusion, written.conclusion);
  end.append(conclusion, h("span", "qef", "Q.E.F."));
  for (const f of written.footnotes) end.append(h("p", "footnote", f));
  list.after(end);

  return () => {
    buttons.forEach((b, n) => {
      b.classList.toggle("is-active", n === state.step);
      b.classList.toggle("is-future", n > state.step);
      b.setAttribute("aria-current", n === state.step ? "step" : "false");
    });
    end.classList.toggle("is-future", state.step < last);
  };
}

// ---- Player ----------------------------------------------------------------------

function createPlayer() {
  el("prev").addEventListener("click", () => goTo(state.step - 1));
  el("next").addEventListener("click", () => goTo(state.step + 1));
  el("play").addEventListener("click", togglePlay);

  const pips = model.steps.map((_, n) => {
    const b = h("button", "pip");
    b.type = "button";
    b.setAttribute("aria-label", `Go to step ${n + 1}`);
    b.append(h("span", ""));
    b.addEventListener("click", () => goTo(n));
    el("pips").append(b);
    return b;
  });

  return () => {
    pips.forEach((b, n) => {
      b.classList.toggle("is-on", n === state.step);
      b.classList.toggle("is-done", n < state.step);
    });
    el("play").classList.toggle("is-playing", state.playing);
    el("play-label").textContent = state.playing ? "Pause" : "Play";
    el<HTMLButtonElement>("prev").disabled = state.step === 0;
    el<HTMLButtonElement>("next").disabled = state.step === last;
    el("step-count").textContent = `Step ${state.step + 1} of ${model.steps.length}`;
  };
}

// ---- Wiring --------------------------------------------------------------------

const figure = createFigure(el("figure"), model, (id, p) => set({ free: { ...state.free, [id]: p } }));
const renderReadout = createReadout(el("readout"));
const renderProof = createProof(el("steps"));
const renderPlayer = createPlayer();

function update() {
  const scene = evaluate(model, state.free);
  // Hovering a later step previews it.
  const reach = Math.max(state.step, state.hover ?? -1);
  figure.render(scene, { reach, highlight: mentions[state.hover ?? state.step], dim: state.hover !== null });
  renderReadout(scene, reach);
  renderProof();
  renderPlayer();
}

update();
