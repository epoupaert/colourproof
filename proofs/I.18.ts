import { assumed, by, CN, eq, greater, Post, Prop, proof, segment, triangle } from "../src/api";
import I3 from "./I.3";

export default proof("I.18", { title: "The greater side, the greater angle" })
  .layout({ A: [270, 110], B: [130, 420], C: [640, 420] })
  .given(triangle("A", "B", "C"), greater("AC", "AB"))
  .construct(segment("A", "D").on("AC").equals("AB"), by(I3))
  .construct(segment("B", "D"), by(Post[1]))
  .claim(greater("ADB", "DCB"), by(Prop[16]))
  .claim(eq("ADB", "ABD"), by(Prop[5]))
  .claim(greater("ABD", "ACB"), assumed("equalsReplaced"))
  .claim(greater("ABC", "ACB"), by(CN[5]))
  .concludes(greater("ABC", "BCA"));
