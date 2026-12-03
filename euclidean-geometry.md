# Euclidean Geometry

Source: https://claude.ai/share/851886f1-7779-4728-8922-227860f9b227
(English translation of the French conversation, saved 2026-12-03)

---

## Question 1

> What is Euclidean geometry? What is it opposed to?

Euclidean geometry is the "classical" geometry taught in school. It rests on the five postulates that Euclid set out around 300 BC in his *Elements*. The most famous is the fifth, known as the parallel postulate: through a point outside a line, there passes one and only one line parallel to it. From it follow, among other things, that the angles of a triangle always add up to 180°, and the Pythagorean theorem.

It is opposed to the non-Euclidean geometries, which emerged in the 19th century (Gauss, Lobachevsky, Bolyai, Riemann) once it was understood that the fifth postulate could not be proved from the others. It can therefore be replaced by a different one:

- **Hyperbolic geometry**: infinitely many parallels pass through a point. The angles of a triangle add up to less than 180°. Space is "curved like a saddle".
- **Elliptic (or spherical) geometry**: there are no parallels, because all "lines" intersect. The angles of a triangle add up to more than 180°. Think of the surface of a sphere, where the "lines" are great circles such as the equator or the meridians.

These geometries are just as consistent as Euclid's. They even have very concrete uses: Einstein's general relativity describes spacetime as curved, hence non-Euclidean, and navigation on Earth is a matter of spherical geometry. Euclidean geometry is the special case of a "flat" space, with zero curvature.

---

## Question 2

> What are the layered reconstructions of the theorems of Euclidean geometry from the postulates?

The best-known layered reconstruction is David Hilbert's (*Foundations of Geometry*, 1899). He fixes Euclid's gaps and arranges his axioms into five groups. Each layer gives a richer geometry, with its own theorems.

**1. Incidence (membership)**
Two points determine a line, three non-collinear points determine a plane, etc.
→ Theorems: two distinct lines have at most one point in common, and a plane contains at least three non-collinear points.

**2. Order ("betweenness")**
Key axiom: Pasch's axiom (a line that enters a triangle through one side leaves it through another).
→ Theorems: a line divides the plane into two half-planes, the interior of an angle or a triangle can be defined, and the crossbar theorem follows. Euclid used these facts without justifying them.

**3. Congruence (equality of segments and angles)**
→ Layers 1 to 3 give absolute (or neutral) geometry: everything that is true in both Euclidean and hyperbolic geometry.
→ Theorems: the triangle congruence criteria, the isosceles triangle theorem (base angles are equal), the exterior angle theorem, the triangle inequality, the existence of a parallel (but not its uniqueness), and Saccheri–Legendre (angle sum ≤ 180°).
→ In Euclid, these are roughly propositions I.1 to I.28, proved without the 5th postulate.

**4. Continuity (Archimedes + completeness)**
→ Theorems: measuring lengths and angles with real numbers, the intersection of a line and a circle, and that of two circles. This is the layer that fills the gap in Euclid's very first proposition (I.1, the construction of the equilateral triangle).

**5. Parallels (Playfair's axiom, equivalent to the 5th postulate)**
→ Only here does one obtain Euclidean geometry proper.
→ Theorems: equal alternate interior angles (Euclid I.29, the first use of the postulate), angle sum equal to 180°, parallelograms, area, Thales' theorem, similar triangles, then Pythagoras (I.47) and trigonometry.

### Other layered reconstructions

- **Tarski (1959)**: axioms in first-order logic, with only points and two relations ("betweenness" and "equidistance"). He shows that this theory is decidable.
- **Birkhoff (1932)**: takes the real numbers from the outset ("ruler and protractor" axioms). It is very short, and it is the basis of many school textbooks.
- **Algebraic approach (Artin, Choquet, Dieudonné)**: one starts from a real vector space equipped with an inner product. Theorems become computations. This is the approach of the "New Math" in France.
- **Bachmann**: geometry is built from line reflections and their compositions (geometry of reflections).

I can go into detail on a particular layer, for example the theorems of neutral geometry or the statements equivalent to the 5th postulate.

---

## Question 3

> And Euclid's Elements?

The *Elements* (around 300 BC) are the very first layered reconstruction: 13 books and about 465 propositions. Each proposition is proved solely from the foundations and the propositions that precede it.

### The foundations (start of Book I)

- **23 definitions**: point ("that which has no part"), line, circle, right angle, parallels…
- **5 postulates**, specific to geometry: draw a straight line between two points, extend it, draw a circle, all right angles are equal, and the parallel postulate.
- **5 common notions**, true of any magnitude: things equal to the same thing are equal to each other, the whole is greater than the part…

### Plane geometry (Books I to VI)

- **Book I**: triangles and parallels. It begins with the construction of the equilateral triangle (I.1) and the congruence criteria. Propositions I.1 to I.28 do not use the 5th postulate. It appears at I.29, followed by the angle sum (I.32), parallelograms and areas, and finally Pythagoras and its converse (I.47–48).
- **Book II**: "geometric algebra", meaning identities such as (a+b)² proved with rectangles. It also contains a form of the law of cosines (II.12–13).
- **Book III**: the circle, with chords, tangents and inscribed angles.
- **Book IV**: inscribed and circumscribed regular polygons (pentagon, hexagon, 15-sided polygon).
- **Book V**: Eudoxus's theory of proportions. It deals with arbitrary magnitudes, including irrational ones, and does not depend on the previous books.
- **Book VI**: applies Book V to geometry, giving Thales' theorem (VI.2) and similar figures.

### Arithmetic (Books VII to X)

- **VII–IX**: the Euclidean algorithm (VII.1–2), prime numbers, their infinitude (IX.20) and perfect numbers (IX.36).
- **X**: the longest of the books, which classifies incommensurable magnitudes (irrationals).

### Solid geometry (Books XI to XIII)

- **XI**: lines and planes in space, parallelepipeds.
- **XII**: the method of exhaustion, the forerunner of limits. It establishes the areas of discs and the volumes of the pyramid, the cone and the sphere.
- **XIII**: the construction of the five regular polyhedra and the proof that there are no others. This is the culmination of the whole work.

### Its limitations

Euclid uses, without stating them, the order of points ("betweenness"), continuity (two circles that intersect, from I.1 onward) and the motion of figures (I.4). These are precisely the gaps that Hilbert filled with his layers of order, congruence and continuity.
