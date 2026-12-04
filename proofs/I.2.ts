import { assumed, by, circle, CN, Def, eq, extend, point, Post, proof, segment, triangle } from "../src/api";
import I1 from "./I.1";

export default proof("I.2", "To place at a given point a straight line equal to a given straight line.", {
  title: "Copy a line to a point",
})
  .layout({ A: [310, 370], B: [400, 370], C: [530, 290] })
  .given([point("A"), segment("B", "C")])
  .construct(segment("A", "B"), by(Post[1]))
  .construct(triangle("D", "A", "B").equilateral(), by(I1))
  .construct([extend("D", "A").to("E"), extend("D", "B").to("F")], by(Post[2]))
  .construct(circle("B").through("C").as("γ"), by(Post[3]))
  .let(point("G").on("γ").on("DF").beyond("B"), assumed("continuity"))
  .construct(circle("D").through("G").as("δ"), by(Post[3]))
  .let(point("L").on("δ").on("DE").beyond("A"), assumed("continuity"))
  .claim(eq("BC", "BG"), by(Def[15]))
  .claim(eq("DL", "DG"), by(Def[15]))
  .claim(eq("AL", "BG"), by(CN[3]))
  .claim(eq("AL", "BC"), by(CN[1]))
  .concludes(segment("A", "L").from("A").equals("BC"));
