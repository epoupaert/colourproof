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

/** A book a proposition belongs to: one of the Elements, or the author's own. */
export interface Book {
  id: string;
  /** "Book I", "My own". */
  name: string;
  /** The work it is part of, if any ("Elements"). */
  within?: string;
}

/** The author's own propositions, proved on top of Euclid's. */
export const OWN: Book = { id: "Own", name: "My own" };
export const BOOKS: Book[] = [{ id: BOOK_I.id, name: "Book I", within: "Elements" }, OWN];

/** Where a proposition sits, from its id ("I.5", "Own.1"): its book and its number there. */
export function placeOf(id: string): { book: Book; number: number } {
  const [b, n] = id.split(".");
  return { book: BOOKS.find((x) => x.id === b) ?? { id: b, name: `Book ${b}` }, number: Number(n) };
}

/** How a proposition is named on its own: "Euclid I.5", "My own 1". */
export function nameOf(id: string): string {
  const { book, number } = placeOf(id);
  return book.within ? `Euclid ${id}` : `${book.name} ${number}`;
}

