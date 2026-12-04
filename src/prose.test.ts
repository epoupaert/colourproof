import { describe, expect, it } from "vitest";
import I1 from "../proofs/I.1";
import { dragHint, eyebrow, plain, prose, type Run } from "./prose";
import { modern } from "./wordings";

describe("written proof of I.1", () => {
  const p = prose(I1);

  it("generates the 8 steps in English", () => {
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let AB be the given finite straight line.",
      "With centre A and distance AB, describe the circle α.",
      "With centre B and distance BA, describe the circle β.",
      "Let C be a point where α and β cut one another.",
      "Join CA and CB.",
      "Since A is the centre of α, CA = AB.",
      "Since B is the centre of β, CB = AB.",
      "Things equal to the same thing are equal to one another, so CA = CB.",
    ]);
  });

  it("labels each step with its justification", () => {
    expect(p.steps.map((s) => s.chip.label)).toEqual([
      "Given", "Post. 3", "Post. 3", "Unstated", "Post. 1", "Def. 15", "Def. 15", "C.N. 1",
    ]);
    expect(p.steps[3].chip.unstated).toBe(true);
  });

  it("ends with the conclusion", () => {
    expect(plain(p.conclusion)).toBe("Therefore the triangle ABC is equilateral.");
  });

  it("marks mentions of figure objects with their colour", () => {
    const refs = p.steps[5].runs.flatMap((r) => ("ref" in r ? [[r.ref, r.tone]] : []));
    expect(refs).toEqual([
      ["A", "ink"],
      ["α", "alpha"],
      ["CA", "alpha"],
      ["AB", "ink"],
    ]);
  });
});

describe("page text for I.1", () => {
  it("names the proposition and the points to drag", () => {
    expect(eyebrow(I1)).toBe("Book I · Proposition 1 · Problem");
    expect(dragHint(I1)).toBe("Drag A or B to reshape the figure.");
  });
});

describe("written proof of I.2", async () => {
  const { default: I2 } = await import("../proofs/I.2");
  const p = prose(I2);

  it("generates the 12 steps in English", () => {
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let A be the given point, and BC the given straight line.",
      "Join AB.",
      "On AB construct the equilateral triangle DAB.",
      "Produce DA and DB in straight lines to E and F.",
      "With centre B and distance BC, describe the circle γ.",
      "Let G be the point where γ meets DF.",
      "With centre D and distance DG, describe the circle δ.",
      "Let L be the point where δ meets DE.",
      "Since B is the centre of γ, BC = BG.",
      "Since D is the centre of δ, DL = DG.",
      "Since DL = DG and DA = DB, AL = BG.",
      "Things equal to the same thing are equal to one another, so AL = BC.",
    ]);
    expect(plain(p.conclusion)).toBe("Therefore at the given point A the straight line AL is placed equal to BC.");
  });

  it("labels the steps and links the reused one", () => {
    expect(p.steps.map((s) => s.chip.label)).toEqual([
      "Given", "Post. 1", "I.1", "Post. 2", "Post. 3", "Unstated", "Post. 3", "Unstated",
      "Def. 15", "Def. 15", "C.N. 3", "C.N. 1",
    ]);
    expect(p.steps[2].chip.link).toBe("I.1");
  });

  it("unfolds the reused step into I.1's steps, with I.2's names", () => {
    const r = p.steps[2].reused!;
    expect([r.id, r.title, plain(r.conclusion)]).toEqual(["I.1", "Construct an equilateral triangle", "Therefore the triangle DAB is equilateral."]);
    const subs = r.steps;
    expect(subs.map((s) => plain(s.runs))).toEqual([
      "Let AB be the given finite straight line.",
      "With centre A and distance AB, describe the circle α.",
      "With centre B and distance BA, describe the circle β.",
      "Let D be a point where α and β cut one another.",
      "Join DA and DB.",
      "Since A is the centre of α, DA = AB.",
      "Since B is the centre of β, DB = AB.",
      "Things equal to the same thing are equal to one another, so DA = DB.",
    ]);
    expect(subs.map((s) => s.chip.label)).toEqual([
      "Given", "Post. 3", "Post. 3", "Unstated", "Post. 1", "Def. 15", "Def. 15", "C.N. 1",
    ]);
    // Mentions point at I.2's objects: I.1's circles are I.2's helpers.
    const refs = subs[3].runs.flatMap((r) => ("ref" in r ? [r.ref] : []));
    expect(refs).toEqual(["D", "I.1/α", "I.1/β"]);
  });

  it("ties each equals sign to the pair it says is equal, in reasons too, renamed when reused", () => {
    const eqs = (runs: Run[]) => runs.flatMap((r) => ("eq" in r && r.eq ? [r.eq.join("=")] : []));
    expect(p.steps.map((s) => eqs(s.runs))).toEqual([
      [], [], [], [], [], [], [], [], ["BC=BG"], ["DL=DG"], ["DL=DG", "DA=DB", "AL=BG"], ["AL=BC"],
    ]);
    expect(p.steps[2].reused!.steps.map((s) => eqs(s.runs)).slice(5)).toEqual([["DA=AB"], ["DB=AB"], ["DA=DB"]]);
  });

  it("names the three points to drag", () => {
    expect(dragHint(I2)).toBe("Drag A, B or C to reshape the figure.");
    expect(eyebrow(I2)).toBe("Book I · Proposition 2 · Problem");
  });
});

describe("wordings", () => {
  it("states each proposition in Heath's words, I.2 with its extremity", async () => {
    const { default: I2 } = await import("../proofs/I.2");
    expect(prose(I1).statement).toBe("On a given finite straight line to construct an equilateral triangle.");
    expect(prose(I2).statement).toBe(
      "To place at a given point (as an extremity) a straight line equal to a given straight line.",
    );
    expect([prose(I1).close, prose(I1, modern).close]).toEqual(["Q.E.F.", "∎"]);
  });

  it("writes I.1 in modern terms", () => {
    const p = prose(I1, modern);
    expect(p.statement).toBe("Construct an equilateral triangle on a given segment.");
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let AB be a segment.",
      "Draw the circle α with centre A through B.",
      "Draw the circle β with centre B through A.",
      "Let C be the intersection of α and β on the left of AB.",
      "Draw the segments CA and CB.",
      "CA = AB, as radii of α.",
      "CB = AB, as radii of β.",
      "Since CA = AB and CB = AB, CA = CB.",
    ]);
    expect(plain(p.conclusion)).toBe("Hence the triangle ABC is equilateral.");
  });

  it("writes I.2 in modern terms, and the I.1 it reuses too", async () => {
    const { default: I2 } = await import("../proofs/I.2");
    const p = prose(I2, modern);
    expect(p.statement).toBe("From a given point, construct a segment equal to a given segment.");
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let A be a point and BC a segment.",
      "Draw the segment AB.",
      "Construct the equilateral triangle DAB on AB.",
      "Extend DA beyond A to E, and DB beyond B to F.",
      "Draw the circle γ with centre B through C.",
      "Let G be the intersection of γ and DF beyond B.",
      "Draw the circle δ with centre D through G.",
      "Let L be the intersection of δ and DE beyond A.",
      "BC = BG, as radii of γ.",
      "DL = DG, as radii of δ.",
      "Subtracting DA = DB from DL = DG leaves AL = BG.",
      "Since AL = BG and BC = BG, AL = BC.",
    ]);
    expect(plain(p.conclusion)).toBe("Hence the segment AL, from A, is equal to BC.");
    expect(plain(p.steps[2].reused!.steps[3].runs)).toBe("Let D be the intersection of α and β on the left of AB.");
    // The equals signs still point at their pairs.
    const eqs = p.steps[10].runs.flatMap((r) => ("eq" in r && r.eq ? [r.eq.join("=")] : []));
    expect(eqs).toEqual(["DA=DB", "DL=DG", "AL=BG"]);
  });
});

describe("I.3 in modern terms", () => {
  it("states and concludes the cut-off", async () => {
    const { default: I3 } = await import("../proofs/I.3");
    const p = prose(I3, modern);
    expect(p.statement).toBe("Given two segments, cut off from the longer a segment equal to the shorter.");
    expect(p.steps.map((s) => plain(s.runs))).toEqual([
      "Let AB and CF be segments, AB the longer.",
      "From A, construct the segment AD equal to CF.",
      "Draw the circle α with centre A through D.",
      "Let E be the intersection of α and AB beyond A.",
      "AE = AD, as radii of α.",
      "Since AE = AD and CF = AD, AE = CF.",
    ]);
    expect(plain(p.conclusion)).toBe("Hence AE, cut off from AB, is equal to CF.");
  });
});
