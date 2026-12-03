# Géométrie euclidienne

Source : https://claude.ai/share/851886f1-7779-4728-8922-227860f9b227
(copie sauvegardée le 2026-12-03)

---

## Question 1

> Qu'est-ce que la géométrie euclidienne ? A quoi s'oppose t elle ?

La géométrie euclidienne est la géométrie « classique » qu'on apprend à l'école. Elle repose sur les cinq postulats qu'Euclide a posés vers 300 av. J.-C. dans ses Éléments. Le plus célèbre est le cinquième, dit postulat des parallèles : par un point extérieur à une droite, il passe une et une seule parallèle à cette droite. On en déduit notamment que la somme des angles d'un triangle vaut toujours 180°, et le théorème de Pythagore.

Elle s'oppose aux géométries non euclidiennes, nées au XIXᵉ siècle (Gauss, Lobatchevski, Bolyai, Riemann) quand on a compris que ce cinquième postulat ne pouvait pas être démontré à partir des autres. On peut donc le remplacer par un autre :

- **Géométrie hyperbolique** : par un point passent une infinité de parallèles. Les angles d'un triangle font moins de 180°. L'espace est « courbé en selle de cheval ».
- **Géométrie elliptique (ou sphérique)** : il n'existe aucune parallèle, car toutes les « droites » se croisent. Les angles d'un triangle font plus de 180°. Pensez à la surface d'une sphère, où les « droites » sont des grands cercles comme l'équateur ou les méridiens.

Ces géométries sont tout aussi cohérentes que celle d'Euclide. Elles ont même des usages très concrets : la relativité générale d'Einstein décrit l'espace-temps comme courbe, donc non euclidien, et la navigation sur la Terre relève de la géométrie sphérique. La géométrie euclidienne correspond au cas particulier d'un espace « plat », de courbure nulle.

---

## Question 2

> Quelles sont les reconstructions en couches des théorèmes de géométrie euclidienne à partir des postulats

La reconstruction en couches la plus connue est celle de David Hilbert (*Fondements de la géométrie*, 1899). Il corrige les lacunes d'Euclide et range ses axiomes en cinq groupes. Chaque couche donne une géométrie plus riche, avec ses propres théorèmes.

**1. Incidence (appartenance)**
Deux points déterminent une droite, trois points non alignés déterminent un plan, etc.
→ Théorèmes : deux droites distinctes ont au plus un point commun, et un plan contient au moins trois points non alignés.

**2. Ordre (« entre »)**
Axiome clé : l'axiome de Pasch (une droite qui entre dans un triangle par un côté en ressort par un autre).
→ Théorèmes : une droite sépare le plan en deux demi-plans, on peut définir l'intérieur d'un angle ou d'un triangle, et on obtient le théorème de la transversale (crossbar). Euclide utilisait ces faits sans les justifier.

**3. Congruence (égalité des segments et des angles)**
→ Les couches 1 à 3 donnent la géométrie absolue (ou neutre) : tout ce qui est vrai à la fois en géométrie euclidienne et en géométrie hyperbolique.
→ Théorèmes : les cas d'égalité des triangles, le triangle isocèle (angles à la base égaux), le théorème de l'angle extérieur, l'inégalité triangulaire, l'existence d'une parallèle (mais pas son unicité), et Saccheri-Legendre (somme des angles ≤ 180°).
→ Chez Euclide, ce sont à peu près les propositions I.1 à I.28, démontrées sans le 5ᵉ postulat.

**4. Continuité (Archimède + complétude)**
→ Théorèmes : la mesure des longueurs et des angles par des nombres réels, l'intersection d'une droite et d'un cercle, et celle de deux cercles. C'est cette couche qui comble le trou de la toute première proposition d'Euclide (I.1, la construction du triangle équilatéral).

**5. Parallèles (axiome de Playfair, équivalent du 5ᵉ postulat)**
→ C'est seulement ici qu'on obtient la géométrie euclidienne proprement dite.
→ Théorèmes : les angles alternes-internes égaux (Euclide I.29, première utilisation du postulat), la somme des angles égale à 180°, les parallélogrammes, l'aire, Thalès, les triangles semblables, puis Pythagore (I.47) et la trigonométrie.

### Autres reconstructions en couches

- **Tarski (1959)** : axiomes en logique du premier ordre, avec seulement des points et deux relations (« entre » et « équidistance »). Il montre que cette théorie est décidable.
- **Birkhoff (1932)** : il prend les réels dès le départ (axiomes « de la règle et du rapporteur »). C'est très court, et c'est la base de nombreux manuels scolaires.
- **Approche algébrique (Artin, Choquet, Dieudonné)** : on part d'un espace vectoriel réel muni d'un produit scalaire. Les théorèmes deviennent des calculs. C'est l'approche des « maths modernes » en France.
- **Bachmann** : la géométrie est construite à partir des symétries axiales et de leurs compositions (géométrie des réflexions).

Je peux détailler une couche en particulier, par exemple les théorèmes de la géométrie neutre ou les énoncés équivalents au 5ᵉ postulat.

---

## Question 3

> Et les éléments d'Euclide ?

Les Éléments (vers 300 av. J.-C.) sont la toute première reconstruction en couches : 13 livres et environ 465 propositions. Chaque proposition est démontrée uniquement à partir des fondements et des propositions qui la précèdent.

### Les fondements (début du livre I)

- **23 définitions** : point (« ce qui n'a pas de partie »), ligne, cercle, angle droit, parallèles…
- **5 postulats**, propres à la géométrie : tracer une droite entre deux points, la prolonger, tracer un cercle, tous les angles droits sont égaux, et le postulat des parallèles.
- **5 notions communes**, vraies pour toute grandeur : deux choses égales à une même troisième sont égales entre elles, le tout est plus grand que la partie…

### La géométrie plane (livres I à VI)

- **Livre I** : triangles et parallèles. On commence par la construction du triangle équilatéral (I.1) et les cas d'égalité. Les propositions I.1 à I.28 n'utilisent pas le 5ᵉ postulat. Il apparaît à I.29, puis viennent la somme des angles (I.32), les parallélogrammes et les aires, et enfin Pythagore et sa réciproque (I.47–48).
- **Livre II** : « algèbre géométrique », c'est-à-dire des identités comme (a+b)² démontrées avec des rectangles. On y trouve aussi une forme de la loi des cosinus (II.12–13).
- **Livre III** : le cercle, avec les cordes, les tangentes et les angles inscrits.
- **Livre IV** : les polygones réguliers inscrits et circonscrits (pentagone, hexagone, polygone à 15 côtés).
- **Livre V** : la théorie des proportions d'Eudoxe. Elle porte sur des grandeurs quelconques, y compris irrationnelles, et ne dépend pas des livres précédents.
- **Livre VI** : il applique le livre V à la géométrie, ce qui donne Thalès (VI.2) et les figures semblables.

### L'arithmétique (livres VII à X)

- **VII–IX** : l'algorithme d'Euclide (VII.1–2), les nombres premiers, leur infinité (IX.20) et les nombres parfaits (IX.36).
- **X** : le plus long des livres, qui classe les grandeurs incommensurables (les irrationnels).

### La géométrie dans l'espace (livres XI à XIII)

- **XI** : droites et plans dans l'espace, parallélépipèdes.
- **XII** : la méthode d'exhaustion, ancêtre des limites. Elle établit les aires des disques et les volumes de la pyramide, du cône et de la sphère.
- **XIII** : la construction des cinq polyèdres réguliers et la preuve qu'il n'en existe pas d'autres. C'est l'aboutissement de tout l'ouvrage.

### Ses limites

Euclide utilise sans les énoncer l'ordre des points (« entre »), la continuité (deux cercles qui se coupent, dès I.1) et le déplacement des figures (I.4). Ce sont justement ces trous que Hilbert a comblés avec ses couches d'ordre, de congruence et de continuité.
