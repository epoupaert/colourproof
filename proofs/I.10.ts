import { angle, by, eq, Prop, proof, segment, triangle } from "../src/api";
import I1 from "./I.1";
import I9 from "./I.9";

export default proof("I.10", { title: "Bisect a line" })
  .layout({ A: [250, 400], B: [550, 400] })
  .given(segment("A", "B"))
  .construct(triangle("A", "B", "C").equilateral(), by(I1))
  .construct(angle("A", "C", "B").bisectedBy("CD").meeting("AB"), by(I9))
  .claim(eq("AD", "DB"), by(Prop[4]))
  .concludes(segment("A", "B").bisectedAt("D"));
