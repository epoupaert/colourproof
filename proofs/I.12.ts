import { assumed, atRandom, by, circle, Def, eq, point, Post, Prop, proof, rightAngles, segment } from "../src/api";
import I10 from "./I.10";

export default proof("I.12", { title: "Drop a perpendicular" })
  .layout({ A: [100, 300], B: [700, 300], C: [380, 190], D: [420, 400] })
  .given([segment("A", "B"), point("C")])
  .let(point("D").awayFrom("C", "AB"), atRandom())
  .construct(circle("C").through("D").as("α"), by(Post[3]))
  .let(point("E").on("α").on("AB").leftOf("DC"), assumed("continuity"))
  .let(point("G").on("α").on("AB").otherThan("E"), assumed("continuity"))
  .construct(segment("E", "G").bisectedAt("H"), by(I10))
  .construct([segment("C", "G"), segment("C", "H"), segment("C", "E")], by(Post[1]))
  .claim(eq("CG", "CE"), by(Def[15]))
  .claim(eq("CHG", "EHC"), by(Prop[8]))
  .claim(rightAngles("CHG", "EHC"), by(Def[10]))
  .concludes(segment("C", "H").perpendicularTo("AB"));
