import { assumed, by, eq, extend, greater, less, Post, Prop, proof, sum, triangle, twoRightAngles } from "../src/api";

// Heath proves it for the angles at B and C, and says the other two pairs follow "similarly": so does this.
export default proof("I.17", { title: "Two angles of a triangle" })
  .layout({ A: [300, 140], B: [140, 400], C: [470, 400], D: [660, 400] })
  .given(triangle("A", "B", "C"))
  .construct(extend("B", "C").to("D"), by(Post[2]))
  .claim(greater("ACD", "ABC"), by(Prop[16]))
  .claim(greater(sum("ACD", "ACB"), sum("ABC", "BCA")), assumed("unequalsAdded"))
  .claim(eq(sum("ACD", "ACB"), twoRightAngles), by(Prop[13]))
  .claim(less(sum("ABC", "BCA"), twoRightAngles), assumed("equalsReplaced"))
  .similarly(less(sum("BAC", "ACB"), twoRightAngles), less(sum("CAB", "ABC"), twoRightAngles))
  .concludes(less(sum("ABC", "BCA"), twoRightAngles));
