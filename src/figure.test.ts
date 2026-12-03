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
