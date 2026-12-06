import { angle, assumed, by, CN, eq, Prop, proof, triangle } from "../src/api";

export default proof("I.8", { title: "Three sides equal" })
  .layout({ A: [210, 150], B: [110, 390], C: [340, 360], D: [560, 170], E: [470, 410], F: [690, 380] })
  .given([triangle("A", "B", "C"), triangle("D", "E", "F")], eq("AB", "DE"), eq("AC", "DF"), eq("BC", "EF"))
  .superpose(triangle("B", "C", "A"), triangle("E", "F", "D"), assumed("superposition"))
  .coincide(["C", "F"])
  .coincide(["A", "D"], by(Prop[7]))
  .claim(eq("BAC", "EDF"), by(CN[4]))
  .concludes(angle("B", "A", "C").equals("EDF"));
