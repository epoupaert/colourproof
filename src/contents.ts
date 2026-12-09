// The contents: Book I as a wall of small figures, in Euclid's order. A proposition the reader has
// finished is drawn in Byrne's colours; one not finished yet, in plain ink (it takes its colours
// when pointed at); one not built yet, as an empty outline with its number and title.

import { BOOK_I, OWN } from "./book";
import { tones } from "./figure";
import { evaluate, type ProofModel } from "./model";
import { clearProgress, finished } from "./progress";

const NS = "http://www.w3.org/2000/svg";

function tag<K extends keyof HTMLElementTagNameMap>(name: K, className = "", text?: string) {
  const node = document.createElement(name);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svg(name: string, attrs: Record<string, string | number>, parent?: Element) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  parent?.append(node);
  return node;
}

/** A proposition's figure as its proof leaves it, small, in its own colours (shown when finished). */
export function thumbnail(model: ProofModel): SVGSVGElement {
  const scene = evaluate(model);
  const tone = tones(model);
  const root = svg("svg", { class: "thumb", "aria-hidden": "true" }) as SVGSVGElement;
  const fills = svg("g", {}, root);
  const lines = svg("g", {}, root);
  const dots = svg("g", {}, root);
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const grow = (x: number, y: number, r = 0) => {
    box.x0 = Math.min(box.x0, x - r);
    box.y0 = Math.min(box.y0, y - r);
    box.x1 = Math.max(box.x1, x + r);
    box.y1 = Math.max(box.y1, y + r);
  };
  const coloured = (id: string) => `--tone: var(--${tone.get(id) ?? "ink"})`;
  const overlay = new Set(model.objects.flatMap((o) => (o.kind === "segment" && o.overlay ? [o.id] : [])));

  for (const [id, s] of scene) {
    // What calls build inside stays inside; lines only named by claims lie along others.
    if (!s || id.includes("/") || overlay.has(id)) continue;
    switch (s.kind) {
      case "triangle":
        svg("polygon", { class: "t-fill", points: s.pts.map((p) => `${p.x},${p.y}`).join(" ") }, fills);
        s.pts.forEach((p) => grow(p.x, p.y));
        break;
      case "circle":
        svg("circle", { class: "t-line", cx: s.c.x, cy: s.c.y, r: s.r, style: coloured(id) }, lines);
        grow(s.c.x, s.c.y, s.r);
        break;
      case "segment":
        svg("line", { class: "t-line is-thick", x1: s.a.x, y1: s.a.y, x2: s.b.x, y2: s.b.y, style: coloured(id) }, lines);
        grow(s.a.x, s.a.y);
        grow(s.b.x, s.b.y);
        break;
      case "ray":
        svg("line", { class: "t-line", x1: s.a.x, y1: s.a.y, x2: s.end.x, y2: s.end.y, style: coloured(id) }, lines);
        grow(s.end.x, s.end.y);
        break;
      case "point":
        svg("circle", { class: "t-dot", cx: s.p.x, cy: s.p.y, r: 1 }, dots);
        break;
    }
  }
  const pad = 0.06 * Math.max(box.x1 - box.x0, box.y1 - box.y0);
  root.setAttribute("viewBox", `${box.x0 - pad} ${box.y0 - pad} ${box.x1 - box.x0 + 2 * pad} ${box.y1 - box.y0 + 2 * pad}`);
  // Dots keep their size whatever the figure's scale.
  const r = (0.022 * Math.max(box.x1 - box.x0, box.y1 - box.y0)).toFixed(2);
  dots.querySelectorAll("circle").forEach((c) => c.setAttribute("r", r));
  return root;
}

/** Fill the contents dialog for the reader as they are now: what is finished, and where they are. */
export function renderContents(dialog: HTMLDialogElement, proofs: ProofModel[], current: string) {
  const done = finished();
  const built = new Map(proofs.filter((p) => p.id.startsWith(`${BOOK_I.id}.`)).map((p) => [Number(p.id.split(".")[1]), p]));
  const finishedHere = proofs.filter((p) => done.has(p.id)).length;

  const head = tag("header", "contents-head");
  const title = tag("h2", "contents-title");
  title.id = "contents-title";
  const initial = tag("span", "initial", "C");
  initial.setAttribute("aria-hidden", "true");
  title.append(initial, tag("span", "", "ontents"));
  title.setAttribute("aria-label", "Contents");
  const close = tag("button", "contents-close", "×");
  close.type = "button";
  close.setAttribute("aria-label", "Close the contents");
  close.addEventListener("click", () => dialog.close());

  const lede = tag("p", "contents-lede");
  lede.append(
    `Book I of the Elements: forty-eight propositions, each built on the ones before. ${built.size} can be opened so far`,
    finishedHere ? `, and you have finished ${finishedHere === built.size ? "all of them" : finishedHere}.` : ".",
  );
  if (finishedHere) {
    const clear = tag("button", "contents-clear", "Clear my progress");
    clear.type = "button";
    clear.addEventListener("click", () => {
      clearProgress();
      renderContents(dialog, proofs, current);
      dialog.querySelector<HTMLElement>(".contents-title")?.focus();
    });
    lede.append(" ", clear);
  }
  head.append(title, close);

  const body = tag("div", "contents-body");
  /** A proposition that can be opened: its figure, number and title. */
  const tile = (model: ProofModel, n: number) => {
    const a = tag("a", "tile");
    a.href = `#${model.id}`;
    a.classList.toggle("is-done", done.has(model.id));
    if (model.id === current) {
      a.classList.add("is-current");
      a.setAttribute("aria-current", "page");
    }
    a.addEventListener("click", () => dialog.close());
    const state = done.has(model.id) ? ", finished" : "";
    a.setAttribute("aria-label", `Proposition ${n}: ${model.title}${state}`);
    a.append(thumbnail(model), tag("span", "tile-number", String(n)), tag("span", "tile-title", model.title));
    return a;
  };
  for (const section of BOOK_I.sections) {
    const part = tag("section", "contents-section");
    const h = tag("h3", "contents-section-title", section.title);
    const grid = tag("ol", "contents-grid");
    grid.setAttribute("start", String(section.from));
    for (let n = section.from; n <= section.to; n++) {
      const model = built.get(n);
      const item = tag("li", "tile-item");
      if (model) {
        item.append(tile(model, n));
      } else {
        const t = tag("div", "tile is-to-come");
        t.setAttribute("aria-label", `Proposition ${n}: ${BOOK_I.toCome[n]}, not ready yet`);
        t.setAttribute("role", "img");
        t.append(tag("span", "thumb thumb-empty"), tag("span", "tile-number", String(n)), tag("span", "tile-title", BOOK_I.toCome[n]));
        item.append(t);
      }
      grid.append(item);
    }
    part.append(h, grid);
    body.append(part);
  }
  // The author's own propositions, after Euclid's, as they are written.
  const own = proofs.filter((p) => p.id.startsWith(`${OWN.id}.`)).sort((a, b) => Number(a.id.split(".")[1]) - Number(b.id.split(".")[1]));
  if (own.length) {
    const part = tag("section", "contents-section contents-own");
    const grid = tag("ol", "contents-grid");
    for (const model of own) {
      const item = tag("li", "tile-item");
      item.append(tile(model, Number(model.id.split(".")[1])));
      grid.append(item);
    }
    part.append(tag("h3", "contents-section-title", OWN.name), grid);
    body.append(part);
  }
  dialog.replaceChildren(head, lede, body);
  title.tabIndex = -1;
}
