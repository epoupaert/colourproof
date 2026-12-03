import "./style.css";
import { PROOFS } from "../proofs";
import { createFigure, tones, type Tone, type View } from "./figure";
import { dist, type Vec } from "./geometry";
import { conclusionSegments, equalityGroups, evaluate, type ProofModel, type Scene } from "./model";
import { dragHint, eyebrow, prose, type ProseStep, type Reused, type Run } from "./prose";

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

/** What a mention does when pointed at: set by each mounted proposition. */
let onMention: (id: string | null) => void = () => {};

/** A name in the text that stands for an object of the figure: pointing at it shows that object. */
function mentionOf(node: HTMLElement, id: string) {
  node.dataset.ref = id;
  node.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && onMention(id));
  node.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && onMention(null));
  // No hover on touch: a tap shows the object for a moment.
  node.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    onMention(id);
    window.setTimeout(() => onMention(null), 1200);
  });
  return node;
}

function runsTo(parent: HTMLElement, runs: Run[]) {
  for (const r of runs) {
    if ("text" in r) parent.append(r.text);
    else parent.append(mentionOf(h("i", `mention text-${r.tone}`, r.label ?? r.ref), r.ref));
  }
}

/** What a proof's conclusion claims: its segments, their ends, and the triangle or point it names. */
function claimedBy(model: ProofModel): Set<string> {
  const c = model.conclusion;
  const ids = new Set(conclusionSegments(model));
  for (const o of model.objects) if (o.kind === "segment" && ids.has(o.id)) o.ends.forEach((p) => ids.add(p));
  if (c.kind === "equilateral") {
    const tri = model.objects.find((o) => o.kind === "triangle" && c.vertices.every((v) => o.id.includes(v)));
    if (tri) ids.add(tri.id);
  } else ids.add(c.point);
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
}

/**
 * One proof's steps and conclusion: the proposition's own, or a reused one's.
 * Index `steps.length` is the conclusion, the last stop.
 */
function stepList(steps: ProseStep[], conclusionRuns: Run[], list: HTMLOListElement, ops: ListOps) {
  const items = steps.map((step, n) => {
    const li = h("li", "step");
    const button = h("button", "step-main");
    button.type = "button";
    const text = h("span", "step-text");
    runsTo(text, step.runs);
    button.append(h("span", "num", String(n + 1)), text);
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
      chip = h("span", step.chip.unstated ? "chip is-unstated" : "chip", step.chip.label);
    }
    li.append(button, chip);
    list.append(li);
    return li;
  });

  const end = h("div", "proof-end");
  const conclusion = h("button", "conclusion");
  conclusion.type = "button";
  runsTo(conclusion, conclusionRuns);
  conclusion.append(" ", h("span", "qef", "Q.E.F."));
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
    render(cur: number) {
      items.forEach((li, n) => {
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

/** What the page's fixed controls (player buttons) act on: the proposition on screen. */
interface Mounted {
  prev(): void;
  next(): void;
  /** Put the free points back where the proof places them. */
  reset(): void;
  /** The statement is hovered or focused: show what it speaks of. */
  showStatement(on: boolean): void;
  togglePlay(): void;
  destroy(): void;
}

/** Build the page for one proposition. */
function mount(model: ProofModel): Mounted {
  const written = prose(model);
  const last = model.steps.length - 1;
  /** The stop after the last step: the conclusion, with what it claims standing out. */
  const END = model.steps.length;

  const claimed = claimedBy(model);

  /** A hover value for the statement: its givens and what it asks for. */
  const STATEMENT = -1;
  const statementObjects = (() => {
    const ids = new Set(claimed);
    for (const id of model.steps[0].objects) {
      ids.add(id);
      const o = model.objects.find((x) => x.id === id);
      if (o?.kind === "segment") o.ends.forEach((p) => ids.add(p));
    }
    return ids;
  })();

  /** Objects each step mentions in its sentence: what lights up when the step is in focus. */
  const mentions = written.steps.map((s) => new Set(refsOf(s.runs)));

  // ---- Reused propositions, opened over this one ----------------------------------
  // A step that reuses a proposition (I.1 in I.2) can be opened: its own proof replaces this one in
  // the text, and the figure draws its construction on this figure's points, step by step, with
  // what this proof had built so far kept faint behind it. The positions are shared: dragging A
  // there moves A here. Only one level for now: the reused proof's own references are not opened.

  interface Layer {
    at: number;
    reused: Reused;
    /** Per stop (each step, then the conclusion): what is drawn and what stands out. */
    frames: { visible: Set<string>; lit: Set<string> }[];
    /** This proof's objects from before the step: drawn faint, as context. */
    context: Set<string>;
    /** Its own colours, on this proof's names. */
    tones: Map<string, Tone>;
    /** The free points it is drawn on (which the reader can still drag). */
    drag: string[];
    givens: string[];
  }
  const freeIds = new Set(model.objects.filter((o) => o.kind === "point").map((o) => o.id));
  const layers = new Map<number, Layer>();
  model.steps.forEach((s, at) => {
    const reused = written.steps[at].reused;
    if (s.kind !== "apply" || !reused) return;
    const n = (id: string) => s.renaming[id] ?? id;
    const mapped = new Set(s.proof.objects.map((o) => n(o.id)));
    const context = new Set(model.objects.filter((o) => o.introducedAt < at && !mapped.has(o.id)).map((o) => o.id));
    const upTo = (k: number) =>
      new Set([...context, ...s.proof.objects.filter((o) => o.introducedAt <= k).map((o) => n(o.id))]);
    const frames = s.proof.steps.map((st, k) => ({
      visible: upTo(k),
      lit: new Set([...refsOf(reused.steps[k].runs), ...st.objects.map(n)]),
    }));
    frames.push({ visible: upTo(Infinity), lit: new Set([...claimedBy(s.proof)].map(n)) });
    const drag = [...mapped].filter((id) => freeIds.has(id));
    const own = tones(s.proof);
    const colours = new Map([...own].map(([id, t]) => [n(id), t] as [string, Tone]));
    layers.set(at, { at, reused, frames, context, tones: colours, drag, givens: s.proof.steps[0].objects.map(n) });
  });

  // ---- Shared state ----------------------------------------------------------
  // The figure and the text never talk to each other: both are drawn from this.

  const state = {
    free: {} as Record<string, Vec>,
    /** The current step; the whole proof is shown at the start. */
    step: last,
    /** A step being hovered or focused in the text, which previews it. */
    hover: null as number | null,
    playing: false,
    /** A reused proposition opened over this proof: at which step, and where the reader is in it. */
    layer: null as { at: number; step: number; hover: number | null } | null,
    /** One object pointed at, by its name in the text or in the figure itself. */
    pointed: null as { id: string; from: "text" | "figure" } | null,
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

  /** What the player steps through: this proof, or the one opened over it. */
  const track = () =>
    state.layer
      ? { step: state.layer.step, end: layers.get(state.layer.at)!.frames.length - 1 }
      : { step: state.step, end: END };
  const moveTo = (n: number) => {
    const v = Math.min(Math.max(n, 0), track().end);
    if (state.layer) set({ layer: { ...state.layer, step: v } });
    else set({ step: v });
  };
  const goTo = (n: number) => {
    stopPlaying();
    moveTo(n);
  };
  const togglePlay = () => {
    if (state.playing) {
      stopPlaying();
      update();
      return;
    }
    // Start over when already at the conclusion.
    const t = track();
    state.playing = true;
    moveTo(t.step >= t.end ? 0 : t.step + 1);
    timer = window.setInterval(() => {
      const now = track();
      if (now.step >= now.end) {
        stopPlaying();
        update();
      } else moveTo(now.step + 1);
    }, 1300);
  };

  const openLayer = (at: number) => {
    stopPlaying();
    const L = layers.get(at)!;
    set({ layer: { at, step: L.frames.length - 2, hover: null }, hover: null, pointed: null });
    panels.get(at)?.focusStart();
  };
  const closeLayer = () => {
    if (!state.layer) return;
    const at = state.layer.at;
    stopPlaying();
    set({ layer: null, pointed: null });
    root.chipOf(at)?.focus();
  };
  const onKey = (e: KeyboardEvent) => e.key === "Escape" && state.layer && closeLayer();
  document.addEventListener("keydown", onKey);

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
    const items = new Map<string, { node: HTMLElement; introducedAt: number }>();

    // The equality the proof reaches, written as Euclid would: no measurement.
    const chain = h("span", "readout-chain");
    segments.forEach((s, i) => {
      const item = h("span", "readout-item");
      if (i > 0) item.append(h("span", "readout-eq", "="));
      const swatch = h("span", `swatch bg-${tone.get(s.id)}`);
      swatch.setAttribute("aria-hidden", "true");
      item.append(swatch, mentionOf(h("i", `readout-name mention text-${tone.get(s.id)}`, s.id), s.id));
      items.set(s.id, { node: item, introducedAt: s.introducedAt });
      chain.append(item);
    });
    container.append(chain, h("span", "readout-note", "Equal in every position you drag to."));

    return (reach: number) => {
      for (const { node, introducedAt } of items.values()) node.classList.toggle("is-future", introducedAt > reach);
    };
  })();

  // ---- Written proof -----------------------------------------------------------

  const aside = document.querySelector<HTMLElement>(".proof-col")!;
  const root = stepList(written.steps, written.conclusion, el("steps"), {
    go: goTo,
    hover: (n) => set({ hover: n }),
    open: openLayer,
  });
  for (const f of written.footnotes) root.end.append(h("p", "footnote", f));

  // One panel per reused proposition, shown in place of this proof when opened.
  const panels = new Map<number, { panel: HTMLElement; render(cur: number): void; focusStart(): void }>();
  for (const L of layers.values()) {
    const { reused: r, at } = L;
    const panel = h("section", "layer");
    panel.hidden = true;
    panel.setAttribute("aria-label", `${r.id}, opened from step ${at + 1} of ${model.id}`);

    const crumbs = h("nav", "layer-crumbs");
    crumbs.setAttribute("aria-label", "Where you are");
    const back = h("button", "crumb-back", `${model.id} ${model.title}`);
    back.type = "button";
    back.addEventListener("click", closeLayer);
    const sep = () => {
      const s = h("span", "crumb-sep", "›");
      s.setAttribute("aria-hidden", "true");
      return s;
    };
    const here = h("span", "crumb-here", `${r.id} ${r.title}`);
    here.setAttribute("aria-current", "location");
    const close = h("button", "layer-close", "×");
    close.type = "button";
    close.setAttribute("aria-label", `Close ${r.id} and return to ${model.id}`);
    close.addEventListener("click", closeLayer);
    crumbs.append(back, sep(), h("span", "crumb-step", `step ${at + 1}`), sep(), here, close);

    const title = h("h2", "proof-title layer-title", r.statement);
    const note = h(
      "p",
      "layer-note",
      `Drawn on ${either(L.givens)} of ${model.id}. Drag ${either(L.drag)} and both proofs follow.`,
    );
    const list = h("ol", "steps");
    panel.append(crumbs, title, note, list);
    aside.append(panel);
    const sub = stepList(r.steps, r.conclusion, list, {
      go: goTo,
      hover: (n) => state.layer && set({ layer: { ...state.layer, hover: n } }),
    });
    for (const f of written.footnotes) sub.end.append(h("p", "footnote", f));
    const own = h("a", "layer-own", `Open ${r.id} on its own`);
    own.href = `#${r.id}`;
    sub.end.append(own);
    panels.set(at, { panel, render: sub.render, focusStart: () => back.focus() });
  }

  const renderProof = () => {
    root.render(state.step);
    aside.classList.toggle("has-layer", state.layer !== null);
    for (const [at, p] of panels) {
      p.panel.hidden = state.layer?.at !== at;
      if (state.layer?.at === at) p.render(state.layer.step);
    }
  };

  // ---- Player ------------------------------------------------------------------
  // Its stops follow what is open: this proof's steps, or the reused proof's.

  const renderPlayer = (() => {
    let builtFor: number | null | undefined;
    let pips: HTMLButtonElement[] = [];
    const build = () => {
      const { end } = track();
      const of = state.layer ? ` of ${layers.get(state.layer.at)!.reused.id}` : "";
      pips = Array.from({ length: end + 1 }, (_, n) => {
        const b = h("button", n === end ? "pip pip-end" : "pip");
        b.type = "button";
        b.setAttribute("aria-label", n === end ? `Go to the conclusion${of}` : `Go to step ${n + 1}${of}`);
        b.append(h("span", ""));
        b.addEventListener("click", () => goTo(n));
        return b;
      });
      el("pips").replaceChildren(...pips);
      builtFor = state.layer?.at ?? null;
    };

    return () => {
      if (builtFor !== (state.layer?.at ?? null)) build();
      const { step, end } = track();
      pips.forEach((b, n) => {
        b.classList.toggle("is-on", n === step);
        b.classList.toggle("is-done", n < step);
      });
      el("play").classList.toggle("is-playing", state.playing);
      el("play-label").textContent = state.playing ? "Pause" : "Play";
      el<HTMLButtonElement>("prev").disabled = step === 0;
      el<HTMLButtonElement>("next").disabled = step === end;
      const of = state.layer ? ` of ${layers.get(state.layer.at)!.reused.id}` : "";
      el("step-count").textContent = step === end ? `Conclusion${of}` : `Step ${step + 1} of ${end}${of ? ` in ${of.slice(4)}` : ""}`;
    };
  })();

  // ---- When the figure can't be built --------------------------------------------
  // The ends of a line drawn between two free points (AB in I.1 and I.2, BC in I.2) must stay
  // apart: on top of each other, there is no line left to build on. Other free points may meet
  // (A on C changes nothing in I.2).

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

  const figure = createFigure(
    el("figure"),
    model,
    (id, p) => set({ free: { ...state.free, [id]: p } }),
    (id) => set({ pointed: id ? { id, from: "figure" } : null }),
  );
  onMention = (id) => set({ pointed: id ? { id, from: "text" } : null });
  const mentionNodes = () => document.querySelectorAll<HTMLElement>(".proof-col .mention, #readout .mention");

  function update() {
    const scene = evaluate(model, state.free);
    const focus = state.hover ?? state.step;
    const stuck = clash(scene);
    // Hovering a later step previews it. When the figure can't be built, only what is given is drawn.
    const reach = stuck ? 0 : Math.min(Math.max(state.step, state.hover ?? -1), last);
    const pointed = state.pointed;
    const fromText = pointed?.from === "text";
    const plusPointed = (ids: Iterable<string>) => new Set([...ids, ...(pointed ? [pointed.id] : [])]);

    let view: View;
    if (state.layer && !stuck) {
      // A reused proposition, opened: its construction on this figure, this proof's earlier work faint.
      const L = layers.get(state.layer.at)!;
      const { step, hover } = state.layer;
      const k = hover ?? step;
      view = {
        reach: last,
        only: L.frames[Math.max(step, hover ?? -1)].visible,
        faint: L.context,
        highlight: fromText ? new Set([pointed!.id]) : plusPointed(L.frames[k].lit),
        dim: hover !== null || k === L.frames.length - 1 || fromText,
        helpers: true,
        tones: L.tones,
      };
    } else {
      const atEnd = focus === END;
      const atStatement = focus === STATEMENT;
      view = {
        reach,
        // A name pointed at in the text: that object alone. At the conclusion, only what it claims
        // stands out; on the statement, also what is given.
        highlight: fromText
          ? new Set([pointed!.id])
          : atStatement
            ? statementObjects
            : atEnd
              ? claimed
              : plusPointed([...mentions[focus], ...model.steps[focus].objects]),
        dim: state.hover !== null || atEnd || fromText,
        // A step that reuses a proposition, in focus: its construction lines, faintly.
        helpers: !atEnd && !atStatement && model.steps[focus].kind === "apply",
      };
    }
    figure.render(scene, view);
    notice.hidden = !stuck;
    if (stuck) {
      const [a, b] = stuck.ends;
      notice.textContent = `${a} sits on ${b}, so there is no line ${stuck.id} to build on. Drag them apart.`;
    }
    renderReadout(reach);
    // An object pointed at in the figure: every place the text names it.
    for (const node of mentionNodes()) node.classList.toggle("is-pointed", node.dataset.ref === pointed?.id);
    renderProof();
    renderPlayer();
  }

  update();

  return {
    prev: () => goTo(track().step - 1),
    next: () => goTo(track().step + 1),
    reset: () => set({ free: {} }),
    showStatement: (on) => !state.layer && set({ hover: on ? STATEMENT : null }),
    togglePlay,
    destroy() {
      stopPlaying();
      onMention = () => {};
      document.removeEventListener("keydown", onKey);
      for (const id of ["figure", "readout", "steps", "pips"]) el(id).replaceChildren();
      el("notice").hidden = true;
      root.end.remove();
      for (const p of panels.values()) p.panel.remove();
      aside.classList.remove("has-layer");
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
// The statement speaks of the givens and of what is sought: hovering or focusing it shows them.
const statement = el("proof-title");
statement.tabIndex = 0;
statement.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && current?.showStatement(true));
statement.addEventListener("pointerleave", () => current?.showStatement(false));
statement.addEventListener("focus", () => current?.showStatement(true));
statement.addEventListener("blur", () => current?.showStatement(false));
window.addEventListener("hashchange", show);
show();
