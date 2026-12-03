import { describe, expect, it } from "vitest";
import { PROOFS } from "../proofs";
import { prose } from "./prose";
import { REFERENCES, UNSTATED } from "./references";

describe("references", () => {
  it("has what every reason cited by the proofs says", () => {
    for (const model of PROOFS) {
      for (const step of prose(model).steps) {
        const { ref, reason } = step.chip;
        if (ref) expect(REFERENCES[ref], `${model.id}: ${ref}`).toBeDefined();
        if (reason) expect(UNSTATED[reason], `${model.id}: ${reason}`).toBeDefined();
      }
    }
  });
});
