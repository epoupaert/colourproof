# Known issues — after I.1 to I.20

Rough edges seen while building Book I up to I.20 and still open on 2026-12-06.
Fix order: accessibility (10, 11), then names as written (3, 4), then conclusion colours (7).
Strike an item when it is fixed, with the commit.

## Proofs that cover one case only

1. **Only the case Heath writes out.**
   - I.16: only the angle at A; Heath says the angle at B follows "similarly".
   - I.17, I.20: one pair of angles or sides out of three.
   - I.6: rules out AB > AC, not AC > AB.
   - I.7: only D outside the triangle; Heath's note gives other positions.
   - I.14: "nor any other line than BD" is not written.

   Faithful to the text, but a reader who drags the figure cannot see the other cases.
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

6. **I.13's vertex B is crowded:** five wedges, the right-angle mark hard to read. Painting wider
   wedges underneath helped, did not solve it.
7. ~~**I.6's conclusion lights AB and AC in different colours,** though it shows them equal.~~
   Fixed: from the conclusion on, what it alone shows equal shares a colour; during the case AC
   stays ink, as AB is supposed the greater. Other conclusions state equalities a step claims.
8. ~~**I.5's given triangle is grey when dimmed,** not the paper tint used elsewhere.~~ Fixed: the
   dimmed opacity for fills was higher than a given triangle's own faint tint, so dimming darkened it.
9. **A point placed for a case cannot be dragged during the case** (I.14's D, I.6's A, I.7's D).
   The true points drag, and the false figure follows them.

## Accessibility

10. ~~**Conclusions read "Hence ." to screen readers:** the names inside are lost. Seen in I.5,
    I.18, I.19; probably every proof.~~ Fixed: the conclusion's words in one span, as a step's are.
11. ~~**Names spoken twice in step labels,** e.g. "AC CA equals AB AB" (I.19): a mention's label is
    read along with its text.~~ Fixed: the sign is read as words ("is greater than"), not by ids.

## Unverified or minor

12. **I.14's "equal" angles ABE and ABD share one colour.** May help show the absurdity, or look odd.
    Open question for the author.
13. ~~**Dragging inside a case is not re-checked.**~~ Fixed: while dragging, the case's figure must
    keep what the case supposes and the whole and part its absurdity compares; otherwise a notice
    says so and the figure stops before the case. Only I.7 can break this way (D stays where the
    layout puts it); I.6's A keeps unequal base angles and I.14's D its turn, whatever is dragged.
14. ~~**I.8's chip for I.7 opens the reference slip,** not I.7's proof.~~ Not a fault: the slip
    links to the proof of any proposition built, and I.7 now is.
15. ~~**A sheet names lines by id, not as the caller wrote them:** I.6's I.3 sheet reads "construct
    the segment BE equal to CA" and "Hence BD, cut off from AB, is equal to CA", where I.6 writes AC.~~ Fixed: a line of the caller's
    is named on the sheet as the caller wrote it for the call.

## Waiting on the author

- **#1, the "similarly" cases:** leave as Heath (adding his "Similarly…" sentence where he writes
  one, as in I.16), write them out in full marked as not in Heath, or show them in a separate case
  view? Recommended: leave as Heath.
- **#12:** keep I.14's ABE and ABD in one colour? Recommended: keep.
- **#6:** draw an angle's wedge only while the current step names it, rework I.13's layout, or
  leave it? Recommended: wedges per step.

