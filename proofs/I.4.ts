import { assumed, by, CN, eq, proof, triangle } from "../src/api";

export default proof("I.4", { title: "Two sides and the angle between" })
  .layout({ A: [200, 170], B: [110, 400], C: [330, 380], D: [560, 200], E: [500, 430] })
  .given([triangle("A", "B", "C"), triangle("D", "E", "F")], eq("AB", "DE"), eq("AC", "DF"), eq("BAC", "EDF"))
  .superpose(triangle("A", "B", "C"), triangle("D", "E", "F"), assumed("superposition"))
  .coincide(["B", "E"])
  .coincide(["AC", "DF"])
  .coincide(["C", "F"])
  .coincide(["BC", "EF"], assumed("oneLine"))
  .claim(eq("BC", "EF"), by(CN[4]))
  .claim(eq("ABC", "DEF"), by(CN[4]))
  .claim(eq("ACB", "DFE"), by(CN[4]))
  .concludes(triangle("A", "B", "C").congruentTo(triangle("D", "E", "F")));
