// SVG rendering of a proof's figure, with dragging of the free points.

import { add, dist, scale, sub, vec, type Vec } from "./geometry";
import { nameOf as propositionName } from "./book";
import { callInternals, casesOf, equalityGroups, isFree, liesOn, type Circle, type GeoObject, type ProofModel, type Scene, type Segment, type Shape } from "./model";

export const VIEW = { width: 800, height: 600, margin: 30 };

/** Colour tokens, defined as CSS variables in style.css (Byrne palette). */
export type Tone = "alpha" | "beta" | "ink" | "fill";

const CIRCLE_TONES: Tone[] = ["alpha", "beta", "fill"];
/** Angles shown equal share a colour, as in Byrne; an angle equal to no other has one of its own. */
const ANGLE_TONES: Tone[] = ["beta", "alpha", "fill", "ink"];
/** Lines shown equal that no circle colours (I.4's sides): a colour a pair. */
const LINE_TONES: Tone[] = ["beta", "alpha", "fill"];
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
 * radius of exactly one circle takes that circle's colour; a segment that is a
 * radius of none takes the colour of a segment it is proven equal to; anything
 * else is ink. Helper circles (from a reused proposition) don't take part.
 */
/** `concluded`: as at the conclusion, where what it shows equal shares a colour too (I.6's AB, AC). */
export function tones(model: ProofModel, concluded = false): Map<string, Tone> {
  const result = new Map<string, Tone>();
  const circles = model.objects.filter((o): o is Circle => o.kind === "circle");
  // Circles take the palette in turn; equal circles, their drawn radii shown equal (My own 1's DH = EK),
  // take one colour, as equal lines do.
  const radiusOf = (c: Circle) =>
    model.objects.find((o) => o.kind === "segment" && o.ends.includes(c.center) && o.ends.includes(c.through))?.id;
  const equalLines = equalityGroups(model, concluded);
  let unused = 0;
  circles.forEach((c, i) => {
    const r = radiusOf(c);
    const group = r ? equalLines.find((g) => g.includes(r)) : undefined;
    const twin = circles.slice(0, i).find((d) => {
      const s = radiusOf(d);
      return !!s && s !== r && !!group?.includes(s);
    });
    result.set(c.id, twin ? result.get(twin.id)! : (CIRCLE_TONES[unused++] ?? "ink"));
  });

  const isRadius = (s: Segment, c: Circle) =>
    (s.ends[0] === c.center && liesOn(model.objects, s.ends[1], c)) ||
    (s.ends[1] === c.center && liesOn(model.objects, s.ends[0], c));

  const radiusOfNone = new Set<string>();
  for (const o of model.objects) {
    if (o.kind === "segment") {
      const of = circles.filter((c) => isRadius(o, c));
      result.set(o.id, of.length === 1 ? result.get(of[0].id)! : "ink");
      if (of.length === 0) radiusOfNone.add(o.id);
    }
    if (o.kind === "extension") result.set(o.id, "ink");
    // A triangle built is yellow, as Byrne fills it; triangles given to a theorem are left open.
    if (o.kind === "triangle") result.set(o.id, o.introducedAt === 0 ? "ink" : "fill");
  }
  // What calls build inside (I.1's circles in I.2) is drawn in ink; opened, in its own colours.
  for (const h of callInternals(model)) result.set(h.id, h.kind === "triangle" ? "fill" : "ink");
  // Lines shown equal share a colour: a circle's, through a radius, or else one of their own, given
  // in the order the proof states them (I.4: AB = DE red, AC = DF blue, then BC = EF yellow).
  const groups = equalityGroups(model, concluded);
  const said = model.steps.flatMap((s) => (s.kind === "given" ? (s.conditions ?? []) : s.kind === "claim" ? [s.claim] : []));
  const first = (g: string[]) => {
    const i = said.findIndex((e) => g.includes(e.left) || g.includes(e.right));
    return i < 0 ? Infinity : i;
  };
  let own = 0;
  for (const group of [...groups].sort((a, b) => first(a) - first(b))) {
    const lines = group.filter((id) => radiusOfNone.has(id));
    const colour = group.map((id) => result.get(id)).find((t) => t && t !== "ink") ?? (lines.length > 1 ? LINE_TONES[own++ % LINE_TONES.length] : undefined);
    if (colour) for (const id of lines) result.set(id, colour);
  }
  // Angles: those claimed equal, or compared equal in two triangles (I.4), take one colour a pair.
  const angles = new Set(model.objects.filter((o) => o.kind === "angle").map((o) => o.id));
  const pairs = model.steps.flatMap((s) =>
    s.kind === "given"
      ? (s.conditions ?? [])
      : s.kind !== "claim"
        ? []
        : [s.claim, ...(s.grounds?.kind === "triangles" && s.grounds.angle ? [s.grounds.angle] : [])],
  );
  // Right angles shown so together (I.13's CBE, EBD) are a pair too.
  for (const s of model.steps) if (s.kind === "right") pairs.push({ kind: "eq", left: s.angles[0], right: s.angles[1] });
  // Colours in turn, skipping one an angle at the same vertex already has, where another is free:
  // two angles side by side in one colour would read as one (I.5's FBC and CBG at B).
  const vertexOf = new Map(model.objects.flatMap((o) => (o.kind === "angle" ? [[o.id, o.vertex] as const] : [])));
  let next = 0;
  const toneFor = (ids: string[]) => {
    const near = new Set([...result].filter(([id]) => angles.has(id) && ids.some((x) => vertexOf.get(x) === vertexOf.get(id))).map(([, t]) => t));
    const free = [...ANGLE_TONES.keys()].map((i) => (next + i) % ANGLE_TONES.length).find((i) => !near.has(ANGLE_TONES[i]));
    const i = free ?? next % ANGLE_TONES.length;
    next = i + 1;
    return ANGLE_TONES[i];
  };
  for (const p of pairs) {
    if (!angles.has(p.left) || !angles.has(p.right) || result.has(p.left)) continue;
    const t = toneFor([p.left, p.right]);
    result.set(p.left, t).set(p.right, t);
  }
  // Every other angle a colour of its own, in turn, so that angles taken together (I.13) tell apart.
  for (const id of angles) if (!result.has(id)) result.set(id, toneFor([id]));
  for (const h of callInternals(model)) if (h.kind === "angle") result.set(h.id, "alpha");
  return result;
}

interface Parts {
  /** The object this element belongs to (for a tick mark: its segment). */
  object: string;
  introducedAt: number;
  /** Built inside a call (I.2 inside I.3): drawn only when the call is opened. */
  inside?: boolean;
  /** The shape is a text label placed at a point (the named end of a produced line). */
  textAt?: boolean;
  /** For a point on a line (or a line's end): that line, to place the label clear of it. */
  line?: string;
  /** A segment only named by a claim: drawn under the others, longest first. */
  overlay?: boolean;
  shape: SVGElement;
  label?: SVGTextElement;
  /** An invisible, wider shape that catches the pointer, for hovering thin lines. */
  hit?: SVGElement;
  halo?: SVGCircleElement;
  handle?: SVGCircleElement;
  /** A point a case supposes, not free otherwise: its handle works only while the case is drawn. */
  supposed?: boolean;
}

/** What the proof is showing: which steps are drawn, and which objects stand out. */
export interface View {
  /** Objects introduced at or before this step are drawn. */
  reach: number;
  /** Objects mentioned by the step in focus. */
  highlight: Set<string>;
  /** Fade everything else (while a step is hovered). */
  dim: boolean;
  /** When set, only these objects are drawn, whatever the reach (a reused proposition, opened). */
  only?: Set<string>;
  /** Objects drawn faint, as context. */
  faint?: Set<string>;
  /** Colours that replace the figure's own (a reused proposition drawn in its own colours). */
  tones?: Map<string, Tone>;
  /**
   * What the stop in view names. When set, an angle is marked only while it is named, as Byrne
   * marks on each page only the angles it speaks of (I.13's B would carry five at once).
   */
  named?: Set<string>;
  /** Points a case supposes, drawn as it supposes them now: the reader may move them. */
  movable?: Set<string>;
}

// ---- Framing -----------------------------------------------------------------
// The figure is drawn through a camera: view = (model − origin) × scale. It starts at HOME, the
// author's framing. After a drag (never during one) the app may move it so the construction fits.

export interface Camera {
  ox: number;
  oy: number;
  s: number;
}
export const HOME: Camera = { ox: 0, oy: 0, s: 1 };

/** A box in model coordinates. */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Room kept around the construction, in view units (labels sit outside points and circles). */
const FIT_MARGIN = 44;

/**
 * Where the camera should be for this construction. HOME whenever everything fits it; otherwise the
 * current framing if it still holds everything without being much too wide; otherwise a new one,
 * centred, never zoomed in past HOME.
 */
export function frameFor(box: Box | null, current: Camera): Camera {
  if (!box) return current;
  const W = VIEW.width;
  const H = VIEW.height;
  const m = FIT_MARGIN - 0.5; // a little slack, so a framing that was fitted exactly still counts
  const fits = (c: Camera) =>
    (box.x0 - c.ox) * c.s >= m &&
    (box.y0 - c.oy) * c.s >= m &&
    (box.x1 - c.ox) * c.s <= W - m &&
    (box.y1 - c.oy) * c.s <= H - m;
  if (fits(HOME)) return HOME;
  const w = Math.max(box.x1 - box.x0, 1);
  const h = Math.max(box.y1 - box.y0, 1);
  const needed = Math.min((W - 2 * FIT_MARGIN) / w, (H - 2 * FIT_MARGIN) / h);
  // Keep the current framing while it holds everything and is not more than ~1.6× too wide.
  if (fits(current) && current.s >= needed * 0.6) return current;
  const sc = Math.min(1, needed);
  const cx = (box.x0 + box.x1) / 2;
  const cy = (box.y0 + box.y1) / 2;
  return { ox: cx - W / 2 / sc, oy: cy - H / 2 / sc, s: sc };
}

export const sameCamera = (a: Camera, b: Camera) =>
  Math.abs(a.ox - b.ox) < 0.5 && Math.abs(a.oy - b.oy) < 0.5 && Math.abs(a.s - b.s) < 1e-3;

export interface Figure {
  render(scene: Scene, view: View): void;
  /** Draw through this camera (the last scene again). */
  setCamera(c: Camera): void;
  /** What is drawn now, in model coordinates. */
  bounds(): Box | null;
}

export function createFigure(
  container: HTMLElement,
  model: ProofModel,
  onDrag: (pointId: string, p: Vec) => void,
  /** The pointer is over an object of the figure (null: over none). */
  onHover: (id: string | null) => void = () => {},
  /** A drag starts or ends (to frame the figure only once it is over). */
  onDragState: (dragging: boolean) => void = () => {},
): Figure {
  let camera: Camera = HOME;
  const toModel = (p: Vec): Vec => vec(camera.ox + p.x / camera.s, camera.oy + p.y / camera.s);
  const T = (p: Vec): Vec => vec((p.x - camera.ox) * camera.s, (p.y - camera.oy) * camera.s);
  const tone = tones(model);
  const root = svg(
    "svg",
    {
      viewBox: `0 0 ${VIEW.width} ${VIEW.height}`,
      role: "img",
      "aria-label": `Figure for ${propositionName(model.id)}`,
    },
    container,
  );

  // Layers, back to front.
  const layer = (name: string) => svg("g", { class: `layer-${name}` }, root);
  const fills = layer("fills");
  const wedges = layer("angles");
  const lines = layer("lines");
  const overlays = layer("overlays");
  const segs = layer("segments");
  const ghosts = layer("ghosts");
  const points = layer("points");
  const labels = layer("labels");
  // Hit areas, back to front: a triangle's inside, circles, lines (longest first, so the shortest
  // of lines lying along each other wins: AL over DE), points.
  const hits = layer("hits");
  const hitLayer = (name: string) => svg("g", { class: `hits-${name}` }, hits);
  const hitFills = hitLayer("fills");
  const hitCircles = hitLayer("circles");
  const hitLines = hitLayer("lines");
  const hitPoints = hitLayer("points");
  const handles = layer("handles");

  const hitArea = (tag: "polygon" | "circle" | "line", id: string, into: SVGElement) => {
    const node = svg(tag, { class: `fig-hit${tag === "polygon" ? " is-area" : ""}` }, into);
    node.addEventListener("pointerenter", (e) => !dragging && (e as PointerEvent).pointerType === "mouse" && onHover(id));
    node.addEventListener("pointerleave", () => !dragging && onHover(null));
    return node;
  };

  const parts = new Map<string, Parts>();
  // Angles shown right (Def. 10) keep their wedge, marked with a small corner cut in the paper.
  const right = new Set(model.steps.flatMap((s) => (s.kind === "right" ? s.angles : [])));
  // This proof's objects, and what its calls build inside (drawn when a call is opened), labelled as named here.
  const internals = callInternals(model);
  const inside = new Set(internals.map((o) => o.id));
  const all: GeoObject[] = [...model.objects, ...internals];
  const named = new Map(internals.map((o) => [o.id, o.label]));
  const nameOf = (id: string) => named.get(id) ?? id;
  const byKind = (k: GeoObject["kind"]) => all.filter((o) => o.kind === k);
  const label = (text: string, t: Tone) => {
    const node = svg("text", { class: `fig-label fill-${t}` }, labels);
    node.textContent = text;
    return node;
  };

  // pathLength = 1 lets circles and lines "draw themselves in" with one CSS rule.
  const drawn = { pathLength: 1 };

  for (const o of byKind("triangle")) {
    const shape = svg("polygon", { class: `fig-fill fill-${tone.get(o.id)}` }, fills);
    parts.set(o.id, { object: o.id, introducedAt: o.introducedAt, inside: inside.has(o.id), shape, hit: hitArea("polygon", o.id, hitFills) });
  }
  // Angles, as Byrne draws them: a coloured wedge at the vertex.
  for (const o of byKind("angle")) {
    const shape = right.has(o.id) ? svg("g", { class: `fig-angle fill-${tone.get(o.id)}` }, wedges) : svg("path", { class: `fig-angle fill-${tone.get(o.id)}` }, wedges);
    if (right.has(o.id)) {
      svg("path", {}, shape);
      svg("path", { class: "fig-right" }, shape);
    }
    const hit = svg("path", { class: "fig-hit is-area" }, hitFills);
    hit.addEventListener("pointerenter", (e) => !dragging && e.pointerType === "mouse" && onHover(o.id));
    hit.addEventListener("pointerleave", () => !dragging && onHover(null));
    parts.set(o.id, { object: o.id, introducedAt: o.introducedAt, inside: inside.has(o.id), shape, hit });
  }
  // A called proposition's circles: drawn when it is opened (on the page, a call is one step).
  for (const o of internals) {
    if (o.kind !== "circle") continue;
    const shape = svg("circle", { class: "fig-helper stroke-ink" }, lines);
    parts.set(o.id, { object: o.id, introducedAt: o.introducedAt, inside: true, shape });
  }
  for (const o of model.objects) {
    if (o.kind !== "circle") continue;
    const t = tone.get(o.id)!;
    const shape = svg("circle", { class: `fig-circle draw stroke-${t}`, ...drawn }, lines);
    const hit = hitArea("circle", o.id, hitCircles);
    parts.set(o.id, { object: o.id, introducedAt: o.introducedAt, shape, label: label(o.id, t), hit });
  }
  for (const o of byKind("extension")) {
    const shape = svg("line", { class: "fig-extension draw stroke-ink", ...drawn }, lines);
    parts.set(o.id, { object: o.id, introducedAt: o.introducedAt, inside: inside.has(o.id), shape, hit: hitArea("line", o.id, hitLines) });
  }
  // Later segments first, so the given one sits on top. Segments only named by claims (BG, DL…)
  // lie along other lines: they go underneath, so the triangle's sides stay visible on top of them.
  const segments = (byKind("segment") as Segment[]).sort((a, b) => b.introducedAt - a.introducedAt);
  for (const o of segments) {
    const kind = o.overlay ? " is-overlay" : o.introducedAt === 0 ? " is-given" : "";
    const shape = svg("line", { class: `fig-segment draw stroke-${tone.get(o.id)}${kind}`, ...drawn }, o.overlay ? overlays : segs);
    const hit = hitArea("line", o.id, hitLines);
    parts.set(o.id, { object: o.id, introducedAt: o.introducedAt, inside: inside.has(o.id), shape, overlay: o.overlay, hit });
  }
  // A triangle moved onto another (I.4): a copy of it, in its colours, that glides into place.
  for (const o of byKind("superposition")) {
    if (o.kind !== "superposition") continue;
    const shape = svg("g", { class: "fig-ghost" }, ghosts);
    svg("polygon", { class: "fig-ghost-fill" }, shape);
    const [a, b, c] = o.moving;
    for (const [x, y] of [[a, b], [b, c], [c, a]]) {
      const side = all.find((s) => s.kind === "segment" && s.ends.includes(x) && s.ends.includes(y));
      svg("line", { class: `fig-ghost-side stroke-${side ? tone.get(side.id) : "ink"}` }, shape);
    }
    parts.set(o.id, { object: o.id, introducedAt: o.introducedAt, shape });
  }
  // Equal-length tick marks: one per segment, from the first claim that mentions it.
  model.steps.forEach((step, i) => {
    if (step.kind !== "claim") return;
    for (const id of step.objects) {
      if (parts.has(`tick:${id}`) || !model.objects.some((o) => o.id === id && o.kind === "segment")) continue;
      const shape = svg("line", { class: "fig-tick stroke-ink" }, lines);
      parts.set(`tick:${id}`, { object: id, introducedAt: i, shape });
    }
  });
  const relaxable = new Set(casesOf(model).flatMap((c) => c.relaxes.map((o) => o.id)));
  for (const o of all) {
    if (isFree(o) && !inside.has(o.id)) {
      const halo = svg("circle", { class: "fig-halo", r: 15 }, points);
      const shape = svg("circle", { class: "fig-point is-free", r: 6.5 }, points);
      const handle = svg("circle", { class: "fig-handle", r: 24 }, handles);
      handle.addEventListener("pointerdown", (e) => startDrag(o.id, e, halo));
      handle.addEventListener("pointerenter", (e) => !dragging && e.pointerType === "mouse" && onHover(o.id));
      handle.addEventListener("pointerleave", () => !dragging && onHover(null));
      parts.set(o.id, { object: o.id, introducedAt: o.introducedAt, shape, halo, handle, label: label(o.id, "ink") });
    } else if (o.kind === "meet" || o.kind === "result" || o.kind === "polar" || o.kind === "apex" || o.kind === "raised") {
      const shape = svg("circle", { class: "fig-point is-derived", r: 6 }, points);
      // A point a case supposes (I.7's D, I.14's D): a handle, for while the case is drawn.
      if (relaxable.has(o.id)) {
        const halo = svg("circle", { class: "fig-halo", r: 15 }, points);
        const handle = svg("circle", { class: "fig-handle", r: 24 }, handles);
        handle.addEventListener("pointerdown", (e) => startDrag(o.id, e, halo));
        parts.set(o.id, { object: o.id, introducedAt: o.introducedAt, shape, halo, handle, supposed: true, label: label(nameOf(o.id), "ink") });
        continue;
      }
      const line = o.kind !== "meet" ? undefined : o.on.find((id) => all.some((x) => x.id === id && (x.kind === "extension" || x.kind === "segment")));
      const hit = hitArea("circle", o.id, hitPoints);
      hit.setAttribute("r", "14");
      const at = { object: o.id, introducedAt: o.introducedAt, inside: inside.has(o.id) };
      parts.set(o.id, { ...at, shape, label: label(nameOf(o.id), "ink"), line, hit });
    } else if (o.kind === "end") {
      const shape = label(nameOf(o.id), "ink");
      shape.classList.add("is-end");
      parts.set(o.id, { object: o.id, introducedAt: o.introducedAt, inside: inside.has(o.id), shape, textAt: true, line: o.line });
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
    onDragState(true);
  }
  root.addEventListener("pointermove", (e) => {
    if (dragging?.pointerId === e.pointerId) onDrag(dragging.id, toModel(toView(e)));
  });
  const endDrag = (e: PointerEvent) => {
    if (dragging?.pointerId !== e.pointerId) return;
    dragging.halo.classList.remove("is-active");
    root.classList.remove("is-dragging");
    dragging = null;
    onDragState(false);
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

  // What a case supposed builds (I.14's BE) goes when the case ends in absurdity.
  const cases = casesOf(model);
  const ended = (at: number, reach: number) => cases.some((c) => at >= c.from && at <= c.to && reach > c.to);
  const angleIds = new Set(model.objects.filter((o) => o.kind === "angle").map((o) => o.id));
  const isVisible = (key: string, part: Parts, view: View) =>
    view.only
      ? view.only.has(part.object) && !key.startsWith("tick:")
      : part.introducedAt <= view.reach && !part.inside && !ended(part.introducedAt, view.reach) && (!view.named || !angleIds.has(part.object) || view.named.has(part.object));

  /** The scene as seen through the camera. */
  const through = (scene: Scene): Scene => {
    const out: Scene = new Map();
    for (const [id, sh] of scene) {
      if (!sh) out.set(id, sh);
      else if (sh.kind === "point") out.set(id, { ...sh, p: T(sh.p) });
      else if (sh.kind === "segment") out.set(id, { ...sh, a: T(sh.a), b: T(sh.b) });
      else if (sh.kind === "ray") out.set(id, { ...sh, a: T(sh.a), b: T(sh.b), end: T(sh.end) });
      else if (sh.kind === "circle") out.set(id, { ...sh, c: T(sh.c), r: sh.r * camera.s });
      else if (sh.kind === "angle") out.set(id, { ...sh, v: T(sh.v), a: T(sh.a), b: T(sh.b) });
      else if (sh.kind === "motion") out.set(id, { ...sh, from: sh.from.map(T) as typeof sh.from, to: sh.to.map(T) as typeof sh.to });
      else out.set(id, { ...sh, pts: sh.pts.map(T) as typeof sh.pts });
    }
    return out;
  };

  let last: { scene: Scene; view: View } | null = null;
  let box: Box | null = null;

  function render(scene: Scene, view: View) {
    last = { scene, view };
    // What is drawn, in model coordinates: what framing has to hold.
    const xs: number[] = [];
    const ys: number[] = [];
    const add2 = (p: Vec, r = 0) => {
      xs.push(p.x - r, p.x + r);
      ys.push(p.y - r, p.y + r);
    };
    for (const [key, part] of parts) {
      const sh = scene.get(part.object);
      if (!sh || key.startsWith("tick:") || !isVisible(key, part, view)) continue;
      if (sh.kind === "point") add2(sh.p);
      else if (sh.kind === "segment") (add2(sh.a), add2(sh.b));
      else if (sh.kind === "ray") (add2(sh.a), add2(sh.end));
      else if (sh.kind === "circle") add2(sh.c, sh.r);
      else if (sh.kind === "angle") add2(sh.v);
      else if (sh.kind === "motion") sh.to.forEach((p) => add2(p));
      else sh.pts.forEach((p) => add2(p));
    }
    box = xs.length ? { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) } : null;
    draw(through(scene), view);
  }

  function draw(scene: Scene, view: View) {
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

    // A point's letter goes in the widest gap between the lines and circles through it: each line
    // leaves the point in one or two directions, each circle along its tangent, both ways. With nothing
    // through it, the letter is pushed away from the figure. Ties lean away from the figure too.
    const curves = [...parts].flatMap(([key, part]) => {
      const sh = scene.get(part.object);
      if (!sh || key.startsWith("tick:") || !isVisible(key, part, view)) return [];
      return sh.kind === "segment" || sh.kind === "ray" || sh.kind === "circle" ? [sh] : [];
    });
    /** The angles drawn at a point: where each starts, and how far it turns. */
    const wedgesAt = (p: Vec): [number, number][] =>
      [...parts].flatMap(([key, part]) => {
        const sh = scene.get(part.object);
        if (sh?.kind !== "angle" || dist(sh.v, p) > 1e-6 || !isVisible(key, part, view)) return [];
        const a1 = Math.atan2(sh.a.y - p.y, sh.a.x - p.x);
        const a2 = Math.atan2(sh.b.y - p.y, sh.b.x - p.x);
        return [[a1, Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1))] as [number, number]];
      });
    const labelSpot = (p: Vec): Vec => {
      const near = 1.5;
      const dirs: number[] = [];
      for (const c of curves) {
        if (c.kind === "circle") {
          const d = dist(p, c.c);
          if (d > 1e-6 && Math.abs(d - c.r) < near) {
            const a = Math.atan2(p.y - c.c.y, p.x - c.c.x);
            dirs.push(a + Math.PI / 2, a - Math.PI / 2);
          }
          continue;
        }
        const a = c.a;
        const b = c.kind === "ray" ? c.end : c.b;
        const ab = sub(b, a);
        const len = Math.hypot(ab.x, ab.y);
        if (len < 1e-6) continue;
        const t = ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / (len * len);
        if (t < -0.01 || t > 1.01 || dist(p, add(a, scale(ab, t))) > near) continue;
        const angle = Math.atan2(ab.y, ab.x);
        if (t * len > near) dirs.push(angle + Math.PI); // the line goes on towards a
        if ((1 - t) * len > near) dirs.push(angle); // and towards b
      }
      if (!dirs.length) return awayFrom(centroid, p, 26);
      const TAU = 2 * Math.PI;
      const sorted = dirs.map((d) => ((d % TAU) + TAU) % TAU).sort((x, y) => x - y);
      const away = Math.atan2(p.y - centroid.y, p.x - centroid.x);
      let best = { score: -1, mid: 0 };
      sorted.forEach((d, i) => {
        const next = i + 1 < sorted.length ? sorted[i + 1] : sorted[0] + TAU;
        const gap = next - d;
        const mid = d + gap / 2;
        // A gap an angle's wedge fills (I.15's vertical angles at E) is a poor place for a letter.
        const filled = wedgesAt(p).some(([a1, d]) => {
          const t = Math.atan2(Math.sin(mid - a1), Math.cos(mid - a1));
          return d > 0 ? t > 0 && t < d : t < 0 && t > d;
        });
        const score = gap * (1 + 0.25 * Math.cos(mid - away)) * (filled ? 0.3 : 1);
        if (score > best.score) best = { score, mid };
      });
      return inFrame(add(p, vec(Math.cos(best.mid) * 22, Math.sin(best.mid) * 22)));
    };

    /** Where a circle's name goes: around it at `gap` from its centre, away from the figure and from what is drawn there. */
    const circleLabelSpot = (c: Vec, gap: number): Vec => {
      const away = dist(c, centroid) < 1e-6 ? -Math.PI / 2 : Math.atan2(c.y - centroid.y, c.x - centroid.x);
      const clearance = (p: Vec) =>
        Math.min(
          Infinity,
          ...curves.map((k) => {
            if (k.kind === "circle") return Math.abs(dist(p, k.c) - k.r);
            const [a, b] = [k.a, k.kind === "ray" ? k.end : k.b];
            const ab = sub(b, a);
            const t = Math.max(0, Math.min(1, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / Math.max(ab.x * ab.x + ab.y * ab.y, 1e-12)));
            return dist(p, add(a, scale(ab, t)));
          }),
        );
      // Points too: their letters sit beside them (My own 1's G, where δ's name would go).
      const dots = [...parts].flatMap(([key, part]) => {
        const sh = scene.get(part.object);
        return sh?.kind === "point" && isVisible(key, part, view) ? [sh.p] : [];
      });
      const crowded = (p: Vec) => clearance(p) < 14 || dots.some((d) => dist(d, p) < 44);
      let best = { score: -Infinity, p: awayFrom(centroid, c, gap) };
      for (let i = 0; i < 24; i++) {
        const turn = away + (i * Math.PI) / 12;
        const p = add(c, vec(Math.cos(turn) * gap, Math.sin(turn) * gap));
        // Facing away counts; being on a line or by a point, much more.
        const score = Math.cos(turn - away) + (crowded(p) ? -4 : 0);
        if (score > best.score) best = { score, p };
      }
      return inFrame(best.p);
    };

    // A line's direction, for labels of points on it.
    const along = (lineId: string | undefined): Vec | null => {
      const l = lineId ? scene.get(lineId) : null;
      if (l?.kind !== "ray" && l?.kind !== "segment") return null;
      const d = Math.max(dist(l.a, l.b), 1e-6);
      return vec((l.b.x - l.a.x) / d, (l.b.y - l.a.y) / d);
    };

    // Overlays: longest first, so a shorter one lying along a longer one stays visible.
    const lengthOf = (id: string) => {
      const s = scene.get(id);
      return s?.kind === "segment" ? dist(s.a, s.b) : 0;
    };
    [...parts.values()]
      .filter((p) => p.overlay)
      .sort((a, b) => lengthOf(b.object) - lengthOf(a.object))
      .forEach((p) => overlays.appendChild(p.shape));
    const reachOf = (id: string) => {
      const s = scene.get(id);
      return s?.kind === "segment" ? dist(s.a, s.b) : s?.kind === "ray" ? dist(s.a, s.end) : 0;
    };
    const order = [...parts.values()]
      .filter((p) => p.hit?.parentNode === hitLines)
      .sort((a, b) => reachOf(b.object) - reachOf(a.object))
      .map((p) => p.hit!);
    // Moving a node under the pointer fires leave and enter again: only reorder when needed.
    if (order.some((node, i) => hitLines.children[i] !== node)) hitLines.append(...order);

    for (const [key, part] of parts) {
      const s = scene.get(part.object) ?? null;
      const nodes = [part.shape, part.label, part.halo, part.handle, part.hit];
      for (const node of nodes) show(node, s !== null);
      if (!s) continue;

      // Colours: the figure's own, unless the view gives others.
      const t = view.tones?.get(part.object) ?? tone.get(part.object);
      if (t && !key.startsWith("tick:")) {
        for (const node of [part.shape, part.label]) {
          if (!node) continue;
          for (const c of [...node.classList]) if (/^(stroke|fill)-/.test(c)) node.classList.replace(c, c.replace(/-.*/, `-${t}`));
        }
      }
      root.classList.toggle("is-opened", view.only !== undefined);

      const visible = isVisible(key, part, view);
      const lit = view.highlight.has(part.object);
      const faint = view.faint?.has(part.object) ?? false;
      // A supposed point's handle, only while its case is drawn.
      const held = !!part.supposed && !view.movable?.has(part.object);
      for (const node of nodes) {
        node?.classList.toggle("is-hidden", !visible || (held && (node === part.halo || node === part.handle)));
        node?.classList.toggle("is-lit", visible && lit);
        node?.classList.toggle("is-dim", visible && ((view.dim && !lit) || faint));
      }

      if (key.startsWith("tick:") && s.kind === "segment") {
        // A short stroke across the middle of the segment.
        const mid = scale(add(s.a, s.b), 0.5);
        const d = Math.max(dist(s.a, s.b), 1e-6);
        const n = vec(-(s.b.y - s.a.y) / d, (s.b.x - s.a.x) / d);
        const p1 = add(mid, scale(n, 9));
        const p2 = add(mid, scale(n, -9));
        place(part.shape, { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y });
        continue;
      }

      switch (s.kind) {
        case "point": {
          const u = along(part.line);
          if (part.textAt) {
            // The end of a produced line: just past it, in the line's direction.
            const at = inFrame(u ? add(s.p, scale(u, 14)) : s.p);
            place(part.shape, { x: at.x, y: at.y });
            break;
          }
          for (const node of [part.shape, part.halo, part.handle, part.hit]) if (node) place(node, { cx: s.p.x, cy: s.p.y });
          const at = labelSpot(s.p);
          if (part.label) place(part.label, { x: at.x, y: at.y });
          break;
        }
        case "segment":
          for (const node of [part.shape, part.hit]) if (node) place(node, { x1: s.a.x, y1: s.a.y, x2: s.b.x, y2: s.b.y });
          break;
        case "ray":
          for (const node of [part.shape, part.hit]) if (node) place(node, { x1: s.a.x, y1: s.a.y, x2: s.end.x, y2: s.end.y });
          break;
        case "circle": {
          for (const node of [part.shape, part.hit]) if (node) place(node, { cx: s.c.x, cy: s.c.y, r: s.r });
          // Just outside the circle, on its far side from the figure, clear of the lines and circles
          // drawn there (My own 1's γ, centred where the figure is, has no far side).
          const at = circleLabelSpot(s.c, s.r + 20);
          if (part.label) place(part.label, { x: at.x, y: at.y });
          break;
        }
        case "triangle":
          for (const node of [part.shape, part.hit])
            if (node) place(node, { points: s.pts.map((p) => `${p.x},${p.y}`).join(" ") });
          break;
        case "angle":
          const radius = wedgeRadius(part.object, s, scene, view);
          part.shape.dataset.radius = String(radius);
          const d = wedge(s, radius);
          if (right.has(part.object)) {
            const [arc, mark] = [...part.shape.children] as SVGElement[];
            place(arc, { d });
            place(mark, { d: rightMark(s) });
          } else place(part.shape, { d });
          if (part.hit) place(part.hit, { d });
          break;
        case "motion": {
          // Drawn where the triangle is, and carried onto the other by one rigid motion: A to D, AB along DE.
          const [poly, ...sides] = [...part.shape.children] as SVGElement[];
          const pts = s.from;
          place(poly, { points: pts.map((p) => `${p.x},${p.y}`).join(" ") });
          sides.forEach((line, i) => {
            const [p, q] = [pts[i], pts[(i + 1) % 3]];
            place(line, { x1: p.x, y1: p.y, x2: q.x, y2: q.y });
          });
          const turn = Math.atan2(s.to[1].y - s.to[0].y, s.to[1].x - s.to[0].x) - Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
          const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
          const e = s.to[0].x - (cos * pts[0].x - sin * pts[0].y);
          const f = s.to[0].y - (sin * pts[0].x + cos * pts[0].y);
          const g = part.shape as SVGGElement;
          const target = `matrix(${cos}, ${sin}, ${-sin}, ${cos}, ${e}, ${f})`;
          if (!visible) {
            g.style.transform = "";
            g.dataset.shown = "";
          } else if (!g.dataset.shown) {
            // Just shown: start on the triangle itself, then glide.
            g.style.transition = "none";
            g.style.transform = "matrix(1, 0, 0, 1, 0, 0)";
            void g.getBoundingClientRect();
            g.style.transition = "";
            g.style.transform = target;
            g.dataset.shown = "1";
          } else g.style.transform = target;
          break;
        }
      }
    }
    // Wider bands under narrower wedges, whatever the order they came in (I.18's ABC around ABD).
    const wedges = [...parts.values()].filter((p) => p.shape.classList.contains("fig-angle")).map((p) => p.shape);
    const layer = wedges[0]?.parentNode;
    const byRadius = [...wedges].sort((a, b) => Number(b.dataset.radius ?? 0) - Number(a.dataset.radius ?? 0));
    const now = [...(layer?.children ?? [])].filter((n) => (n as SVGElement).classList.contains("fig-angle"));
    if (layer && wedges.every((w) => w.parentNode === layer) && byRadius.some((w, i) => now[i] !== w)) {
      // Moved after everything else of theirs in the layer, in order; other nodes keep their places.
      const anchor = now[now.length - 1]?.nextSibling ?? null;
      for (const w of byRadius) layer.insertBefore(w, anchor);
    }
  }

  /**
   * A wedge's radius: the same for every angle, and larger for an angle drawn around others at its
   * vertex (BAC around its halves), so the whole shows as a band outside them.
   */
  function wedgeRadius(id: string, s: Extract<Shape, { kind: "angle" }>, scene: Scene, view: View): number {
    const span = (x: typeof s) => {
      const a1 = Math.atan2(x.a.y - x.v.y, x.a.x - x.v.x);
      const a2 = Math.atan2(x.b.y - x.v.y, x.b.x - x.v.x);
      return { a1, d: Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1)) };
    };
    const outer = span(s);
    const within = (x: number) => {
      const t = Math.atan2(Math.sin(x - outer.a1), Math.cos(x - outer.a1));
      return outer.d > 0 ? t >= -1e-6 && t <= outer.d + 1e-6 : t <= 1e-6 && t >= outer.d - 1e-6;
    };
    let inner = 0;
    for (const [key, part] of parts) {
      const o = scene.get(part.object);
      if (part.object === id || o?.kind !== "angle" || dist(o.v, s.v) > 1e-6 || !isVisible(key, part, view)) continue;
      const sp = span(o);
      if (Math.abs(sp.d) < Math.abs(outer.d) - 1e-6 && within(sp.a1) && within(sp.a1 + sp.d)) inner++;
    }
    return 46 + 20 * Math.min(inner, 1);
  }

  return {
    render,
    setCamera(c: Camera) {
      camera = c;
      if (last) draw(through(last.scene), last.view);
    },
    bounds: () => box,
  };
}

/**
 * A right angle's mark: the two edges facing the vertex of a small square set just off it, drawn
 * in the paper's colour over the wedge, as if cut out of it.
 */
function rightMark(s: { v: Vec; a: Vec; b: Vec }): string {
  const [gap, side] = [8, 12];
  const unit = (p: Vec) => scale(sub(p, s.v), 1 / Math.max(dist(s.v, p), 1e-6));
  const [u, w] = [unit(s.a), unit(s.b)];
  const o = add(s.v, scale(add(u, w), gap));
  const [p, q] = [add(o, scale(u, side)), add(o, scale(w, side))];
  return `M ${p.x} ${p.y} L ${o.x} ${o.y} L ${q.x} ${q.y}`;
}

/** The path of an angle's wedge: from the vertex, out along one arm, round to the other. */
function wedge(s: { v: Vec; a: Vec; b: Vec }, radius: number): string {
  // Never past the shorter arm.
  const r = Math.min(radius, dist(s.v, s.a) * 0.8, dist(s.v, s.b) * 0.8);
  const arm = (p: Vec) => add(s.v, scale(sub(p, s.v), r / Math.max(dist(s.v, p), 1e-6)));
  const [p, q] = [arm(s.a), arm(s.b)];
  // The angle is less than two right angles: sweep the short way round.
  const sweep = (s.a.x - s.v.x) * (s.b.y - s.v.y) - (s.a.y - s.v.y) * (s.b.x - s.v.x) > 0 ? 1 : 0;
  return `M ${s.v.x} ${s.v.y} L ${p.x} ${p.y} A ${r} ${r} 0 0 ${sweep} ${q.x} ${q.y} Z`;
}
