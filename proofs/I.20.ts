import { assumed, by, CN, eq, extend, greater, Post, Prop, proof, segment, sum, triangle } from "../src/api";
import I3 from "./I.3";

// Heath proves BA, AC greater than BC, and says the other two pairs follow "similarly": so does this.
export default proof("I.20", { title: "Two sides exceed the third" })
  .layout({ A: [330, 330], B: [120, 440], C: [560, 440], H: [700, 136] })
  .given(triangle("A", "B", "C"))
  .construct(extend("B", "A").to("H"), by(Post[2]))
  .construct(segment("A", "D").on("AH").equals("CA"), by(I3))
  .construct(segment("D", "C"), by(Post[1]))
  .claim(eq("ADC", "ACD"), by(Prop[5]))
  .claim(greater("BCD", "ADC"), by(CN[5]))
  .claim(greater("DB", "BC"), by(Prop[19]))
  .claim(greater(sum("BA", "AC"), "BC"), assumed("equalsReplaced"))
  .similarly(greater(sum("AB", "BC"), "CA"), greater(sum("BC", "CA"), "AB"))
  .concludes(greater(sum("BA", "AC"), "BC"));
