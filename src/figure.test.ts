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
