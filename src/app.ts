import "./style.css";
import I1 from "../proofs/I.1";
import { createFigure, tones } from "./figure";
import { dist, type Vec } from "./geometry";
import { evaluate, type ProofModel, type Scene } from "./model";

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
