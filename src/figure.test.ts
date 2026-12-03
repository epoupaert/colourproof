import { describe, expect, it } from "vitest";
import I1 from "../proofs/I.1";
import { tones } from "./figure";

describe("tones (Byrne colours)", () => {
  it("colours I.1 like the mock-up", () => {
    expect(Object.fromEntries(tones(I1))).toEqual({
      α: "alpha",
      β: "beta",
      AB: "ink", // a radius of both circles
      CA: "alpha", // a radius of α only
      CB: "beta", // a radius of β only
      ABC: "fill",
    });
  });
});

describe("tones for I.2", () => {
  it("gives the equal lines BC, BG and AL the same colour, and leaves I.1's helpers out", async () => {
    const { default: I2 } = await import("../proofs/I.2");
    const t = Object.fromEntries(tones(I2));
    expect(t).toMatchObject({
      γ: "alpha",
      δ: "beta",
      BC: "alpha", // radius of γ
      BG: "alpha", // radius of γ
      AL: "alpha", // radius of nothing, proven equal to BG
      DG: "beta", // radius of δ
      DL: "beta", // radius of δ
      DA: "ink",
      DB: "ink",
      AB: "ink",
      DE: "ink",
      DAB: "fill",
      "I.1/α": "ink",
      "I.1/β": "ink",
    });
  });
});

describe("framing after a drag", async () => {
  const { frameFor, HOME } = await import("./figure");
  const inside = { x0: 100, y0: 100, x1: 700, y1: 500 };
  const wide = { x0: -400, y0: 50, x1: 900, y1: 550 };

  it("keeps the author's framing whenever everything fits it", () => {
    expect(frameFor(inside, HOME)).toBe(HOME);
    expect(frameFor(inside, { ox: -300, oy: -200, s: 0.5 })).toBe(HOME);
  });

  it("zooms out, centred, when the construction leaves the frame", () => {
    const c = frameFor(wide, HOME);
    expect(c.s).toBeLessThan(1);
    const view = (x: number, o: number) => (x - o) * c.s;
    expect(view(wide.x0, c.ox)).toBeGreaterThanOrEqual(44 - 1e-9);
    expect(view(wide.x1, c.ox)).toBeLessThanOrEqual(800 - 44 + 1e-9);
    expect((view(wide.x0, c.ox) + view(wide.x1, c.ox)) / 2).toBeCloseTo(400);
  });

  it("keeps a framing that still holds everything, so small drags don't move the view", () => {
    const c = frameFor(wide, HOME);
    const slightly = { ...wide, x1: wide.x1 - 30 };
    expect(frameFor(slightly, c)).toBe(c);
  });

  it("never zooms in past the author's framing", () => {
    const tiny = { x0: -50, y0: 280, x1: -40, y1: 290 };
    expect(frameFor(tiny, HOME).s).toBe(1);
  });
});
