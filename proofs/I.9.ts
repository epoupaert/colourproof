import { angle, atRandom, by, eq, point, Post, Prop, proof, segment, triangle } from "../src/api";
import I1 from "./I.1";
import I3 from "./I.3";

export default proof("I.9", { title: "Bisect an angle" })
  .layout({ A: [210, 430], B: [470, 150], C: [600, 430], D: [330, 300] })
  .given(angle("B", "A", "C"))
  .let(point("D").on("AB"), atRandom())
  .construct(segment("A", "E").on("AC").equals("AD"), by(I3))
  .construct(segment("D", "E"), by(Post[1]))
  .construct(triangle("D", "E", "F").equilateral().awayFrom("A"), by(I1))
  .construct(segment("A", "F"), by(Post[1]))
  .claim(eq("DAF", "EAF"), by(Prop[8]))
  .concludes(angle("B", "A", "C").bisectedBy("AF"));
