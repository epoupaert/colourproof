import { describe, expect, it } from "vitest";
import { PROOFS } from "../proofs";
import { BOOK_I } from "./book";

describe("Book I", () => {
  it("has each proposition once: built (titled by its proof) or still to come (titled here)", () => {
    const built = new Set(PROOFS.filter((p) => p.id.startsWith(`${BOOK_I.id}.`)).map((p) => Number(p.id.split(".")[1])));
    for (let n = 1; n <= BOOK_I.count; n++) {
      expect(built.has(n) !== (n in BOOK_I.toCome), `I.${n}`).toBe(true);
    }
  });

  it("covers 1 to 48 with its sections, in order, without gaps", () => {
    const s = BOOK_I.sections;
    expect(s[0].from).toBe(1);
    expect(s.at(-1)!.to).toBe(BOOK_I.count);
    s.slice(1).forEach((x, i) => expect(x.from).toBe(s[i].to + 1));
  });
});
