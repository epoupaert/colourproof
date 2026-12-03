import { describe, expect, it } from "vitest";
import { circleCircle, dist, isLeftOf, vec } from "./geometry";

describe("circleCircle", () => {
  it("returns two points for crossing circles, each on both circles", () => {
    const c1 = vec(0, 0);
    const c2 = vec(6, 0);
    const pts = circleCircle(c1, 5, c2, 5);
    expect(pts).toHaveLength(2);
    for (const p of pts) {
      expect(dist(p, c1)).toBeCloseTo(5);
      expect(dist(p, c2)).toBeCloseTo(5);
    }
    expect(pts.map((p) => p.x)).toEqual([expect.closeTo(3), expect.closeTo(3)]);
    expect(pts.map((p) => Math.abs(p.y))).toEqual([expect.closeTo(4), expect.closeTo(4)]);
  });

  it("returns one point for tangent circles", () => {
    const pts = circleCircle(vec(0, 0), 2, vec(5, 0), 3);
    expect(pts).toHaveLength(1);
    expect(pts[0].x).toBeCloseTo(2);
    expect(pts[0].y).toBeCloseTo(0);
  });

  it("returns nothing for separate, nested or concentric circles", () => {
    expect(circleCircle(vec(0, 0), 1, vec(10, 0), 1)).toEqual([]);
    expect(circleCircle(vec(0, 0), 10, vec(1, 0), 1)).toEqual([]);
    expect(circleCircle(vec(0, 0), 3, vec(0, 0), 3)).toEqual([]);
  });
});

describe("isLeftOf", () => {
  it("treats 'above on screen' as the left of a left-to-right line", () => {
    const a = vec(0, 100);
    const b = vec(100, 100);
    expect(isLeftOf(vec(50, 20), a, b)).toBe(true); // smaller y = higher on screen
    expect(isLeftOf(vec(50, 180), a, b)).toBe(false);
  });

  it("flips with the direction of the line", () => {
    const a = vec(0, 100);
    const b = vec(100, 100);
    expect(isLeftOf(vec(50, 20), b, a)).toBe(false);
  });
});
