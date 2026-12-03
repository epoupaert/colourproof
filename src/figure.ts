// SVG rendering of a proof's figure, with dragging of the free points.

import { add, dist, scale, sub, vec, type Vec } from "./geometry";
import type { Circle, GeoObject, ProofModel, Scene, Segment } from "./model";

export const VIEW = { width: 800, height: 600, margin: 30 };

/** Colour tokens, defined as CSS variables in style.css (Byrne palette). */
export type Tone = "alpha" | "beta" | "ink" | "fill";

const CIRCLE_TONES: Tone[] = ["alpha", "beta"];
const NS = "http://www.w3.org/2000/svg";

function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
  parent: Element,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  parent.appendChild(node);
  return node;
}

/**
 * Byrne-style colours: circles take the palette in order; a segment that is a
 * radius of exactly one circle takes that circle's colour; anything else is ink.
 */
export function tones(model: ProofModel): Map<string, Tone> {
  const result = new Map<string, Tone>();
  const circles = model.objects.filter((o): o is Circle => o.kind === "circle");
  circles.forEach((c, i) => result.set(c.id, CIRCLE_TONES[i] ?? "ink"));

  const liesOn = (pointId: string, c: Circle) =>
    c.through === pointId ||
    model.objects.some((o) => o.kind === "intersection" && o.id === pointId && o.circles.includes(c.id));
  const isRadius = (s: Segment, c: Circle) =>
    (s.ends[0] === c.center && liesOn(s.ends[1], c)) || (s.ends[1] === c.center && liesOn(s.ends[0], c));

  for (const o of model.objects) {
    if (o.kind === "segment") {
      const of = circles.filter((c) => isRadius(o, c));
      result.set(o.id, of.length === 1 ? result.get(of[0].id)! : "ink");
    }
    if (o.kind === "triangle") result.set(o.id, "fill");
  }
  return result;
}

interface Parts {
  shape: SVGElement;
  label?: SVGTextElement;
  halo?: SVGCircleElement;
  handle?: SVGCircleElement;
}

export interface Figure {
  render(scene: Scene): void;
}

export function createFigure(
  container: HTMLElement,
  model: ProofModel,
  onDrag: (pointId: string, p: Vec) => void,
): Figure {
  const tone = tones(model);
  const root = svg(
    "svg",
    {
      viewBox: `0 0 ${VIEW.width} ${VIEW.height}`,
      role: "img",
      "aria-label": `Figure for Euclid ${model.id}`,
    },
    container,
  );

  // Layers, back to front.
  const layer = (name: string) => svg("g", { class: `layer-${name}` }, root);
  const fills = layer("fills");
  const lines = layer("lines");
  const points = layer("points");
  const labels = layer("labels");
  const handles = layer("handles");

  const parts = new Map<string, Parts>();
  const byKind = (k: GeoObject["kind"]) => model.objects.filter((o) => o.kind === k);
  const label = (text: string, t: Tone) => {
    const node = svg("text", { class: `fig-label fill-${t}` }, labels);
    node.textContent = text;
    return node;
  };

  for (const o of byKind("triangle")) {
    parts.set(o.id, { shape: svg("polygon", { class: `fig-fill fill-${tone.get(o.id)}` }, fills) });
  }
  for (const o of byKind("circle")) {
    const t = tone.get(o.id)!;
    parts.set(o.id, { shape: svg("circle", { class: `fig-circle stroke-${t}` }, lines), label: label(o.id, t) });
  }
  // The given segment is drawn last so it sits on top of the circles' radii.
  const segments = byKind("segment").sort((a, b) => b.introducedAt - a.introducedAt);
  for (const o of segments) {
    const given = o.introducedAt === 0 ? " is-given" : "";
    parts.set(o.id, { shape: svg("line", { class: `fig-segment stroke-${tone.get(o.id)}${given}` }, lines) });
  }
  for (const o of model.objects) {
    if (o.kind === "point") {
      const halo = svg("circle", { class: "fig-halo", r: 15 }, points);
      const shape = svg("circle", { class: "fig-point is-free", r: 6.5 }, points);
      const handle = svg("circle", { class: "fig-handle", r: 24 }, handles);
      handle.addEventListener("pointerdown", (e) => startDrag(o.id, e, halo));
      parts.set(o.id, { shape, halo, handle, label: label(o.id, "ink") });
    } else if (o.kind === "intersection") {
      const shape = svg("circle", { class: "fig-point is-derived", r: 6 }, points);
      parts.set(o.id, { shape, label: label(o.id, "ink") });
    }
  }

  // ---- Dragging ----

  let dragging: { id: string; pointerId: number; halo: SVGCircleElement } | null = null;

  const toView = (e: PointerEvent): Vec => {
    const m = root.getScreenCTM();
    if (!m) return vec(0, 0);
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const clamp = (v: number, max: number) => Math.min(Math.max(v, VIEW.margin), max - VIEW.margin);
    return vec(clamp(p.x, VIEW.width), clamp(p.y, VIEW.height));
  };

  function startDrag(id: string, e: PointerEvent, halo: SVGCircleElement) {
    if (dragging) return;
    e.preventDefault();
    root.setPointerCapture(e.pointerId);
    dragging = { id, pointerId: e.pointerId, halo };
    halo.classList.add("is-active");
    root.classList.add("is-dragging");
  }
  root.addEventListener("pointermove", (e) => {
    if (dragging?.pointerId === e.pointerId) onDrag(dragging.id, toView(e));
  });
  const endDrag = (e: PointerEvent) => {
    if (dragging?.pointerId !== e.pointerId) return;
    dragging.halo.classList.remove("is-active");
    root.classList.remove("is-dragging");
    dragging = null;
  };
  root.addEventListener("pointerup", endDrag);
  root.addEventListener("pointercancel", endDrag);

  // ---- Rendering ----

  const show = (node: SVGElement | undefined, visible: boolean) => {
    if (node) node.style.display = visible ? "" : "none";
  };
  const place = (node: SVGElement, attrs: Record<string, number | string>) => {
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  };

  function render(scene: Scene) {
    // Labels are pushed away from the centroid of the points.
    const pts = [...scene.values()].flatMap((s) => (s?.kind === "point" ? [s.p] : []));
    const centroid = scale(pts.reduce(add, vec(0, 0)), 1 / Math.max(pts.length, 1));
    const inFrame = (p: Vec): Vec => {
      const m = 20;
      return vec(Math.min(Math.max(p.x, m), VIEW.width - m), Math.min(Math.max(p.y, m), VIEW.height - m));
    };
    const awayFrom = (from: Vec, p: Vec, gap: number): Vec => {
      const d = dist(p, from);
      return inFrame(d < 1e-6 ? add(p, vec(0, -gap)) : add(p, scale(sub(p, from), gap / d)));
    };

    for (const [id, part] of parts) {
      const s = scene.get(id) ?? null;
      for (const node of [part.shape, part.label, part.halo, part.handle]) show(node, s !== null);
      if (!s) continue;

      switch (s.kind) {
        case "point": {
          for (const node of [part.shape, part.halo, part.handle]) if (node) place(node, { cx: s.p.x, cy: s.p.y });
          const at = awayFrom(centroid, s.p, 26);
          if (part.label) place(part.label, { x: at.x, y: at.y });
          break;
        }
        case "segment":
          place(part.shape, { x1: s.a.x, y1: s.a.y, x2: s.b.x, y2: s.b.y });
          break;
        case "circle": {
          place(part.shape, { cx: s.c.x, cy: s.c.y, r: s.r });
          // On the far side of the circle from the figure, just outside it.
          const at = awayFrom(centroid, s.c, s.r + 20);
          if (part.label) place(part.label, { x: at.x, y: at.y });
          break;
        }
        case "triangle":
          place(part.shape, { points: s.pts.map((p) => `${p.x},${p.y}`).join(" ") });
          break;
      }
    }
  }

  return { render };
}
