import { atRandom, by, Def, eq, Post, Prop, proof, point, rightAngles, segment, triangle } from "../src/api";
import I1 from "./I.1";
import I3 from "./I.3";

export default proof("I.11", { title: "Raise a perpendicular" })
  .layout({ A: [140, 420], B: [660, 420], C: [400, 420], D: [280, 420] })
  .given([segment("A", "B"), point("C").on("AB")])
  .let(point("D").on("AC"), atRandom())
  .construct(segment("C", "E").on("CB").equals("CD"), by(I3))
  .construct(triangle("F", "D", "E").equilateral(), by(I1))
  .construct(segment("F", "C"), by(Post[1]))
  .claim(eq("DCF", "ECF"), by(Prop[8]))
  .claim(rightAngles("DCF", "ECF"), by(Def[10]))
  .concludes(segment("C", "F").perpendicularTo("AB"));
