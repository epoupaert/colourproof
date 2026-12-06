import { assumed, by, eq, greater, less, Prop, proof, triangle } from "../src/api";

export default proof("I.19", { title: "The greater angle, the greater side" })
  .layout({ A: [270, 110], B: [130, 420], C: [640, 420] })
  .given(triangle("A", "B", "C"), greater("ABC", "BCA"))
  .suppose(eq("AC", "AB"), less("AC", "AB"))
  .refute(eq("AC", "AB"), by(Prop[5]))
  .refute(less("AC", "AB"), by(Prop[18]))
  .claim(greater("AC", "AB"), assumed("trichotomy"))
  .concludes(greater("AC", "AB"));
