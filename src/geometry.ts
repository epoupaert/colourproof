// Plane geometry helpers. Coordinates are screen coordinates (SVG): y grows downwards.

export interface Vec {
  x: number;
  y: number;
}

export const vec = (x: number, y: number): Vec => ({ x, y });
export const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k });
export const dist = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);

/** z-component of the cross product (b - a) × (p - a). */
export const cross = (a: Vec, b: Vec, p: Vec): number =>
  (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);

/**
 * True when p is on the left of the directed line a → b *as seen on screen*.
 * With a on the left and b on the right, "left" means visually above.
 * (Because y points down, that is where the cross product is negative.)
 */
export const isLeftOf = (p: Vec, a: Vec, b: Vec): boolean => cross(a, b, p) < 0;

const EPS = 1e-9;

/**
 * Intersection points of two circles (centre, radius).
 * Returns 0, 1 (tangent) or 2 points. Concentric circles return no point.
 */
export function circleCircle(c1: Vec, r1: number, c2: Vec, r2: number): Vec[] {
  const d = dist(c1, c2);
  if (d < EPS) return [];
  if (d > r1 + r2 + EPS || d < Math.abs(r1 - r2) - EPS) return [];

  // Distance from c1 to the chord's midpoint, along c1 → c2.
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h2 = r1 * r1 - a * a;
  const u = scale(sub(c2, c1), 1 / d);
  const mid = add(c1, scale(u, a));
  if (h2 <= EPS) return [mid];

  const h = Math.sqrt(h2);
  const n = vec(-u.y, u.x);
  return [add(mid, scale(n, h)), add(mid, scale(n, -h))];
}

/**
 * Where the line through o with unit direction u meets a circle (centre c, radius r).
 * Returns the parameters t (points o + t·u), in increasing order.
 */
export function circleLine(c: Vec, r: number, o: Vec, u: Vec): number[] {
  // |o + t·u − c|² = r²  →  t² + 2t·(u·w) + |w|² − r² = 0, with w = o − c.
  const w = sub(o, c);
  const b = u.x * w.x + u.y * w.y;
  const disc = b * b - (w.x * w.x + w.y * w.y - r * r);
  if (disc < -EPS) return [];
  if (disc <= EPS) return [-b];
  const s = Math.sqrt(disc);
  return [-b - s, -b + s];
}

/** Where two lines cross (each through a point, with a direction); null when they are parallel. */
export function lineLine(a: Vec, u: Vec, b: Vec, w: Vec): Vec | null {
  const det = u.x * w.y - u.y * w.x;
  if (Math.abs(det) < EPS) return null;
  const t = ((b.x - a.x) * w.y - (b.y - a.y) * w.x) / det;
  return add(a, scale(u, t));
}
