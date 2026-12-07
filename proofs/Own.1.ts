import { assumed, atRandom, by, circle, CN, Def, eq, extend, point, Post, Prop, proof, rightAngles, segment } from "../src/api";

// A perpendicular from two equal circles about D and E, either side of C: the line through C and
// F, where they cut. Where Euclid (I.11) cuts off CE equal to CD (I.3) and builds the equilateral
// triangle on DE (I.1), circles about C give D and E, and the equal radii, at once.
export default proof("Own.1", { title: "A perpendicular from two circles" })
  .layout({ A: [100, 330], B: [700, 330], C: [400, 330], D: [330, 330], H: [530, 330], G: [400, 482], I: [400, 85] })
  .given([segment("A", "B"), point("C").on("AB")])
  .let(point("D").on("AC"), atRandom())
  .construct(circle("C").through("D").as("γ"), by(Post[3]))
  .let(point("E").on("γ").on("AB").beyond("C"), assumed("continuity"))
  .let(point("H").on("EB"), atRandom())
  .construct(circle("C").through("H").as("δ"), by(Post[3]))
  .let(point("K").on("δ").on("AB").otherThan("H"), assumed("continuity"))
  .construct(circle("D").through("H").as("α"), by(Post[3]))
  .construct(circle("E").through("K").as("β"), by(Post[3]))
  .let(point("F").on("α").on("β").leftOf("DE"), assumed("continuity"))
  .construct(segment("F", "C"), by(Post[1]))
  .construct(extend("F", "C").to("G"), by(Post[2]))
  .construct(extend("G", "F").to("I"), by(Post[2]))
  .claim(eq("CD", "CE"), by(Def[15]))
  .claim(eq("CH", "CK"), by(Def[15]))
  .claim(eq("DH", "EK"), by(CN[2]))
  .claim(eq("DF", "DH"), by(Def[15]))
  .claim(eq("EF", "EK"), by(Def[15]))
  .claim(eq("DF", "EK"), by(CN[1]))
  .claim(eq("DF", "EF"), by(CN[1]))
  .claim(eq("DCF", "ECF"), by(Prop[8]))
  .claim(rightAngles("DCF", "ECF"), by(Def[10]))
  .concludes(segment("G", "I").perpendicularTo("AB"));
