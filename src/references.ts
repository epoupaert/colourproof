// What a step's reason says: the postulates, definitions and common notions the proofs cite,
// in T. L. Heath's translation of the Elements (1908), and Euclid's unstated assumptions.

export interface Reference {
  /** "Postulate 3": what the chip's short label stands for. */
  name: string;
  /** Euclid's words. */
  text: string;
  /** A short gloss in plain words, where Euclid's wording needs one. */
  gloss?: string;
}

const references = {
  "Post. 1": {
    name: "Postulate 1",
    text: "To draw a straight line from any point to any point.",
    gloss: "You can always draw a straight line from one point to another.",
  },
  "Post. 2": {
    name: "Postulate 2",
    text: "To produce a finite straight line continuously in a straight line.",
    gloss: "You can always extend a straight line as far as you need.",
  },
  "Post. 3": {
    name: "Postulate 3",
    text: "To describe a circle with any centre and distance.",
    gloss:
      "You can always draw a circle with a given centre through a given point. The distance must start at " +
      "the centre: Euclid's compass can't carry a length elsewhere.",
  },
  "Def. 10": {
    name: "Definition 10",
    text:
      "When a straight line set up on a straight line makes the adjacent angles equal to one another, each of " +
      "the equal angles is right, and the straight line standing on the other is called a perpendicular to " +
      "that on which it stands.",
    gloss: "Two equal angles side by side on a straight line are right angles; the line standing on it is perpendicular.",
  },
  "Def. 15": {
    name: "Definition 15",
    text:
      "A circle is a plane figure contained by one line such that all the straight lines falling upon it " +
      "from one point among those lying within the figure are equal to one another.",
    gloss: "Every radius of a circle is equal to every other. That point is the centre (Definition 16).",
  },
  "C.N. 1": {
    name: "Common notion 1",
    text: "Things which are equal to the same thing are also equal to one another.",
  },
  "C.N. 2": {
    name: "Common notion 2",
    text: "If equals be added to equals, the wholes are equal.",
  },
  "C.N. 3": {
    name: "Common notion 3",
    text: "If equals be subtracted from equals, the remainders are equal.",
  },
  "C.N. 5": {
    name: "Common notion 5",
    text: "The whole is greater than the part.",
  },
  "C.N. 4": {
    name: "Common notion 4",
    text: "Things which coincide with one another are equal to one another.",
    gloss: "What fits exactly on something is equal to it: the ground for moving one figure onto another.",
  },
  // Propositions cited before they are built here: what they state, until they can be opened.
  "I.4": {
    name: "Proposition 4",
    text:
      "If two triangles have the two sides equal to two sides respectively, and have the angles contained " +
      "by the equal straight lines equal, they will also have the base equal to the base, the triangle will " +
      "be equal to the triangle, and the remaining angles will be equal to the remaining angles respectively, " +
      "namely those which the equal sides subtend.",
    gloss: "Side, angle, side: two sides and the angle between them fix the rest of a triangle.",
  },
  "I.7": {
    name: "Proposition 7",
    text:
      "Given two straight lines constructed on a straight line (from its extremities) and meeting in a point, " +
      "there cannot be constructed on the same straight line (from its extremities), and on the same side of it, " +
      "two other straight lines meeting in another point and equal to the former two respectively, namely each " +
      "to that which has the same extremity with it.",
    gloss: "On one side of a line, only one point lies at two given distances from its ends.",
  },
  "I.8": {
    name: "Proposition 8",
    text:
      "If two triangles have the two sides equal to two sides respectively, and have also the base equal " +
      "to the base, they will also have the angles equal which are contained by the equal straight lines.",
    gloss: "Side, side, side: three sides fix a triangle's angles.",
  },
  "I.11": {
    name: "Proposition 11",
    text: "To draw a straight line at right angles to a given straight line from a given point on it.",
    gloss: "From a point on a line, a perpendicular can always be raised.",
  },
  "I.5": {
    name: "Proposition 5",
    text: "In isosceles triangles the angles at the base are equal to one another.",
    gloss: "A triangle with two equal sides has equal angles opposite them.",
  },
  "I.15": {
    name: "Proposition 15",
    text: "If two straight lines cut one another, they make the vertical angles equal to one another.",
    gloss: "Where two lines cross, the opposite angles are equal.",
  },
  "I.16": {
    name: "Proposition 16",
    text:
      "In any triangle, if one of the sides be produced, the exterior angle is greater than either of the interior " +
      "and opposite angles.",
    gloss: "An angle outside a triangle, next to one of its sides produced, beats either angle across from it.",
  },
  "I.18": {
    name: "Proposition 18",
    text: "In any triangle the greater side subtends the greater angle.",
    gloss: "In a triangle, the longer side faces the wider angle.",
  },
  "I.19": {
    name: "Proposition 19",
    text: "In any triangle the greater angle is subtended by the greater side.",
    gloss: "In a triangle, the wider angle faces the longer side.",
  },
  "I.13": {
    name: "Proposition 13",
    text:
      "If a straight line set up on a straight line make angles, it will make either two right angles or " +
      "angles equal to two right angles.",
    gloss: "The two angles a line makes standing on another add up to two right angles: 180°.",
  },
} satisfies Record<string, Reference>;

/** The references a proof can cite: "Post. 3", "Def. 15", "C.N. 1"… */
export type RefName = keyof typeof references;
export const REFERENCES: Record<string, Reference> = references;

/** Why Euclid's unstated steps hold, by the reason recorded in the proof. */
const unstated = {
  continuity: {
    name: "Not stated by Euclid",
    text:
      "Euclid takes it for granted that these lines meet. Nothing in his postulates guarantees it: " +
      "it rests on the continuity of lines and circles, made explicit only in the 19th century.",
  },
  superposition: {
    name: "Not stated by Euclid",
    text:
      "Euclid moves the triangle as if it were a rigid object, but none of his postulates allows a figure to be " +
      "moved. Common notion 4 says what coincides is equal, not that a figure can be carried to coincide. " +
      "Hilbert (1899) took this proposition as an axiom instead.",
  },
  oneLine: {
    name: "Not stated by Euclid",
    text:
      "That two straight lines cannot enclose a space is not among Euclid's postulates; Heath thinks the sentence " +
      "was added by a later editor. It needs that only one straight line joins two points, which the first " +
      "postulate is read to say but does not state.",
  },
  unequalsAdded: {
    name: "Not stated by Euclid",
    text:
      "Euclid adds the same angle to two unequal ones and takes the sums to be unequal the same way. His common " +
      "notions speak only of equals added to equals; this one, for unequals, was added to the list by later editors.",
  },
  trichotomy: {
    name: "Not stated by Euclid",
    text:
      "Euclid takes it that of two magnitudes of one kind, one is greater than the other, or they are equal, or " +
      "it is less, and never two of these at once. With two of the three ruled out, the third must hold. He uses " +
      "it without stating it.",
  },
  equalsReplaced: {
    name: "Not stated by Euclid",
    text:
      "Euclid puts one thing in the place of another equal to it in an inequality: what is greater than one of " +
      "two equal things is greater than the other. He uses it throughout without stating it.",
  },
} satisfies Record<string, Reference>;

/** What a proof may assume without Euclid stating it: "continuity". */
export type AssumptionName = keyof typeof unstated;
export const UNSTATED: Record<string, Reference> = unstated;
