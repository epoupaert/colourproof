import { angle, atRandom, by, CN, eq, extend, point, Post, Prop, proof, segment, triangle } from "../src/api";
import I3 from "./I.3";

export default proof("I.5", { title: "Base angles of an isosceles triangle" })
  .layout({ A: [400, 70], B: [310, 260], C: [490, 260], D: [215, 460], E: [585, 460], F: [255, 376] })
  .given(triangle("A", "B", "C"), eq("AB", "AC"))
  .construct([extend("A", "B").to("D"), extend("A", "C").to("E")], by(Post[2]))
  .let(point("F").on("BD"), atRandom())
  .construct(segment("A", "G").on("AE").equals("AF"), by(I3))
  .construct([segment("F", "C"), segment("G", "B")], by(Post[1]))
  .claim(eq("FC", "GB"), by(Prop[4]))
  .claim(eq("ACF", "ABG"), by(Prop[4]))
  .claim(eq("AFC", "AGB"), by(Prop[4]))
  .claim(eq("BF", "CG"), by(CN[3]))
  .claim(eq("FBC", "GCB"), by(Prop[4]))
  .claim(eq("BCF", "CBG"), by(Prop[4]))
  .claim(eq("ABC", "ACB"), by(CN[3]))
  .concludes(angle("A", "B", "C").equals("ACB"), angle("F", "B", "C").equals("GCB"));
