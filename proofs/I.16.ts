import { by, CN, eq, extend, greater, Post, Prop, proof, segment, triangle } from "../src/api";
import I3 from "./I.3";
import I10 from "./I.10";

// Heath proves the angle at A, and says the angle at B is proved "similarly": so does this, without proving it.
export default proof("I.16", { title: "The exterior angle is greater" })
  .layout({ A: [330, 140], B: [120, 400], C: [460, 400], D: [640, 400], H: [760, 98] })
  .given(triangle("A", "B", "C"))
  .construct(extend("B", "C").to("D"), by(Post[2]))
  .construct(segment("A", "C").bisectedAt("E"), by(I10))
  .construct(segment("B", "E"), by(Post[1]))
  .construct(extend("B", "E").to("H"), by(Post[2]))
  .construct(segment("E", "F").on("EH").equals("BE"), by(I3))
  .construct(segment("F", "C"), by(Post[1]))
  .claim(eq("AEB", "FEC"), by(Prop[15]))
  .claim(eq("BAE", "ECF"), by(Prop[4]))
  .claim(greater("ACD", "BAE"), by(CN[5]))
  .similarly(greater("ACD", "ABC"))
  .concludes(greater("ACD", "BAC"));
