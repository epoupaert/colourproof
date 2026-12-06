import { assumed, by, CN, eq, greater, only, Post, Prop, proof, segment } from "../src/api";

// D is drawn as the case supposes it, apart from C; at the lengths supposed, it would be C itself.
// Heath's text has this case only, D outside the triangle ACB; his note gives the others.
export default proof("I.7", { title: "Only one triangle on a base" })
  .layout({ A: [120, 420], B: [560, 420], C: [260, 150], D: [470, 100] })
  .given([segment("A", "B"), segment("A", "C"), segment("C", "B")])
  .suppose(eq("AD", "AC"), eq("DB", "CB"))
  .construct(segment("C", "D"), by(Post[1]))
  .claim(eq("ACD", "ADC"), by(Prop[5]))
  .claim(greater("ADC", "DCB"), by(CN[5]))
  .claim(greater("CDB", "DCB"), by(CN[5]))
  .claim(eq("CDB", "DCB"), by(Prop[5]))
  .absurd(assumed("trichotomy"))
  .concludes(only("C"));
