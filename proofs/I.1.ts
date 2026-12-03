import { by, circle, eq, equilateral, point, proof, segment, unstated } from "../src/api";

export default proof("I.1", "On a given finite straight line, to construct an equilateral triangle.", {
  title: "Equilateral triangle",
})
  .given(segment("A", "B"), { A: [300, 380], B: [500, 380] })
  .construct(circle("A").through("B").as("α"),        by("Post. 3"))
  .construct(circle("B").through("A").as("β"),        by("Post. 3"))
  .let(point("C").on("α").on("β").above("AB"),        unstated("continuity"))
  .construct([segment("C", "A"), segment("C", "B")], by("Post. 1"))
  .claim(eq("CA", "AB"), by("Def. 15"), { because: "A is the centre of α" })
  .claim(eq("CB", "AB"), by("Def. 15"), { because: "B is the centre of β" })
  .claim(eq("CA", "CB"), by("C.N. 1"))
  .qef(equilateral("A", "B", "C"));
