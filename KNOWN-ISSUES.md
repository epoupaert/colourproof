# Known issues — after I.1 to I.20

Rough edges seen while building Book I up to I.20 and still open on 2026-12-06.
Fix order: accessibility (10, 11), then names as written (3, 4), then conclusion colours (7).
Strike an item when it is fixed, with the commit.

## Proofs that cover one case only

1. ~~**Only the case Heath writes out.**~~ Settled with the author: leave the cases as Heath does.
   Where he says the others follow "similarly", so does the proof, in his words, as a step of its
   own (I.16, I.17, I.20): checked to hold on the figure, not proved, not used later. I.6 ("Let AB
   be greater") and I.7 write no such sentence, so neither does the proof.

2. ~~**I.5 proves only the base angles.**~~ Fixed: it concludes the angles under the base too
   ("and the angle FBC to the angle GCB"); `concludes` takes further equal angle pairs.

## Names that differ from Heath

3. ~~**Triangle sides under their stored name** inside a step's reasons.~~ Fixed: a fact quoted
   as a reason is named as it was written where it was established (I.6 "BD = AC", I.5 "BF = CG",
   I.7 "CB = DB"). I.20's "CA = AD" follows the proof's own `.equals("CA")`.
4. ~~**I.15's conclusion reads ∠CEA** where the proof writes AEC.~~ Fixed: equal-angle conclusions
   keep the names the author wrote.
5. **Wording drift.**
   - ~~I.14's I.13 step says "the straight line CE"; Heath has "CBE".~~ Fixed: a produced line is
     named by its three points (I.14 CBE, I.17 BCD).
   - Every absurdity ends "which is impossible"; Heath's I.6 says "absurd". Kept: Heath's word
     varies by proof, and choosing it per proof would put wording into the proof API.
   - ~~In the modern wording the triangle "DCB" (I.20) is plain text.~~ Fixed: a triangle that a
     cited I.16 or I.19 names is drawn and mentioned (I.20's DCB, I.18's BCD), filled as Byrne does.

## Figure

6. ~~**I.13's vertex B is crowded.**~~ Fixed: an angle is marked only while the stop in view names
   it (or the reader points at it), as Byrne marks on each page only the angles it speaks of. Steps
   that name five angles at B still carry five, in bands.
7. ~~**I.6's conclusion lights AB and AC in different colours,** though it shows them equal.~~
   Fixed: from the conclusion on, what it alone shows equal shares a colour; during the case AC
   stays ink, as AB is supposed the greater. Other conclusions state equalities a step claims.
8. ~~**I.5's given triangle is grey when dimmed,** not the paper tint used elsewhere.~~ Fixed: the
   dimmed opacity for fills was higher than a given triangle's own faint tint, so dimming darkened it.
9. ~~**A point placed for a case cannot be dragged during the case**~~ Fixed: while a case is drawn,
   the point it supposes (I.14's D, I.6's A, I.7's D) can be dragged, in the case's figure only; the
   true figure keeps its own. Each whole and part in the case is checked as it moves (I.7's DCB inside
   ACD), with a notice and the figure left as dragged, so the point can be dragged back.

## Accessibility

10. ~~**Conclusions read "Hence ." to screen readers:** the names inside are lost. Seen in I.5,
    I.18, I.19; probably every proof.~~ Fixed: the conclusion's words in one span, as a step's are.
11. ~~**Names spoken twice in step labels,** e.g. "AC CA equals AB AB" (I.19): a mention's label is
    read along with its text.~~ Fixed: the sign is read as words ("is greater than"), not by ids.

## Unverified or minor

12. **I.14's "equal" angles ABE and ABD share one colour.** Kept, by the author's choice: the
    colour shows what the step claims; the absurdity is that one sits inside the other.
13. ~~**Dragging inside a case is not re-checked.**~~ Fixed: while dragging, the case's figure must
    keep what the case supposes and the whole and part its absurdity compares; otherwise a notice
    says so and the figure stops before the case. Only I.7 can break this way (D stays where the
    layout puts it); I.6's A keeps unequal base angles and I.14's D its turn, whatever is dragged.
14. ~~**I.8's chip for I.7 opens the reference slip,** not I.7's proof.~~ Not a fault: the slip
    links to the proof of any proposition built, and I.7 now is.
15. ~~**A sheet names lines by id, not as the caller wrote them:** I.6's I.3 sheet reads "construct
    the segment BE equal to CA" and "Hence BD, cut off from AB, is equal to CA", where I.6 writes AC.~~ Fixed: a line of the caller's
    is named on the sheet as the caller wrote it for the call.
