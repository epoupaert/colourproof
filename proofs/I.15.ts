import { angle, by, CN, eq, point, Prop, proof, segment, sum, twoRightAngles } from "../src/api";

export default proof("I.15", { title: "Vertical angles" })
  .layout({ A: [140, 170], B: [660, 430], C: [150, 420], D: [650, 180] })
  .given([segment("A", "B"), segment("C", "D"), point("E").on("AB").on("CD")])
  .claim(eq(sum("CEA", "AED"), twoRightAngles), by(Prop[13]))
  .claim(eq(sum("AED", "DEB"), twoRightAngles), by(Prop[13]))
  .claim(eq(sum("CEA", "AED"), sum("AED", "DEB")), by(CN[1]))
  .claim(eq("CEA", "BED"), by(CN[3]))
  .concludes(angle("A", "E", "C").equals("DEB"));
