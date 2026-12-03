import "./style.css";
import { PROOFS } from "../proofs";
import { createFigure, tones } from "./figure";
import { dist, type Vec } from "./geometry";
import { conclusionSegments, equalityGroups, evaluate, type ProofModel, type Scene } from "./model";
import { dragHint, eyebrow, prose, type ProseStep, type Run } from "./prose";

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

/** What the page's fixed controls (player buttons) act on: the proposition on screen. */
interface Mounted {
  prev(): void;
  next(): void;
  /** Put the free points back where the proof places them. */
  reset(): void;
  togglePlay(): void;
  destroy(): void;
}

/** Build the page for one proposition. */
function mount(model: ProofModel): Mounted {
  const written = prose(model);
  const last = model.steps.length - 1;

  /** Objects each step mentions in its sentence: what lights up when the step is in focus. */
  const mentions = written.steps.map((s) => new Set(s.runs.flatMap((r) => ("ref" in r ? [r.ref] : []))));

  // ---- Shared state ----------------------------------------------------------
  // The figure and the text never talk to each other: both are drawn from this.

  const state = {
    free: {} as Record<string, Vec>,
    /** The current step; the whole proof is shown at the start. */
    step: last,
    /** A step being hovered or focused in the text, which previews it. */
    hover: null as number | null,
    playing: false,
    /** Steps that reuse a proposition and are shown unfolded. */
    unfolded: new Set<number>(),
  };
  let timer: number | undefined;

  const set = (patch: Partial<typeof state>) => {
    Object.assign(state, patch);
    update();
  };
  const stopPlaying = () => {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
    state.playing = false;
  };
  const goTo = (step: number) => {
    stopPlaying();
    set({ step: Math.min(Math.max(step, 0), last) });
  };
  const togglePlay = () => {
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
  };

  // ---- Header ----------------------------------------------------------------

  const [, number] = model.id.split(".");
  document.title = `Euclid ${model.id} — a proof you can see and touch`;
  el("crumb-current").textContent = `Proposition ${number}`;
  el("figure-eyebrow").textContent = `Figure · ${model.id}`;
  el("hint").textContent = dragHint(model);
  el("proof-eyebrow").textContent = eyebrow(model);
  el("proof-title").textContent = model.statement;

  // ---- Readout: the lengths of the segments the proof compares -----------------

  const renderReadout = (() => {
    const container = el("readout");
    // The segments the conclusion is about, and every segment proven equal to them.
    const wanted = conclusionSegments(model);
    const group = new Set(equalityGroups(model).find((g) => g.some((id) => wanted.includes(id))) ?? wanted);
    const segments = model.objects.filter((o) => o.kind === "segment" && group.has(o.id));
    const tone = tones(model);
    const items = new Map<string, { node: HTMLElement; value: HTMLElement; introducedAt: number }>();

    for (const s of segments) {
      const item = h("span", "readout-item");
      const value = h("span", "readout-value");
      const swatch = h("span", `swatch bg-${tone.get(s.id)}`);
      swatch.setAttribute("aria-hidden", "true");
      item.append(swatch, h("i", "readout-name", s.id), " = ", value);
      items.set(s.id, { node: item, value, introducedAt: s.introducedAt });
      container.append(item);
    }
    container.append(h("span", "readout-note", "Equal in every position you drag to."));

    return (scene: Scene, reach: number) => {
      for (const [id, { node, value, introducedAt }] of items) {
        node.classList.toggle("is-future", introducedAt > reach);
        const s = scene.get(id);
        value.textContent = s?.kind === "segment" ? (dist(s.a, s.b) / 100).toFixed(2) : "—";
      }
    };
  })();

  // ---- Written proof -----------------------------------------------------------

  const proofEnd = h("div", "proof-end");
  const renderProof = (() => {
    const list = el("steps");
    const chipFor = (chip: ProseStep["chip"]) => {
      if (chip.link) {
        // A reused proposition: the chip opens it.
        const a = h("a", "chip chip-link", chip.label);
        a.href = `#${chip.link}`;
        a.setAttribute("aria-label", `Open proposition ${chip.link}`);
        a.append(h("span", "chip-arrow", "↗"));
        a.lastElementChild!.setAttribute("aria-hidden", "true");
        return a;
      }
      return h("span", chip.unstated ? "chip is-unstated" : "chip", chip.label);
    };

    const items = written.steps.map((step, n) => {
      const li = h("li", "step");
      const button = h("button", "step-main");
      button.type = "button";
      const text = h("span", "step-text");
      runsTo(text, step.runs);
      button.append(h("span", "num", String(n + 1)), text);
      button.addEventListener("click", () => goTo(n));
      button.addEventListener("focus", () => set({ hover: n }));
      button.addEventListener("blur", () => set({ hover: null }));
      li.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && set({ hover: n }));
      li.addEventListener("pointerleave", () => set({ hover: null }));
      li.append(button, chipFor(step.chip));

      let toggle: HTMLButtonElement | null = null;
      if (step.substeps) {
        // The reused proposition's own steps, folded away until asked for.
        const more = h("div", "step-more");
        toggle = h("button", "disclosure");
        toggle.type = "button";
        const subs = h("ol", "substeps");
        subs.id = `substeps-${model.id}-${n}`;
        toggle.setAttribute("aria-controls", subs.id);
        step.substeps.forEach((sub, i) => {
          const item = h("li", "substep");
          const subText = h("span", "substep-text");
          runsTo(subText, sub.runs);
          item.append(h("span", "substep-num", `${n + 1}.${i + 1}`), subText, chipFor(sub.chip));
          subs.append(item);
        });
        toggle.addEventListener("click", () => {
          const unfolded = new Set(state.unfolded);
          if (unfolded.has(n)) unfolded.delete(n);
          else unfolded.add(n);
          set({ unfolded });
        });
        more.append(toggle, subs);
        li.append(more);
      }
      list.append(li);
      return { li, toggle, count: step.substeps?.length ?? 0, of: step.chip.link };
    });

    const conclusion = h("p", "conclusion");
    runsTo(conclusion, written.conclusion);
    proofEnd.append(conclusion, h("span", "qef", "Q.E.F."));
    for (const f of written.footnotes) proofEnd.append(h("p", "footnote", f));
    list.after(proofEnd);

    return () => {
      items.forEach(({ li, toggle, count, of }, n) => {
        li.classList.toggle("is-active", n === state.step);
        li.classList.toggle("is-future", n > state.step);
        li.querySelector(".step-main")!.setAttribute("aria-current", n === state.step ? "step" : "false");
        if (toggle) {
          const open = state.unfolded.has(n);
          li.classList.toggle("is-unfolded", open);
          toggle.setAttribute("aria-expanded", String(open));
          toggle.textContent = open ? `Hide the ${count} steps of ${of}` : `Show how — the ${count} steps of ${of}`;
        }
      });
      proofEnd.classList.toggle("is-future", state.step < last);
    };
  })();

  // ---- Player ------------------------------------------------------------------

  const renderPlayer = (() => {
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
  })();

  // ---- When the figure can't be built --------------------------------------------
  // The ends of a line drawn between two free points (AB in I.1 and I.2, BC in I.2) must stay
  // apart: on top of each other, there is no line left to build on. Other free points may meet
  // (A on C changes nothing in I.2).

  const freeIds = new Set(model.objects.filter((o) => o.kind === "point").map((o) => o.id));
  const pairs = model.objects.flatMap((o) =>
    o.kind === "segment" && !o.overlay && o.ends.every((p) => freeIds.has(p)) ? [o] : [],
  );
  const notice = el("notice");
  const clash = (scene: Scene) =>
    pairs.find((seg) => {
      const [pa, pb] = seg.ends.map((p) => scene.get(p));
      return pa?.kind === "point" && pb?.kind === "point" && dist(pa.p, pb.p) < 10;
    });

  // ---- Wiring --------------------------------------------------------------------

  const figure = createFigure(el("figure"), model, (id, p) => set({ free: { ...state.free, [id]: p } }));

  function update() {
    const scene = evaluate(model, state.free);
    const focus = state.hover ?? state.step;
    const stuck = clash(scene);
    // Hovering a later step previews it. When the figure can't be built, only what is given is drawn.
    const reach = stuck ? 0 : Math.max(state.step, state.hover ?? -1);
    figure.render(scene, {
      reach,
      highlight: new Set([...mentions[focus], ...model.steps[focus].objects]),
      dim: state.hover !== null,
      helpers: model.steps[focus].kind === "apply" && state.unfolded.has(focus),
    });
    notice.hidden = !stuck;
    if (stuck) {
      const [a, b] = stuck.ends;
      notice.textContent = `${a} sits on ${b}, so there is no line ${stuck.id} to build on. Drag them apart.`;
    }
    renderReadout(scene, reach);
    renderProof();
    renderPlayer();
  }

  update();

  return {
    prev: () => goTo(state.step - 1),
    reset: () => set({ free: {} }),
    next: () => goTo(state.step + 1),
    togglePlay,
    destroy() {
      stopPlaying();
      for (const id of ["figure", "readout", "steps", "pips"]) el(id).replaceChildren();
      el("notice").hidden = true;
      proofEnd.remove();
    },
  };
}

// ---- Switching between propositions -------------------------------------------------
// The URL hash (#I.1, #I.2) says which proposition is on screen.

const byHash = () => PROOFS.find((p) => `#${p.id}` === location.hash) ?? PROOFS[0];

const switcher = el("switcher");
const links = PROOFS.map((p) => {
  const a = h("a", "seg-item");
  a.href = `#${p.id}`;
  a.append(p.id, " ", h("span", "seg-sub", p.title));
  switcher.append(a);
  return { a, id: p.id };
});

let current: Mounted | null = null;

function show() {
  const model = byHash();
  current?.destroy();
  current = mount(model);
  for (const { a, id } of links) {
    const on = id === model.id;
    a.classList.toggle("is-on", on);
    if (on) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}

el("prev").addEventListener("click", () => current?.prev());
el("next").addEventListener("click", () => current?.next());
el("play").addEventListener("click", () => current?.togglePlay());
el("reset").addEventListener("click", () => current?.reset());
window.addEventListener("hashchange", show);
show();
