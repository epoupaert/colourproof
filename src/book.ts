// Book I of the Elements as a whole: its 48 propositions in Euclid's order, in the sections a
// reader can find their way by. Propositions with a proof file take their title from it; the
// others are listed here, by number, until they are built.

export interface Section {
  title: string;
  from: number;
  to: number;
}

export const BOOK_I = {
  id: "I",
  count: 48,
  sections: [
    { title: "The first constructions", from: 1, to: 3 },
    { title: "Triangles and their angles", from: 4, to: 26 },
    { title: "Parallels", from: 27, to: 32 },
    { title: "Parallelograms and areas", from: 33, to: 46 },
    { title: "Pythagoras", from: 47, to: 48 },
  ] satisfies Section[],
  /** Titles of the propositions not built yet. */
  toCome: {
    4: "Two sides and the angle between",
    5: "Base angles of an isosceles triangle",
    6: "Equal angles, equal sides",
    7: "Only one triangle on a base",
    8: "Three sides equal",
    9: "Bisect an angle",
    10: "Bisect a line",
    11: "Raise a perpendicular",
    12: "Drop a perpendicular",
    13: "Angles on a straight line",
    14: "Two angles that make a straight line",
    15: "Vertical angles",
    16: "The exterior angle is greater",
    17: "Two angles of a triangle",
    18: "The greater side, the greater angle",
    19: "The greater angle, the greater side",
    20: "Two sides exceed the third",
    21: "A triangle inside a triangle",
    22: "A triangle from three lines",
    23: "Copy an angle",
    24: "The wider angle, the longer base",
    25: "The longer base, the wider angle",
    26: "Two angles and a side",
    27: "Equal alternate angles make parallels",
    28: "Corresponding angles make parallels",
    29: "Parallels make equal angles",
    30: "Parallel to the same line",
    31: "Draw a parallel",
    32: "The angles of a triangle",
    33: "Joining equal parallels",
    34: "Opposite sides of a parallelogram",
    35: "Parallelograms on the same base",
    36: "Parallelograms on equal bases",
    37: "Triangles on the same base",
    38: "Triangles on equal bases",
    39: "Equal triangles on the same base",
    40: "Equal triangles on equal bases",
    41: "A parallelogram is double the triangle",
    42: "A parallelogram equal to a triangle",
    43: "The complements",
    44: "Apply a parallelogram to a line",
    45: "A parallelogram equal to any figure",
    46: "Draw a square",
    47: "Pythagoras' theorem",
    48: "The converse of Pythagoras",
  } as Record<number, string>,
};
