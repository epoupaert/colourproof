import { by, CN, eq, extend, not, Post, Prop, proof, segment, straight, sum, twoRightAngles } from "../src/api";

// D is drawn as the case supposes it, off the line CB produced; the givens hold it on that line.
// Heath goes on: "Similarly we can prove that neither is any other straight line except BD."
export default proof("I.14", { title: "Two angles that make a straight line" })
  .layout({ A: [330, 120], B: [400, 380], C: [110, 380], D: [680, 450], E: [700, 380] })
  .given([segment("A", "B"), segment("B", "C"), segment("B", "D")], eq(sum("ABC", "ABD"), twoRightAngles))
  .suppose(not(straight("C", "B", "D")))
  .construct(extend("C", "B").to("E"), by(Post[2]))
  .claim(eq(sum("ABC", "ABE"), twoRightAngles), by(Prop[13]))
  .claim(eq(sum("CBA", "ABE"), sum("CBA", "ABD")), by(CN[1]))
  .claim(eq("ABE", "ABD"), by(CN[3]))
  .absurd(by(CN[5]))
  .concludes(straight("C", "B", "D"));
