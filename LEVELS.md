# Format des niveaux — NOUSTE CORRIDA TRAIL (copie statique)

> **Source de vérité :** le dépôt GitHub (`main`) et sa copie de travail `/workspace/corrida-site`.
> Il n'y a pas d'autre copie de travail à jour : l'ancien worktree de la branche `classement`
> (périmé, resté sur le niveau 7) est archivé dans `/workspace/corrida-classement-ARCHIVE` depuis
> le 21/10 — ne jamais y travailler. Toujours commencer par `git pull` dans `/workspace/corrida-site`.

Tous les niveaux vivent dans **`levels.js`** (module ES, lisible, non minifié).
Le moteur du jeu (`assets/game.js`, code lisible) fait simplement
`import { LEVELS, THEMES } from "../levels.js"` : **ajouter un niveau = ajouter un bloc
`LEVELS.push(...)` à la fin de `levels.js`**, rien d'autre à toucher (ni build, ni HTML).

Le menu affiche les niveaux du N°1 (en haut) au plus récent (en bas) (liste défilante), numérotés
`N°1…N°n`, et le dernier niveau de `LEVELS` reçoit le badge **« Niveau du jour »**
(dès qu'il y a plus de 3 niveaux). Les mètres affichés = `Math.round(finishX / 10)`.

---

## 1. Repère et unités

* Unités en pixels « monde ». `x` va vers la droite, **`y` vers le BAS** (0 = haut).
* Le monde fait 780 px de haut (`WORLD_BOTTOM`). Tomber sous `y = 700` = chute (mort).
* La caméra montre 540 px de haut ; elle suit le joueur verticalement entre −24 et +150 :
  garder les sols entre `y ≈ 150` et `y ≈ 450` (niveaux d'origine : 260–440 ; la cheminée du
  niveau 6 monte jusqu'à 170). Au-delà de ~640 on ne voit plus les pieds.
* Coureur : boîte de **30 × 56 px**. Position `(x, y)` = coin haut-gauche.
* 1 m affiché = 10 px.

## 2. Objet niveau

```js
{
  id: "breche",            // unique, [a-z0-9-], NE JAMAIS CHANGER (clé des records localStorage)
  name: "La Brèche aux Isards",
  blurb: "Phrase courte (≈ 1 ligne) affichée sous le nom dans le menu.",
  difficulty: "Haute route",   // étiquette libre (orig. : Balade, Rythme, Hors-piste)
  theme: "breche",         // "forest" | "ridge" | "col" | une clé de THEMES
  width: 11600,            // largeur du monde (≥ fin du dernier sol ; ≤ 30000 : canvas hors-écran width×780)
  floor: 440,              // hauteur de référence : dessus du sol de départ et d'arrivée
  spawnX: 60,              // x de départ (le joueur apparaît à spawnX+28, rivaux autour)
  solids: [ ... ],         // sols, passerelles, rochers, troncs (helpers ci-dessous)
  hazards: [ ... ],        // ronces (mortelles au contact)
  coins: c.list,           // balises (pièces) générées avec v(id)
  checkpoints: [ ... ],    // fanions (points de contrôle), triés par x
  finishX: 10900,          // ligne d'arrivée ; l'arche est dessinée à finishX-86
  rivals: [{speed:1.0},{speed:0.92},{speed:0.85}], // EXACTEMENT 3 : Léa Morel (12), Karim El Yazidi (7), Inès Rocha (23)
  rockfalls: [ ... ],      // OPTIONNEL (v2) : chutes de pierres, helper chute()
  gusts: [ ... ],          // OPTIONNEL (v4) : rafales de vent de face, helper rafale() (§3d)
  signs: [ ... ],          // OPTIONNEL : panneaux de sentier (décor), helper panneau() (§3d, ravin au calme)
  patrols: [ ... ],        // OPTIONNEL (v2) : patous, helper patou()
  shortcuts: [ ... ],      // OPTIONNEL (revue du 27/10) : raccourcis risqués de rocher en rocher (§6 étape 3c)
  medals: { auto: 30.8, gold: 35.5, silver: 42, bronze: 49.5 }, // OPTIONNEL : écrit par tools/medals.mjs (§6 étape 5b)
                           // niveau à raccourcis : + autoShort (pilote auto par les raccourcis), or < auto
  acceptedWarnings: [ { match: "…", reason: "…" } ],           // OPTIONNEL : avertissements check-levels acceptés (§6b)
  acceptedMedalWarnings: [ { match: "…", reason: "…" } ],      // OPTIONNEL : ⚠ calibrage médailles acceptés (§6c)
}
```

Le dossard du joueur est le 42 ; les noms/couleurs/sprites des rivaux sont fixes dans le bundle
(tableau `I` : Léa = `game/lea.png`, Karim = `game/karim.png`, Inès = `game/ines.png`).
Seule leur vitesse est réglable par niveau (`speed` multiplie la vitesse de course 352 px/s).
Originaux : 0.93/0.84/0.74 → 0.97/0.88/0.78 → 0.99/0.90/0.82 ; niveau 4 : 1.00/0.92/0.85.

## 3. Helpers (définis et exportés en haut de `levels.js`)

| Helper | Signature | Produit | Notes |
|---|---|---|---|
| `p` | `p(x, w, y)` | **sol plein** de `x` à `x+w`, dessus à `y`, jusqu'en bas du monde | Les trous entre deux `p` sont des ravins (brouillard dessiné automatiquement). |
| `pierre` | `pierre(x, w, y)` | comme `p`, marqué `stone: true` | Dessiné en **pierre grise mouillée au ras de l'eau** (reflet, mousse légère) si la palette a `lake` (N°15) ; sinon identique à `p`. Même collision. |
| `m` | `m(x, y, w)` | **passerelle** (planche) 18 px, traversable par-dessous, on peut descendre avec ↓ | ⚠ ordre `(x, y, w)` ≠ `p(x, w, y)` |
| `h` | `h(x, yDuSol)` | **rocher** 56×48 posé sur un sol de dessus `yDuSol` | Obstacle solide (à sauter). |
| `g` | `g(x, yDuSol)` | **tronc** 100×34 posé sur le sol | Obstacle solide (à sauter). |
| `_` | `_(x, w, yDuSol)` | **ronces** de largeur `w`, 30 px de haut, sur le sol | Contact = mort → retour au dernier fanion. Largeurs d'origine 64–96. |
| `v` | `const c = v(id)` | générateur de **balises** ; `c.list` à mettre dans `coins` | Un seul `v(id)` par niveau (ids `${id}-1…`). |
| `c.line` | `c.line(x1, x2, y, n)` | `n` balises alignées de x1 à x2 à la hauteur `y` | |
| `c.arc` | `c.arc(x1, x2, y, n, lift=52)` | `n` balises en arc, sommet `lift` px au-dessus de `y` | Idéal au-dessus d'un saut. |
| `y` | `y(id, x, yDuSol, k)` | **fanion** n°`k` (1, 2, 3…) | Doit être sur un sol de dessus `yDuSol`. Réapparition à `x+6`. |

Ramassage d'une balise : à moins de 20 px de la boîte du coureur. Une balise à `sol − 70`
se ramasse en courant ; entre `sol − 100` et `sol − 190` il faut sauter.

Départ (`DÉPART`) et arrivée (`ARRIVÉE`) sont dessinés automatiquement à `x=16` et `finishX−86`
sur `floor`. On franchit l'arrivée quand `x > finishX` avec les pieds à `y ≤ floor + 28`.

## 3b. Mécaniques v2 (passerelles mobiles, chutes de pierres, patous)

Toutes sont des **fonctions déterministes du temps** (horloge du monde, remise à 0 au départ) :
pas d'aléatoire, donc l'IA (rivaux et pilote auto) les prédit exactement et un niveau validé par
`tools/playtest.mjs` le reste.

| Helper | Signature | Où | Effet |
|---|---|---|---|
| `mp` | `mp(x, y, w, dx, dy, period, phase=0)` | `solids` | **Passerelle mobile** (planche 18 px, traversable par-dessous, ↓ pour descendre). Va-et-vient sinusoïdal entre `(x, y)` et `(x+dx, y+dy)`, un aller-retour en `period` s ; `phase` ∈ [0,1[ décale le cycle (0.5 = commence à l'autre bout). Elle **porte** les coureurs. `dx` = bac horizontal, `dy<0` = ascenseur. |
| `chute` | `chute(x, yDuSol, period=2.6, phase=0)` | `rockfalls` | **Chute de pierres** sur la colonne `[x, x+34]`. 55 % du cycle = alerte (ombre qui grossit, graviers, panneau « ! » en haut de l'écran), puis un bloc 34×34 tombe (mortel) et éclate au sol. |
| `patou` | `patou(x1, x2, yDuSol, period=4, phase=0)` | `patrols` | **Patou** (chien de berger 54×34) qui fait la ronde entre `x1` et `x2` sur un sol ; un aller-retour en `period` s. Contact = retour au fanion ; on lui saute par-dessus. |

Exemples (voir niveaux 5 et 6 dans `levels.js`) :

```js
solids: [ p(1100, 380, 440), mp(1560, 420, 140, 220, 0, 4.2), p(2060, 640, 440) ], // bac sur un gave
solids: [ p(3920, 500, 380), mp(4440, 380, 150, 0, -200, 4.8), { ...p(4420, 195, 470), net: true }, p(4615, 365, 200) ], // ascenseur + filet
rockfalls: [ chute(1180, 380, 2.2, 0.5) ],
patrols:   [ patou(620, 940, 440, 4.2) ],
```

Règles (vérifiées par `tools/check-levels.mjs`) :

* passerelle mobile : `period ≥ 2.4 s`, vitesse max `π·max(|dx|,|dy|)/period` ≤ 170 px/s (erreur > 220),
  trajet vertical dans [120, 660], largeur ≥ 110 ; à au moins une extrémité de son trajet, l'écart
  avec le sol précédent/suivant doit respecter les limites de saut (≤ 200 px, montée ≤ 110) ;
* chute de pierres : posée au-dessus d'un sol de dessus `yDuSol`, `period` assez longue pour que
  le bloc touche le sol (≈ 2,15 s mini pour un sol à 440), **jamais sur la zone de réapparition
  d'un fanion** (`[cp.x−10, cp.x+90]`) ni sur le départ ;
* patou : toute la ronde sur UN sol, vitesse `2·(x2−x1−54)/period` ≤ 220 px/s, ronde ≥ 114 px,
  jamais sur la zone d'un fanion ni à moins de 300 px du départ ;
* les sections franchies par passerelles mobiles sont signalées en `info` : **les valider avec
  `tools/playtest.mjs`** (obligatoire) ;
* **filet** (`{ ...p(x, w, y), net: true }`) : sol de rattrapage placé sous une passerelle mobile
  (ex. niveau 5 sous l'ascenseur) ; un embarquement raté coûte du temps au lieu d'une chute. Il est
  ignoré par le contrôle du parcours, doit être un sol fixe et laisser **≥ 60 px** sous le bas de la
  passerelle à son point le plus bas (sinon elle écraserait le coureur) — vérifié par check-levels.

Moteur : une passerelle qui **monte** rattrape un coureur qui retombe (ou qui est à l'apex de son
saut) au lieu de le traverser entre deux images (corrigé le 19/10, c'était la cause des chutes
« dans » l'ascenseur de l'Estive).

Idées de mise en page : chemin double (passerelles fixes au-dessus d'un sol gardé par un patou, voir
niveau 5 x≈2840–3800), montée en « cheminée » (passerelles en escalier + ascenseur, niveau 6
x≈1620–2300), descente en terrasses sous les pierres.

## 3c. Mécanique v3 : jet de cascade (`jets`)

```js
jet(x, w, top, bottom, period = 3, on = 0.4, phase = 0, warn = 0.6)
// → { x, w, top, bottom, period, on, phase, warn, push: 260, down: 520 }
jets: [ jet(2632, 64, -400, 720, 3.0, 0.4, 0.7) ],   // niveau 7, entre deux passerelles
```

Rideau d'eau vertical sur la colonne `[x, x+w]`, de `y = top` à `y = bottom`. Cycle déterministe
de `period` s (fonction du temps du monde, comme les autres mécaniques) : **actif** pendant la
fraction `on` du cycle, puis **pause** (un simple filet d'eau). Pendant les `warn` s qui précèdent
l'activation, le filet s'élargit, des gouttes tombent et un panneau bleu « ! » clignote en haut de
l'écran ; un grondement sonore marque le début du jet. `phase` ∈ [0,1[ décale le cycle.

Effet quand il est actif et qu'on le touche : **il ne tue pas**, il repousse (`vx ← −push`) et
plaque vers le bas (`vy ≥ down`). Sur un sol, on recule simplement ; **au-dessus d'un ravin, on
tombe** : c'est un passage chronométré (attendre sur la plateforme d'avant, sauter dans la pause).

IA : la simulation des rivaux et de l'autopilote applique exactement le même jet ; une trajectoire
qui touche un jet actif n'est pas « sûre », donc les rivaux attendent la pause au lieu de rebondir.

Validation (`tools/check-levels.mjs`) : `w` 30–120, `period` 2–6 s, `on` 0,2–0,6, pause
`period·(1−on)` ≥ 1,2 s, `warn` entre 0,4 s et pause − 0,3 s, `bottom > top`, un sol pour attendre
dans les 120 px avant le jet (sinon avertissement), jamais à moins de 60 px d'un fanion ni à moins
de 300 px du départ. Un jet au-dessus d'un ravin est signalé en `info` : le valider avec
`tools/playtest.mjs --human`.

## 3d. Mécanique v4 : rafales de vent de face (`gusts`)

```js
rafale(x1, x2, period = 4.2, on = 0.4, phase = 0, warn = 1.0, slow = 0.5)
// → { x1, x2, period, on, phase, warn, slow }
gusts: [ rafale(5300, 6200, 4.6, 0.45, 0.55) ],   // niveau 10, la Crête des Bérets
```

Zone horizontale `[x1, x2]` (toute la hauteur) balayée par un vent de face. Cycle déterministe de
`period` s (fonction du temps du monde, comme les autres mécaniques) : **rafale** pendant la
fraction `on` du cycle (au début du cycle, décalé par `phase` ∈ [0,1[), puis **calme**.

Effet pendant la rafale, si le centre du coureur est dans la zone : **il ne tue pas** ; la vitesse
de course **vers la droite** est multipliée par `slow` (au sol et en l'air : `vitesse cible =
352 × speed × slow`). On avance donc au ralenti et **un saut pris (ou fini) sous la rafale est
raccourci d'environ moitié** (≈ 126 px à plat au lieu de 252 avec `slow = 0.5`) : un ravin de
120–140 px sous le vent se saute **pendant le calme**, on attend sur la plateforme d'appel.
Reculer, attendre et sauter verticalement ne sont pas affectés. Sans `gusts`, le moteur est
strictement inchangé (`gustSlow` renvoie 1).

Annonce (les `warn` s avant la rafale, `warn ≥ 0,6 s`) :
* **les herbes se couchent** : des touffes (positions déterministes) sur tous les sols et
  passerelles fixes de la zone se couchent vers la gauche, le front de vent arrivant **de la
  droite** jusqu'à l'entrée de la zone ; couchées et agitées pendant la rafale, elles se
  redressent en 0,35 s au calme ;
* une **manche à air** orange et blanche plantée sur le sol juste avant la zone (`x1 − 14`) :
  pendante au calme, elle se lève pendant l'annonce et reste tendue pendant la rafale ;
* un **panneau « vent »** (trois traits) clignote en haut de l'écran pendant l'annonce, fixe
  pendant la rafale ; stries blanches et feuilles qui filent vers la gauche ; souffle sonore au
  début de la rafale.
Couleur des touffes : clé facultative de palette `tuft` (défaut `#e3d9a6`).

IA : la simulation des rivaux, de l'autopilote et du pilote humain (`simRunner`) applique
exactement le même ralentissement ; un saut qui finirait dans le ravin à cause du vent n'est pas
« sûr », donc l'IA attend le calme au bord. `getState()` expose `gustTime` (temps passé ralenti).

Validation (`tools/check-levels.mjs`) : zone ≥ 200 px, `period` 2,5–7 s, `on` 0,25–0,6, calme
`period·(1−on)` ≥ 1,4 s (avertissement sous 1,8 s), `warn` entre 0,6 s et calme − 0,4 s,
`slow` 0,45–0,7 (en dessous, l'IA croirait être bloquée), zones sans chevauchement, à ≥ 300 px du
départ, un sol à `x1 − 14` pour la manche à air (sinon avertissement), pas de passerelle mobile
ni de jet dans la zone (avertissement : une mécanique à la fois), plateforme d'appel ≥ 150 px
avant chaque saut sous la rafale (pour attendre le calme). Chaque saut sous une rafale est
signalé en `info` : le valider avec `tools/playtest.mjs --human`.

### Ravin au calme (revue du 21/10) et panneaux (`signs`)

Jusqu'au 21/10 le vent ne faisait que ralentir : un saut de 120–140 px pris **au ras du bord**
passe encore sous la rafale (portée ≈ 132 px + 30 px de corps + le temps de coyote). Un **ravin au
calme** est un ravin sous une rafale que l'on franchit largement au calme mais **où la rafale fait
tomber** : même appel au ras du bord, la portée sous la rafale (≈ 181 px avec `slow = 0.5`) est
inférieure à l'écart ; une rafale qui se lève juste après l'appel suffit aussi à faire tomber
(portée ≈ 197 px si elle arrive 0,2 s après l'appel). Exemple : le **Ravin du Béret** du N°10
(écart 185 px, zone `rafale(8960, 9560, 4.4, 0.45, 0.3)`). Recette :

```js
p(8190, 900, 440),                       // aire d'attente : ≥ 150 px sans danger avant le bord (ici 240)
p(9275, 1100, 440),                      // écart 185 : ≥ portée sous la rafale, ≤ portée au calme − 40
signs: [panneau(8800, 440, "Ravin :|saute au calme")],   // panneau dédié dans les 900 px avant le bord
gusts: [rafale(8960, 9560, 4.4, 0.45, 0.3)],             // manche à air à x1 − 14, sur l'aire d'attente
```

* `panneau(x, yDuSol, "Ligne 1|Ligne 2")` : panneau jaune sur poteau, planté sur un sol (décor
  seul, aucun effet de jeu ; 2 lignes de 20 caractères max, séparées par `|`). Il s'ajoute aux
  indices de vent (herbes, manche à air, panneau « vent ») ; il ne les remplace pas.
* Un écart > 165 px déclenche l'avertissement « rivaux lents en difficulté » : l'accepter
  (`acceptedWarnings`, §6b) en citant le playtest (le rival le plus lent, 0,86, a une portée de
  ≈ 244 px au calme) ; ne jamais dépasser 200 px (erreur).
* `check-levels` calcule, pour chaque saut sous une rafale, la portée sous la rafale et au calme
  (même intégration que le moteur) ; si la rafale fait tomber, il l'indique en `info`
  (« RAVIN AU CALME ») et **avertit** s'il manque le panneau (texte contenant « calme », dans les
  900 px avant le bord), s'il n'y a pas d'aire d'attente sûre (≥ 150 px sans ronce, rocher,
  tronc, pierres ni patou avant le bord) ou si l'écart laisse moins de 40 px de marge au calme.
* Pilote humain : le profil attentif « joue les accalmies » (il ne saute pas au-dessus du vide
  sous la rafale ni quand les herbes couchées annoncent une rafale qui arriverait avant la fin
  du saut, ≈ 0,8 s) ; le profil pressé (`--calm 0`) ne s'appuie que sur sa lecture du moment.
  Valider avec les deux profils (§6 étape 5) : au moins 70 % en profil pressé pour le N°10.

**Piège connu (pilote IA)** : ne pas poser de **ronce** juste après une réception dans une zone
de vent, sur une plateforme courte (< ~330 px de sol derrière). Si la rafale tombe, l'IA s'arrête
collée à la ronce et ne peut ni sauter sans élan ni reculer (elle tomberait) : essai « bloqué ».
Mettre plutôt un rocher (on peut s'arrêter devant sans risque), ou la ronce sur un long sol.

## 3e. Mécanique v5 : mottes plongeantes (`motte`, niveau 12)

```js
motte(x, y, w, period = 4.4, on = 0.6, phase = 0, warn = 0.9)
// → { x, y, w, h: 18, oneWay: true, kind: "plank", sink: { y0: y, period, on, phase, warn } }
motte(2620, 440, 170, 4.4, 0.7, 0),   // niveau 12, première gouille (découverte)
```

Une **motte** est une passerelle (planche, `oneWay`, on la traverse par-dessous) posée sur une
gouille de tourbière, qui **plonge** puis **remonte** en cycle. Cycle déterministe de `period` s
(fonction du temps du monde, comme les autres mécaniques) : **émergée** pendant la fraction `on`
du cycle (au début du cycle, décalé par `phase` ∈ [0,1[), puis **plongée** (le solide est
déplacé à y = 5000 : plus de sol, on tombe dans l'eau, chute mortelle). Rester sur une motte
quand elle plonge = chute ; on attend donc la remontée sur la plateforme d'appel, puis on
traverse pendant qu'elle flotte. Sans motte, le moteur est strictement inchangé (boucles vides).

Annonce (les `warn` s avant la plongée, `warn` ≥ 0,6 s) :
* la motte **tremble**, s'enfonce de 6 px, s'assombrit et fait des **bulles** ;
* un **panneau « bulles »** clignote en haut de l'écran (`drawSinkSign`) ;
* plongée, sa **silhouette sombre** reste visible sous l'eau avec des ronds et un **contour
  pointillé**, qui s'éclaire 0,6 s avant la remontée ; « plop » sonore à la plongée ;
* au moins un **panneau de sentier** (`signs`, `panneau()`) dans les 1500 px avant la première
  motte (N°12 : « Tourbière :|mottes plongeantes » puis « Bulles : ça plonge|attends la remontée »).
Dessin : linaigrette (touffes blanches) et piquets orange aux deux bouts ; couleurs facultatives de
palette `moss` / `mossDark` (défaut vert mousse).

IA : `simRunner` (rivaux, pilote auto, pilote humain) rejoue les mottes image par image
(`setSinkers(t)`) ; un saut qui se reçoit sur une motte qui ne tiendra pas encore **0,45 s**
(`sinkSoon`) n'est pas « sûr », donc l'IA attend la remontée au bord. Le pilote humain extrapole
les mottes au temps de sa décision.

Validation (`tools/check-levels.mjs`) : planche `oneWay` non mobile, `y` = `sink.y0` (120–600),
`period` 3–7 s, `on` 0,4–0,8, émergée ≥ 1,8 s, plongée ≥ 1 s, `warn` entre 0,6 s et émergée −
0,8 s, largeur ≥ 140 px (avertissement), pas de ronce sur une motte, pas de sol à moins de 200 px
sous elle (avertissement : la chute doit être vraie), loin des fanions et ≥ 600 px du départ, pas
d'autre mécanique à moins de 300 px (avertissement : une mécanique à la fois), plateforme fixe
≥ 150 px avant chaque chaîne de mottes (aire d'attente), panneau dans les 1500 px avant la
première. Chaque niveau à mottes est signalé en `info` : le valider avec `tools/playtest.mjs --human`.

Recette (N°12) : une motte seule et lente d'abord (`on` 0,7), puis deux, puis la passe clé à trois
mottes décalées (`phase` 0 / 0,9 / 0,8 : chacune remonte ≈ 0,44 s après la précédente) ; écarts
de 120 px entre sol et motte, mottes de 160–170 px.

## 3f. Mécanique v6 : ascendances thermiques (`thermals`, niveau 14)

`thermals: [thermique(x1, x2, period=5, on=0.55, phase=0, warn=1.0, lift=0.4, fall=360, fade=0.7)]`.
Colonne d'air chaud au-dessus d'un ravin, en cycle de `period` s (actif pendant `on`×period, décalé de
`phase` s). Active, dans [x1, x2], une fois le sommet du saut passé (vy > −110) et en l'air, la gravité
est multipliée par `lift` et la vitesse de chute plafonnée à `fall` : on **plane** (≈ 417 px de portée à
plat avec lift 0,4 / fall 360 contre ≈ 321 px pour un saut normal ; 388 px pour un rival à 0,86).
Moteur : `thermState` / `thermOf` / `fallStep` (gravité commune à la boucle principale et à `simRunner`,
donc l'IA attend au bord que l'ascendance soit active). Annonce (rendu revu le 26/10 : l'ancien voile doré
à 22 % et ses traînées blanches disparaissaient sur le ciel crème) : **active** = colonne orange vive
(voile 30–45 %, bords ondulants cernés de brun), traînées orange cernées de brun sombre et chevrons « ^ »
qui montent ; **annonce** = la même colonne qui se remplit ; **repos** = trois volutes pâles au ras du
ravin, rien d'autre ;
feuilles et duvet en spirale, **fanion rouge et blanc** sur un mât au bord (pend au repos, se dresse quand
ça monte), deux vautours qui tournent, panneau « spirale » en haut de l'écran (clignote pendant `warn` s
avant et pendant les `fade` dernières secondes, fixe quand c'est actif). `getState().thermTime`.

Contrôles (`tools/check-levels.mjs`) : un ravin > softGap dans une ascendance est un **saut
d'ascendance** (erreur si la montée est trop haute, si l'écart dépasse la portée du rival le plus lent
+ 30 − 40, ou si le vol dépasse 78 images — horizon de l'IA 85) ; avertissement s'il est franchissable
sans l'ascendance ou sans aire d'attente sûre de 150 px. Erreurs : zone ≥ 200 px, period 3–7, on
0,35–0,7, actif ≥ 1,8 s, repos ≥ 1,2 s, warn 0,6–(repos − 0,3), fade 0,4–(actif − 1), lift 0,3–0,6,
fall 250–450, ≥ 300 px du départ, pas de chevauchement. Avertissements : fanion dans la zone, pas de sol
pour le mât, autre mécanique dans la zone, pas de panneau contenant « ascendance » dans les 1500 px
avant la première.

Décor (revue du 26/10) : une palette qui définit `canyon: { wall, wallDark, strata, back, deep, river,
riverHi }` (seule `falaise`, N°14) dessine ses ravins en **gorge calcaire** (`drawCanyon` dans `game.js` :
parois en V à strates horizontales, gauche éclairée / droite à l'ombre, ombre portée, fond dégradé jusqu'au
presque noir, filet de rivière au fond) au lieu du voile de brouillard ; décor seul, la chute reste
mortelle à y = 700. Les autres palettes ne changent pas.

Recette (N°14) : ravins de 330–340 px (au-delà d'un saut normal, en deçà du plané du rival lent),
réception à la même hauteur, une ascendance seule d'abord, puis deux enchaînées décalées, puis le passage
clé à ascendance courte (`on` 0,45) annoncé par un panneau.

## 3g. Mécanique v7 : amanites rebondissantes (`amanite`, niveau 16)

`amanite(x, y, w = 140, bounce = 1000)` (dans `solids`) : chapeau de champignon géant (passerelle
`oneWay` fixe, dessus `y`, h 18) planté au fond d'un ravin. Le coureur qui **retombe** dessus est relancé
vers le haut à `vy = −bounce` **sans appuyer sur saut** (pas de « saut court » : le relâchement de saut ne
coupe pas le rebond ; ↓ ne traverse pas le chapeau). Avec 1000 : sommet ≈ 231 px au-dessus du chapeau,
portée ≈ 317 px à plat (272 px pour un rival à 0,86), ≈ 264–270 px pour remonter de 140–160 px. On se
laisse donc tomber dans le trou pour atteindre une **corniche trop haute pour un saut normal** (montée
> 110 px) ou franchir un ravin trop large. Toujours au-dessus du vide : rater le chapeau = chute.
Moteur (`assets/game.js`) : branche `n.bounce` dans `Le` (collision verticale, commune à la boucle
principale et à `simRunner`, donc l'IA « voit » le rebond) ; compteur `e.bounced` ; `simRunner` prolonge
son horizon de 45 images après un rebond (simulations de sécurité seulement, l'extrapolation du pilote
humain garde exactement D images) ; liste `bouncers`, dessin `drawBouncer` (`De()` ne dessine pas les
amanites). **Annonce** : chapeau rouge vif à pois blancs sur un grand pied blanc (bien visible sur la
palette sombre `brume`), lamelles, « respiration » lente, spores qui montent, **chevrons « ^ » jaunes
pulsés** au-dessus du chapeau quand le joueur arrive (620 px avant), écrasement amorti + son « boing »
au rebond, panneaux de sentier (« Amanites : laisse-toi tomber »). `getState().bounces`.

Contrôles (`tools/check-levels.mjs`) : depuis un chapeau, la relance remplace le saut (`bounceReach`) :
erreur si la montée dépasse le sommet du rebond − 40 px, ou si la réception est hors de portée du rival
le plus lent (+ 30 − 30 px de marge, depuis le milieu du chapeau) ; avertissement si la réception est
trop courte ou si le vol dépasse 75 images. Par amanite : erreurs si ce n'est pas une passerelle fixe,
bounce hors 850–1150, hauteur hors [300, 600], ronce dessus, fanion à moins de 120 px, < 600 px du départ ;
avertissements : largeur < 120, sol juste dessous (mécanique illisible), autre mécanique à moins de 300 px,
première amanite sans panneau contenant « amanite » dans les 1500 px avant.

Recette (N°16) : une amanite seule collée au bord (on se laisse tomber, corniche +160 px), une amanite
loin du bord (160 px de vide : il faut la viser d'un saut), le **Ricochet** (trois amanites de suite,
120 px, 170 px de vide d'appel, creux ~200 px, 2e un peu plus basse, ronce à la réception — revue 28/10),
puis l'**Échelle** (deux rebonds, 170 px de vide d'appel, marche courte, ronce en haut — revue 28/10).
Nouvelle palette `brume`.

## 3h. Mécanique v8 : tyroliennes (`tyro`, niveau 18)

`tyro(x1, y1, x2, y2, grab = 8, speed = 480, accel = 900)` (dans le champ `ziplines` du niveau) : câble
d'acier tendu d'un pylône (x1, y1) à un autre (x2, y2), y2 > y1 (toujours en descente), au-dessus d'une
crevasse trop large pour un saut. Les **mains** du coureur sont à `e.y − 62` (au sol : y_sol − 118). En
l'air, quand les mains croisent le câble (bande ±3 px) avec le centre du coureur entre `x1 + grab` et
`x2 − 60`, il **s'accroche** : plus de gravité ni de commande, la vitesse tend vers `speed` (480 px/s, plus
vite qu'en courant) avec `accel`, et il glisse le long du câble jusqu'à `x2`, où il lâche (petite chute de
10–80 px sur le sol d'arrivée, `zipCool` 0,4 s pour ne pas se raccrocher). **Montée à faire** = (y_sol − 118)
− y_câble au point de prise : 85–134 px (un saut complet monte de 137, un appui de 0,25 s ≈ 129) ; saut trop
court ou lâché trop tôt : les mains passent sous le câble, chute. `grab` (8–90) gare la **poignée** plus loin
du pylône : avec 60, la poignée est 60 px au-dessus du vide, un saut pris trop tôt retombe avant elle.
Lisibilité : pylônes en bois haubanés, câble avec reflet, poignée jaune qui se balance, **chevrons jaunes**
pulsés sous la poignée quand le joueur approche, chariot et sangle pendant la glisse, vibration du câble,
son « zing » à l'accroche ; un panneau contenant « tyrolienne » doit précéder la première.
Moteur (`assets/game.js`) : `zipGrab` / `zipStep` / `zipRemain` / `zipRelease`, liste `ziplines`, champ `e.zip`,
communs à la boucle principale et à `simRunner` (l'IA et le pilote humain « voient » la tyrolienne ; l'horizon de
`simRunner` est prolongé de la glisse restante quand il s'arrête à l'atterrissage), dessin `drawZip`,
`getState().zips` / `onZip`. **Lâcher volontaire** (revue 30/10) : pendant la glisse, un saut appelle
`zipRelease` — le coureur quitte le câble en conservant sa vitesse horizontale (plafonnée à 320 px/s, plancher
260) et une impulsion ≈ 12 % d'un saut (`j × 0,12`), `zipCool` 0,45 s. Aller jusqu'au pylône reste le chemin sûr
(lâcher automatique inchangé). Niveaux sans `ziplines` : aucun effet (liste vide, toutes les branches gardées).

**Raccourci `kind: "zipDrop"`** (revue 30/10, champ `shortcuts`) : fenêtre `[from, to]` sur le câble
`zipX1`, corniche `(land, landY)` sous le câble (sol `ledge: true`, exclu de la chaîne de marche pour ne pas
casser le chaînage tyrolienne). Chevrons « lâcher ici » au-dessus de la fenêtre ; panneau « corniche » /
« lâche » dans les 1200 px avant. Pilote auto sûr = jusqu'au pylône ; `short` / `--shortcut` / `shortcutP`
lâche dans la fenêtre s'il retombe sur la corniche (`zipDropJump`). **Or du N°18** : exige les raccourcis —
`autoShort` passe par la **Corniche des Choucas** *et* les **Séracs Suspendus** (règle `medals.mjs` :
plancher `autoShort × 1,03`, plafond `auto − 0,1` ; les deux familles de raccourcis comptent).
`tools/check-levels.mjs` : erreurs si longueur hors 200–1000, pente hors 0–0,35, vitesse hors 380–560,
grab hors 8–90, pylône sans sol, montée au point de prise hors 85–134, lâcher à plus de 80 px au-dessus du
sol, réception à moins de 150 px, fanion sous le câble, trop près du départ, ronce à la réception ;
**zipDrop** : fenêtre hors câble, corniche absente, glisseur jusqu'au pylône qui touche la corniche, lâcher
au milieu de la fenêtre qui n'atteint pas la corniche (simu = `zipRelease`) ; avertissements : câble
attrapable en marchant, autre mécanique à moins de 300 px, pas de panneau « tyrolienne » / « corniche » /
« lâche ».

Recette (N°18) : une tyrolienne d'apprentissage basse (104 px, 560 px de crevasse), une plus haute et plus
longue (116 px, 680 px, poignée à 30 px), puis le **Relais des Choucas** : quatre tyroliennes enchaînées
(128, 131, 133, 134 px, poignée à 60 px au-dessus du vide) depuis des séracs de 300 px — panneau « Relais des
Choucas : saute à fond ×4 ». Sur le 3ᵉ câble du Relais (x1 = 8200) : **Corniche des Choucas** (zipDrop,
fenêtre 8480–8560 → corniche y = 490) — panneau « Corniche : lâche le câble ! ». Balises le long des câbles,
à hauteur du corps en glisse (câble + 90). Premier jet (bande ±6, câbles ≤ 124 px, 3 relais, poignée au
pylône) : pressé 100 % → durci jusqu'à 88 % ; après revue 30/10 (lâcher + corniche) : pressé **83 %**.
Étiquette « **Technique** » (échelle d'engagement §8 ; N°16 Technique à 90 %, N°5 à 85 %). « Tyroliennes »
reste dans le blurb. Nouvelle palette `glacier`.

## 3i. Mécanique v9 : croûtes de lave (`croute`, niveau 20)

`croute(x, y, w, delay = 0.6, regrow = 3)` (dans `solids`) : dalle de lave refroidie (planche 22 px de
dessus `y`, traversable par-dessous, ↓ pour descendre) posée au-dessus d'une coulée. **Intacte** tant
qu'aucun coureur ne s'y est posé ; dès qu'un coureur s'y pose, **sa** minuterie démarre (`e.cr[ci]`) :
elle se **fissure** (veines qui virent au jaune, tremblement, braises) puis **s'effondre sous lui**
`delay` s plus tard — chacun la sienne : les rivaux ne cassent pas la tienne ; elle se reforme
`regrow` s après. On ne s'arrête donc jamais dessus : on la traverse en courant (dalles accolées =
pont qui s'écroule derrière soi), ou, si elle est plus large que la course possible avant la casse
(352 px/s × delay), on atterrit loin et on repart d'un saut à temps (coyote 0,11 s compris). Plots
orange aux deux bouts. Champ `crumb: { delay, regrow }` sur un solid `kind: "plank"`.

Moteur (`assets/game.js`) : `crumbTouch` / `crumbGone` / `crumbUnder` / `crumbTrap` / `crumbPhase` /
`drawCrumb`, liste `crumbs`, état `e.cr` (réinitialisé après une chute), branches dans la boucle
principale et dans `simRunner` (une croûte sous les pieds avec vx trop faible = piège, comme une
motte qui plonge). Niveaux sans croûte : aucun effet.

Lisibilité : panneau contenant « croûte » / « lave » avant la première ; veines, tremblement et
braises pendant la fissure ; silhouette effondrée puis reforme. `tools/check-levels.mjs` : un pad de
raccourci (`shortcuts`) peut être un sol **ou** une planche `crumb` (Ligne des Braises) ; avertissement
si un panneau est à moins de 400 px du spawn (risque d'être caché par le peloton — remonter avec
`panneau(..., lift)` / `sg.lift` dans `drawSign`).

Recette (N°20) : croûtes d'initiation, **Gué des Salamandres** (quatre croûtes 300 px / 0,7 s, revue 3/11),
escalier, plongeons, puis la **Ligne des Braises** (croûtes 200 px / 0,65 s en ligne haute = raccourci
qui **exploite** la mécanique ; gain attentif ≥ 1,5 s) et le pont final. Palette `volcan`. Étiquette
« **Bien engagé** » (échelle §8 ; pressé 93 % après revue 3/11, cohérent avec N°12 à 95 %).

## 3j. Mécanique v10 : geysers (`geyser`, niveau 22)

`geyser(x, w, y, period = 4.4, on = 0.24, phase = 0, warn = 0.8, boost = 1000, push = 420)`
(dans le champ `geysers` du niveau) : évent thermal. Cycle déterministe de `period` s
(phase 0–1) : pendant `on` s le jet érupte ; `warn` s avant, le bassin fume et un panneau
« souffle » clignote. Un coureur dont les pieds sont dans la colonne (`[gy.x, gy.x+gy.w]`)
et dans `[gy.y − 90, gy.y + 16]` est **lancé une fois** par cycle (`vy = −boost`, `vx` au moins
`push`). Verrou `e.geyLock` : on n'est pas recollé au jet. `e.geyFly` maintient la poussée
avant jusqu'à la réception.

Portée typique : `boost` 1000 → apogée ≈ 231 px ; `push` 420 → portée à hauteur égale ≈ 378 px
(`push` 480 ≈ 432 px). Un trou trop large pour un saut normal (285–500 px) peut donc être
franchi en attendant le souffle.

Moteur (`assets/game.js`) : `geyState` / `geyLaunch` / `geyserShortOK`, liste `geysers`,
état `e.geyLock` / `e.geyFly` (remis à zéro après une chute), branches dans la boucle
principale et dans `simRunner` (horizon prolongé d'un lancer). Dessin `drawGeyser` (bassin
turquoise, dépôts de soufre, vapeur, jet, chevrons), son au lancer, `getState().geysers`.
Niveaux sans geyser : aucun effet.

Lisibilité : panneau contenant « geyser » / « souffle » avant le premier ; vapeur d'avertissement
puis jet visible. `tools/check-levels.mjs` : period 3–6, on 0,18–0,4, boost 850–1200, push 300–500,
largeur 100–240 ; un raccourci `kind: "geyser"` (écart 285–500) attend le souffle puis atterrit
sur le pad `land` ; le chaînage des sols signale un « SAUT DE GEYSER » au-dessus de 200 px s'il
y a un évent. Un pad de raccourci geyser peut être une planche `oneWay` `ledge: true` (évent
perché au-dessus d'une combe, sans boucher le chemin sûr).

Raccourci `kind: "geyser"` : l'IA de référence (`setAutopilot(true, { shortcut: true })`)
marche jusqu'à l'évent, attend si un essai de 280 images (dir 0) incrémente le compteur de
geysers et retombe sur la cible, puis est poussée. L'IA sûre ne marche pas sur un évent isolé
au-dessus d'une combe (trou physique avant le pad).

Recette (N°22) : geyser d'apprentissage sur sol plein, geyser à viser dans un ravin, **Chœur
des Bouquetins** (trois geysers enchaînés, phases décalées), puis la **Voie des Souffleurs**
(raccourci sur trois évents perchés — le raccourci **exploite** le geyser ; chemin sûr dans
la combe, étagères et fossés injumpables). Palette `thermes`. Étiquette « **Bien engagé** »
(échelle §8 ; pressé 95 % / 1,98 après la revue Boss 16/11, dans la plage de N°12 / N°20 à 93–95 %).

## 3k. Mécanique v11 : tapis roulants (`tapis`, `tapisFou`, niveau 24)

`tapis(x, w, y, belt)` (dans `solids`) : sol plein `p(x, w, y)` dont la bande du dessus défile à
`belt` px/s — **vert** (`belt` > 0, chevrons verts) elle pousse vers la droite, **rouge** (< 0,
chevrons rouges) elle recule. Au sol sur la bande, la vitesse visée devient `dir × 352 × speed + belt`
(sans commande, on est emporté à la vitesse de la bande). Au décollage (saut ou bord), on **garde** la
vitesse de la bande jusqu'à la réception (`e.beltV`) : portée d'un saut complet à plat ≈ **470 px**
depuis un vert +260 (≈ 455 px à +240), ≈ **180 px** depuis un rouge −140 (contre ≈ 280 px sans
tapis ; `beltReach` dans `tools/check-levels.mjs`, pieds + 30 px). Le contrôle en l'air reste actif
(on peut freiner en l'air), mais la bande ne pousse plus.

`tapisFou(x, w, y, fwd = 180, back = -140, period = 4.4, on = 0.55, phase = 0, warn = 0.8)` :
**tapis farceur** réversible — il pousse (`fwd`) pendant la fraction `on` du cycle déterministe de
`period` s (décalé par `phase`, 0–1), puis recule (`back`). Pendant les `warn` s qui précèdent chaque
inversion, les chevrons clignotent en jaune ; plots jaunes et noirs aux deux bouts.

Moteur (`assets/game.js`) : `beltAt` / `beltVel`, liste `belts` (sols avec `belt`), état `e.beltV`
(remis à zéro à la réapparition), terme `+ bv` dans la boucle principale et dans `simRunner`
(l'IA prévoit l'élan de la bande ; sur un niveau à tapis, une réception suivie d'un nouveau décollage
dans les 6 images n'est pas « sûre », et une marche de 70 images qui finit en l'air au bord d'une
simple descente est revérifiée sur 140 images). Dessin `drawBelt` (bande noire, rouleaux, chevrons
qui défilent), petit son à l'inversion, `getState().beltV`. Niveaux sans tapis : `belts` est vide,
aucun effet (N°1–23 : mêmes temps `auto`).

`tools/check-levels.mjs` : un tapis est un sol fixe de largeur ≥ 200 ; `belt` dans [−170, −60] ∪
[60, 280] ; farceur : `fwd` 100–280, `back` −170…−60, `period` 3–7 s, phase verte ≥ 1,5 s, rouge ≥ 1 s,
`warn` ≥ 0,5 s ; un **sol d'attente** (≥ 150 px, même hauteur) accolé avant chaque farceur (au rouge,
la bande y ramène) ; pas de fanion sur un tapis ; panneau « tapis » ≤ 1800 px avant le premier,
« farceur » / « vert » ≤ 1500 px avant le premier farceur. Chaînage des sols : « SAUT DE TAPIS »
(portée joueur / rival le plus lent, erreur si le ravin dépasse la portée du rival le plus lent − 30 px),
« saut depuis un tapis ROUGE » ; raccourci depuis un tapis vert : bord à bord ≤ portée − 30 px (au
lieu de 285).

**Dosage (revue Boss Bot 30/11)** : un tapis vert devant un ravin de 290–330 px ne demande **aucun
timing** (portée ≈ 470 px : on peut sauter 150 px avant le bord). Chaque niveau à tapis doit avoir au
moins un **vrai dosage** : ravin d'environ **400 px** derrière un vert +260 (on ne passe qu'en sautant
dans les ~70 derniers px de la bande ou pendant le coyote, fenêtre ≈ 0,22 s), ou vert suivi d'un îlot
court qu'on dépasse si l'on saute au bout. Garder ≥ 30 px de marge pour le rival le plus lent (0,86 :
portée ≈ 433 px à +260) et vérifier 0 chute des rivaux au playtest.

Recette (N°24) : tapis vert d'apprentissage (ravin 300 px), trois tapis rouges (petits sauts de
100 px), **passage clé : les Tapis Farceurs** (trois farceurs, ravins de 290 px franchissables au vert
seulement, sol d'attente de 260 px), slalom rouge / vert, **Grand Ravin** du Boulevard vert (dosage :
400 px, sauter tard), puis l'**Envol de l'Hermine** (raccourci : trois envols de 340–350 px depuis des
tapis verts +240 dont deux passerelles-tapis `oneWay` `ledge: true` perchées au-dessus d'une combe ;
chemin sûr dans la combe : tapis rouges −170 et trois ressauts sans élan). Palette `station`.
Étiquette « **Bien engagé** ».

## 4. Thèmes

Le décor est **100 % procédural** (dégradé de ciel, crêtes, sapins, sol, ronces) : un thème
est juste une palette. Intégrés : `forest` (Sous-bois), `ridge` (Crête), `col` (Col du vent).
On peut en ajouter dans `THEMES` de `levels.js` (fusionnés dans le bundle) avec **toutes** ces
clés : `skyTop skyMid skyBot ridge ridge2 pine pine2 dirt dirtDark grass grassDark wood woodDark
rock rockDark thorn leaf berry fog`. Exemple : `breche` (neige au crépuscule) du niveau 4.
Réutiliser un thème existant est toujours sûr. Palettes ajoutées : `breche` (niv. 4, neige au
crépuscule), `estive` (niv. 5, pâturage d'été), `pierrier` (niv. 6, pierrier sous l'orage), `cascade` (niv. 7, gorges moussues), `nuit` (niv. 8, trail de nuit au clair de lune),
`hetraie` (niv. 9, hêtraie d'automne au petit matin, sapins roux = hêtres), `lande` (niv. 10,
lande ventée du plateau, bruyère mauve, clé facultative `tuft` pour les touffes d'herbe du vent),
`neve` (niv. 11, névé d'altitude au soleil de midi, neige éblouissante, crevasses bleu nuit),
`tourbiere` (niv. 12, tourbière sous l'orage qui monte, eau brune `water`/`waterHi`, clés
facultatives `moss`/`mossDark` pour les mottes plongeantes §3e), `vignes` (niv. 13, coteaux de vignes au coucher
du soleil, argile rouge, feuilles de vigne rousses), `falaise` (niv. 14, gorges calcaires l'après-midi,
falaises crème, pins d'Alep), `lac` (niv. 15, lac d'altitude à l'aube, ciel rose et lilas, eau turquoise
`water`/`waterHi` au fond des trous ; revue du 27/10 : clés facultatives `lake` (niveau de l'eau, y monde,
au pied des pierres et dans les trous, sans voile de brouillard), `lakeBg` (y écran de la surface du lac en
arrière-plan : rive lointaine, reflet du soleil, vaguelettes animées), `stone`/`stoneDark`/`stoneHi`/`moss`
(couleurs des sols `pierre(…)`). Ces clés n'existent que dans `lac` : aucun autre niveau ne change), `brume` (niv. 16, vieille forêt de sapins
dans la brume du crépuscule, ciel violet et cuivre ; les amanites rouges ressortent sur ce fond froid),
`etoiles` (niv. 17, crête de nuit sous les étoiles, ciel indigo et lueur violette, herbe givrée, avec `rim`),
`glacier` (niv. 18, glacier au soir, ciel bleu acier et pêche, glace bleue, neige givrée, crevasses opaques `pit`),
`gres` (niv. 19, canyon de grès rouge au coucher du soleil, ciel indigo et orangé, avec `canyon` : gorges striées, rivière ; revue 31/10 : `back` foncé + `rim` clair sur le dessus des colonnes, comme `etoiles`).
`volcan` (niv. 20, coulée de lave sous un ciel de cendre, `rim` cendre claire, clés `crust`/`crustTop` pour les croûtes de lave).
`melezes` (niv. 21, mélézin d'automne en plein après-midi, ciel bleu franc, mélèzes dorés ; clé facultative
`melezeGrove: true` — revue 9/11 : rangée dense de mélèzes sur deux plans avec troncs visibles, menu densifié ;
n'existe que dans `melezes`, aucun autre niveau ne change).
`thermes` (niv. 22, sources thermales des Pyrénées en fin de matinée, ciel voilé de soufre, ochre et
dépôts minéraux ; clés facultatives `water`/`waterHi` (gave turquoise au fond des ravins),
`pool`/`poolHi`/`sulfur`/`steam` (couleurs des geysers §3j). Ces clés n'existent que dans `thermes` :
aucun autre niveau ne change).
`nuages` (niv. 23, balcon d'estive au lever du soleil au-dessus d'une mer de nuages : ciel indigo → rose → or,
sommets violets, `ridge2` blanc rosé = la mer de nuages au loin, herbe rase dorée, `fog` violet sombre pour
que les ravins restent lisibles — un `fog` clair faisait passer les trous pour des blocs ; aucune clé facultative).
`station` (niv. 24, front de neige d'une petite station des Pyrénées à l'heure bleue : ciel bleu nuit qui
s'embrase d'orange à l'horizon, neige damée bleutée (`grass` presque blanc), sapins sombres ; les bandes
noires des tapis et leurs chevrons verts / rouges ressortent sur la neige claire ; aucune clé facultative).
`chaos` (niv. 25, chaos de granit d'une haute vallée juste après l'orage : ciel ardoise qui se déchire sur une
bande de soleil doré, sommets gris mouillés, granit gris clair, mousse vert vif, pins à crochets sombres ;
`fog` bleu nuit pour que les trous entre les blocs restent lisibles ; aucune clé facultative).

Clés **facultatives** (décor seul, aucun effet de jeu ; utilisées par `nuit`, à mettre sur toute
palette sombre) : `rim` (couleur du liseré clair sur le dessus et les bords des sols et passerelles,
mobiles comprises), `water` + `waterHi` (gave visible au fond des ravins, avec reflets animés ; la
chute reste mortelle sous y = 700), `fireflies: true` (lucioles à positions déterministes au-dessus
des trous, des points d'appel et des trajets des bacs), `melezeGrove: true` (futaie dense à troncs,
palette `melezes` seulement), `pool`/`poolHi`/`sulfur`/`steam` (bassins et jets des geysers,
palette `thermes` seulement). **Un niveau de nuit doit avoir `rim`.**

## 5. Physique (extraite du code, `assets/game.js`)

| Constante | Valeur |
|---|---|
| Vitesse de course max | 352 px/s × `speed` (joueur : speed = 1) |
| Accélération sol / air | 3600 / 2100 px/s² ; freinage 3000 |
| Impulsion de saut | vy = −770 px/s |
| Gravité montée / descente / près de l'apex (\|vy\|<110) | 2100 / 4700 / 1200 px/s² ; chute max 1080 px/s |
| Coyote time / tampon de saut | 0,11 s / 0,13 s |
| Saut court | relâcher le saut en montée multiplie vy par 0,48 |
| Pas de simulation | 1/60 s (fixe) |

Trajectoire simulée d'un saut complet (pieds), distance horizontale parcourue quand les pieds
repassent à la hauteur d'arrivée :

| Vitesse | Apex | à plat | +60 | +90 | +120 | −90 | −170 |
|---|---|---|---|---|---|---|---|
| 1.00 (joueur, Léa niv.4) | **137 px** | **252 px** | 229 | 217 | 194 | 282 | 305 |
| 0.92 | 137 | 232 | 210 | 200 | 178 | 259 | 281 |
| 0.85 | 137 | 214 | 194 | 185 | 165 | 239 | 259 |

L'écart franchissable bord à bord ≈ distance ci-dessus + ~30 px (largeur du corps) − la distance
d'appel. **Règles de conception sûres** (respectées par le niveau 4, vérifiées par l'outil) :

* écart entre plateformes **≤ 160 px** (erreur > 200) ; montée **≤ 100 px** (erreur > 110) ;
  pour une montée de 60–90 px, écart **≤ 130 px** ;
* plateformes / passerelles d'au moins **150 px** de large dans une suite de sauts ;
* après une ronce, **≥ 235 px** de sol avant le bord ; après un rocher/tronc **≥ 260 px**
  (sinon on retombe dans le ravin) ; laisser **≥ 60 px** entre une réception et l'obstacle suivant ;
* **aucun danger dans les 360 px après un fanion ou le départ**, et ≥ 360 px de sol après un fanion :
  les rivaux réapparaissent verrouillés 0,85 s (ils ne peuvent pas sauter) ;
* éviter « petite chute + obstacle juste après » : l'IA des rivaux saute toujours vers la
  plateforme suivante si l'écart < 205×speed, et retombe trop loin.

IA des rivaux (v2, `aiDecide` dans `assets/game.js`) : à chaque image, chaque rival **simule
la même physique** sur ~1,2 s pour plusieurs plans (avancer ; sauter maintenant ou dans 3/6 images ;
attendre ; reculer ; en l'air : continuer, lâcher, contre-braquer) en tenant compte des ronces, des
passerelles mobiles, des pierres et des patous, et choisit le premier plan sûr (sauter le plus tard
possible, attendre qu'un bac revienne, laisser passer un patou…). Après une chute, un rival reste
immobile 0,85 s au fanion (il ne repart plus droit dans les ronces). Au bout de 8 chutes il est
déclaré arrivé (temps + 22 s) — `tools/playtest.mjs` échoue si cela arrive. Le **pilote auto** du
playtest utilise exactement cette IA pour le joueur (vitesse 1, sauts complets) : s'il passe sans
chute, un humain peut passer.

## 6. Recette : ajouter UN niveau (job quotidien)

1. `git pull`. Ouvrir `levels.js`, aller tout en bas (après le dernier `LEVELS.push`).
2. Copier un bloc existant comme modèle et le coller à la fin : niveau 4 (`breche`) pour un niveau
   classique, niveau 5 (`estive`) ou 6 (`couloir`) pour un niveau avec mécaniques v2. Changer :
   * `id` : nouveau, unique, minuscules (ex. `"lac-gaube"`), utilisé aussi dans `v(id)` et `y(id, …)`.
     Format imposé par le classement en ligne : `^[a-z0-9][a-z0-9-]{0,39}$` (vérifié par check-levels) ;
   * `name`, `blurb` (≈ 1 phrase, français), `difficulty`, `theme` (existant de préférence) ;
   * la géométrie. Méthode : enchaîner des sections de gauche à droite en notant l'`x` de fin de
     chaque sol ; démarrer par `p(0, ≥600, floor)` ; finir par un sol à `floor` qui couvre
     `finishX` à `finishX + 300` ; `width` ≈ fin du dernier sol + 100.
   * 3 à 6 fanions répartis, chacun en début de plateforme sûre (≥ 360 px sans danger après) ;
   * balises : quelques `line` à sol−70 et des `arc(…, 40)` au-dessus des sauts ;
   * `rivals` : vitesses ~1.0 / 0.92 / 0.85 (baisser pour un niveau plus facile) ;
   * optionnel : `rockfalls`, `patrols`, passerelles `mp(...)` (§3b) — 1 à 2 types par niveau suffisent.
3. **Règle « 1 nouveauté par niveau »** : chaque nouveau niveau doit introduire **au moins une
   mécanique inédite** (§3b/§3c/§3d/§3e, ou une nouvelle à coder) **ou au moins un passage clé jamais
   vu** (une combinaison ou une mise en page qui n'existe dans aucun niveau précédent : ex. jet
   au-dessus d'un bac mobile, patou sur une passerelle haute, cheminée sous les pierres…).
   Le dire dans un commentaire `// Passage clé : …` au-dessus de l'élément concerné **et** dans la
   colonne « Nouveauté du sentier » du tableau du `README.md`. Un niveau qui ne fait que
   réassembler des passages déjà vus n'est pas accepté.
   Ne jamais modifier ni supprimer un niveau existant, ni changer d'`id`.
3b. **Règle d'alternance** (ajoutée le 19/10) : après une série de niveaux à mécaniques (5, 6, 7, 8
   sont tous à mécaniques), le niveau du jour suivant doit être un niveau **« classique »** de
   rythme/endurance **sur le modèle du niveau 4** (`breche`) : sols, ravins, ronces, rochers,
   troncs, passerelles fixes, fanions — **avec une seule nouveauté** (une seule mécanique de
   §3b/§3c, utilisée avec parcimonie, ou un seul passage clé inédit), pas de combinaison de
   mécaniques. Ensuite on peut alterner : 1 niveau à mécaniques, 1 niveau classique.
   **Le N°9 (prochain job quotidien) DOIT être classique.** Le dire dans le commentaire d'en-tête
   du niveau (`// Niveau classique (règle d'alternance) — nouveauté : …`).
   Suite : N°9 classique, N°10 à mécaniques (rafales de vent, §3d) → **le N°11 DOIT être
   classique** (une seule nouveauté ; il peut utiliser une seule mécanique existante, rafales
   comprises, avec parcimonie), puis N°12 à mécaniques (mottes plongeantes, §3e) → **le N°13
   DOIT être classique**, puis N°14 à mécaniques (ascendances, 26/10), N°15 classique (Lac des Truites Bavardes, 27/10)
   → **le N°16 DOIT être à mécaniques**, puis N°17 classique, etc. N°16 à mécaniques (amanites
   rebondissantes, §3g, 28/10) → **le N°17 DOIT être classique** (avec un raccourci risqué, étape 3c). N°17 classique (Crête des
   Chamois Noctambules, 29/10, raccourci « Sauts de Chamois ») → **le N°18 DOIT être à mécaniques**. N°18 à mécaniques
   (Glacier des Choucas Voltigeurs, tyroliennes, §3h, 30/10, raccourci « Séracs Suspendus ») → **le N°19 DOIT être classique**
   (avec un raccourci risqué, étape 3c). N°19 classique (Canyon des Mouflons Rigolards, 31/10, raccourci « Sauts du
   Mouflon ») → **le N°20 DOIT être à mécaniques**. N°20 à mécaniques (Coulée des Salamandres Pressées, croûtes de
   lave, §3i, 2/11, raccourci « Ligne des Braises ») → **le N°21 DOIT être classique** (avec un raccourci risqué,
   étape 3c). N°21 classique (Mélézin des Écureuils Distraits, 9/11, raccourci « Plongeons de l'Écureuil », vires
   en descente) → **le N°22 DOIT être à mécaniques**.
   N°22 à mécaniques (Sources des Bouquetins Ébouillantés, geysers, §3j, 15/11, raccourci
   « Voie des Souffleurs ») → **le N°23 DOIT être classique** (avec un raccourci risqué,
   étape 3c, modèle distinct des plongeons descendants du N°21 et de la Voie des Souffleurs).
   N°23 classique (Belvédère des Brebis Somnambules, 23/11, raccourci « Sauts du Bélier », rocs en
   **montée**) → **le N°24 DOIT être à mécaniques**.
   N°24 à mécaniques (Station des Hermines Étourdies, tapis roulants, §3k, 30/11, raccourci « Envol de
   l'Hermine ») → **le N°25 DOIT être classique** (avec un raccourci risqué, étape 3c, et un passage clé de
   forme variée : rythme irrégulier, descente, plafond bas ou sol alterné).
   N°25 classique (Chaos des Blaireaux Ronchons, 7/12, passage clé « Chaos des Blocs » à sol alterné et rythme
   irrégulier, raccourci « Planches du Contrebandier ») → **le N°26 DOIT être à mécaniques**.
3c. **Raccourci risqué pour les classiques** (revue du 27/10, règle à appliquer à **tous les futurs
   niveaux classiques**, N°17, 19, 21…) : sur un classique, le pilote auto ne ralentit jamais (temps ≈
   distance / 352 px/s) et un humain attentif le suit à 3 % près, donc l'or (plancher auto × 1,03) tombe
   à 70–100 % des essais attentifs (N°4, 9, 11, 12, 15 avant le 27/10). Un classique doit donc offrir
   **une trajectoire optionnelle plus rapide mais risquée, lisible**, et l'or doit **l'exiger** :
   * **Le chemin sûr doit coûter du temps réel.** Dans ce moteur la vitesse horizontale est constante :
     sauter « par-dessus » une pierre ne fait rien gagner tant que le chemin normal se court à pleine
     vitesse. Le temps se perd sur des **marches sans élan** (ressaut sur place contre une paroi, ≈ 0,5 s),
     un détour par le bas, une attente. Modèle (N°15, Rochers des Truites) : rochers `pierre(x, 150, 345)`
     séparés par des **criques** = dalle basse `pierre(·, 155, 500)` collée au rocher, eau 70 px, marche
     `pierre(·, 45, 420)` collée au rocher suivant (montée 75 px sans trou). Chemin sûr : on se laisse
     tomber, saut par-dessus l'eau, ressaut ≈ 0,5 s perdue par crique. **Raccourci** : saut de rocher en
     rocher, **270 px bord à bord** (saut complet à pleine vitesse, coyote compris) ; trop tôt, appui trop
     court → retombée dans la crique (temps perdu), très court → à l'eau. 3 criques = 1,6 s d'écart.
   * **Déclarer chaque raccourci** dans `shortcuts: [{ name, from, to, y, land, landY }]` (rocher de départ
     = sol de dessus `y` de `from` à `to`, rocher d'arrivée = sol de dessus `landY` commençant en `land` ;
     vérifié par check-levels, ≤ 285 px bord à bord). Sur le rocher de départ (ou pendant le coyote),
     l'**IA de référence** (pilote auto, rivaux) ne saute pas et prend le chemin sûr ; le pilote auto
     avec `setAutopilot(true, { shortcut: true })` (`playtest.mjs <id> --shortcut`) cherche le saut le
     plus tardif qui retombe sur le rocher d'arrivée → temps `autoShort`. Le pilote humain tente les
     raccourcis dans une part des essais (`shortcutP`, **0,6** par défaut, tirée par essai avec une graine
     séparée : aucun effet sur les niveaux sans `shortcuts`) en visant la fenêtre des sauts qui
     retombent sur le rocher d'arrivée (`aimAt`, jitter, appui aléatoire comme ailleurs) ; `--shortcut-p
     0..1` règle la part. La ligne `--human` affiche « raccourci risqué tenté dans n/N essais (sauts
     réussis a/b) » et les temps médians avec / sans.
   * **Lisibilité** : panneau avant (« Raccourci risqué : de rocher en rocher »), arc de balises sur la
     trajectoire du raccourci, rochers bien distincts du sol courant.
   * **Médailles** (étape 5b) : `medals.mjs --calibrate` mesure aussi `autoShort` et écrit
     `medals: { auto, autoShort, gold, … }` ; or ≥ **autoShort × 1,03** et ≤ **auto − 0,1 s** (l'or exige le
     raccourci : aucun essai par le chemin sûr ne l'atteint, vérifié sur 40 + 40 essais du N°15), part attentive
     visée 30–50 % comme ailleurs. check-levels impose `autoShort ≤ or < auto`. Le jeu affiche « Prochaine :
     l'or sous … (il faut les raccourcis) » et, toutes médailles prises, les deux temps du pilote auto.
   * Viser **≥ 1,2 s d'écart** auto − autoShort (sinon la fenêtre [autoShort × 1,03, auto − 0,1] est vide)
     et un taux de réussite du saut ≈ 80–90 % attentif, 50–65 % pressé (N°15 : 84 % / 58 %).
   * **Ne pas réutiliser le même modèle de raccourci deux niveaux de suite** (revue 2/11) : N°17
     Sauts de Chamois / N°18 Séracs Suspendus / N°19 Sauts du Mouflon enchaînaient le même schéma
     « colonnes / failles / ressaut ». Le N°20 remplace ce clone (Orgues Basaltiques) par la **Ligne
     des Braises** (raccourci sur croûtes de lave qui exploite la mécanique v9). Le N°21
     « Plongeons de l'Écureuil » plonge de vire en vire en descente. Le N°22 « Voie des
     Souffleurs » enchaîne des lancers de geyser sur des évents perchés (`kind: "geyser"`).
     Le N°23 « Sauts du Bélier » saute de roc en roc **en montée** (+30 px, 260 px bord à bord ;
     chemin sûr : creux, marche, ressaut de 90 px).
     Le N°25 « Planches du Contrebandier » : on reste **en haut** en enchaînant de vieilles **planches fixes
     étroites** (`m`, 75 px) perchées au-dessus de trois combes (bloc → planche → planche → bloc), sauts de
     260 px bord à bord sans s'arrêter ; chemin sûr par le fond de combe (dalle 570, ruisseau, trois marches
     de 45 px collées : +90 / +90 / +80). Depuis le 7/12, `check-levels` accepte une **passerelle fixe
     ordinaire** (`m`, ni mobile, ni amanite, ni tapis, ni motte) comme appui ou arrivée de raccourci ; le
     moteur n'a pas changé (`shortcutAt` ne regarde que `y` et `from…to`). Les planches sont à 260 px
     au-dessus du fond de combe : un saut depuis le fond (apex 137 px) ne peut pas s'y poser.
     À chaque nouveau niveau à raccourci, choisir un modèle distinct du précédent.
   **À faire pour les classiques existants** (non modifiés le 27/10, or attentif trop généreux) :
   * **N°11 Névé des Marmottes** (or 73 % attentif) : remplacer les ponts de neige (passerelles au-dessus
     de la grande crevasse, après les Dents de la Marmotte) par 3 séracs-rochers séparés de criques de neige
     (dalle basse + marche contre le sérac suivant), raccourci de sérac en sérac à 270 px ; palette `neve`
     inchangée (les rochers en `p` suffisent) ; `shortcuts`, recalibrer (`--calibrate --write`).
   * **N°12 Tourbière des Crapauds** (or 73 %) : niveau **à mécaniques** (mottes), la règle ne s'impose pas ;
     si on veut l'appliquer : dans les buttes de sphaigne, une butte haute avant chaque gouille, chemin sûr
     par la motte (attente de sa remontée = le temps perdu), raccourci = saut long de butte en butte
     par-dessus la gouille ; l'IA de référence doit attendre la motte (déjà le cas).
   * **N°13 Coteaux des Vendangeurs** (or 53 %, juste au-dessus de la fenêtre) : dans la montée au pressoir,
     terrasses avec marches sans élan (ressaut contre le mur de pierre sèche) et raccourci de terrasse haute
     en terrasse haute ; ou dans la descente vers la cave un « toboggan » sûr (détour par le bas) contre un
     saut direct risqué. Puis `shortcuts` et recalibrage.
   Pour ces trois niveaux : ids, rivaux et autres passages inchangés ; relancer check-levels, playtest
   (pilote auto **et** `--shortcut`), `--human` dans les deux profils, `medals.mjs <id> --calibrate --write`.
4. Vérifier : `node tools/check-levels.mjs` → **0 erreur et 0 avertissement non justifié**
   (dernière ligne : `… 0 erreur(s), 0 avertissement(s) non justifié(s), N accepté(s)`).
   Un avertissement du nouveau niveau se **corrige dans la géométrie** ; on ne l'accepte
   (`acceptedWarnings`, §6b) que s'il est voulu et validé par le playtest humain, avec la raison.
   Les avertissements connus des niveaux 1–3 d'origine sont déjà acceptés. Les lignes `info`
   (passerelles mobiles, jets au-dessus du vide, niveau sans médailles) imposent les étapes 5 et 5b.
5. Tester en vrai (recommandé, obligatoire avec des mécaniques v2) :
   **Source de vérité des outils : `tools/` de ce dépôt** (revue du 22/10). On les lance **depuis
   la racine du dépôt**, Playwright étant fourni par un **lien symbolique temporaire `node_modules`**
   vers une installation existante (`/workspace/pwtest/node_modules` sur la machine du job) ; le
   lien est ignoré par git (`.gitignore`), ne jamais le commiter, le supprimer à la fin, et arrêter
   le serveur. **Ne pas copier les scripts dans `pwtest`** (ni ailleurs) pour les lancer : les
   copies dérivent (constaté le 22/10) et `medals.mjs` / `check-levels.mjs` lisent `../levels.js`
   relativement à leur emplacement (une copie dans `pwtest` ne trouve pas le bon fichier). Toute
   amélioration d'un outil se fait dans `tools/` et se commite.
   ```bash
   ln -s /workspace/pwtest/node_modules node_modules   # Playwright (sinon : npm i playwright && npx playwright install chromium ailleurs)
   tools/serve.sh &                                     # http://localhost:8765/nouste-corrida-trail/
   URL=http://localhost:8765/nouste-corrida-trail/      # URL facultative : c'est la valeur par défaut des outils
   node tools/playtest.mjs $URL last /tmp/niveau.png
   node tools/playtest.mjs $URL all                     # tous les niveaux
   node tools/e2e.mjs $URL                              # commandes, fanions, record, menu, médailles
   node tools/e2e-classement.mjs $URL                   # classement en ligne (faux backend)
   node tools/capture.mjs $URL <id> /tmp/passage.png --x 10500   # capture d'un passage (pilote auto)
   node tools/playtest.mjs $URL last --human --trials 20 --verbose
   # à la fin :
   kill %1; rm node_modules
   ```
   **Pilote humain obligatoire** (job quotidien compris), dans les deux profils :
   ```bash
   node tools/playtest.mjs $URL last --human --trials 20 --verbose                                         # attentif
   node tools/playtest.mjs $URL last --human --trials 20 --jitter 80 --hold 0.18-0.5 --delay 180-250 --calm 0 --hesit 0 --verbose   # pressé
   ```
   (Depuis le 21/10 le profil attentif hésite parfois après une réception et attend le calme avant
   un saut au-dessus du vide dans le vent ; le profil pressé ne fait ni l'un ni l'autre :
   `--calm 0 --hesit 0` redonne exactement le profil pressé des mesures précédentes.)
   Viser **≥ 60 % de réussite** (≤ 5 chutes) en profil pressé pour un niveau « Engagé » et au-delà,
   ≥ 90 % en dessous ; `--verbose` liste les essais ratés et l'endroit des chutes.
   **Courbe monotone** : comparer aux chiffres du niveau précédent (§8). Si l'étiquette dit « plus
   dur » que le précédent, le nouveau niveau doit l'être dans **les deux profils** (plus de chutes
   moyennes, réussite égale ou plus basse) ; sinon, **ajuster la géométrie ou changer l'étiquette**
   (un niveau classique après une série à mécaniques peut légitimement être plus facile : lui donner
   une étiquette cohérente, ex. « Haute route », « Rythme »). Ajouter la ligne du niveau dans les
   deux tableaux du §8.
   Attendu : `PLAYTEST OK` (le pilote auto finit sans chute, aucun rival en boucle, aucune erreur
   console) et `E2E OK`. Si le pilote auto échoue, la ligne indique où il est tombé (`chutes à x,y`) :
   élargir la plateforme, réduire l'écart, ralentir la passerelle ou décaler la phase.
5b. **Médailles, calibrées sur le pilote humain** (obligatoire pour le job quotidien, une fois la
   géométrie définitive ; méthode de la revue du 21/10) :
   ```bash
   node tools/medals.mjs $URL last --calibrate --trials 40 --write   # pilote auto + 2 profils humains, écrit `medals:`
   node tools/medals.mjs $URL all --human --trials 20 --md           # contrôle de tous les niveaux, sans écrire
   node tools/medals.mjs $URL all --calibrate --trials 40 --keep-auto # propositions pour tous, sans écrire
   ```
   `--calibrate` lance le pilote auto (temps `auto`, il faut `chutes joueur 0`), puis le pilote
   humain dans les **deux profils** (attentif ; pressé = `--delay 180-250 --jitter 80 --hold
   0.18-0.5 --calm 0 --hesit 0`) et choisit **au dixième de seconde** les temps cibles d'après les
   essais **attentifs** (un essai raté compte sans médaille) :
   * **or** : la part des essais attentifs qui l'atteignent est la plus proche de **40 %**, dans
     la fenêtre **30–50 %** (revue du 24/10 ; avant : 17,5 %, fenêtre 10–25 %), et **jamais sous
     auto × 1,03** (arrondi au dixième supérieur ; `TARGET.goldAuto`). Si le plancher pousse l'or
     au-dessus de la fenêtre (temps attentifs groupés près du pilote auto), le plancher l'emporte et
     le script affiche ⚠. `check-levels.mjs` avertit si `or < auto × 1,03` (`medals : or … à moins
     de 3 % au-dessus du pilote auto`) ;
   * **niveau à raccourci risqué** (`shortcuts`, étape 3c, revue du 27/10) : le plancher devient
     **autoShort × 1,03** (temps du pilote auto par les raccourcis, mesuré par `playtest.mjs <id>
     --shortcut`) et l'or est plafonné à **auto − 0,1 s** (auto = chemin sûr) : l'or exige le raccourci ;
   * **argent** ≈ **50 %** des essais attentifs, **bronze** ≈ **85 %** ;
   * **cible d'argent sur le profil pressé** (revue du 22/10) : l'argent est relevé, si besoin,
     jusqu'au temps atteint par **≈ 30 % des essais pressés**, mais **jamais au-delà du milieu de
     l'intervalle or–bronze** (règle d'espacement). Pourquoi : quand les essais attentifs sans
     chute sont très groupés et que les ratés partiels étirent la queue, l'argent « 50 % attentif »
     collait à l'or (N°11 au 21/10 : or 32,8 / argent 33,4 / bronze 43,6 s, soit 0,6 s puis 10,2 s ;
     profil pressé 3 % / 13 % / 50 % sur 40 essais). Le plafond au milieu évite l'excès inverse sur
     les niveaux à mécaniques, où 30 % des pressés n'arrivent qu'au-delà du bronze (N°5–7) : l'argent
     ne prend jamais plus de la moitié de l'écart or–bronze ;
   * **cible de bronze sur le profil pressé** (revue du 29/10, `TARGET.bronzePressed` ≈ 32 %,
     fenêtre 30–35 %) : le bronze est relevé, si besoin, jusqu'au temps atteint par ≈ 32 % des
     essais pressés, sans jamais descendre sous argent + 0,5 s ni sous le plancher qui garde
     l'argent ≤ milieu or–bronze. Sinon argent et bronze collent chez les pressés qui finissent
     (N°17 avant revue : 13 % / 13 % alors que 85 % arrivent). Si la cible casse une règle
     d'écart, on prend la valeur la plus proche qui les respecte. Ne recalibrer que le niveau du
     jour — la règle est générale mais n'écrit pas les N°1–16 ;
   * **priorité des règles d'écart** (revue du 9/11) : quand argent ≥ or × 1,08 + le plancher
     « argent ≤ milieu or–bronze » (bronze ≥ 2×argent − or) forcent un bronze tel que la part
     pressée sort de 30–35 %, **les planchers d'écart l'emportent**. Le calibrage ne baisse jamais
     le bronze sous ces planchers pour « rentrer » dans la fenêtre ; `medals.mjs` affiche ⚠
     (ou « accepté médailles » si `acceptedMedalWarnings`, §6c). Cible or attentif inchangée :
     **40 %**, fenêtre **30–50 %** (ne pas revenir à 10–25 %) ;
   * toujours `auto ≤ or`, argent ≥ or + 0,5 s, bronze ≥ argent + 0,5 s (paliers progressivement
     plus faciles) ;
   * **écart relatif or → argent** (revue du 23/10) : **argent ≥ or × 1,08** (arrondi au dixième
     supérieur). Si cette règle relève l'argent, le bronze est relevé au besoin pour que l'argent reste
     au plus au milieu de l'intervalle or–bronze. `check-levels.mjs` avertit (`medals : argent … à moins
     de 8 % au-dessus de l'or`) ; l'avertissement se corrige en recalibrant, ou se justifie dans
     `acceptedWarnings` (raison obligatoire).
   La ligne écrite donne aussi les parts du profil pressé (`… ; pressés : or 3 %, argent 30 %,
   bronze 50 %`). Sans `--write`, `--calibrate` affiche les propositions sans rien changer :
   l'utiliser sur `all` pour repérer un niveau déséquilibré, **mais ne réécrire que le niveau du
   jour** (ou un niveau dont la géométrie a changé) — ne pas recalibrer tout sans raison.
   Il écrit/remplace, juste sous `rivals:` du bloc, la ligne `medals: { auto, gold, silver, bronze }`
   avec en commentaire les parts obtenues (`// tools/medals.mjs --calibrate (40 essais attentifs :
   or 18 %, argent 50 %, bronze 85 %)`), et affiche pour chaque niveau les pourcentages or / argent /
   bronze des deux profils. Les graines étant fixes, deux lancements donnent les mêmes temps.
   Ne pas l'écrire à la main. **Relancer après toute retouche de géométrie.** Vérifier ensuite
   avec `--human --trials 20` que l'or reste dans 30–50 % des essais attentifs (sur 20 essais,
   ±1 essai de bruit, soit 25–55 %, est acceptable ; au-dessus si c'est le plancher auto × 1,03) et ajouter la ligne au tableau des médailles (§8).
   Sur un niveau à rafales, l'or doit rester atteignable **en jouant les accalmies** (le profil
   attentif attend le calme : ses meilleurs temps sont l'objectif de l'or).
   Ancienne règle, encore disponible sans pilote humain (`node tools/medals.mjs $URL last --write`
   ou `--from-auto mon-id=31.6 --write`) : or = auto × 1,15, argent × 1,35, bronze × 1,6, arrondis
   à la demi-seconde supérieure — trop généreuse (85–95 % d'or en profil attentif sur les niveaux
   1–4 et 9), à ne plus utiliser pour le job quotidien.
   Un niveau sans `medals` (ou avec un champ invalide) fonctionne : simplement aucune médaille
   (check-levels l'indique en `info`). Le menu affiche, sous chaque sentier, la médaille du record
   local (localStorage) et les trois temps cibles ; l'écran d'arrivée affiche la médaille de la
   course, le record et le temps visé pour la médaille suivante.
6. Classement en ligne (Supabase) : **rien à faire**. Aucun SQL, aucune ligne `level_limits` à
   ajouter : un nouvel `id` est accepté automatiquement avec la borne générale (temps ≥ 8 s).
   `level_limits` (temps minimum par niveau) est un réglage facultatif fait à la main dans le SQL
   Editor ; le job ne doit pas y toucher. Ne pas modifier `leaderboard-config.js`.
   Les tests locaux (playtest/e2e) gardent le nom « Toi » et n'envoient donc aucun temps.
7. Mettre à jour la liste des niveaux du `README.md`, puis
   `git commit -am "Niveau N : <nom>" && git push`. GitHub Pages redéploie en 1–2 min
   (cache ~10 min côté navigateur).

## 6b. Avertissements acceptés (`acceptedWarnings`)

`check-levels` sépare les avertissements **non justifiés** (à corriger, ils comptent dans le total)
des avertissements **acceptés**, déclarés dans le bloc du niveau :

```js
rivals: [ ... ],
// Avertissements de check-levels examinés et acceptés (LEVELS.md §6b) :
acceptedWarnings: [
  { match: "ronce @860: seulement 220 px avant le bord", reason: "Ronce collée au rocher @820 : un seul saut, …" },
],
```

* `match` = **début exact** du message d'avertissement (copié depuis la sortie, sans `avert.  [n:id]`) ;
  mettre assez de texte pour ne viser qu'un avertissement (`ronce @300:` ≠ `ronce @3000`).
* `reason` obligatoire (≥ 10 caractères) : pourquoi c'est voulu, et la preuve (playtest humain…).
* Les avertissements acceptés sont listés à part, en fin de sortie (`accepté [n:id] … — raison`).
* Une entrée qui ne correspond plus à aucun avertissement (géométrie corrigée) devient un
  avertissement `acceptedWarnings obsolète` : la retirer.
* Les erreurs (`ERREUR`) ne peuvent jamais être acceptées.

Revue du 20/10 : 27 avertissements avant ; corrigés dans la géométrie : N°3 (`col`, le sol
`p(660, …)` passe de 380 à 420 px : 260 px de sol après le rocher @820 et écart 100 au lieu de 140
vers le ressaut, ce qui supprime aussi la montée 60/140) et N°8 (`gue-lucioles`, passerelles de
la nuit 115/125 → 140/140 px : écart 130 au lieu de 155 pour la montée de 40, et 160 au lieu de 175
vers la terrasse) ; les 23 restants sont acceptés (niveaux 1–3 d'origine, radeaux rapides du N°8).

## 6c. Avertissements de calibrage médailles (`acceptedMedalWarnings`)

Quand `tools/medals.mjs --calibrate` affiche un ⚠ (or hors 30–50 %, bronze pressé hors 30–35 %)
**parce qu'un plancher d'écart l'emporte** (§6 étape 5b, priorité revue 9/11), on peut le déclarer
dans le bloc du niveau pour que l'écart reste visible et justifié aux prochaines calibrations :

```js
acceptedMedalWarnings: [
  { match: "bronze pressé hors de la fenêtre", reason: "Planchers argent ≥ or×1,08 et milieu or–bronze forcent …" },
],
```

* `match` = début exact du message ⚠ (sans le préfixe `⚠ `).
* `reason` obligatoire (≥ 10 caractères).
* `medals.mjs --calibrate` imprime alors `accepté médailles : … — raison` au lieu de ⚠.
* `check-levels.mjs` vérifie la forme (`match` + `reason`) et liste l'entrée en `info` ; il ne
  rejoue pas les essais humains, donc pas de contrôle d'obsolescence ici.
* Ne change pas les médailles des autres niveaux. Ne pas l'utiliser pour contourner la cible or
  attentif 30–50 % sans plancher qui l'explique.

### Contrôle « balise trop proche d'un panneau » (revue du 28/10)

`tools/check-levels.mjs` avertit si une **balise** (pièce) est à **hauteur du texte** d'un panneau
(`signs`) et à moins de **40 px** du bord horizontal de la planche. Géométrie du panneau (moteur
`drawSign`) : planche **164 × (16 + 16·lignes)** px, centrée sur `x`, dessus à `yDuSol − 64 − bh` ;
balise visuelle ≈ 11 px de rayon. Ne pas laisser une balise chevaucher le texte. Les niveaux déjà
publiés qui déclenchent l'avertissement ne sont **pas** retouchés a posteriori : l'avertissement
reste, à traiter au prochain passage sur ce sentier (ou via `acceptedWarnings` si voulu).
*Mise à jour 7/12 (revue Boss Bot, demande d'Othool)* : les 14 avertissements des N°10 et 12–15 ont été
traités en déplaçant les balises (plus petit décalage qui dégage la planche, souvent 18 px vers le bas,
sous la planche) ; check-levels est à **0 avertissement non justifié**.


## 7. Ce qui a été modifié par rapport au bundle d'origine

* `assets/index-wVumaOia.js` : l'hydratation TanStack Router/SSR est remplacée par un rendu client
  du jeu dans `#root` (le routeur cassait sous un sous-chemin et sans HTML SSR), qui charge
  `./game.js`. Le reste (React, etc.) est inchangé.
* `assets/game.js` (ex-`routes-DUFPCL9U.js`, dé-minifié et maintenu à la main) :
  niveaux importés de `../levels.js` + palettes `THEMES` ; menu du N°1 en haut au plus récent en bas
  (`N°k`, badge « Niveau du jour ») ; sprites en chemins relatifs ; **v2** : passerelles mobiles,
  chutes de pierres, patous ; IA par simulation (rivaux + pilote auto) ; rivaux immobiles 0,85 s
  après une chute ; record enregistré dès l'arrivée du joueur ; bouton tactile ↓ (descendre d'une
  passerelle) ; bouton pause masqué pendant une chute (il n'y faisait rien) ; brouillard des
  ravins corrigé au pied des falaises ; API de test `window.__controlsTest` (`setAutopilot`,
  `teleport`, `getState`, …).
* **v4 (21/10)** : rafales de vent de face (`gusts`, §3d) — `gustState` / `gustSlow` (vitesse
  cible vers la droite × `slow`, appliquée dans `$` et dans `simRunner`, donc rivaux, autopilote
  et pilote humain la prévoient), touffes d'herbe, manche à air, stries, panneau et souffle
  (`drawGust`, `tickDynamicSounds`), `getState().gustTime`. Niveaux sans `gusts` : inchangés
  (temps autopilote des N°1–9 identiques au dixième après la modification).
* **Revue du 21/10** : panneaux de sentier (`signs`, `drawSign`, décor seul) ; pilote humain :
  option `calm` (attend le calme avant un saut au-dessus du vide dans une rafale) et hésitations
  après certaines réceptions (`hesitP` 0,2, `pauseMin`/`pauseMax` 0,1–0,4 s), sans aucun effet sur
  le pilote auto ni les rivaux ; temps cibles de médaille affichés au centième si besoin (`WT`) ;
  correction de l'affichage des dixièmes (`W(14.1)` affichait 14.0).
* **v5 (23/10)** : mottes plongeantes (`motte`, §3e) — `sinkState` / `setSinkers` / `sinkSoon`
  (solide déplacé à y = 5000 quand la motte est plongée ; appliqué dans la boucle principale, dans
  `simRunner` image par image et dans le pilote humain), dessin `drawSinker` (mousse, linaigrette,
  tremblement, bulles, silhouette et contour pointillé sous l'eau), panneau `drawSinkSign`, « plop »
  dans `tickDynamicSounds` ; `De()` ne dessine pas les mottes (dynamiques). Niveaux sans motte :
  inchangés (temps autopilote des N°1–11 identiques au dixième après la modification).
* **v6 (26/10)** : ascendances thermiques (`thermals`, §3f) — `thermState` / `thermOf` / `fallStep`
  (remplace les lignes de gravité dans la boucle principale et dans `simRunner`), dessin `drawThermal`
  (voile, traînées, feuilles, fanion, vautours, panneau « spirale »), souffle dans `tickDynamicSounds`,
  `getState().thermTime`. Niveaux sans ascendance : inchangés (temps autopilote des N°1–13 identiques
  au dixième après la modification).
* **v7 (28/10)** : amanites rebondissantes (`amanite`, champ `bounce` d'une passerelle, §3g) — branche
  `n.bounce` dans `Le` (relance vy = −bounce, `cut`, compteur `bounced`), horizon de `simRunner` prolongé
  de 45 images après un rebond (simulations de sécurité), liste `bouncers`, dessin `drawBouncer` (pied,
  chapeau à pois, spores, chevrons, écrasement), son au rebond, `getState().bounces`. Niveaux sans amanite :
  inchangés (temps autopilote des N°1–15 identiques au dixième après la modification).
* **v8 (30/10)** : tyroliennes (`tyro`, champ `ziplines` du niveau, §3h) — `zipGrab` / `zipStep` /
  `zipRemain`, état `e.zip` / `zipCool` (remis à zéro par la réapparition), branches dans la boucle
  principale et dans `simRunner` (horizon prolongé de la glisse restante), liste `ziplines`, dessin `drawZip`
  (pylônes haubanés, câble, poignée, chevrons, chariot et sangle), son à l'accroche, `getState().zips` /
  `onZip`. Niveaux sans tyrolienne : inchangés (temps autopilote des N°1–17 identiques au dixième, essais
  humains du N°17 identiques essai par essai après la modification).
* **v9 (2/11)** : croûtes de lave (`croute`, champ `crumb` d'une planche, §3i) — `crumbTouch` / `crumbGone` /
  `crumbTrap` / `drawCrumb`, liste `crumbs`, état `e.cr` (par coureur, remis à zéro après une chute),
  branches dans la boucle et `simRunner`. Niveaux sans croûte : inchangés (temps autopilote des N°1–19
  identiques au dixième).
* **v10 (15/11)** : geysers (`geyser`, champ `geysers` du niveau, §3j) — `geyState` / `geyLaunch` /
  `geyserShortOK`, liste `geysers`, état `e.geyLock` / `e.geyFly` (remis à zéro après une chute),
  branches dans la boucle et `simRunner`, dessin `drawGeyser`, `getState().geysers`, raccourci
  `kind: "geyser"`. Niveaux sans geyser : inchangés (N°1–21 : mêmes palettes, mêmes temps `auto`
  attendus ; le rendu et la physique sont gardés par `geysers.length` et des clés facultatives).
* **v11 (30/11)** : tapis roulants (`tapis` / `tapisFou`, champ `belt` d'un sol, §3k) — `beltAt` /
  `beltVel`, liste `belts`, état `e.beltV`, terme de bande dans la boucle et `simRunner` (garde-fous de
  l'IA limités aux niveaux à tapis), dessin `drawBelt`, `getState().beltV`. Niveaux sans tapis : inchangés
  (N°1–23 : `belts` vide, playtest auto identique).
* `assets/routes-x3PbsDEU.css` : URLs des polices relatives. `custom.css` : liste de niveaux
  défilante, badge, bouton ↓, médailles (disques CSS, sans emoji).
* Médailles (revue du 20/10) : `medalTargets` / `medalOf` / `medalNext` dans `assets/game.js` lisent
  le champ facultatif `medals` du niveau ; menu (médaille du record local + temps cibles) et écran
  d'arrivée (médaille de la course, record, temps visé pour la suivante). `getState()` expose
  `finishTime` (temps d'arrivée exact du joueur), utilisé par `tools/playtest.mjs` et `tools/medals.mjs`.
* Supprimés : `extensions.js` de grok.com, manifeste `/__grok/…`.

## 8. Courbe de difficulté (niveaux 1–25)

| N° | Niveau | Étiquette | Longueur | Ravins | Ronces | Mécaniques v2 | Rivaux (vitesse) | Pilote auto |
|---|---|---|---|---|---|---|---|---|
| 1 | Sous-bois des cèdres | Balade | 498 m | 4 | 4 | — | 0.93 / 0.84 / 0.74 | 13,9 s |
| 2 | La crête | Rythme | 646 m | 10 | 7 | — | 0.97 / 0.88 / 0.78 | 18,1 s |
| 3 | Col du vent | Hors-piste | 762 m | 12 | 11 | — | 0.99 / 0.9 / 0.82 | 21,6 s |
| 4 | La Brèche aux Isards | Haute route | 1090 m | 20 | 8 | — | 1 / 0.92 / 0.85 | 30,8 s |
| 5 | L'Estive des Patous | Technique | 940 m | 10 | 3 | 5 passerelles mobiles, 4 patous, 1 filet sous l'ascenseur | 1 / 0.93 / 0.86 | 31,8 s |
| 6 | Le Couloir des Pierres | Extrême | 1030 m | 13 | 2 | 4 passerelles mobiles, 11 chutes de pierres, 2 patous | 1 / 0.94 / 0.88 | 29,4 s |
| 7 | La Cascade des Desmans | Engagé | 950 m | 9 | 4 | 2 radeaux lents, 1 patou, **1 jet de cascade** | 1 / 0.93 / 0.86 | 31,7 s |
| 8 | Le Gué des Lucioles | Très engagé | 956 m | 11 | 6 | 2 radeaux, 3 patous, 3 jets (dont **1 sur l'embarcadère d'un radeau**) | 1 / 0.93 / 0.87 | 29,8 s |
| 9 | La Hêtraie des Palombes | Endurance | 1120 m | 19 | 8 (dont **2 sur des passerelles**) | — (classique) | 1 / 0.93 / 0.86 | 31,6 s |
| 10 | Le Plateau des Bérets Envolés | Bien engagé | 1000 m | 14 | 4 | **5 zones de rafales de vent** (8 sauts sous le vent, dont **1 ravin au calme**, le Ravin du Béret, avec panneau) | 1 / 0.93 / 0.86 | 30,8 s |
| 11 | Le Névé des Marmottes Frileuses | Haute montagne | 1145 m | 22 | 7 (dont **1 sur un sérac**, revue du 22/10) | — (classique ; passage clé : **7 séracs en dents de scie**) | 1 / 0.93 / 0.86 | 32,3 s |
| 12 | La Tourbière des Crapauds Ronfleurs | Bien engagé | 1065 m | 19 (dont 9 autour des mottes) | 4 | **6 mottes plongeantes** (1 seule, puis 2, puis la **Ronde des Crapauds** à 3), 2 panneaux | 1 / 0.93 / 0.86 | 30,9 s |
| 13 | Les Coteaux des Vendangeurs Assoiffés | Grand raid | 1165 m | 22 (dont 7 dans la Dégringolade) | 8 (dont **3 sur la lèvre des terrasses**) | — (classique ; passage clé : la **Grande Dégringolade**, 7 terrasses de 130–150 px en descente, 1 panneau) | 1 / 0.93 / 0.86 | 32,9 s |
| 14 | Les Gorges des Vautours Fainéants | Technique | 1090 m | 14 (dont **5 sauts d'ascendance** de 330–340 px) | 3 | **5 ascendances thermiques** (1 seule, puis la **Valse des Vautours** à 2, puis le **Grand Plané**, ascendance courte), 2 panneaux | 1 / 0.93 / 0.86 | 32,3 s |
| 15 | Le Lac des Truites Bavardes | Tour des lacs | 1142 m | 20 (dont 9 dans le Saute-Pierres, 3 criques) | 5 | — (classique ; passage clé : le **Saute-Pierres**, 8 pierres plates de 180 → 120 px à la même hauteur, trous de 165 px ; 27/10 : **Rochers des Truites**, 3 raccourcis risqués ; 2 panneaux) | 1 / 0.93 / 0.86 | 33,8 s (chemin sûr) ; 32,2 s par les raccourcis |
| 16 | La Forêt des Amanites Farceuses | Technique | 1200 m | 15 (dont **7 rebonds d'amanite**, 3 creux) | 6 | **7 amanites rebondissantes** (1 seule, puis 1 à viser, le **Ricochet** à 3 durci, l'**Échelle** à 2 durcie) ; **Souches Moussues**, 3 raccourcis risqués ; 5 panneaux | 1 / 0.93 / 0.86 | 35,5 s (chemin sûr) ; 33,9 s par les raccourcis |
| 17 | La Crête des Chamois Noctambules | Crête de nuit | 1225 m | 21 (dont 7 dans la Crête des Cairns, 3 brèches) | 5 | — (classique ; passage clé : la **Crête des Cairns**, 7 cairns plantés au bord du vide, trous de 100 → 140 px ; **Sauts de Chamois**, 3 raccourcis risqués ; 2 panneaux) | 1 / 0.93 / 0.86 | 36,5 s (chemin sûr) ; 34,9 s par les raccourcis |
| 18 | Le Glacier des Choucas Voltigeurs | Technique | 1364 m | 18 (dont **6 crevasses à tyrolienne** de 520–680 px, 3 crevasses des Séracs) | 4 | **6 tyroliennes** (1 basse, 1 haute, le **Relais des Choucas** à 4 + **Corniche des Choucas** zipDrop) ; **Séracs Suspendus**, 3 raccourcis ; 4 panneaux | 1 / 0.93 / 0.86 | 37,6 s (chemin sûr) ; 36,2 s par les raccourcis |
| 19 | Le Canyon des Mouflons Rigolards | Canyon | 1300 m | 19 (dont colonnes des Cheminées, 3 creux des Sauts) | 6 | — (classique ; passage clé : les **Cheminées de fée**, plongeons 150/130 px ; **Sauts du Mouflon**, 3 raccourcis risqués ; 2 panneaux) | 1 / 0.93 / 0.86 | 38,3 s (chemin sûr) ; 36,7 s par les raccourcis |
| 20 | La Coulée des Salamandres Pressées | Bien engagé | 1600 m | 26 croûtes (Gué, escalier, plongeons, Ligne des Braises ×6, pont) | 3 | **26 croûtes de lave** (mécanique v9) ; **Gué des Salamandres** (revue 3/11 : 300 px / 0,7 s) ; **Ligne des Braises**, 6 raccourcis sur croûtes 200 px ; 3 panneaux | 1 / 0.93 / 0.86 | 47,3 s (chemin sûr) ; 45,2 s par les raccourcis |
| 21 | Le Mélézin des Écureuils Distraits | Haute futaie | 1330 m | 23 (dont 7 trous des Souches, 3 ravines des Plongeons) | 5 | — (classique ; passage clé : les **Souches de l'Écureuil**, 6 souches de 110 → 80 px, trous de 160 px ; **Plongeons de l'Écureuil**, 3 raccourcis risqués en descente ; 2 panneaux) | 1 / 0.93 / 0.86 | 39,3 s (chemin sûr) ; 37,8 s par les raccourcis |
| 22 | Les Sources des Bouquetins Ébouillantés | Bien engagé | 1520 m | 8 geysers (apprentissage, ravin, Chœur ×3, Voie des Souffleurs ×3) | 4 | **8 geysers** (mécanique v10) ; **Chœur des Bouquetins** (3 jets enchaînés) ; **Voie des Souffleurs**, 4 raccourcis (1 saut + 3 `kind: "geyser"`) ; 4 panneaux | 1 / 0.93 / 0.86 | 49,8 s (chemin sûr) ; 47,2 s par les raccourcis |
| 23 | Le Belvédère des Brebis Somnambules | Mer de nuages | 1340 m | 27 (dont 7 trous de l'Escalier, 3 ruisseaux des Sauts, 3 du Pas des Brebis) | 5 | — (classique ; passage clé : l'**Escalier des Nuages**, 6 marches qui montent de 40 px, 140 → 90 px avec palier de repos, trous variés 120–185 px (revue Boss 23/11) ; **Sauts du Bélier**, 3 raccourcis risqués en montée ; **Pas des Brebis Endormies**, 2 rocs de 100 px, trous de 175 px ; 2 panneaux) | 1 / 0.93 / 0.86 | 39,6 s (chemin sûr) ; 37,9 s par les raccourcis |
| 24 | La Station des Hermines Étourdies | Bien engagé | 1510 m | 14 (dont 4 sauts de tapis vert, 3 farceurs, le **Grand Ravin** de 400 px, 2 dans la combe) | 3 | **17 tapis roulants** (mécanique v11 : 6 verts dont 2 passerelles-tapis, 8 rouges, 3 farceurs) ; passage clé : les **Tapis Farceurs** ; dosage : le **Grand Ravin** (400 px, sauter tard) ; **Envol de l'Hermine**, 3 raccourcis depuis des tapis verts ; 5 panneaux | 1 / 0.93 / 0.86 | 47,4 s (chemin sûr) ; 42,7 s par les raccourcis |
| 25 | Le Chaos des Blaireaux Ronchons | Chaos | 1413 m | 26 (dont 10 trous du Chaos des Blocs, 3 ruisseaux de combe, 4 des Dents) | 5 | — (classique ; passage clé : le **Chaos des Blocs**, 10 blocs à sol alterné haut / bas, largeurs 80–300 px et trous 70–175 px tous différents ; **Planches du Contrebandier**, 8 raccourcis risqués sur planches perchées de 75 px (3 combes) ; **Dents du Chaos** en fin de sentier ; 2 panneaux) | 1 / 0.93 / 0.86 | 42,7 s (chemin sûr) ; 39,9 s par les raccourcis |

Médailles **calibrées le 21/10** (N°11 : le 22/10 ; argent des N°4, 5, 6, 7, 9 recalibré le 22/10 ; N°1–4, 9, 12 : le 23/10, règle argent ≥ or × 1,08)
(`tools/medals.mjs --calibrate --trials 40`, §6 étape 5b) ; pourcentages ci-dessous sur 20 essais
par profil (essais ratés comptés sans médaille), sauf N°4, 5, 6, 7, 9 et 11 : 40 essais par profil :

| N° | Niveau | Pilote auto | Or | Argent | Bronze | Attentif or / argent / bronze | Pressé or / argent / bronze |
|---|---|---|---|---|---|---|---|
| 1 | Sous-bois des cèdres | 13,9 s | 14,4 s | 15,6 s | 16,8 s | 75 % / 100 % / 100 % | 45 % / 45 % / 57 % |
| 2 | La crête | 18,1 s | 18,7 s | 20,2 s | 21,7 s | 78 % / 98 % / 100 % | 35 % / 48 % / 65 % |
| 3 | Col du vent | 21,6 s | 22,3 s | 24,1 s | 25,9 s | 80 % / 93 % / 100 % | 20 % / 30 % / 38 % |
| 4 | La Brèche aux Isards | 30,8 s | 31,8 s | 34,4 s | 37,0 s | 100 % / 100 % / 100 % | 20 % / 30 % / 43 % |
| 5 | L'Estive des Patous | 31,8 s | 32,8 s | 36,9 s | 41,0 s | 65 % / 83 % / 85 % | 10 % / 15 % / 28 % |
| 6 | Le Couloir des Pierres | 29,4 s | 30,3 s | 33,8 s | 37,4 s | 50 % / 75 % / 88 % | 8 % / 25 % / 35 % |
| 7 | La Cascade des Desmans | 31,7 s | 32,7 s | 36,5 s | 40,4 s | 65 % / 80 % / 85 % | 10 % / 23 % / 43 % |
| 8 | Le Gué des Lucioles | 29,8 s | 33,8 s | 37,4 s | 44,5 s | 40 % / 75 % / 100 % | 10 % / 28 % / 55 % |
| 9 | La Hêtraie des Palombes | 31,6 s | 32,6 s | 35,3 s | 38,0 s | 98 % / 98 % / 98 % | 15 % / 20 % / 35 % |
| 10 | Le Plateau des Bérets Envolés | 30,8 s | 35,9 s | 40,1 s | 44,5 s | 33 % / 55 % / 95 % | 35 % / 57 % / 68 % |
| 11 | Le Névé des Marmottes Frileuses | 32,3 s | 33,3 s | 36,5 s | 39,7 s | 73 % / 78 % / 88 % | 5 % / 13 % / 20 % |
| 12 | La Tourbière des Crapauds Ronfleurs | 30,9 s | 31,9 s | 34,5 s | 37,1 s | 73 % / 80 % / 93 % | 15 % / 15 % / 28 % |
| 13 | Les Coteaux des Vendangeurs Assoiffés | 32,9 s | 33,9 s | 38,3 s | 42,8 s | 53 % / 60 % / 85 % | 3 % / 18 % / 30 % |
| 14 | Les Gorges des Vautours Fainéants | 32,3 s | 33,3 s | 36,8 s | 40,3 s | 43 % / 63 % / 85 % | 3 % / 8 % / 20 % |
| 15 | Le Lac des Truites Bavardes | 33,8 s *(raccourcis : 32,2 s)* | 33,5 s *(exige les raccourcis)* | 36,2 s | 38,9 s | 40 % / 95 % / 98 % | 10 % / 20 % / 28 % |
| 16 | La Forêt des Amanites Farceuses | 35,5 s *(raccourcis : 33,9 s)* | 35,1 s *(exige les raccourcis)* | 38,1 s | 41,1 s | 23 % / 55 % / 85 % | 10 % / 28 % / 35 % |
| 17 | La Crête des Chamois Noctambules | 36,5 s *(raccourcis : 34,9 s)* | 36,4 s *(exige les raccourcis)* | 39,4 s | 48,8 s | 33 % / 78 % / 98 % | 8 % / 13 % / 33 % |
| 18 | Le Glacier des Choucas Voltigeurs | 37,6 s *(raccourcis : 36,2 s)* | 37,5 s *(exige Corniche + Séracs)* | 40,5 s | 43,5 s | 40 % / 93 % / 95 % | 13 % / 30 % / 33 % |
| 19 | Le Canyon des Mouflons Rigolards | 38,3 s *(raccourcis : 36,7 s)* | 38,0 s *(exige les raccourcis)* | 41,1 s | 45,9 s | 40 % / 88 % / 95 % | 8 % / 18 % / 33 % |
| 20 | La Coulée des Salamandres Pressées | 47,3 s *(raccourcis : 45,2 s)* | 47,2 s *(exige la Ligne des Braises)* | 51 s | 59,2 s | 33 % / 80 % / 100 % | 3 % / 8 % / 33 % |
| 21 | Le Mélézin des Écureuils Distraits | 39,3 s *(raccourcis : 37,8 s)* | 39 s *(exige les Plongeons)* | 42,5 s | 46,3 s | 35 % / 73 % / 88 % | 0 % / 10 % / 33 % |
| 22 | Les Sources des Bouquetins Ébouillantés | 49,8 s *(raccourcis : 47,2 s)* | 49,2 s *(exige la Voie des Souffleurs)* | 53,2 s | 57,2 s | 33 % / 70 % / 88 % | 8 % / 30 % / 38 % |
| 23 | Le Belvédère des Brebis Somnambules | 39,6 s *(raccourcis : 37,9 s)* | 39,1 s *(exige les Sauts du Bélier)* | 42,3 s | 45,5 s | 40 % / 85 % / 93 % | 3 % / 13 % / 33 % |
| 24 | La Station des Hermines Étourdies | 47,4 s *(raccourcis : 42,7 s)* | 47,3 s *(exige l'Envol de l'Hermine)* | 51,1 s | 60,1 s | 33 % / 80 % / 98 % | 3 % / 5 % / 33 % |
| 25 | Le Chaos des Blaireaux Ronchons | 42,7 s *(raccourcis : 39,9 s)* | 42,3 s *(exige les Planches du Contrebandier)* | 45,7 s | 49,1 s | 40 % / 85 % / 88 % | 3 % / 20 % / 33 % |

**Tableau à jour au 24/10** (40 essais par profil pour tous les niveaux, pilote du 23/10). Recalibrage
du 24/10 (règle **or ≥ auto × 1,03**, cible or attentif 30–50 %) : N°1–7, 9, 11, 12, 13. Les N°8 et 10
respectent la règle et leur or est dans la fenêtre (40 % et 33 % attentif) : inchangés. Le N°6 respectait
la règle mais sortait de la fenêtre (63 % attentif) : recalibré. Avant → après (or attentif / pressé ;
avant : 40 essais du 23/10 sauf mention) :

| N° | Avant (or / argent / bronze) | Après | Or avant : attentif / pressé | Or après : attentif / pressé |
|---|---|---|---|---|
| 1 | 14,0 / 15,2 / 16,4 s | 14,4 / 15,6 / 16,8 s | 25 % / 35 % | 75 % / 45 % |
| 2 | 18,2 / 19,7 / 21,2 s | 18,7 / 20,2 / 21,7 s | 8 % / 13 % | 78 % / 35 % |
| 3 | 21,6 / 23,4 / 25,2 s | 22,3 / 24,1 / 25,9 s | 23 % / 10 % | 80 % / 20 % |
| 4 | 30,9 / 33,4 / 35,9 s | 31,8 / 34,4 / 37,0 s | 25 % / 13 % | 100 % / 20 % |
| 5 | 32,0 / 37,0 / 42,1 s | 32,8 / 36,9 / 41,0 s | 35 % / 0 % (20 essais) | 65 % / 10 % |
| 6 | 31,6 / 37,3 / 43,1 s | 30,3 / 33,8 / 37,4 s | 63 % / 18 % | 50 % / 8 % |
| 7 | 32,1 / 36,2 / 40,3 s | 32,7 / 36,5 / 40,4 s | 55 % / 5 % (20 essais) | 65 % / 10 % |
| 9 | 31,7 / 34,3 / 36,9 s | 32,6 / 35,3 / 38,0 s | 18 % / 5 % | 98 % / 15 % |
| 11 | 32,8 / 36,2 / 48,0 s | 33,3 / 36,5 / 39,7 s | 25 % / 0 % (20 essais) | 73 % / 5 % |
| 12 | 31,0 / 33,5 / 36,1 s | 31,9 / 34,5 / 37,1 s | 23 % / 5 % | 73 % / 15 % |
| 13 | 33,1 / 36,8 / 40,6 s | 33,9 / 38,3 / 42,8 s | 15 % / 0 % (ancienne géométrie) | 53 % / 3 % |

Lecture : le plancher auto × 1,03 l'emporte sur la fenêtre 30–50 % sur les niveaux où les essais
attentifs sans chute finissent à moins de 3 % du pilote auto (N°1–4, 9 : 75–100 % d'or attentif ;
N°5, 7, 11, 12 : 65–73 %). Seuls N°6 (50 %), 8, 10 et 13 (53 %) sont dans la fenêtre ou tout près. En
profil pressé l'or devient atteignable sur les courts (20–45 %) mais reste rare sur les longs à
chutes (N°11 5 %, N°13 3 %) : un essai pressé qui tombe perd 2–3 s par chute. Toujours argent ≥ or ×
1,08, argent ≤ milieu or–bronze, paliers ≥ 0,5 s. Les parts historiques (21–23/10) sont rappelées
dans les paragraphes suivants.

N°11 : ligne de la **revue du 22/10** (après la ronce du sérac, cible d'argent pressée), sur
**40 essais** par profil ; avant : or 32,8 / argent 33,4 / bronze 43,6 s, soit 18 % / 50 % / 85 %
attentif et 3 % / 13 % / 50 % pressé sur 40 essais (0 % / 10 % / 50 % sur 20) — 0,6 s entre or et
argent, puis 10,2 s jusqu'au bronze.

**Recalibrage du 22/10 (N°4, 5, 6, 7, 9)**, nouvelle règle de l'argent (≈ 30 % des essais pressés,
plafonné au milieu or–bronze), `--calibrate --trials 40 --write` niveau par niveau, géométrie
inchangée : **seul l'argent change** (or et bronze identiques, or toujours dans 10–25 % attentif).
Avant → après (argent ; parts attentif / pressé de l'argent, 40 essais) :
N°4 31,8 → 32,6 s (50 → 68 % / 15 → 15 %) ; N°5 33,0 → 37,0 s (50 → 68 % / 18 → 20 %) ;
N°6 35,2 → 37,3 s (50 → 60 % / 5 → 13 %) ; N°7 34,5 → 36,2 s (50 → 60 % / 10 → 18 %) ;
N°9 32,5 → 32,9 s (53 → 60 % / 20 → 30 %). Sur les N°4–7 le plafond (milieu or–bronze) s'applique :
30 % des pressés n'arrivent qu'au-delà, l'argent pressé reste sous 30 % (voulu : niveaux à
mécaniques ou très groupés, on ne vide pas l'écart argent–bronze).
N°1–3, 8 et 10 : propositions identiques aux valeurs actuelles. Sur les N°1–3, temps attentifs
très groupés, les trois paliers tiennent en 1 s (0,5 / 0,5 s) : voulu (sentiers courts).

Lecture : sur un niveau sans mécanique, un essai attentif sans chute ni hésitation finit au temps
du pilote auto, d'où un or très proche de `auto` (×1,01) ; sur les niveaux à mécaniques (6, 8, 10),
l'attente (pierres, radeaux, calme) écarte davantage l'or du pilote auto. N°2 : temps attentifs très
groupés (18,15–18,35 s), aucun dixième ne tombe dans la fenêtre 10–25 % (18,2 s → 3 %, 18,3 s → 28 %
sur 40 essais) : or au 0,05 s (18,25 s → 13 % sur 40 essais). Sur les niveaux 1 et 2 le profil pressé,
qui n'hésite jamais, décroche plus souvent l'or que l'attentif (ses essais sans chute sont parfaits).
N°10 : l'or reste atteignable **en jouant les accalmies** (le profil attentif attend le calme ;
20 % d'or sur 20 essais, 15 % sur 40). Avant le calibrage (anciens multiplicateurs, ancien profil),
l'or allait à 85–100 % des essais attentifs sur les N°1–5 et 9, et à 65 % sur le N°10.

Progression voulue : 1–3 apprennent sauts, ronces, passerelles ; 4 = endurance (le plus long,
aucune mécanique, rivaux à 1,00) ; 5 = découverte des mécaniques v2 avec du temps pour lire
(bacs lents, patous, chemin double, ascenseur) ; 6 = tout combiné en cadence (pierres
rapprochées, cheminée, bacs au-dessus du vide, rivaux les plus rapides). « Pilote auto » = temps
du pilote parfait de `tools/playtest.mjs` (un humain met nettement plus). 7 = jet de cascade ;
8 = nuit, jet + radeau, le plus dur des deux profils après la revue du 19/10. 9 = **classique**
sur le modèle du 4 (règle d'alternance, §6 étape 3b) : un peu plus long et un cran au-dessus du 4
(ronces sur les passerelles de la palombière), nettement en dessous des niveaux à mécaniques.
10 = **rafales de vent de face** (mécanique v4 inédite, §3d), entre le 7 et le 8 en profil pressé.
11 = **classique** (névé, séracs en dents de scie), un cran au-dessus du 9 en chutes.
12 = **mottes plongeantes** (mécanique v5 inédite, §3e), tourbière sous l'orage ; avec le pilote corrigé
(23/10), en profil pressé au niveau du 10 (≈ 90–95 % sur 80 essais), un peu plus de chutes (2,5 contre 2,2).
13 = **classique** (coteaux de vignes, la Grande Dégringolade), au niveau du 11 en profil pressé, un cran au-dessus du 12.
14 = **ascendances thermiques** (mécanique v6 inédite, §3f), gorges calcaires ; « Technique » comme le 5
(introduction d'une mécanique) : après la revue du 26/10, attentif 100 % / 0,33 chute, pressé 95 % (40 essais).

**Revue du 26/10 (N°14)** — 0,78 chute moyenne attentive, la plus haute des 14. Points chauds (40 essais
par profil, `playtest --human --verbose`, trois premiers points listés, x ≈ chutes) :

| Profil | Avant (fall 360) | Après (fall 300) |
|---|---|---|
| Attentif | 100 % — 0,78 chute — x≈5000 : 8, x≈7700 : 7, x≈2900 : 6 | 100 % — 0,33 chute — x≈5600 : 5, x≈10000 : 5, x≈5000 : 2 |
| Pressé | 85 % — 2,60 chutes — x≈7700 : 15, x≈2900 : 14, x≈5000 : 14 | 95 % — 2,17 chutes — x≈5000 : 13, x≈5600 : 13, x≈2900 : 11 |

Biais du pilote ? Il gère l'attente de l'ascendance (l'IA la prévoit exactement ; appui long `--hold
0.5-0.55` → **0 chute** sur 40, donc ni l'attente ni le moment ne sont en cause). Toutes les chutes sont
des **réceptions courtes** (≈ 30 px avant le bord : x 2940 pour 2970, 5035 pour 5065, 7740 pour 7770) :
la fenêtre de sauts sûrs est calculée en saut complet, le pilote vise à 35 % de cette fenêtre (donc
tôt, loin du bord) et un appui de 0,28–0,35 s perd 12–45 px de plané. `--jitter 0` : 0,80 (inchangé) ;
`--aim 0.5` : 0,38 ; `--aim 0.15` : 2,48. Pilote non modifié (même modèle sur les 14 niveaux) : c'est le
niveau qui est adouci. Correction : chute plafonnée à **300 px/s** au lieu de 360 dans les cinq
ascendances (portée ≈ 464 px au lieu de 417 en saut complet, 352 px avec un appui de 0,18 s ; vol
74 images < 78). Essai intermédiaire (300 seulement aux trois ascendances chaudes 2440, 4530, 7230) :
attentif 0,42, pressé 95 % — retenu : les cinq, plus lisible (« les ascendances portent pareil »).
Médailles N°14 recalibrées : 35,0 / 39,4 / 43,9 s → **33,3 / 36,8 / 40,3 s** (or = auto × 1,03 ;
attentif 43 / 63 / 85 %, pressé 3 / 8 / 20 %).
**N°15 (27/10, classique)** : le Lac des Truites Bavardes, étiquette de caractère « Tour des lacs ».
Passage clé : le **Saute-Pierres** (8 pierres de 180, 160, 150, 140, 130, 130, 120, 120 px à y = 440, trous
de 165 px, panneau « Saute-pierres : ne t'arrête pas »). Réglage des trous (40 essais pressés, graines 1–40) :
120–130 px → 98 % / 1,48 (trop facile) ; 150 → 95 % / 2,38 ; 160 → 93 % / 2,77 ; 160/165 alternés → 88 % / 2,80
(graines 41–80 : 93 % / 2,33) ; **165 retenu** → 83 % / 2,88 (graines 41–80 : 88 % / 2,75, soit 85 % / 2,82 sur
80), au niveau du N°13 (88 % / 2,90), règle des classiques respectée à ±5 points. Attentif 100 % / 0,20.
Points chauds pressés : x≈8100 (ravin montant de 60 px avant le refuge), x≈4600 et x≈3700 (pierres).
Autopilote 32,2 s, rivaux 0 chute ; N°1–14 inchangés (temps `auto` identiques au dixième).
Médailles 33,2 / 35,9 / 38,6 s (plancher or = auto × 1,03 ; attentif 75 / 83 / 85 %, pressé 15 / 20 / 28 %).

**Revue du 27/10 (N°15)** — or trop facile (75 % attentif, plancher auto × 1,03 d'un classique) et point
chaud hors passage clé. Trois changements, N°1–14 inchangés (temps `auto` identiques au dixième) :
1. **Raccourci risqué** (règle §6 étape 3c) : les pontons du refuge (3 passerelles) sont remplacés par les
   **Rochers des Truites** — 4 rochers (haut 345) et 3 criques (dalle 500, eau 70 px, marche 420 collée au
   rocher suivant), panneau « Raccourci risqué : de rocher en rocher », arcs de balises sur la trajectoire.
   Pilote auto (chemin sûr) **33,8 s**, par les raccourcis **32,2 s** (`--shortcut`), rivaux 0 chute (chemin
   sûr). Mise au point (40 essais par profil, raccourci tenté à chaque essai, sauts réussis attentif / pressé) :
   225 px bord à bord, 2 criques → 99 % / 85 % ; 245 px → 96 % / 79 % ; **270 px** → 85 % / 62 % (3 criques : 85 % / 56 %) ; 2 criques ne
   font gagner que 1,0 s (fenêtre de l'or vide : autoShort × 1,03 = auto) → **3 criques, 1,6 s**. Pilote humain :
   raccourci tenté dans 60 % des essais (`shortcutP` 0,6 ; 20/40 tentés avec les graines 1–40), sauts réussis
   47/56 (84 %) attentif, 34/59 (58 %) pressé ; temps médian attentif avec 32,9 s, sans 34,2 s.
2. **Décor** (palette `lac` seulement) : pierres du Saute-Pierres et des Rochers dessinées en **pierres grises
   mouillées** (`pierre(…)`, reflet, mousse légère, bande mouillée et reflet au ras de l'eau), surface du lac
   en arrière-plan (reflet du soleil, vaguelettes), eau au même niveau partout, sans voile de brouillard.
3. **Point chaud x≈8100** (ravin montant avant le refuge) : marche ramenée de **60 à 40 px** (sol 380 → 400,
   ronce suivante sur ce sol, le sol suivant 310 → 330 garde sa montée de 70 px, fanion 3 et balises suivent).

Points chauds (40 essais par profil, graines 1–40, toutes les chutes, x arrondi à 100) :

| Profil | Avant (0a45e6d) | Après (revue du 27/10) |
|---|---|---|
| Attentif | 100 % — 0,20 chute — x≈8100 : 5, x≈1500 : 1, x≈2000 : 1, x≈4000 : 1 | 100 % — 0,07 chute — x≈1500 : 1, x≈2000 : 1, x≈4000 : 1 (aucune à 8100) |
| Pressé | 83 % — 2,88 chutes — x≈8100 : 13 (+ 8200 : 4), x≈4600 : 11, x≈3700 : 10 ; pontons x≈6800 : 3, x≈7100 : 2 | 95 % — 2,40 chutes — x≈4600 : 11, x≈3700 : 10, x≈4000 : 10 ; x≈8100 : 4 (+ 8200 : 5) ; Rochers : 0 |

Les chutes se concentrent désormais dans le Saute-Pierres (x 3300–5500 : 57 chutes pressées sur 96, avant
57 sur 115). Contrepartie : en profil pressé le N°15 passe de 83 % à 95 % (au-dessus du N°13, 88 %) — le
raccourci raté ne tue presque jamais (on retombe dans la crique), c'est une perte de temps, pas de vie.
Médailles N°15 recalibrées : 33,2 / 35,9 / 38,6 s → **33,5 / 36,2 / 38,9 s** (autoShort 32,2 ; or ≤ auto − 0,1 :
**l'or exige les raccourcis**, 0 essai sur 80 l'atteint par le chemin sûr) ; or attentif **75 % → 40 %**,
pressé **15 % → 10 %** ; argent 83 % → 95 % attentif, 20 % pressé (inchangé), bronze 98 % / 28 %.
**Prochain niveau (N°16) : à mécaniques**, puis alternance 1 classique / 1 à mécaniques.

N°16 (28/10, niveau du jour) : **La Forêt des Amanites Farceuses**, mécanique v7 inédite (amanites
rebondissantes, §3g), palette `brume`. Pilote auto 35,5 s (chemin sûr), 33,9 s par les raccourcis, rivaux
0 chute ; N°1–15 inchangés au dixième (`playtest.mjs all`).

**Revue du 28/10 (Boss Bot — difficulté, médailles, finition).** Avant : attentif 100 % / 0,00 chute ;
pressé **100 % / 0,47** (aucune chute sur les amanites) — trop facile pour un niveau à mécanique.
Durcissement du **Ricochet** (170 px de vide d'appel, chapeaux 120, creux ~200 px, 2e amanite plus basse,
ronce 88 px à la réception) et de l'**Échelle** (170 px de vide d'appel, marche 170 px, ronce en haut,
panneau « Échelle : deux rebonds ») ; balises du panneau Ricochet décalées (≥ 40 px). Après, 40 essais :
attentif **100 % / 0,15** ; pressé **90 % / 1,68** (chutes x≈6900, 7000, 7400 : appel de l'Échelle et
Ricochet). Étiquette « **Technique** » conservée (cohérente à ±5 avec 90 %, comme le N°5 à 85 %).
Médailles recalibrées : **35,1 / 38,1 / 41,1 s** (autoShort 33,9 ; or exige les raccourcis) ; or attentif
**23 %** (⚠ hors fenêtre documentée 30–50 % : plancher autoShort × 1,03, temps groupés — la règle de
l'outil est conservée ; Boss Bot citait 10–25 %, écart noté sans changer la règle). Contrôle **balise
trop proche d'un panneau** ajouté à `check-levels.mjs` (planche 164 px, < 40 px horizontalement à
hauteur du texte) : N°16 propre ; N°10, 12, 13, 14, 15 déclenchent l'avertissement (géométrie non
modifiée, listés dans le rapport de revue).
**Prochain niveau (N°17) : classique**, avec un raccourci risqué (étape 3c).

**N°17 (29/10, classique)** : **La Crête des Chamois Noctambules**, étiquette de caractère « Crête de nuit »,
nouvelle palette `etoiles`. Passage clé : la **Crête des Cairns** (7 cairns `h()` plantés au bord du vide, dents de
220 px, trous 100, 100, 110, 110, 120, 120, 140 px ; un seul saut franchit cairn + trou ; avertissements « rock …
avant le bord » acceptés §6b). Raccourci risqué **Sauts de Chamois** (géométrie des Rochers des Truites). Premier
jet (dents de 200 px, trous 120 → 140) : pressé 55 % / 4,10, attentif 0,85 chute (20 essais) → trop dur, adouci.
Retenu, 40 essais : attentif **100 % / 0,30**, pressé **85 % / 3,02** (N°15 : 95 % / 2,40 ; N°13 : 88 % / 2,90 :
règle des classiques respectée) ; points chauds pressés x≈5300 (dernier trou, 140 px), 4600, 5000. Raccourci :
sauts réussis 47/55 (85 %) attentif, 34/60 (57 %) pressé. Pilote auto 36,5 s, 34,9 s par les raccourcis, rivaux
0 chute. Aucun avertissement « balise trop proche d'un panneau ».

**Revue Boss Bot du 29/10** (branche `revue-29-10`) :
1. **Médailles** — avant : **36,4 / 39,4 / 42,4 s** (attentif 33 / 78 / 90 % ; pressé **8 / 13 / 13 %** alors
   que 85 % finissent : argent et bronze collés). Règle générale `TARGET.bronzePressed` ≈ 32 % (fenêtre
   30–35 %) ajoutée à `tools/medals.mjs` (documentée §6 étape 5b) ; recalibrage N°17 seul → **36,4 / 39,4 /
   48,8 s** (attentif 33 / 78 / 98 % ; pressé **8 / 13 / 33 %**). Or et argent inchangés ; toutes les règles
   d'écart respectées (argent ≥ or×1,08, or ≥ autoShort×1,03, argent ≤ milieu or–bronze, écarts ≥ 0,5 s).
2. **Lisibilité de nuit** — les brèches de la Crête des Cairns se confondaient avec la face sombre du sol.
   Palette `etoiles` : `dirt` / `dirtDark` relevés, clé `pit: #000106` ; rendu (`assets/game.js`) : fond de
   trou opaque si `rim`/`pit`, liseré vertical étendu (~120 px) sur les flancs, plus d'assombrissement des
   faces en nuit. Limité aux palettes de nuit (seul N°17 a `pit` ; `rim` aussi sur `nuit`). Captures
   `/workspace/n17-avant.png` → `/workspace/n17-apres.png` ; panneau « Cairns au bord… » lisible.
3. **Playtest 40 essais** après changements (géométrie inchangée) : attentif **100 % / 0,30**, pressé
   **85 % / 3,02** — identique à l'avant (seules médailles et rendu ont bougé).
**Prochain niveau (N°18) : à mécaniques.**

**N°18 (30/10, à mécaniques)** : **Le Glacier des Choucas Voltigeurs**, étiquette « **Technique** »
(échelle d'engagement §8 ; pressé 83 % après revue, proche du N°5 Technique à 85 % / N°16 à 90 %), 1364 m,
nouvelle palette `glacier`, mécanique v8 : la **tyrolienne** (§3h). Six câbles : apprentissage, une plus haute,
puis le **Relais des Choucas** (×4). « Tyroliennes » reste dans le blurb.

**Revue du 30/10** (Boss Bot) :
1. Libellé « Tyroliennes » hors échelle → **Technique** (taux pressé mesuré après le point 2).
2. **Lâcher pendant la glisse** (`zipRelease`) + raccourci **Corniche des Choucas** (`kind: "zipDrop"`) sur le
   3ᵉ câble du Relais (fenêtre 8480–8560 → corniche y = 490, `ledge: true`) ; panneau + chevrons ; chemin sûr =
   jusqu'au pylône. **Or** : exige Corniche **et** Séracs Suspendus (`autoShort` 36,2 s ; règle `medals.mjs`
   inchangée). Pilotes auto / humain gèrent le lâcher (`shortcutP`). `check-levels` contrôle atteignabilité
   et non-collision des glisseurs. Avant → après (40 essais) : attentif 100 % / 0,07 → 100 % / 0,07 ; pressé
   88 % / 2,38 → **83 % / 2,70**. Médailles **37,1 / 40,1 / 43,1** → **37,5 / 40,5 / 43,5** (attentif 40 / 93 /
   95 % ; pressé 13 / 30 / 33 %). Captures `/workspace/n18-avant.png`, `n18-apres.png`, `n18-lacher.png`.
3. Ménage : `n17-*-live.png` → `/workspace/corrida-site-shots/` ; `/*.png` dans `.gitignore`.
N°1–17 inchangés (temps `auto` identiques). **Prochain niveau (N°19) : classique**, avec un raccourci risqué.

**N°19 (31/10, classique)** : **Le Canyon des Mouflons Rigolards**, étiquette « **Canyon** », 1300 m, nouvelle
palette `gres`. Passage clé : les **Cheminées de fée** (colonnes 110–140 px, montées de 60 px, trous de 120 px,
plongeons de 150 puis 130 px sur une colonne étroite), panneau « Cheminées de fée : freine au plongeon ».
Raccourci « **Sauts du Mouflon** » (×3, piliers à y 345 au-dessus de creux) : auto 38,3 s, autoShort 36,7 s.
Essais : v1 (montées 40) pressé 100 % trop facile → v4 retenue (montées 60). 40 essais : attentif 100 % / 0,13,
pressé 88 % / 2,60 (20 essais : 85 % / 2,95), au niveau du N°17 (85 % / 3,02). Médailles **38 / 41,1 / 45,9**
(attentif 40 / 88 / 95 % ; pressé 8 / 18 / 33 %). 4 avertissements « marche montante » acceptés (piliers du
raccourci). N°1–18 inchangés. **Prochain niveau (N°20) : à mécaniques.**

**Revue Boss Bot 31/10 (N°19)** :
1. **Étiquette « Canyon »** : confirmée comme étiquette de **caractère** (classique, §8) — on la garde. `check-levels.mjs`
   refuse désormais une étiquette hors de l'échelle d'engagement **uniquement** pour les niveaux à mécaniques
   (Technique / Engagé / Bien engagé / Très engagé / Extrême) ; les classiques ne sont pas concernés.
2. **Difficulté** : remesure 40 essais confirme pressé **88 % / 2,60** (Boss Bot) et attentif **100 % / 0,13**
   (les 85 % / 2,95 venaient d'un lot de 20). Tentatives de durcir les Cheminées (colonne d'arrivée 85–100 px,
   plongeon 170–220 px, écart 160–180 px, rochers au bord) : soit le pressé **monte** (93–100 %), soit
   l'attentif / le pilote auto cassent. ≤ 83 % via ces leviers **n'est pas raisonnable** ; géométrie **conservée**.
   Marches montantes des piliers : acceptées (chemin sûr voulu des Sauts du Mouflon) — le coureur ne bute pas.
3. **Palette `gres`** : fond de canyon foncé (`back` `#3a1810`) + `rim` `#f5e6c8` sur le dessus des plateformes
   (ombre latérale conservée en jour, `!pit`) ; autres palettes inchangées. Captures
   `/workspace/corrida-site-shots/n19-avant.png` et `n19-apres.png` (Cheminées). Médailles inchangées (géométrie
   inchangée).


**N°20 (2/11, à mécaniques)** : **La Coulée des Salamandres Pressées**, étiquette « **Bien engagé** »
(échelle d'engagement §8 ; pressé **73 %** / 3,38, proche du N°10 Bien engagé à 75 % sur l'ancienne mesure ;
Technique à 83–90 % serait hors ±5), 1550 m, nouvelle palette `volcan`, mécanique v9 : les **croûtes de
lave** (§3i). Passage clé : le **Gué des Salamandres** (quatre croûtes larges 0,6 s). Raccourci « **Ligne
des Braises** » (×6, croûtes courtes 150 px / 0,55 s en ligne haute — le raccourci **exploite** la croûte,
pas un clone Orgues/Séracs/Mouflon) : auto 45,8 s, autoShort 43,8 s. Médailles **45,7 / 49,4 / 58 s**
(attentif 38 / 100 / 100 % ; pressé 5 / 15 / 33 %). Panneau « Croûte de lave » relevé (`lift: 96`) au-dessus
du peloton ; `check-levels` avertit si panneau < 400 px du spawn. N°1–19 inchangés (temps `auto` identiques).
**Prochain niveau (N°21) : classique**, avec un raccourci risqué (modèle distinct de la Ligne des Braises).

**Revue Boss Bot 2/11 (N°20)** :
1. **autoShort** manquant → ajouté ; or exige la Ligne des Braises (plancher autoShort × 1,03, plafond auto − 0,1).
2. Panneau d'initiation caché par le peloton → `panneau(..., lift)` + `drawSign` ; warn spawn < 400 px.
3. Clone « Orgues Basaltiques » (modèle Séracs/Mouflon) → remplacé par la **Ligne des Braises** sur croûtes ;
   règle « pas le même modèle de raccourci deux niveaux de suite » (§6 étape 3c).

**Revue Boss Bot 3/11 (N°20, non publiée — branche `revue-03-11`)** :
1. **Ligne des Braises** : gain attentif avant 0,2 s (médianes 45,8 avec / 46,0 sans) → fossés sûrs allongés (micro-dalles) + croûtes 200 px / 0,65 s → **après 4,1 s** (46,7 avec / 50,8 sans). Auto 45,8/43,8 → **47,3/45,2**.
2. **Gué (x≈6500)** : avant 49 chutes pressées sur les hotspots 6200/6500/6900 (sur 135) → croûtes 300 px, délai 0,7 s, y 440 plat, chevrons d'approche, appui stable + panneau clarifié → **après** hotspots Gué dispersés (plus dans le top 3 ; zone 6100–7300 : 18/108). Pressé 73 % / 3,38 → **93 % / 2,70**.
3. Médailles recalibrées : **47,2 / 51 / 59,2** (attentif or 33 % dans 30–50 % ; bronze pressé 33 %). Étiquette **Bien engagé** conservée (93 % ≈ N°12 Bien engagé à 95 %, ±5).

**N°21 (9/11, classique)** : **Le Mélézin des Écureuils Distraits**, étiquette de caractère « **Haute futaie** »,
1330 m, nouvelle palette `melezes` (mélèzes dorés d'automne). Passage clé : les **Souches de l'Écureuil** (six souches
110, 100, 100, 90, 90, 80 px en dents de scie 420/400, trous de 160 px ; panneau « Souches étroites : ne t'arrête pas »).
Mise au point : trous de 120–130 px avec souches de 70–110 px → 40–50 % d'essais attentifs **bloqués** au bord d'une
souche après une hésitation (depuis l'arrêt, le saut survole la souche suivante, trop proche) ; trous de 160 px → on
repart toujours (souches de 70 px avec 160 : de nouveau bloqué). Raccourci « **Plongeons de l'Écureuil** » (×3) :
modèle distinct de la Ligne des Braises (N°20) et des piliers à hauteur égale (N°15–19) — vires qui **descendent** de
40 px (310 → 350 → 390 → 430), 280 px bord à bord en descente ; chemin sûr par la ravine (dalle, ruisseau 80 px,
marche, **ressaut de 90 px** ; avec un ressaut de 60 px le chemin sûr ne coûtait rien, auto = autoShort). Pilote auto
39,2 s, 37,6 s par les raccourcis, rivaux 0 chute. 40 essais : attentif **100 % / 0,10** ; pressé **83 % / 2,45**
(N°19 : 88 % / 2,60 ; N°17 : 85 % / 3,02 : règle des classiques respectée) ; points chauds pressés x≈9800 (montée de
60 px après les Plongeons), 5500, 900. Raccourci : sauts réussis 45/49 attentif, 29/44 pressé ; médianes attentives
avec 38,3 s / sans 39,8 s. Médailles **38,8 / 42 / 45,2 s** (attentif 45 / 90 / 98 % ; pressé 5 / 23 / 40 % — bronze
pressé au-dessus de 30–35 % : plancher argent + 0,5 s / milieu or–bronze, ⚠ de l'outil). N°1–20 inchangés (seuls
un bloc `LEVELS.push` et une palette ajoutés). **Prochain niveau (N°22) : à mécaniques.**

**N°22 (15/11, à mécaniques, branche `niveau-pret-22`, publication lundi 16/11)** :
**Les Sources des Bouquetins Ébouillantés**, étiquette « **Bien engagé** » (échelle §8 ; pressé
**98 %** / 1,50, à la lisière facile de N°12 / N°20 à 93–95 %, ±5 — légèrement plus facile que
le N°20 en taux pressé, malgré un sentier plus long), 1520 m, nouvelle palette `thermes`,
mécanique v10 : les **geysers** (§3j). Passage clé : le **Chœur des Bouquetins** (trois jets
enchaînés, phases décalées). Raccourci « **Voie des Souffleurs** » (modèle distinct des
Plongeons descendants du N°21) : un saut d'approche puis trois lancers sur des évents perchés
(`kind: "geyser"`, push 480) au-dessus d'une combe (étagères 230 px / fossés 270 px injumpables,
rocher au 1er fossé). Pilote auto 48,7 s, 47,2 s par les raccourcis, rivaux 0 chute. 40 essais :
attentif **100 % / 0,13** (moy. 51,2 s) ; pressé **98 % / 1,50** (moy. 61,0 s) ; raccourci tenté
20/40 (sauts 15/25 attentif, 9/22 pressé). Médailles **48,6 / 52,5 / 56,4 s** (attentif 10 / 65 /
93 % ; pressé 8 / 38 / 48 %). Or attentif 10 % sous la fenêtre 30–50 % et bronze pressé 48 %
au-dessus de 30–35 % : planchers d'écart (§6 étape 5b, autoShort × 1,03 = 48,62 s arrondi à 48,6
pour rester strictement sous auto 48,7 s) — `acceptedMedalWarnings`. check-levels : 0 erreur,
14 avertissements connus (N°10, 12–15), aucun nouveau non justifié. N°1–21 inchangés (palette
et physique gardées par des clés facultatives / `geysers.length` ; captures de régression
N°1, 19, 21). **Prochain niveau (N°23) : classique**, avec un raccourci risqué (modèle distinct
des Plongeons du N°21 et de la Voie des Souffleurs).

**Revue Boss Bot 16/11 (N°22, branche `revue-22-boss`, à publier après accord d'Othool)** :
1. **Or accessible** : l'or exige la Voie des Souffleurs ; avant, 2 sauts d'approche sur 5 ratés
   chez l'attentif (saut 80 px / +80 vers une dalle courte : le pilote vise tôt dans la fenêtre et
   retombe juste avant le bord) et des glissades hors de l'évent (évent collé au bout de la dalle).
   Bord de combe 12240 → **12100**, 1re dalle **450 px à +20** (fente 10 px) ; évents 100 → **130 px**,
   souffle 0,28 → **0,34** du cycle, poussée 480 → **500** ; 2e évent avancé de 30 px, 3e dalle
   reculée à **13430** (30 px de dalle après l'évent). Lancers attentifs réussis **15/25 → 54/63**
   (86 %), pressés 9/22 → 36/56. Gain auto 2,7 → **2,6 s** (auto **49,8**, autoShort **47,2**).
2. **Chœur plus serré** : décalage de phase 1,32 → **1,10 s** (phases 0,70 / 0,40 → **0,75 / 0,50**).
   Pressé **98 % / 1,48 → 95 % / 1,98** (points chauds x≈8400/8900/9400) ; attentif 100 % / 0,13 →
   **100 % / 0,28**. (0,76 / 0,52 donnait 83 % pressé, 0,73 / 0,46 100 % : réglage très sensible.)
   Effet de bord utile : l'attentif perd moins souvent un cycle complet (4,4 s) au 3e jet.
3. **Sortie de combe** : les 3 marches accolées 90/90/30 px (deux de 20 px de large) sont
   remplacées par une retombée à 600 puis deux marches (90 et 70 px) séparées par des fentes de
   25 px (moins larges que le coureur, 30 px), sol d'arrivée à **13965** ; les 3 avertissements
   « rivaux bloqués » disparaissent (acceptedWarnings retirés).
Médailles recalibrées **49,2 / 53,2 / 57,2 s** (attentif or **33 %** / argent 70 / bronze 88 % ;
pressé 8 / 30 / 38 %). L'or entre dans la fenêtre 30–50 % : entrée « or hors fenêtre » retirée
d'`acceptedMedalWarnings` ; seul reste le bronze pressé (38 %, planchers d'écart §6 étape 5b).
check-levels 0 erreur / 14 avertissements connus ; playtest all OK ; e2e OK. Autres niveaux inchangés.

**Revue Boss Bot 9/11 (N°21, non publiée — branche `revue-09-11`)** :
1. **Point chaud x≈9800** : montée après les Plongeons 60→**35 px** (`y` 370→395) **et** ronce 9900→**10050**.
   Chutes pressées zone 9600–10200 : **22 → 8**. Pressé 83 % → trop haut après adoucissement → récupération
   dans les **Souches** (trous 160→**200 px**, dents de scie 20→**40 px**) : pressé final **80 % / 3,20**,
   attentif **100 % / 0,42**. Hotspot pressé déplacé vers les Souches (x≈3500/3800).
2. **Médailles** : priorité documentée (§6 étape 5b + `medals.mjs` + §6c `acceptedMedalWarnings`) —
   planchers d'écart > fenêtre bronze pressé 30–35 % ; or attentif cible **40 %**, fenêtre **30–50 %**.
   Recalibrage N°21 seul : **39 / 42,5 / 46,3** (auto 39,3 / autoShort 37,8 ; attentif 35 / 73 / 88 % ;
   pressé 0 / 10 / **33 %** — bronze rentré dans 30–35 %, pas besoin d'`acceptedMedalWarnings` sur ce niveau).
   N°1–20 non recalibrés.
3. **Ambiance** : clé facultative `melezeGrove` sur palette `melezes` — futaie dense en espace écran sur
   deux plans avec troncs + menu densifié ; branche de rendu des autres palettes inchangée (N°1–20).

**N°23 (23/11, classique, routine du lundi)** : **Le Belvédère des Brebis Somnambules** (`belvedere-brebis`),
étiquette de caractère « **Mer de nuages** », 1340 m, nouvelle palette `nuages`. Passage clé : l'**Escalier des
Nuages**, six marches de rocher qui **montent** au-dessus du vide (+40 px chacune, 440 → 200), de plus en plus
étroites (130 → 90 px), trous de 195 px (130 px pour la 1re), puis le Belvédère (sommet à 200, fanion 2) ;
panneau « Escalier des nuages / monte sans t'arrêter ». Mise au point (pressé, 40 essais) : trous de 130 px →
0 chute dans l'escalier (98 % / 1,8 au total, on monte trop facilement, même avec des marches de 75 px) ;
160 px → 95 % / 2,0 ; 180 px → 88 % / 2,55 ; **195 px → 85 % / 3,35** (retenu ; 160 px vers le Belvédère seul :
3,08). Les avertissements « écart 195 » / « montée 40 avec écart 195 » sont acceptés (`acceptedWarnings`) :
rivaux 0 chute (Inès 0.86 comprise). Raccourci « **Sauts du Bélier** » (×3) : modèle distinct des Plongeons
descendants (N°21) et des geysers (N°22) — trois rocs qui **montent** de 30 px (380 → 350 → 320 → 290), saut de
roc en roc en montée, **260 px** bord à bord (255 px : sauts attentifs réussis 94 %, trop) ; chemin sûr par le
creux (dalle, ruisseau 70 px, marche, ressaut de 90 px). Pilote auto **39,6 s**, **37,9 s** par les raccourcis,
rivaux 0 chute. 40 essais : attentif **100 % / 0,25** ; pressé **85 % / 3,35** (N°21 : 80 % / 3,20 après revue :
règle des classiques respectée à ±5 points, chutes ≥) ; points chauds pressés x≈3800, 4400, 4100 (l'Escalier).
Raccourci : sauts réussis 46/52 attentif (88 %), 26/41 pressé (63 %) ; médianes attentives avec 38,9 s / sans
40,4 s. Médailles **39,4 / 42,7 / 55,7 s** (attentif 38 / 78 / 100 % ; pressé 3 / 8 / 33 %), sans ⚠.
check-levels : 0 erreur, 14 avertissements connus (N°10, 12–15), aucun nouveau non justifié. N°1–22
inchangés (un bloc `LEVELS.push` et une palette ajoutés). `tools/e2e.mjs` : 1 échec **préexistant** (« N : N°4
démarre », identique sur `aedda4b` sans le N°23). **Prochain niveau (N°24) : à mécaniques.**

**Revue Boss Bot 23/11 (N°23, branche `revue-23-boss`)** : toute la difficulté était concentrée dans
l'Escalier des Nuages (pressé 85 % / 3,35 chutes, points chauds x≈3800 / 4400 / 4100 ; attentif 0,25), d'où un
bronze à **55,7 s = 1,41 × auto** (N°21 : 1,18) et 13 s entre argent et bronze. Retouches :
1. **Escalier** (identité gardée : six marches qui montent de 40 px au-dessus du vide jusqu'au Belvédère) :
   trous **variés** 120 (1re, marche avancée de 3490 à 3480 et élargie à 140 px) / 155 / 165 / 170 / **185 / 185**
   (les deux dernières marches) puis 170 à plat vers le Belvédère (avancé de 5305 à 5260), au lieu de 195 partout ;
   3e marche élargie en **palier de repos** (205 px). Mise au point (pressé, 40 essais) : 130/170/170/170/195/195/195
   → 3,05 ; 155/165/170/195/195/170 → 3,00 ; 185/185 → 2,70 ; 1re marche avancée → **2,52**. Avec 195 px sur les
   deux dernières marches comme proposé, la cible ≈ 2,5 n'était pas atteinte : 185 px retenus.
2. **Petit défi de seconde moitié** : le **Pas des Brebis Endormies** (x≈12000–12725, après le fanion 5) —
   deux rocs de 100 px à plat au-dessus du vide, trous de 175 px (185 px essayés : 2,63 chutes, défi plus dur
   sans gain ; 175 retenus) ; rocher de la dernière ligne droite déplacé de 12500 à 11700.
3. **Résultats** (40 essais) : pilote auto 39,6 s, 37,9 s par les raccourcis (inchangés), rivaux 0 chute ;
   attentif **100 % / 0,15** ; pressé **93 % / 2,52** (dont 1,07 dans l'escalier, 0,78 en seconde moitié ;
   points chauds x≈3500 / 900 / 3700, plus de pic dominant). La réussite pressée monte à 93 % (cible ≈ 85 %
   manquée de 8 points) : les chutes sont réparties sur plus d'essais, moins d'essais dépassent 5 chutes.
   Médailles recalibrées **39,4 / 42,7 / 55,7 → 39,1 / 42,3 / 45,5 s** (bronze **1,15 × auto**, écart argent→bronze
   3,2 s) ; attentif 40 / 85 / 93 % ; pressé 3 / 13 / 33 %, sans ⚠. Avertissements « écart / montée 40 avec
   écart » du nouvel escalier et du Pas des Brebis acceptés (`acceptedWarnings`). N°1–22 inchangés.

**N°24 (30/11, à mécaniques, routine du lundi, finie et publiée le 30/11 après accord d'Othool)** : **La Station
des Hermines Étourdies** (`station-hermines`), « Bien engagé », 1510 m, palette `station`. Mécanique **inédite v11 :
les tapis roulants** (§3k). Tapis vert d'apprentissage (+260, ravin 300 px), trois tapis rouges (−140, ravins
100 px), passage clé des **Tapis Farceurs** (3 farceurs +260 / −140…−150, ravins 290 px au vert seulement),
slalom rouge / vert, **Grand Ravin** du Boulevard vert, puis l'**Envol de l'Hermine** (raccourci risqué : trois
envols de 340–350 px depuis des tapis verts +240 ; chemin sûr dans la combe, tapis rouges −170 et ressauts).
**Revue Boss Bot 30/11** : les tapis verts ne demandaient aucun timing (portée ≈ 469 px pour des ravins de
290–330 px). Ajout du **Grand Ravin** : tapis vert +260 de 350 px (x 11040–11390) puis ravin de **400 px**
(portée ≈ 469 px joueur, ≈ 433 px rival 0,86) — il faut sauter dans les ~70 derniers px ou pendant le coyote
(≈ 0,22 s) ; panneau « Grand ravin : saute au bout ! » ; l'ancien îlot de 260 px est supprimé. Le Grand Ravin
devient le **premier point chaud** (attentif 6 chutes sur 40 essais, pressé 15) ; fanion 4 avancé de 11960 à
10650 (juste avant le tapis, 390 px de sol) pour qu'une chute au ravin ne coûte que ≈ 2,5 s. Rivaux 0 chute.
Résultats (40 essais) : auto **47,4 s**, **42,7 s** par les raccourcis ; attentif **100 % / 0,25** (48,8 s moy.),
pressé **90 % / 2,38** (65,5 s moy. ; points chauds x≈11800 / 6200 / 8100). Médailles **47,3 / 51,1 / 60,1 s**
(or < auto : exige l'Envol de l'Hermine ; attentif 33 / 80 / 98 % ; pressé 3 / 5 / 33 %), sans ⚠. L'or est
plafonné juste sous auto (les essais attentifs du chemin sûr finissent à 47,4–48 s) : seuls les essais par
les raccourcis (≈ 50 % des essais) peuvent le viser, d'où 33 % et non 40 %. check-levels : 0 erreur,
14 avertissements connus, aucun nouveau non justifié. N°1–23 inchangés. **Prochain niveau (N°25) : classique.**

**N°25 (7/12, classique, routine du lundi)** : **Le Chaos des Blaireaux Ronchons** (`chaos-blaireaux`), étiquette
de caractère « **Chaos** », 1413 m, nouvelle palette `chaos`. Passage clé de **forme nouvelle** (demande du 23/11 :
pas de suite de plateformes qui rétrécissent au-dessus de trous réguliers) : le **Chaos des Blocs** (x 3250–6440),
dix blocs de granit à **sol alterné** (350 / 430 / 330 / 440 / 370 / 290 / 440 / 380 / 430 / 340) et à **rythme
irrégulier** (largeurs 130 / 300 / 95 / 105 / 240 / 90 / 170 / 95 / 80, trous 90 / 170 / 70 / 170 / 125 / 100 / 175 /
130 / 170 / 115) ; panneau « Chaos des blocs / change de rythme ! ». Difficulté **répartie** : ronce de sortie du
chaos (x≈6680), ronce au retour (x≈11680), **Dents du Chaos** (trois blocs de 90–95 px, x 12890–13460) puis ronce
avant l'arche. Raccourci « **Planches du Contrebandier** » (×8, modèle distinct des Sauts du Bélier et de l'Envol
de l'Hermine, voir étape 3c) sur trois combes. Mise au point (pressé, 40 essais) : premier jet (blocs 120–420 px,
trous ≤ 160, planches 110 px à 210 px) → pressé 98 % / 1,80, raccourci réussi 98 % attentif ; marches de combe
larges (120 px) → le chemin sûr ne perdait que 0,2 s (marches de **45 px collées** + fond à 570 : 1,6 s) ;
planches 75 px à **260 px** bord à bord → raccourci 85 % attentif / 58 % pressé (cible 80–90 / 50–65) ; blocs
du chaos rétrécis (80–130 px) et trous 170–175 en descente, ronces de seconde moitié → pressé 93 % / 2,23 ; une
ronce à 110 px de la réception des Dents bloquait le pilote (« bloqué x≈12520 ») : reculée de 170 px. Deux
combes donnaient l'or à 28 % (plafond auto − 0,1 trop proche des essais par les planches) → **3e combe**
(une seule planche) : gain auto − autoShort 1,6 → **2,8 s**. Résultats (40 essais) : pilote auto **42,7 s**,
**39,9 s** par les raccourcis, rivaux 0 chute ; attentif **100 % / 0,20** ; pressé **93 % / 2,23** (N°23 : 93 % /
2,52 ; chutes réparties : chaos ≈ 0,7, sortie du chaos ≈ 0,4, retour + Dents ≈ 0,6 par essai ; points chauds
x≈4000 / 6500 / 11600). Raccourci : sauts réussis 117/138 attentif (85 %), 55/95 pressé (58 %) ; médianes
attentives avec 41,8 s / sans 43,6 s. Médailles **42,3 / 45,7 / 49,1 s** (attentif 40 / 85 / 88 % ; pressé 3 / 20 /
33 %), sans ⚠. check-levels : 0 erreur, 14 avertissements connus (N°10, 12–15), aucun nouveau non justifié
(4 trous de 170–175 px en descente du chaos et 9 marches de combe acceptés, `acceptedWarnings`). Outil :
`check-levels.mjs` accepte une passerelle fixe comme appui de raccourci (étape 3c). N°1–24 inchangés (un bloc
`LEVELS.push` et une palette ajoutés). Tests locaux lancés avec `?classement=0` dans l'URL : le 7/12 le
classement Supabase répondait **526** (erreur Cloudflare/SSL côté Supabase, sans en-tête CORS), ce qui ajoutait
une erreur console étrangère au jeu à tous les niveaux ; `?classement=0` désactive le classement (aucun appel
réseau) sans rien changer d'autre. **Prochain niveau (N°26) : à mécaniques.**

**Revue Boss Bot 7/12 : balises éloignées des panneaux** (branche `balises-panneaux`, à publier après accord
d'Othool) : les 14 avertissements « balise trop proche d'un panneau » des N°10 et 12–15 (présents depuis le
28/10) sont supprimés en déplaçant **14 balises**, du plus petit décalage qui dégage la planche (ids de
balises et de niveaux inchangés, géométrie, panneaux et médailles inchangés) :
N°10 panneau @8800 : balise (8770, 330) → (8770, 316), au-dessus de la planche ; (8920, 370) → (8922, 370).
N°12 panneau @2330 : (2280, 370) → (2280, 388), sous la planche ; (2440, 370) → (2452, 370). Panneau @4560 :
(4520, 370) et (4660, 370) → y = 388.
N°13 panneau @3470 : (3440, 100) → (3440, 66), au-dessus ; (3460, 120) et (3540, 120) → y = 138, sous la planche.
N°14 panneau @2230 : (2200, 370) → (2200, 388) ; panneau @7000 : (6900, 370) et (7060, 370) → y = 388.
N°15 panneau @2950 : (2850, 370) et (3000, 370) → y = 388.
Aucun avertissement accepté ajouté. Toutes ces balises restent au-dessus d'un sol (aucun vide).

### Pilote « humain » (`tools/playtest.mjs --human`)

Même cerveau que l'autopilote (simulation exacte de la physique), rendu imprécis :

* **délai de réaction** 150–200 ms (tiré par essai) : les décisions sont prises sur l'état
  extrapolé à +délai et exécutées après ce délai ; si l'anticipation se termine mal (danger pas
  vu), réflexe sur l'état présent ; après une chute, il repart après le délai ;
* **hésitations** (profil attentif, revue du 21/10) : après une réception, dans 20 % des cas, il
  lâche la direction 0,1–0,4 s (seulement si s'arrêter là est sûr) — sans elles, tous les essais
  sans chute finissaient au centième près au temps du pilote auto et l'or ne pouvait pas être
  calibré ; `--hesit 0` les coupe ;
* **raccourcis risqués** (revue du 27/10, niveaux avec `shortcuts` seulement, §6 étape 3c) : dans
  `shortcutP` des essais (**0,6** par défaut, `--shortcut-p`, tiré avec une graine séparée), il saute de
  rocher en rocher en visant la fenêtre des sauts qui retombent sur le rocher d'arrivée (même `aimAt`,
  jitter et appui que les autres sauts) ; **zipDrop** (revue 30/10) : sur une tyrolienne, il lâche dans la
  fenêtre s'il retombe sur la corniche ; sinon il prend le chemin sûr comme le pilote auto ;
* **attente du calme** (profil attentif) : dans une zone de rafale, il ne saute pas au-dessus du
  vide pendant la rafale ni quand les herbes couchées annoncent une rafale qui arriverait avant
  la fin du saut (≈ 0,8 s) ; `--calm 0` coupe ce comportement ;
* **sauts imprécis** : il vise **à 35 % de la fenêtre de sauts sûrs** (`--aim 0.35`, revue du 23/10 ;
  0 = premier instant sûr, 1 = dernier, avant : le milieu), puis
  un **jitter gaussien** σ = 45 ms (borné ±2σ) décale l'appel ; **durée d'appui** aléatoire
  0,28–0,55 s (relâcher tôt = saut plus bas) ;
* **fenêtre de sauts sûrs complète** (revue du 23/10) : elle était plafonnée à 45 images et chaque
  saut simulé sur 85 images seulement ; un saut tardif, encore en l'air à l'horizon, comptait « non
  sûr », si bien que vu de loin (premier ravin du N°12, x≈800, 110 px) la fenêtre se réduisait à son
  tout premier instant (atterrissage de justesse) : le pilote sautait toujours au pire moment, la
  gigue le faisait tomber une fois sur deux. Plafond 70 images (horizon de la marche) et horizon du
  saut = délai + 85 images. Sans plafond, viser le milieu rendait le profil pressé trop propre
  (95–100 % partout) ; 35 % donne des chutes du même ordre que les anciennes mesures sans le biais ;
* **recul si immobile** (revue du 23/10) : immobile au sol depuis 1,5 s, le pilote recule 0,4 s (si
  c'est sûr) pour reprendre de l'élan (blocage du N°11 x≈7550 : le recul de l'IA, 60 images, est
  refusé par une ronce derrière) ; ce correctif n'est que dans le pilote humain, l'autopilote et les
  rivaux sont inchangés (temps `auto` identiques au centième) ;
* **graines déterministes** (essai i → graine 1 + i) : résultats reproductibles ;
* réussite = arche franchie avec **≤ 5 chutes** (essai arrêté au-delà), sur 20 essais.

Profil « attentif » (défaut) et profil « pressé » (`--delay 180-250 --jitter 80 --hold 0.18-0.5`,
depuis le 21/10 avec `--calm 0 --hesit 0`, ce qui redonne exactement les mêmes essais qu'avant),
20 essais par niveau, le 19/10/2026 (revue `revue-1910`) :

| N° | Niveau | Étiquette | Attentif : réussite | chutes moy. | temps moy. | Pressé : réussite | chutes moy. | temps moy. |
|---|---|---|---|---|---|---|---|---|
| 1 | Sous-bois des cèdres | Balade | 100 % | 0,15 | 15,4 s | 95 % | 0,80 | 17,5 s |
| 2 | La crête | Rythme | 100 % | 0,10 | 20,2 s | 100 % | 0,70 | 22,2 s |
| 3 | Col du vent | Hors-piste | 100 % | 0,10 | 22,8 s | 100 % | 0,95 | 28,2 s |
| 4 | La Brèche aux Isards | Haute route | 100 % | 0,25 | 33,3 s | 95 % | 1,95 | 38,2 s |
| 5 | L'Estive des Patous | Technique | 100 % | 0,45 | 36,9 s | 85 % | 2,80 | 49,8 s |
| 6 | Le Couloir des Pierres | Extrême | 95 % | 1,85 | 42,0 s | 70 % | 3,80 | 48,7 s |
| 7 | La Cascade des Desmans | Engagé | 95 % | 1,55 | 41,4 s | 80 % | 3,45 | 48,6 s |
| 8 | Le Gué des Lucioles | Très engagé | 95 % | 1,80 | 39,2 s | 70 % | 3,70 | 44,0 s |
| 9 | La Hêtraie des Palombes | Endurance | 100 % | 0,20 | 34,0 s | 90 % | 1,65 | 39,4 s |
| 10 | Le Plateau des Bérets Envolés | Bien engagé | 100 % | 0,75 | 35,3 s | 75 % | 2,55 | 38,6 s |

**Mesure du 21/10** (revue `revue-2026-10-21`, profil attentif revu, profil pressé inchangé —
ses chiffres des N°1–9 sont identiques à ceux du tableau ci-dessus) :

| N° | Attentif : réussite | chutes moy. | temps moy. | Pressé : réussite | chutes moy. | temps moy. |
|---|---|---|---|---|---|---|
| 1 | 100 % | 0,10 | 14,8 s | 95 % | 0,80 | 16,0 s |
| 2 | 100 % | 0,10 | 18,7 s | 100 % | 0,70 | 20,9 s |
| 3 | 100 % | 0,10 | 22,3 s | 100 % | 0,85 | 26,0 s |
| 4 | 100 % | 0,35 | 32,5 s | 95 % | 1,95 | 37,2 s |
| 5 | 100 % | 0,75 | 38,0 s | 85 % | 2,80 | 48,7 s |
| 6 | 100 % | 1,65 | 39,2 s | 70 % | 3,80 | 47,7 s |
| 7 | 95 % | 1,10 | 35,0 s | 80 % | 3,45 | 47,0 s |
| 8 | 100 % | 1,45 | 37,4 s | 70 % | 3,65 | 42,7 s |
| 9 | 100 % | 0,55 | 35,2 s | 90 % | 1,65 | 38,3 s |
| 10 | 100 % | 0,25 | 41,2 s | 80 % | 2,65 | 42,3 s |
| 11 | 100 % | 0,40 | 37,8 s | 100 % | 2,25 | 46,1 s |

**Mesure du 23/10 (revue `revue-23-10`, pilote corrigé : fenêtre de sauts complète, visée à 35 %,
recul si immobile — §7)**, **40 essais** par niveau et par profil (graines 1–40), niveaux 1–12 :

| N° | Niveau | Étiquette | Attentif : réussite | chutes moy. | temps moy. | Pressé : réussite | chutes moy. | temps moy. |
|---|---|---|---|---|---|---|---|---|
| 1 | Sous-bois des cèdres | Balade | 100 % | 0,00 | 14,2 s | 100 % | 0,88 | 17,5 s |
| 2 | La crête | Rythme | 100 % | 0,07 | 18,6 s | 100 % | 0,97 | 21,6 s |
| 3 | Col du vent | Hors-piste | 100 % | 0,07 | 22,1 s | 100 % | 1,20 | 28,2 s |
| 4 | La Brèche aux Isards | Haute route | 100 % | 0,00 | 31,1 s | 95 % | 2,08 | 39,3 s |
| 5 | L'Estive des Patous | Technique | 100 % | 0,28 | 34,7 s | 85 % | 3,20 | 50,3 s |
| 6 | Le Couloir des Pierres | Extrême | 100 % | 0,38 | 32,4 s | 88 % | 2,48 | 40,2 s |
| 7 | La Cascade des Desmans | Engagé | 100 % | 0,45 | 34,9 s | 90 % | 3,00 | 44,4 s |
| 8 | Le Gué des Lucioles | Très engagé | 100 % | 0,63 | 34,9 s | 85 % | 2,77 | 42,5 s |
| 9 | La Hêtraie des Palombes | Endurance | 100 % | 0,03 | 32,2 s | 95 % | 2,02 | 42,0 s |
| 10 | Le Plateau des Bérets Envolés | Bien engagé | 100 % | 0,03 | 38,8 s | 95 % | 1,98 | 39,8 s |
| 11 | Le Névé des Marmottes Frileuses | Haute montagne | 100 % | 0,23 | 34,7 s | 85 % | 3,20 | 51,7 s |
| 12 | La Tourbière des Crapauds Ronfleurs | Bien engagé | 100 % | 0,20 | 32,7 s | 95 % | 2,45 | 44,5 s |
| 13 | Les Coteaux des Vendangeurs Assoiffés | Grand raid | 100 % | 0,45 | 37,1 s | 88 % | 2,90 | 49,0 s |
| 14 | Les Gorges des Vautours Fainéants | Technique | 100 % | 0,33 | 36,4 s | 95 % | 2,17 | 47,7 s |
| 15 | Le Lac des Truites Bavardes | Tour des lacs | 100 % | 0,07 *(27/10 ; avant 0,20)* | 34,0 s | 95 % *(avant 83 %)* | 2,40 *(avant 2,88)* | 46,7 s |
| 16 | La Forêt des Amanites Farceuses | Technique | 100 % | 0,15 | 38,2 s | 90 % | 1,68 | 49,6 s |
| 17 | La Crête des Chamois Noctambules | Crête de nuit | 100 % | 0,30 | 38,6 s | 85 % | 3,02 | 54,5 s |
| 18 | Le Glacier des Choucas Voltigeurs | Technique | 100 % | 0,07 | 38,2 s | 83 % | 2,70 | 48,3 s |
| 19 | Le Canyon des Mouflons Rigolards | Canyon | 100 % | 0,13 | 39,2 s | 88 % | 2,60 | 51,8 s |
| 20 | La Coulée des Salamandres Pressées | Bien engagé | 100 % | 0,03 | 48,9 s | 93 % | 2,70 | 66,3 s |
| 22 | Les Sources des Bouquetins Ébouillantés | Bien engagé | 100 % | 0,13 | 51,2 s | 98 % | 1,50 | 61,0 s |
| 24 | La Station des Hermines Étourdies | Bien engagé | 100 % | 0,25 | 48,8 s | 90 % | 2,38 | 65,5 s |

Ces chiffres **remplacent** ceux des tableaux ci-dessus (19/10, 21/10), mesurés avec l'ancien pilote
(fenêtre tronquée, visée au milieu) : l'attentif est presque parfait partout (0,0–0,6 chute) et le
pressé se resserre (85–100 % contre 70–100 %). L'ordre des niveaux est moins net qu'avant (les N°5 et
11 à 85 % sont les plus durs avec le 8), **ne pas comparer ces taux à ceux des revues précédentes** :
seule la comparaison entre niveaux d'une même mesure a un sens. `aimAt` plus bas (`--aim 0.25`) durcit
tous les niveaux (surtout les faciles), plus haut (`--aim 0.5`) donne 95–100 % partout.

N°10 avant → après la revue du 21/10 (variante avec le Ravin du Béret, même id, même étiquette) :
attentif 100 % / 0,75 / 34,0 s → 100 % / 0,25 / 41,2 s (il attend désormais le calme : moins de
chutes, plus de temps) ; pressé 75 % / 2,55 → 80 % / 2,65 sur 20 essais, et 75 % / 2,90 → 75 % / 2,92
sur 40 essais, toujours entre le N°7 (80 %) et le N°8 (75 % sur 40 essais, 70 % sur 20). Le ravin
lui-même fait tomber rarement (pilote auto et rivaux l'attendent) : 1 chute sur 40 essais pressés.

Lecture : pente régulière de 1 à 4, marche nette à 5 (mécaniques). Depuis la revue du 19/10,
5 est le plus facile des niveaux à mécaniques dans les deux profils (ascenseur élargi et ralenti,
quai allongé, filet sous l'ascenseur, bacs élargis, et correction moteur de la passerelle qui
monte), et 8 est plus dur que 7 dans les deux profils. 6 (« Extrême ») reste un peu plus dur que
7 (« Engagé ») : c'est cohérent avec les étiquettes. Aucun niveau n'est déraisonnable (≥ 70 %
en profil pressé). Le modèle reste plus régulier qu'un vrai débutant : ces chiffres comparent
les niveaux entre eux, ce ne sont pas des taux réels. Points chauds connus en profil pressé :
N°8 x≈2600 (appui trop court au-dessus de la ronce avant le radeau) et x≈3400 (sortie du radeau).

N°9 (mesuré le 20/10, mêmes réglages) : classique, donc légitimement plus facile que 5–8 (étiquette
« Endurance », pas « plus dur » que « Très engagé »). Sur 20 essais il est au niveau du 4 ; sur
**40 essais** (pour lisser le bruit), il est un cran au-dessus du 4 dans les deux profils :
attentif 100 % / 0,35 contre 100 % / 0,30, pressé 88 % / 2,00 contre 98 % / 1,93. Points chauds
en profil pressé : x≈4000 (ronce sur la planche haute de la palombière), x≈7600–7800 (réception
de la descente du belvédère puis ronce) et x≈10000 (ronce du sprint final).

N°10 (mesuré le 21/10, mêmes réglages) : étiquette « Bien engagé », voulue entre « Engagé » (7)
et « Très engagé » (8). En profil pressé, la réussite (75 %) est entre celles du 7 (80 %) et du 8
(70 %) ; confirmée sur **40 essais** : pressé 75 % / 2,90, attentif 100 % / 0,90. Les chutes
moyennes sont plus basses que 7 et 8 (le vent ne tue pas, il fait perdre du temps : temps moyen
attentif 35–36 s pour un pilote auto à 28,1 s). Points chauds en profil pressé : x≈2900 (premier
ravin sous la rafale, la découverte), x≈2100 (descente vers le bord du plateau) et x≈3600
(ronce de la terrasse de bruyère). Premier jet de géométrie : une ronce juste après la réception
des terrasses du cayolar (x≈7200) piégeait l'IA sous la rafale (§3d « piège connu ») : remplacée
par un rocher.

N°11 (mesuré le 22/10, mêmes réglages) : classique, étiquette « Haute montagne » (sous les
niveaux à mécaniques 5–8 et 10). Sur **40 essais** : attentif 100 % / 0,42 (N°9 : 100 % / 0,35),
pressé 98 % / 2,13 (N°9 : 88 % / 2,00) : plus de chutes que le 9 (ravins plus longs, séracs étroits)
mais aucune ronce sur passerelle, donc presque aucun abandon. Points chauds en profil pressé :
x≈10700 (dernier ravin de 155 px avant le sprint), x≈3300 (entrée des Dents de la Marmotte, montée
de 60 px après 130 px de crevasse) et x≈9700 (ronce après la descente). Premiers jets (séracs de
180 puis 160 px, crevasses de 120/140) : pressé 98–100 % / 1,65–1,98, jugé trop proche du 9.

**Revue du 22/10 (N°11 durci)** : à 98 % en profil pressé contre 88 % pour le N°9 (contrôlé : 35/40),
le N°11 n'était pas « un cran au-dessus ». Son seul raté pressé était d'ailleurs un blocage du
pilote (graine 21, arrêté au bord à x≈7540 avant la montée de 60 px, artefact du pilote, pas une
difficulté du niveau), aucun essai ne dépassait 5 chutes. Ronce de **60 px sur la lèvre du 6e
sérac** (`_(4810, 60, 440)`, dent basse après la descente de 80 px, avertissement accepté §6b) :
un saut lâché trop tôt retombe dedans. Sur 40 essais : attentif 100 % / 0,42 → **100 % / 0,63**,
pressé 98 % / 2,13 → **93 % / 2,40** (3 essais à 6 chutes, aucun blocage), N°9 inchangé
(100 % / 0,47 et 88 % / 2,00). Variantes écartées (40 essais pressés) : dernier ravin élargi à 160 ou
165 px (98 %, chutes inchangées : on y meurt juste après le fanion 4, donc sans accumuler), ronce
de 40–70 px sur la réception du dernier ravin (95–98 %), ronce de 30–45 px sur le sérac (93–95 %
dont 1–2 blocages du pilote), ronce de 40 px sur le dernier sérac (attentif 50 % : injouable).
Points chauds pressés après : x≈10700:14, x≈3300:13, x≈4900:9 (la nouvelle ronce).

N°13 (mesuré le 24/10, ligne ajoutée au tableau du 23/10, mêmes réglages, 40 essais) : classique,
étiquette « Grand raid » (sous les niveaux à mécaniques). Attentif 100 % / 0,30, pressé 85 % / 3,00
(N°11 : 85 % / 3,20 ; N°12 : 95 % / 2,45). Premiers jets : terrasses de 150 px puis 130 px sans ronce,
pressé 100 % / 1,8 (la descente seule ne fait pas tomber) ; une ronce de 45 px sur la 3e terrasse :
95 % / 2,13 ; ronces sur les 3e, 5e et 6e terrasses (45/55/45 px, avertissements acceptés §6b) :
85 % / 3,00. Points chauds pressés : x≈4600:24, x≈5200:14, x≈5500:12 (les trois ronces de la
Dégringolade), puis x≈900 (premier ravin). Autopilote 32,9 s, rivaux 0 chute.

**Revue du 24/10 (N°13, point chaud x≈4600).** Vérifié d'abord que ce n'est pas un biais du pilote :
avec la même graine, gigue à 0 → toujours 88 % et le point chaud reste (x≈4600:53) ; appui toujours
long (`--hold 0.5-0.55`) → 100 % / 0,45, point chaud disparu. Les chutes viennent donc des **sauts
lâchés trop tôt** du profil pressé (appui 0,18–0,5 s), exactement ce que la Dégringolade punit, et non
de la fenêtre de saut ; concentrées sur la 3e terrasse parce que c'est la première ronce de lèvre. Une
ronce plus étroite change peu (45 → 35 → 30 px : 4600:24 → 20 → 18). Retenu : **panneau** « Dégringolade :
| saute à fond » sur le chai (x 3470, avant la descente), **3e terrasse avancée** (`p(4580, 150, 305)`,
ravin de 150 px au lieu de 160, ronce `_(4580, 45, 305)`), **ronce de la 6e terrasse 45 → 55 px**
(répartit les chutes vers la fin de la descente). Sur 40 essais : attentif 100 % / 0,30 → **100 % / 0,45**,
pressé 85 % / 3,00 → **88 % / 2,90** ; points chauds pressés x≈4600:24, 5200:14, 5500:12 → **x≈5500:16,
4600:15, 5200:14**. Autopilote 32,9 s inchangé, rivaux 0 chute. Variantes : 3e terrasse `p(4590,140)` :
4600:20 ; `p(4580,150)` seule : 93 % / 2,67 ; + ronce de la 6e à 60 px : 3,17 chutes (trop).

**Règle d'attribution des étiquettes (revue du 24/10).** Les étiquettes suivent deux vocabulaires :
*(Revue 31/10 : `tools/check-levels.mjs` erreur si un niveau **à mécaniques** a une étiquette hors de
l'échelle d'engagement ; les classiques gardent leur étiquette de caractère — pas de contrôle.)*
* **niveaux classiques** (alternance, §6 étape 3b : N°1–4, 9, 11, 13) : l'étiquette dit le **caractère**
  du sentier (Balade, Rythme, Hors-piste, Haute route, Endurance, Haute montagne, Grand raid) —
  terrain, longueur, endurance — pas un rang ; chaque classique doit mesurer **au moins** comme le
  classique précédent (≥ en chutes pressées, ≤ en réussite à ±5 points près) ;
* **niveaux à mécaniques** (N°5–8, 10, 12) : échelle d'**engagement** (Technique, Engagé, Bien engagé,
  Très engagé, Extrême), qui doit rester cohérente avec la réussite pressée à ±5 points (bruit de
  40 essais : ±1–2 essais). Mesure du 23–24/10 : 5 « Technique » 85 %, 6 « Extrême » 88 %, 7 « Engagé »
  90 %, 8 « Très engagé » 85 %, 10 et 12 « Bien engagé » 95 % : tous dans la même bande de 10 points,
  aucune inversion au-delà du bruit.
Le rang de difficulté se lit dans les tableaux mesurés (§8), pas dans l'étiquette. N°13 « Grand raid » :
le plus long sentier (1165 m), classique, mesuré au niveau du N°11 « Haute montagne » (88 % / 2,90 contre
85 % / 3,20) : le caractère (endurance, longue descente) justifie l'étiquette, la difficulté suit la
règle des classiques (≥ N°11 à ±5 points). **Étiquette conservée.**

N°12 (mesuré le 23/10) : mécanique v5 (mottes plongeantes), étiquette « Bien engagé » comme le 10.
**Avant la revue du 23/10** (ancien pilote), sur 40 essais : attentif 100 % / 0,72, pressé 85 % / 2,42
(N°10 : 75 % / 2,92 ; N°11 : 93 % / 2,40) ; x≈800 (premier ravin, 110 px) ressortait comme point chaud.
**Cause trouvée : un biais du pilote, pas du niveau** (fenêtre de sauts plafonnée à 45 images + saut
simulé sur 85 images : la fenêtre du premier ravin se réduisait à une seule image, au pire moment ;
§7). **Après correction** (pilote 23/10), sur 40 essais : attentif 100 % / 0,20, pressé **95 % / 2,45** ;
sur 40 autres essais (graines 41–80) 85 % / 2,60, soit **90 % / 2,53 sur 80** (N°10 : 95 % / 1,98 et
93 % / 2,38, soit 94 % sur 80). Le x≈800 a disparu des points chauds ; restent x≈4900–5000 (deuxième
gouille, deux mottes : le passage voulu), x≈8500 (Ronde des Crapauds) et x≈1500 (ronce du ressaut).
**Durcissement : écarté.** La consigne visait ≈ 75–80 % pressé en partant d'un N°12 « à 85 % contre 75 %
pour le N°10 » ; avec le pilote corrigé, N°10 et N°12 sont au même niveau en réussite (≈ 90–95 %) et le
N°12 a plus de chutes (2,5 contre 2,2 sur 80 essais), c'est-à-dire exactement l'étiquette commune
« Bien engagé ». Viser 75–80 % en faisant du N°12 le niveau le plus dur de la série (le N°11 est à 85 %,
les N°5 et 8 à 85 %) casserait la courbe ; aucune géométrie ni aucun id modifiés. Premier jet : première
motte à `on` 0,6 → 8 chutes attentives sur la découverte (x≈2700) : passée à 0,7. Autopilote 30,9 s,
rivaux 0 chute ; N°1–11 inchangés (temps `auto` identiques).

**Recalibrage des médailles du 23/10 (règle argent ≥ or × 1,08).** Niveaux concernés parmi les N°1–11 :
N°1 (14,1 / 14,6 → écart 3,5 %), 2 (18,25 / 18,8 → 3,0 %), 3 (21,7 / 22,2 → 2,3 %), 4 (31,1 / 32,6 → 4,8 %)
et 9 (32,0 / 32,9 → 2,8 %) ; les N°5–8, 10 et 11 respectent déjà la règle (+10 à +18 %) et ne sont pas
modifiés. N°12 : 31,2 / 32,3 → 3,5 %. Les six ont été recalibrés par `medals.mjs --calibrate --trials 40 --write`
(`calibrate()` impose argent ≥ or × 1,08, bronze relevé pour garder l'argent sous le milieu or–bronze) :

| N° | Avant (or / argent / bronze) | Après (or / argent / bronze) | Argent / or | Attentif après (40 essais) | Pressé après (40 essais) |
|---|---|---|---|---|---|
| 1 | 14,1 / 14,6 / 15,1 s | 14,0 / 15,2 / 16,4 s | +8,6 % | 25 / 100 / 100 % | 35 / 45 / 48 % |
| 2 | 18,25 / 18,8 / 19,3 s | 18,2 / 19,7 / 21,2 s | +8,2 % | 8 / 93 / 98 % | 13 / 40 / 60 % |
| 3 | 21,7 / 22,2 / 22,7 s | 21,6 / 23,4 / 25,2 s | +8,3 % | 23 / 90 / 93 % | 10 / 25 / 30 % |
| 4 | 31,1 / 32,6 / 34,2 s | 30,9 / 33,4 / 35,9 s | +8,1 % | 25 / 100 / 100 % | 13 / 23 / 35 % |
| 9 | 32,0 / 32,9 / 37,8 s | 31,7 / 34,3 / 36,9 s | +8,2 % | 18 / 98 / 98 % | 5 / 15 / 25 % |
| 12 | 31,2 / 32,3 / 44,5 s | 31,0 / 33,5 / 36,1 s | +8,1 % | 23 / 80 / 90 % | 5 / 15 / 25 % |

Avant, N°12 : attentif 15 % / 50 % / 85 %, pressé 5 % / 30 % / 48 %. Lecture : sur les N°1–4 et 9 les temps
attentifs sont très groupés (≤ 8 % de l'or) : la règle donne un argent et un bronze que presque tous
les essais attentifs atteignent (90–100 %), seul l'or discrimine ; c'est le prix de l'écart minimal
sur des sentiers courts ou sans mécanique. N°2 : or à 8 % (< fenêtre 10–25 %, ⚠ de l'outil : temps
trop groupés, 18,2 s → 8 %, 18,3 s → 28 %), conservé. Aucun `acceptedWarnings` ajouté : pas de niveau
laissé hors règle. Parts des niveaux non recalibrés avec le pilote corrigé (20 essais, temps
inchangés) : attentif or 25–60 % (N°5 35, 6 60, 7 55, 8 35, 10 50, 11 25) : plus généreux que la cible
10–25 % ; à recalibrer en lot après validation (cela change les temps affichés aux joueurs).

Revue du 20/10 (géométrie N°3 et N°8, §6b), mêmes réglages, avant → après :
N°3 attentif 100 % / 0,10 → 100 % / 0,05, pressé 100 % / 0,95 → 100 % / 0,85 ;
N°8 attentif 95 % / 1,80 → 95 % / 1,75, pressé 70 % / 3,70 → 70 % / 3,65. Courbe inchangée
(N°3 toujours sous le N°4, N°8 toujours le plus dur en profil pressé avec le N°6).

Avant la revue (18/10, mêmes réglages) : N°5 100 % / 0,65 — 70 % / 3,55 ; N°8 100 % / 0,60 —
70 % / 3,15 (N°5 était le plus dur en profil pressé, N°8 plus facile que 7).
