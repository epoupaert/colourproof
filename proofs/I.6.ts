import { by, CN, eq, greater, Post, Prop, proof, segment, triangle } from "../src/api";
import I3 from "./I.3";

// A is drawn as the case supposes it, with AB the greater; the givens hold it where ABC = ACB.
// Heath supposes AB the greater; that AC is not greater either follows the same way.
export default proof("I.6", { title: "Equal angles, equal sides" })
  .layout({ A: [440, 110], B: [150, 420], C: [600, 420] })
  .given(triangle("A", "B", "C"), eq("ABC", "ACB"))
  .suppose(greater("AB", "AC"))
  .construct(segment("B", "D").on("AB").equals("AC"), by(I3))
  .construct(segment("D", "C"), by(Post[1]))
  .claim(eq("DC", "AB"), by(Prop[4]))
  .claim(eq(triangle("D", "B", "C"), triangle("A", "C", "B")), by(Prop[4]))
  .absurd(by(CN[5]))
  .concludes(eq("AB", "AC"));
