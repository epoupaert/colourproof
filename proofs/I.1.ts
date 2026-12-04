import { assumed, by, circle, CN, Def, eq, point, Post, proof, segment, triangle } from "../src/api";

export default proof("I.1", "On a given finite straight line, to construct an equilateral triangle.", {
  title: "Construct an equilateral triangle",
})
  .layout({ A: [300, 380], B: [500, 380] })
  .given(segment("A", "B"))
  .construct(circle("A").through("B").as("α"), by(Post[3]))
  .construct(circle("B").through("A").as("β"), by(Post[3]))
  .let(point("C").on("α").on("β").leftOf("AB"), assumed("continuity"))
  .construct([segment("C", "A"), segment("C", "B")], by(Post[1]))
  .claim(eq("CA", "AB"), by(Def[15]))
  .claim(eq("CB", "AB"), by(Def[15]))
  .claim(eq("CA", "CB"), by(CN[1]))
  .concludes(triangle("A", "B", "C").equilateral());
