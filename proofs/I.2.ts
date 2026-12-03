import { by, circle, eq, extend, placedEqual, point, proof, segment, triangle, unstated } from "../src/api";
import I1 from "./I.1";

export default proof("I.2", "To place at a given point a straight line equal to a given straight line.", {
  title: "Copy a line",
})
  .given([point("A"), segment("B", "C")], { A: [310, 370], B: [400, 370], C: [530, 290] })
  .construct(segment("A", "B"),                                   by("Post. 1"))
  .construct(triangle("D", "A", "B").equilateral().on("AB"),     by(I1))
  .construct([extend("D", "A").to("E"), extend("D", "B").to("F")], by("Post. 2"))
  .construct(circle("B").through("C").as("γ"),                  by("Post. 3"))
  .let(point("G").on("γ").on("DF").beyond("B"),                   unstated("continuity"))
  .construct(circle("D").through("G").as("δ"),                  by("Post. 3"))
  .let(point("L").on("δ").on("DE").beyond("A"),                   unstated("continuity"))
  .claim(eq("BC", "BG"), by("Def. 15"), { because: "B is the centre of γ" })
  .claim(eq("DL", "DG"), by("Def. 15"), { because: "D is the centre of δ" })
  .claim(eq("AL", "BG"), by("C.N. 3"),  { because: "DL = DG and DA = DB" })
  .claim(eq("AL", "BC"), by("C.N. 1"))
  .qef(placedEqual("A", "AL", "BC"));
