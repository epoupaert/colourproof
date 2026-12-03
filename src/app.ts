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

const model: ProofModel = I1;

// ---- Shared state ------------------------------------------------------------

const state = { free: {} as Record<string, Vec> };

// ---- Header ------------------------------------------------------------------

el("proof-eyebrow").textContent = "Book I · Proposition 1 · Problem";
el("proof-title").textContent = model.statement;

// ---- Readout: the lengths of the segments the proof compares -------------------

function createReadout(container: HTMLElement) {
  const claimed = new Set(model.steps.flatMap((s) => (s.kind === "claim" ? s.objects : [])));
  const segments = model.objects.filter((o) => o.kind === "segment" && claimed.has(o.id));
  const tone = tones(model);
  const values = new Map<string, HTMLElement>();

  for (const s of segments) {
    const item = document.createElement("span");
    item.className = "readout-item";
    item.innerHTML = `<span class="swatch bg-${tone.get(s.id)}" aria-hidden="true"></span><i class="readout-name"></i> = <span class="readout-value"></span>`;
    item.querySelector(".readout-name")!.textContent = s.id;
    values.set(s.id, item.querySelector<HTMLElement>(".readout-value")!);
    container.appendChild(item);
  }
  const note = document.createElement("span");
  note.className = "readout-note";
  note.textContent = "Equal in every position you drag to.";
  container.appendChild(note);

  return (scene: Scene) => {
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
      const i = document.createElement("i");
      i.className = `mention text-${r.tone}`;
      i.dataset.ref = r.ref;
      i.textContent = r.label ?? r.ref;
      parent.append(i);
    }
  }
}

function renderProof(list: HTMLElement) {
  const p = prose(model);
  p.steps.forEach((step, n) => {
    const li = document.createElement("li");
    li.className = "step";
    const num = document.createElement("span");
    num.className = "num";
    num.textContent = String(n + 1);
    const text = document.createElement("span");
    text.className = "step-text";
    runsTo(text, step.runs);
    const chip = document.createElement("span");
    chip.className = step.chip.unstated ? "chip is-unstated" : "chip";
    chip.textContent = step.chip.label;
    li.append(num, text, chip);
    list.append(li);
  });

  const end = document.createElement("div");
  end.className = "proof-end";
  const conclusion = document.createElement("p");
  conclusion.className = "conclusion";
  runsTo(conclusion, p.conclusion);
  const qef = document.createElement("span");
  qef.className = "qef";
  qef.textContent = "Q.E.F.";
  end.append(conclusion, qef);
  for (const f of p.footnotes) {
    const note = document.createElement("p");
    note.className = "footnote";
    note.textContent = f;
    end.append(note);
  }
  list.after(end);
}

renderProof(el("steps"));

// ---- Wiring --------------------------------------------------------------------

const figure = createFigure(el("figure"), model, (id, p) => {
  state.free = { ...state.free, [id]: p };
  update();
});
const renderReadout = createReadout(el("readout"));

function update() {
  const scene = evaluate(model, state.free);
  figure.render(scene);
  renderReadout(scene);
}

update();
