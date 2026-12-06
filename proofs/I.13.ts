import { angle, by, CN, eq, greater, point, proof, rightAngles, segment, sum, twoRightAngles } from "../src/api";
import I11 from "./I.11";

// Heath's proof, in the case it is written for: the angles unequal, ABD the greater, so that BA
// falls between BC and the perpendicular BE. (Were they equal, each would be right, by Def. 10.)
export default proof("I.13", { title: "Angles on a straight line" })
  .layout({ C: [110, 400], D: [690, 400], B: [440, 400], A: [300, 170] })
  .given([segment("C", "D"), point("B").on("CD"), segment("A", "B"), angle("C", "B", "A"), angle("A", "B", "D")], greater("ABD", "CBA"))
  .construct(segment("B", "E").perpendicularTo("CD").toward("A"), by(I11))
  .claim(rightAngles("CBE", "EBD"), by(I11))
  .claim(eq(sum("CBE", "EBD"), sum("CBA", "ABE", "EBD")), by(CN[2]))
  .claim(eq(sum("DBA", "ABC"), sum("DBE", "EBA", "ABC")), by(CN[2]))
  .claim(eq(sum("CBE", "EBD"), sum("DBA", "ABC")), by(CN[1]))
  .claim(eq(sum("DBA", "ABC"), twoRightAngles), by(CN[1]))
  .concludes(eq(sum("CBA", "ABD"), twoRightAngles));
