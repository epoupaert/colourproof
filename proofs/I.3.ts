import { assumed, by, circle, CN, Def, eq, greater, point, Post, proof, segment } from "../src/api";
import I2 from "./I.2";

export default proof("I.3", { title: "Cut off a shorter line" })
  .layout({ A: [250, 360], B: [560, 360], C: [400, 210], F: [490, 120] })
  .given([segment("A", "B"), segment("C", "F")], greater("AB", "CF"))
  .construct(segment("A", "D").from("A").equals("CF"), by(I2))
  .construct(circle("A").through("D").as("α"), by(Post[3]))
  .let(point("E").on("α").on("AB").beyond("A"), assumed("continuity"))
  .claim(eq("AE", "AD"), by(Def[15]))
  .claim(eq("AE", "CF"), by(CN[1]))
  .concludes(segment("A", "E").on("AB").equals("CF"));
