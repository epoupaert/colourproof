// Laying out a proof's figure: choose where the given points go, so that the figure keeps every
// hypothesis, suggests nothing that is not so, and is good to look at.
//
// Only the free points are variables; everything else follows by construction. A figure is
// scored on three levels, far apart in weight:
//   1. hard: everything can be built, and every hypothesis holds;
//   2. not misleading: no relation looks true that isn't (lines almost equal, almost parallel, a
//      point almost on a line or circle, an angle almost right…), and nothing is about to tip
//      over (a hypothesis barely holding, circles barely meeting);
//   3. aesthetics: no very sharp angles, lengths of one order, points apart, the frame filled.
// A relation that the proof makes true holds exactly in every figure. Its penalty would be
// constant, so exact relations are left out: a score of zero means nothing misleads.

import { dist, sub, vec, type Vec } from "./geometry";
import { evaluate, holds, isFree, type GeoObject, type ProofModel, type Scene, type Shape } from "./model";
import { register } from "./registry";

/** One term of a score: what it is, and how much it costs. */
export interface Term {
  level: "hard" | "misleading" | "aesthetics";
  what: string;
  cost: number;
}

const WEIGHT = { hard: 1e4, misleading: 10, aesthetics: 1 } as const;
/** Below this (relative), a relation is exact: the proof makes it so in every figure. */
const EXACT = 1e-6;
const DEG = Math.PI / 180;
/** Angles a figure should not come close to unless they are so; 180°: three points almost in line. */
const SPECIAL = [30, 45, 60, 90, 120, 135, 150, 180].map((d) => d * DEG);

/** How much a near miss costs: 1 when it is almost exact, 0 from τ on; nothing when it is exact. */
const near = (x: number, tau: number) => (x < EXACT || x >= tau ? 0 : (1 - x / tau) ** 2);
/** How much falling short costs: 0 from τ on, rising to 1 at 0. */
const short = (x: number, tau: number) => (x >= tau ? 0 : (1 - Math.max(x, 0) / tau) ** 2);
/** The same, except at 0 exactly: what the proof makes so (I.2's circles touch at G). */
const shortOfExact = (x: number, tau: number) => (x < EXACT ? 0 : short(x, tau));

interface Line {
  id: string;
  a: Vec;
  b: Vec;
}
interface Round {
  id: string;
  c: Vec;
  r: number;
}

/** A segment's distance to a point. */
function toSegment(p: Vec, a: Vec, b: Vec): number {
  const d = sub(b, a);
  const L = d.x * d.x + d.y * d.y;
  const t = L ? Math.max(0, Math.min(1, ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / L)) : 0;
  return dist(p, vec(a.x + d.x * t, a.y + d.y * t));
}
/** The angle between two directions, in [0, π]. */
function between(u: Vec, v: Vec): number {
  return Math.abs(Math.atan2(u.x * v.y - u.y * v.x, u.x * v.x + u.y * v.y));
}
const same = (p: Vec, q: Vec, size: number) => dist(p, q) < EXACT * size;

/** Everything a scene draws, by kind, with duplicates (a call's own copy of a line) left once. */
function drawn(scene: Scene) {
  const points: { id: string; p: Vec }[] = [];
  const lines: Line[] = [];
  const rounds: Round[] = [];
  for (const [id, s] of scene) {
    if (!s) continue;
    if (s.kind === "point") points.push({ id, p: s.p });
    else if (s.kind === "segment") lines.push({ id, a: s.a, b: s.b });
    else if (s.kind === "ray") lines.push({ id, a: s.a, b: s.end });
    else if (s.kind === "circle") rounds.push({ id, c: s.c, r: s.r });
  }
  const xs = points.map((q) => q.p);
  const size = Math.max(...xs.map((p) => Math.max(...xs.map((q) => dist(p, q)))), 1e-9);
  const once = <T>(list: T[], eq: (x: T, y: T) => boolean) => list.filter((x, i) => list.findIndex((y) => eq(x, y)) === i);
  return {
    size,
    points: once(points, (x, y) => same(x.p, y.p, size)),
    lines: once(lines, (x, y) => (same(x.a, y.a, size) && same(x.b, y.b, size)) || (same(x.a, y.b, size) && same(x.b, y.a, size))),
    rounds: once(rounds, (x, y) => same(x.c, y.c, size) && Math.abs(x.r - y.r) < EXACT * size),
  };
}

/** The proportions of the frame a figure is drawn in. */
const ASPECT = 800 / 600;

/** Score a figure: every term that costs anything, and the total. */
export function score(model: ProofModel, scene: Scene): { total: number; terms: Term[] } {
  const terms: Term[] = [];
  const add = (level: Term["level"], what: string, cost: number) => {
    if (cost > 1e-9) terms.push({ level, what, cost });
  };

  // 1. Hard: everything is built, and every hypothesis holds.
  for (const [id, s] of scene) if (s === null) add("hard", `${id} cannot be built`, 1);
  const drawnNow = drawn(scene);
  const { size, lines, rounds } = drawnNow;
  // A produced line's end is no point of the construction: it stands a fixed way past the last
  // one on the line. It is judged with nothing.
  const ends = lineEnds(model);
  const points = drawnNow.points.filter((q) => !ends.has(q.id));
  for (const h of register(model).capabilities.requires) {
    if (!holds(h, scene)) add("hard", `${h.greater} is not greater than ${h.less}`, 1);
    else {
      // …with room to spare: a hypothesis barely holding is about to tip over.
      const [g, l] = [scene.get(h.greater), scene.get(h.less)].map((s) => (s?.kind === "segment" ? dist(s.a, s.b) : 0));
      add("misleading", `${h.greater} barely greater than ${h.less}`, short(Math.log(g / l), 0.25));
    }
  }

  // 2. Not misleading. Lengths almost equal.
  const lengths = [
    ...lines.filter((l) => scene.get(l.id)?.kind === "segment").map((l) => ({ id: l.id, v: dist(l.a, l.b) })),
    ...rounds.map((r) => ({ id: `radius of ${r.id}`, v: r.r })),
  ];
  for (let i = 0; i < lengths.length; i++)
    for (let j = i + 1; j < lengths.length; j++)
      add("misleading", `${lengths[i].id} almost = ${lengths[j].id}`, near(Math.abs(Math.log(lengths[i].v / lengths[j].v)), 0.25));

  // Lines meeting at a point: angles almost special, or too sharp. Lines apart: almost parallel.
  for (let i = 0; i < lines.length; i++)
    for (let j = i + 1; j < lines.length; j++) {
      const [l, m] = [lines[i], lines[j]];
      const ends = [
        [l.a, l.b, m.a, m.b],
        [l.a, l.b, m.b, m.a],
        [l.b, l.a, m.a, m.b],
        [l.b, l.a, m.b, m.a],
      ].find(([p, , q]) => same(p, q, size));
      if (ends) {
        const [v, x, , y] = ends;
        const theta = between(sub(x, v), sub(y, v));
        if (theta < EXACT) continue; // one line along the other
        // Almost straight is checked more widely: points almost in line read as in line.
        add("misleading", `angle ${l.id}, ${m.id} almost special`, near(Math.min(...SPECIAL.map((s) => Math.abs(theta - s))), 4 * DEG));
        add("misleading", `${l.id} almost in line with ${m.id}`, near(Math.PI - theta, 25 * DEG));
        add("aesthetics", `angle ${l.id}, ${m.id} too sharp`, short(theta, 28 * DEG));
      } else {
        const phi = between(sub(l.b, l.a), sub(m.b, m.a));
        add("misleading", `${l.id} almost parallel to ${m.id}`, near(Math.min(phi, Math.PI - phi), 6 * DEG));
      }
    }

  // A point almost on a line or a circle it is not on.
  for (const { id, p } of points) {
    for (const l of lines) add("misleading", `${id} almost on ${l.id}`, near(toSegment(p, l.a, l.b) / size, 0.08));
    for (const r of rounds) add("misleading", `${id} almost on ${r.id}`, near(Math.abs(dist(p, r.c) - r.r) / size, 0.06));
  }

  // Three points almost in line read as in line, joined or not (I.2: A beside BC, before AB is
  // drawn). Points the proof puts in line are exactly so, and cost nothing.
  const ownPoints = points.filter((q) => !q.id.includes("/"));
  for (let i = 0; i < ownPoints.length; i++)
    for (let j = i + 1; j < ownPoints.length; j++)
      for (let k = j + 1; k < ownPoints.length; k++) {
        const [a, b, c] = [ownPoints[i], ownPoints[j], ownPoints[k]];
        const widest = Math.max(between(sub(b.p, a.p), sub(c.p, a.p)), between(sub(a.p, b.p), sub(c.p, b.p)), between(sub(a.p, c.p), sub(b.p, c.p)));
        add("misleading", `${a.id}, ${b.id}, ${c.id} almost in line`, near(Math.PI - widest, 30 * DEG));
      }

  // Circles almost touching: where they meet is blurred, and about to vanish.
  for (let i = 0; i < rounds.length; i++)
    for (let j = i + 1; j < rounds.length; j++) {
      const [c, d] = [rounds[i], rounds[j]];
      const gap = dist(c.c, d.c);
      add("misleading", `${c.id} almost touching ${d.id}`, near(Math.min(Math.abs(gap - c.r - d.r), Math.abs(gap - Math.abs(c.r - d.r))) / size, 0.05));
    }
  // Where a circle meets a line or a circle, it should cross it cleanly.
  for (const { id, p } of points) {
    const through = rounds.filter((r) => Math.abs(dist(p, r.c) - r.r) < EXACT * size);
    const onLines = lines.filter((l) => toSegment(p, l.a, l.b) < EXACT * size);
    for (const r of through) {
      const normal = sub(p, r.c);
      for (const s of through)
        if (s.id < r.id) add("misleading", `${r.id} and ${s.id} meet at ${id} at a glancing angle`, shortOfExact(Math.min(between(normal, sub(p, s.c)), Math.PI - between(normal, sub(p, s.c))), 25 * DEG));
      for (const l of onLines) {
        // The line crosses the circle at 90° minus its angle with the radius (a radius: square on).
        const a = between(normal, sub(l.b, l.a));
        add("misleading", `${l.id} meets ${r.id} at ${id} at a glancing angle`, shortOfExact(Math.PI / 2 - Math.min(a, Math.PI - a), 25 * DEG));
      }
    }
  }

  // 3. Aesthetics: points apart (with room for their letters), lengths of one order, the frame filled.
  const real = points;
  for (let i = 0; i < real.length; i++)
    for (let j = i + 1; j < real.length; j++)
      add("aesthetics", `${real[i].id} close to ${real[j].id}`, short(dist(real[i].p, real[j].p) / size, 0.12));
  // Every line is a real part of the figure: none so short that it reads as a stub. The proof's own
  // lines are best of one order, as a draughtsman draws them (I.2: AB and BC alike, not a stub
  // and a pole).
  for (const l of lengths) add("aesthetics", `${l.id} short beside the figure`, short(l.v / size, 0.18));
  const own = lengths.filter((l) => !l.id.includes("/")).map((l) => Math.log(l.v));
  if (own.length > 1) {
    const mean = own.reduce((a, b) => a + b, 0) / own.length;
    const spread = Math.sqrt(own.reduce((a, b) => a + (b - mean) ** 2, 0) / own.length);
    add("aesthetics", "lines of different orders", 4 * Math.max(0, spread - 0.3) ** 2);
  }
  const box = bounds(scene);
  const core = bounds(scene, false);
  // The reader meets the figure as given, before anything is built: it should not be lost in a
  // corner of the frame the whole construction will need.
  const given = givenBox(model, scene);
  if (box && given) {
    const diag = (b: typeof box) => Math.hypot(b.x1 - b.x0, b.y1 - b.y0);
    const centre = (b: typeof box) => vec((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2);
    add("aesthetics", "the given figure small in the frame", short(diag(given) / diag(box), 0.5));
    add("aesthetics", "the given figure off-centre", 4 * Math.max(0, dist(centre(given), centre(box)) / diag(box) - 0.12) ** 2);
  }
  if (box && core) {
    const aspect = (box.x1 - box.x0) / Math.max(box.y1 - box.y0, 1e-9);
    add("aesthetics", "does not fill the frame", Math.max(0, Math.abs(Math.log(aspect / ASPECT)) - 0.3) ** 2);
    // The points are what the proof is about: they should not be lost inside their circles.
    const area = (b: typeof box) => (b.x1 - b.x0) * (b.y1 - b.y0);
    add("aesthetics", "points small beside the circles", short(Math.sqrt(area(core) / area(box)), 0.45));
  }

  const total = terms.reduce((t, x) => t + WEIGHT[x.level] * x.cost, 0);
  return { total, terms: terms.sort((x, y) => WEIGHT[y.level] * y.cost - WEIGHT[x.level] * x.cost) };
}

/** The box of the points given to the proof, as the reader first sees them. */
function givenBox(model: ProofModel, scene: Scene) {
  const own = new Map<string, Shape | null>();
  for (const o of model.objects) if (o.introducedAt === 0 && o.kind !== "triangle" && o.kind !== "angle") own.set(o.id, scene.get(o.id) ?? null);
  return bounds(own, false);
}

/** The ends of produced lines, here and inside calls ("I.2/E"). */
function lineEnds(model: Pick<ProofModel, "objects">, prefix = ""): Set<string> {
  const out = new Set<string>();
  for (const o of model.objects) {
    if (o.kind === "end") out.add(prefix + o.id);
    if (o.kind === "call") for (const id of lineEnds(o.proof, `${prefix}${o.id}/`)) out.add(id);
  }
  return out;
}

/**
 * The box the proof's own figure is drawn in, as the app frames it: its points, and its circles
 * whole (or not, for the points alone). What a call builds inside is left out.
 */
export function bounds(scene: Scene, circles = true): { x0: number; y0: number; x1: number; y1: number } | null {
  let box: { x0: number; y0: number; x1: number; y1: number } | null = null;
  const grow = (x0: number, y0: number, x1: number, y1: number) => {
    box = box ? { x0: Math.min(box.x0, x0), y0: Math.min(box.y0, y0), x1: Math.max(box.x1, x1), y1: Math.max(box.y1, y1) } : { x0, y0, x1, y1 };
  };
  for (const [id, s] of scene) {
    if (id.includes("/")) continue;
    if (s?.kind === "point") grow(s.p.x, s.p.y, s.p.x, s.p.y);
    else if (s?.kind === "circle" && circles) grow(s.c.x - s.r, s.c.y - s.r, s.c.x + s.r, s.c.y + s.r);
  }
  return box;
}

// ---- The search ------------------------------------------------------------------------

/** A seeded random source, so a proof always opens on the same figure. */
export function random(seed: string): () => number {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The variables of a figure: a free point's place, a point's place along its line, a direction. */
type Variable = { id: string; kind: "point" } | { id: string; kind: "along" } | { id: string; kind: "across" } | { id: string; kind: "turn" };

const variablesOf = (model: ProofModel): Variable[] =>
  model.objects.filter(isFree).map((o: GeoObject) => ({ id: o.id, kind: o.kind === "point" || o.kind === "along" || o.kind === "across" ? o.kind : "turn" }) as Variable);

/**
 * Free values (as `evaluate` reads them) from a vector of numbers, points placed in the frame:
 * the figure is searched at the size it is drawn, since produced lines run on a fixed length.
 */
function freeOf(vars: Variable[], xs: number[], frame: Frame): Record<string, Vec> {
  const free: Record<string, Vec> = {};
  let k = 0;
  for (const v of vars) {
    if (v.kind === "point") free[v.id] = vec(frame.width * xs[k++], frame.height * xs[k++]);
    else if (v.kind === "along") free[v.id] = vec(0.1 + 0.8 * clamp01(xs[k++]), 0);
    else if (v.kind === "across") free[v.id] = vec(0.1 + 0.8 * clamp01(xs[k++]), 0.05 + 0.6 * clamp01(xs[k++]));
    else free[v.id] = vec(xs[k++] * 2 * Math.PI, 0);
  }
  return free;
}
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
interface Frame {
  width: number;
  height: number;
  margin: number;
}
const dims = (vars: Variable[]) => vars.reduce((n, v) => n + (v.kind === "point" || v.kind === "across" ? 2 : 1), 0);

/** The best figure found: free values fitted to the frame, and its score. */
export function optimise(
  model: ProofModel,
  options: { seed?: string; samples?: number; starts?: number; steps?: number; frame?: Frame } = {},
): { free: Record<string, Vec>; total: number; terms: Term[] } {
  const { seed = model.id, samples = 400, starts = 6, steps = 400, frame = { width: 800, height: 600, margin: 70 } } = options;
  const rnd = random(seed);
  const vars = variablesOf(model);
  const n = dims(vars);
  const cost = (xs: number[]) => score(model, evaluate(model, freeOf(vars, xs, frame))).total;

  // Many random figures, then a local search from the best few, step shrinking as it settles.
  const tried = Array.from({ length: samples }, () => {
    const xs = Array.from({ length: n }, rnd);
    return { xs, c: cost(xs) };
  }).sort((a, b) => a.c - b.c);
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() || 1e-12)) * Math.cos(2 * Math.PI * rnd());
  let best = tried[0];
  for (const start of tried.slice(0, starts)) {
    let cur = start;
    let sigma = 0.08;
    for (let i = 0; i < steps && sigma > 1e-4; i++) {
      const xs = cur.xs.map((x) => x + sigma * gauss());
      const c = cost(xs);
      if (c < cur.c) cur = { xs, c };
      else if (i % 25 === 24) sigma *= 0.7;
    }
    if (cur.c < best.c) best = cur;
  }

  // Fit the figure to the frame: points moved and scaled together, which changes no relation.
  const free = freeOf(vars, best.xs, frame);
  const box = bounds(evaluate(model, free))!;
  const s = Math.min((frame.width - 2 * frame.margin) / (box.x1 - box.x0), (frame.height - 2 * frame.margin) / (box.y1 - box.y0));
  const [cx, cy] = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
  for (const v of vars)
    if (v.kind === "point") free[v.id] = vec(frame.width / 2 + (free[v.id].x - cx) * s, frame.height / 2 + (free[v.id].y - cy) * s);
  return { free, ...score(model, evaluate(model, free)) };
}
