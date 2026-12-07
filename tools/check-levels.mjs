// Vérification statique des niveaux : node tools/check-levels.mjs
// Code de sortie 1 s'il y a des ERREURS (les AVERTISSEMENTS n'empêchent pas la publication).
import { LEVELS, THEMES } from "../levels.js";

const BUILTIN_THEMES = ["forest", "ridge", "col"];
const THEME_KEYS = ["skyTop", "skyMid", "skyBot", "ridge", "ridge2", "pine", "pine2", "dirt", "dirtDark",
  "grass", "grassDark", "wood", "woodDark", "rock", "rockDark", "thorn", "leaf", "berry", "fog"];
const LIMITS = {
  maxGap: 200,        // erreur au-delà (saut joueur ≈ 252 px à plat, rivaux plus courts)
  softGap: 165,       // avertissement au-delà (le rival le plus lent rate)
  maxUp: 110,         // erreur au-delà (apex du saut ≈ 137 px)
  softUpGap: 130,     // pour une montée > 20 px, avertir si l'écart dépasse
  afterCheckpoint: 360, // aucun danger dans les 360 px après un fanion (rivaux bloqués 0,85 s après réapparition)
  afterHazard: 235,   // sol restant après une ronce
  afterBlock: 260,    // sol restant après un rocher / tronc
  maxWidth: 30000,    // canvas hors-écran = width × 780 px
};
// Portée horizontale d'un saut complet (pieds revenus à la hauteur d'arrivée, `up` px plus haut),
// même intégration que le moteur (pas 1/60 s, LEVELS.md §5), course à 352 px/s × `slow` dès l'appel
// (rafale qui souffle pendant tout le saut ; slow = 1 : calme).
function jumpReach(slow = 1, up = 0, v0 = 352) {
  let vx = v0, vy = -770, x = 0, yy = 0; const dt = 1 / 60;
  for (let f = 0; f < 300; f++) {
    const dv = 352 * slow - vx; vx += Math.sign(dv) * Math.min(Math.abs(dv), 2100 * dt);
    let gr = vy < 0 ? 2100 : 4700; if (Math.abs(vy) < 110) gr = 1200; vy = Math.min(1080, vy + gr * dt);
    x += vx * dt; yy += vy * dt; if (vy > 0 && yy >= -up) return x;
  }
  return x;
}
// v6 (LEVELS.md §3f) : portée d'un saut complet DANS une ascendance active pendant tout le vol
// (gravité × lift dès l'apex, chute plafonnée à `fall`), course à 352 × speed. Renvoie [portée, images].
function thermReach(speed, lift, fall, up = 0) {
  let vx = 352 * speed, vy = -770, x = 0, yy = 0; const dt = 1 / 60;
  for (let f = 0; f < 300; f++) {
    let gr = vy < 0 ? 2100 : 4700; if (Math.abs(vy) < 110) gr = 1200;
    const th = vy > -110; vy = Math.min(th ? fall : 1080, vy + gr * (th ? lift : 1) * dt);
    x += vx * dt; yy += vy * dt; if (vy > 0 && yy >= -up) return [x, f + 1];
  }
  return [x, 300];
}
// v7 (LEVELS.md §3g) : rebond sur une amanite (vy = −bounce depuis le chapeau), course à 352 × speed.
// Renvoie [portée horizontale quand les pieds redescendent à `up` px au-dessus du chapeau, images, apex].
function bounceReach(speed, bounce, up = 0) {
  let vx = 352 * speed, vy = -bounce, x = 0, yy = 0, top = 0; const dt = 1 / 60;
  for (let f = 0; f < 300; f++) {
    let gr = vy < 0 ? 2100 : 4700; if (Math.abs(vy) < 110) gr = 1200; vy = Math.min(1080, vy + gr * dt);
    x += vx * dt; yy += vy * dt; top = Math.min(top, yy); if (vy > 0 && yy >= -up) return [x, f + 1, -top];
  }
  return [x, 300, -top];
}
// v10 (LEVELS.md §3j) : lancer d'un geyser (vy = −boost, vx = push maintenu, pas de frein aérien).
function geyserReach(push, boost, up = 0) {
  let vx = push, vy = -boost, x = 0, yy = 0, top = 0; const dt = 1 / 60;
  for (let f = 0; f < 300; f++) {
    let gr = vy < 0 ? 2100 : 4700; if (Math.abs(vy) < 110) gr = 1200; vy = Math.min(1080, vy + gr * dt);
    x += vx * dt; yy += vy * dt; top = Math.min(top, yy); if (vy > 0 && yy >= -up) return [x, f + 1, -top];
  }
  return [x, 300, -top];
}
// v11 (LEVELS.md §3k) : saut complet depuis un tapis roulant — la vitesse de la bande (`belt`) est gardée
// jusqu'à la réception : course à 352 × speed + belt pendant tout le vol. Renvoie la portée (pieds).
function beltReach(speed, belt, up = 0) {
  let vx = 352 * speed + belt, vy = -770, x = 0, yy = 0; const dt = 1 / 60;
  for (let f = 0; f < 300; f++) {
    let gr = vy < 0 ? 2100 : 4700; if (Math.abs(vy) < 110) gr = 1200; vy = Math.min(1080, vy + gr * dt);
    x += vx * dt; yy += vy * dt; if (vy > 0 && yy >= -up) return x;
  }
  return x;
}
let errors = 0, warnings = 0;
const err = (l, m) => { errors++; console.log(`ERREUR  [${l}] ${m}`); };
// Avertissements acceptés : champ `acceptedWarnings: [{ match: "début du message", reason: "pourquoi" }]`
// dans le bloc du niveau (voir LEVELS.md §6b). Un avertissement dont le texte commence par `match`
// est listé à part (avec sa raison) et ne compte pas comme avertissement non justifié.
let accepting = [], acceptedList = [];
const warn = (l, m) => {
  const a = accepting.find((x) => m.startsWith(x.match));
  if (a) { a.used = true; acceptedList.push(`accepté [${l}] ${m} — ${a.reason}`); return; }
  warnings++; console.log(`avert.  [${l}] ${m}`);
};
const info = (l, m) => console.log(`info    [${l}] ${m}`);

const ids = new Set();
LEVELS.forEach((L, idx) => {
  const tag = `${idx + 1}:${L.id}`;
  const errorsBefore = errors;
  accepting = [];
  if (L.acceptedWarnings != null) {
    if (!Array.isArray(L.acceptedWarnings)) err(tag, `acceptedWarnings doit être un tableau de { match, reason }`);
    else for (const a of L.acceptedWarnings) {
      if (!a || typeof a.match !== "string" || !a.match.trim()) err(tag, `acceptedWarnings : chaque entrée doit avoir un "match" non vide`);
      else if (typeof a.reason !== "string" || a.reason.trim().length < 10) err(tag, `acceptedWarnings "${a.match}" : raison manquante ou trop courte`);
      else accepting.push({ match: a.match, reason: a.reason.trim(), used: false });
    }
  }
  // Avertissements de calibrage médailles (revue 9/11, LEVELS.md §6c) : forme seule ici ;
  // le match est vérifié par tools/medals.mjs --calibrate (check-levels ne rejoue pas les essais).
  if (L.acceptedMedalWarnings != null) {
    if (!Array.isArray(L.acceptedMedalWarnings)) err(tag, `acceptedMedalWarnings doit être un tableau de { match, reason }`);
    else for (const a of L.acceptedMedalWarnings) {
      if (!a || typeof a.match !== "string" || !a.match.trim()) err(tag, `acceptedMedalWarnings : chaque entrée doit avoir un "match" non vide`);
      else if (typeof a.reason !== "string" || a.reason.trim().length < 10) err(tag, `acceptedMedalWarnings "${a.match}" : raison manquante ou trop courte`);
      else info(tag, `acceptedMedalWarnings "${a.match}" — ${a.reason.trim()}`);
    }
  }
  // Médailles (facultatives) : medals: { auto, gold, silver, bronze } écrit par tools/medals.mjs
  if (L.medals != null) {
    const md = L.medals, okNum = (x) => typeof x === "number" && isFinite(x) && x > 0;
    // Niveau à raccourci risqué (champ shortcuts, revue du 27/10) : `auto` = pilote auto par le chemin SÛR,
    // `autoShort` = pilote auto par les raccourcis ; l'or doit EXIGER le raccourci : autoShort ≤ or < auto.
    const hasSc = Array.isArray(L.shortcuts) && L.shortcuts.length > 0;
    if (![md.auto, md.gold, md.silver, md.bronze].every(okNum)) err(tag, `medals : auto, gold, silver et bronze doivent être des nombres > 0`);
    else if (hasSc && !okNum(md.autoShort)) err(tag, `medals : niveau à raccourci (shortcuts) sans autoShort (tools/medals.mjs --calibrate)`);
    else if (hasSc && !(md.autoShort <= md.gold && md.gold < md.auto && md.gold < md.silver && md.silver < md.bronze)) err(tag, `medals : niveau à raccourci, il faut autoShort ≤ or < auto (l'or exige le raccourci) et or < argent < bronze`);
    else if (hasSc) { if (md.gold < md.autoShort * 1.03 - 1e-9) warn(tag, `medals : or ${md.gold} s à moins de 3 % au-dessus du pilote auto par les raccourcis ${md.autoShort} s`); }
    else if (!(md.auto <= md.gold && md.gold < md.silver && md.silver < md.bronze)) err(tag, `medals : il faut auto ≤ or < argent < bronze`);
    // Or ≥ auto × 1,03 (revue du 24/10) : un or à 0,1–0,2 s du pilote auto n'est atteignable que par un essai
    // parfait (quasi jamais en profil pressé) : recalibrer (tools/medals.mjs --calibrate) ou justifier.
    else if (md.gold < md.auto * 1.03 - 1e-9) warn(tag, `medals : or ${md.gold} s à moins de 3 % au-dessus du pilote auto ${md.auto} s (+${((md.gold / md.auto - 1) * 100).toFixed(1)} %, viser ≥ ${(Math.ceil(md.auto * 1.03 * 10 - 1e-6) / 10).toFixed(1)} s)`);
    // Écart relatif or → argent (revue du 23/10) : argent ≥ or × 1,08. En dessous, l'argent « colle » à l'or
    // (quelques dixièmes = le jitter d'une image) : recalibrer (tools/medals.mjs --calibrate) ou justifier.
    else if (md.silver < md.gold * 1.08 - 1e-9) warn(tag, `medals : argent ${md.silver} s à moins de 8 % au-dessus de l'or ${md.gold} s (+${((md.silver / md.gold - 1) * 100).toFixed(1)} %, viser ≥ ${(Math.ceil(md.gold * 1.08 * 10 - 1e-6) / 10).toFixed(1)} s)`);
  } else info(tag, `pas de médailles (lancer tools/medals.mjs ${L.id} --write)`);
  // Raccourcis risqués (revue du 27/10, LEVELS.md §6) : { name, from, to, y, land, landY } — rocher de départ
  // (sol de dessus y couvrant from–to) et rocher d'arrivée (sol de dessus landY commençant en land).
  if (L.shortcuts != null) {
    if (!Array.isArray(L.shortcuts)) err(tag, `shortcuts doit être un tableau (ou absent)`);
    else for (const q of L.shortcuts) {
      const nm = `raccourci « ${q?.name || "?"} »`;
      // zipDrop (revue 30/10) : validé plus bas avec les tyroliennes (fenêtre sur câble → corniche)
      if (q?.kind === "zipDrop") {
        if (!q || ![q.zipX1, q.from, q.to, q.land, q.landY].every((x) => typeof x === "number" && isFinite(x)) || !(q.from < q.to))
          err(tag, `${nm} (zipDrop) : zipX1, from < to, land, landY numériques requis`);
        continue;
      }
      // v10 : raccourci kind "geyser" — le souffle, pas un saut, franchit un ravin trop large pour un saut.
      if (q?.kind === "geyser") {
        if (!q || ![q.from, q.to, q.y, q.land, q.landY].every((x) => typeof x === "number" && isFinite(x)) || !(q.from < q.to && q.to < q.land))
          { err(tag, `${nm} (geyser) : from < to < land et y, landY numériques requis`); continue; }
        const pad = L.solids.find((sd) => !sd.move && (sd.kind === "ground" || sd.kind === "plank") && sd.y === q.y && sd.x === q.from && sd.x + sd.w === q.to);
        if (!pad) err(tag, `${nm} (geyser) : pas de sol de dessus y=${q.y} de ${q.from} à ${q.to}`);
        const land = L.solids.find((sd) => !sd.move && (sd.kind === "ground" || sd.kind === "plank") && sd.y === q.landY && sd.x === q.land);
        if (!land) err(tag, `${nm} (geyser) : pas de sol de dessus y=${q.landY} commençant en ${q.land}`);
        const gy = (L.geysers || []).find((g) => g.x < q.to && g.x + g.w > q.from && Math.abs(g.y - q.y) < 24);
        if (!gy) { err(tag, `${nm} (geyser) : aucun geyser sur le pad de départ`); continue; }
        const gap = q.land - q.to, up = q.y - q.landY;
        if (gap <= 285) warn(tag, `${nm} (geyser) : écart ${gap} px encore sautable (≤ 285) — le souffle n'est pas indispensable`);
        if (gap > 500) err(tag, `${nm} (geyser) : écart ${gap} px trop long (≤ 500)`);
        const [rP, fP, apex] = geyserReach(gy.push, gy.boost, up);
        const need = gap + 30; // depuis le bord, plus ~30 px de corps en retrait
        if (up > apex - 40) err(tag, `${nm} (geyser) : montée ${up} px, apex du souffle ≈ ${Math.round(apex)} px, marge < 40`);
        if (need > rP - 20) err(tag, `${nm} (geyser) : le souffle n'atteint pas l'arrivée (besoin ${need} px, portée ≈ ${Math.round(rP)} px)`);
        info(tag, `${nm}: SOUFFLE DE GEYSER (écart ${gap} px, montée ${up} ; portée ≈ ${Math.round(rP)} px, ${fP} images) — valider avec tools/playtest.mjs --human`);
        continue;
      }
      if (!q || ![q.from, q.to, q.y, q.land, q.landY].every((x) => typeof x === "number" && isFinite(x)) || !(q.from < q.to && q.to < q.land)) { err(tag, `${nm} : from < to < land et y, landY numériques requis`); continue; }
      // Revue 2/11 : un pad de raccourci peut être un sol `ground` OU une croûte de lave (`plank`+`crumb`)
      // — la Ligne des Braises du N°20 exploite la croûte elle-même comme appui du raccourci.
      // N°25 (7/12) : ou une passerelle FIXE ordinaire (`m`, ni mobile, ni amanite, ni tapis, ni motte) —
      // les Planches du Contrebandier enchaînent bloc → planche → planche → bloc.
      const isScPad = (sd) => !sd.move && (sd.kind === "ground" || (sd.kind === "plank" && (sd.crumb || (!sd.bounce && !sd.sink && sd.belt == null))));
      if (!L.solids.some((sd) => isScPad(sd) && sd.y === q.y && sd.x === q.from && sd.x + sd.w === q.to)) err(tag, `${nm} : pas de sol de dessus y=${q.y} de ${q.from} à ${q.to} (rocher de départ)`);
      if (!L.solids.some((sd) => isScPad(sd) && sd.y === q.landY && sd.x === q.land)) err(tag, `${nm} : pas de sol de dessus y=${q.landY} commençant en ${q.land} (rocher d'arrivée)`);
      // v11 : depuis un tapis vert, la bande allonge le saut (portée joueur − 30 px de marge)
      const scPad = L.solids.find((sd) => isScPad(sd) && sd.y === q.y && sd.x === q.from && sd.x + sd.w === q.to);
      const scMax = scPad && typeof scPad.belt === "number" && scPad.belt > 0 ? Math.floor(beltReach(1, scPad.belt, q.y - q.landY) + 30 - 30) : 285;
      if (q.land - q.to > scMax) err(tag, `${nm} : ${q.land - q.to} px bord à bord, infranchissable (≤ ${scMax})`);
      else if (scMax > 285) info(tag, `${nm} : envol depuis un tapis vert (${scPad.belt} px/s), ${q.land - q.to} px bord à bord (≤ ${scMax})`);
    }
  }
  for (const k of ["id", "name", "blurb", "difficulty", "theme"]) if (typeof L[k] !== "string" || !L[k].trim()) err(tag, `champ texte manquant: ${k}`);
  // Revue 31/10 : niveaux à MÉCANIQUE → échelle d'engagement (LEVELS.md §8). Les classiques gardent
  // une étiquette de caractère (Balade, Canyon, Crête de nuit…) : pas de contrôle ici.
  {
    const ENGAGEMENT_LABELS = ["Technique", "Engagé", "Bien engagé", "Très engagé", "Extrême"];
    const hasMech = !!(L.ziplines?.length || L.jets?.length || L.gusts?.length || L.rockfalls?.length || L.patrols?.length || L.thermals?.length
      || L.geysers?.length
      || L.solids?.some((sd) => sd.move || sd.sink || sd.bounce || sd.crumb || sd.belt != null));
    if (hasMech && !ENGAGEMENT_LABELS.includes(L.difficulty))
      err(tag, `étiquette « ${L.difficulty} » hors de l'échelle d'engagement (Technique, Engagé, Bien engagé, Très engagé, Extrême) — obligatoire pour un niveau à mécaniques (LEVELS.md §8)`);
  }
  for (const k of ["width", "floor", "spawnX", "finishX"]) if (typeof L[k] !== "number" || !isFinite(L[k])) err(tag, `champ numérique manquant: ${k}`);
  if (ids.has(L.id)) err(tag, `id déjà utilisé`); ids.add(L.id);
  if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(L.id || "")) err(tag, `id doit être en minuscules [a-z0-9-], 40 caractères max, sans tiret au début (sinon le classement en ligne refuse les temps)`);
  if (!BUILTIN_THEMES.includes(L.theme)) {
    const t = THEMES[L.theme];
    if (!t) err(tag, `thème inconnu "${L.theme}" (intégrés: ${BUILTIN_THEMES.join(", ")}; ou ajouter dans THEMES)`);
    else for (const k of THEME_KEYS) if (!t[k]) err(tag, `thème ${L.theme}: clé ${k} manquante`);
  }
  if (!Array.isArray(L.rivals) || L.rivals.length !== 3) err(tag, `rivals doit contenir exactement 3 entrées (Léa, Karim, Inès)`);
  else L.rivals.forEach((r, i) => { if (!(r.speed > 0.5 && r.speed <= 1.05)) err(tag, `rivals[${i}].speed hors bornes (0.5–1.05)`); });
  if (L.width > LIMITS.maxWidth) err(tag, `width ${L.width} > ${LIMITS.maxWidth}`);
  for (const k of ["solids", "hazards", "coins", "checkpoints"]) if (!Array.isArray(L[k])) err(tag, `${k} doit être un tableau`);
  for (const k of ["rockfalls", "patrols", "jets", "gusts", "thermals", "ziplines", "geysers"]) if (L[k] != null && !Array.isArray(L[k])) err(tag, `${k} doit être un tableau (ou absent)`);
  if (errors > errorsBefore) return;

  const movers = L.solids.filter(s => s.move);
  const walk = L.solids.filter(s => !s.move && !s.net && !s.ledge && (s.kind === "ground" || s.kind === "plank")).sort((a, b) => a.x - b.x);
  const grounds = L.solids.filter(s => s.kind === "ground");
  // Passerelles mobiles : enveloppe de leur trajet
  const env = (m) => ({ x1: m.move.x0 + Math.min(0, m.move.dx), x2: m.move.x0 + Math.max(0, m.move.dx) + m.w,
    y1: m.move.y0 + Math.min(0, m.move.dy), y2: m.move.y0 + Math.max(0, m.move.dy), m });
  for (const m of movers) {
    const mv = m.move, e = env(m), tagm = `passerelle mobile @${mv.x0}`;
    if (m.kind !== "plank") err(tag, `${tagm}: seules les passerelles (mp) peuvent bouger`);
    if (!(mv.period >= 2.4)) err(tag, `${tagm}: period ${mv.period} < 2.4 s`);
    const vmax = Math.PI * Math.max(Math.abs(mv.dx), Math.abs(mv.dy)) / mv.period;
    if (vmax > 220) err(tag, `${tagm}: trop rapide (${vmax.toFixed(0)} px/s > 220)`);
    else if (vmax > 170) warn(tag, `${tagm}: rapide (${vmax.toFixed(0)} px/s)`);
    if (e.y1 < 120 || e.y2 > 660) err(tag, `${tagm}: trajet vertical hors [120, 660]`);
    if (m.w < 110) warn(tag, `${tagm}: largeur ${m.w} < 110`);
    if (e.x2 > L.width) err(tag, `${tagm}: sort du monde`);
  }
  // Filets (net: true) : sol de rattrapage sous une passerelle mobile, hors du parcours obligatoire.
  // Il doit laisser passer un coureur (56 px) sous la passerelle à son point le plus bas.
  for (const n of L.solids.filter(s => s.net)) {
    if (n.move || n.kind !== "ground") err(tag, `filet @${n.x}: doit être un sol fixe`);
    for (const m of movers.map(env)) if (m.x2 > n.x && m.x1 < n.x + n.w && n.y - (m.y2 + 18) < 60)
      err(tag, `filet @${n.x}: trop près de la passerelle mobile @${m.m.move.x0} (${n.y - m.y2 - 18} px < 60, écrasement)`);
  }
  // Pour un trou franchi grâce à des passerelles mobiles : chaîne a → mobiles → b, au mieux de leur trajet.
  const bridged = (a, b) => {
    const ms = movers.map(env).filter(e => e.x2 > a.x + a.w - 20 && e.x1 < b.x + 20).sort((p, q) => p.x1 - q.x1);
    if (!ms.length) return null;
    const nodes = [{ x1: a.x, x2: a.x + a.w, y1: a.y, y2: a.y }, ...ms, { x1: b.x, x2: b.x + b.w, y1: b.y, y2: b.y }];
    const probs = [];
    for (let i = 1; i < nodes.length; i++) {
      const P = nodes[i - 1], Q = nodes[i];
      const gapBest = Math.max(0, Q.x1 - P.x2); // au plus près
      const upBest = Math.max(0, Math.min(P.y2 - Q.y2, P.y2 - Q.y1) > 0 ? Math.min(...[Q.y1, Q.y2].map(q => P.y2 - q).filter(d => d >= 0).concat([P.y1 - Q.y2])) : 0);
      if (gapBest > LIMITS.maxGap) probs.push(`écart minimal ${gapBest} px vers x=${Q.x1}`);
      if (upBest > LIMITS.maxUp) probs.push(`montée minimale ${upBest} px vers x=${Q.x1}`);
    }
    return probs;
  };
  const end = Math.max(...L.solids.map(s => s.x + s.w));
  if (end > L.width) err(tag, `un élément dépasse width (${end} > ${L.width})`);
  const under = (x, yTop) => grounds.find(g => x >= g.x && x <= g.x + g.w && (yTop == null || g.y === yTop));
  if (!under(L.spawnX, L.floor) || !under(L.spawnX + 120, L.floor)) err(tag, `pas de sol à y=floor sous spawnX`);
  const fin = grounds.find(g => L.finishX >= g.x && L.finishX + 200 <= g.x + g.w);
  if (!fin) err(tag, `il faut un sol continu de finishX à finishX+200`);
  else if (fin.y > L.floor + 28) err(tag, `le sol d'arrivée doit avoir y <= floor+28`);
  if (L.width - L.finishX < 300) warn(tag, `garder ≥300 px entre finishX et width`);
  if (L.finishX < 1000) warn(tag, `niveau très court`);

  // Parcours : pour chaque élément, on le compare à l'élément précédent qui va le plus loin à droite.
  let reach = walk[0];
  for (let i = 1; i < walk.length; i++) {
    const a = reach, b = walk[i];
    const gap = b.x - (a.x + a.w), up = a.y - b.y;
    if (b.x + b.w > a.x + a.w) reach = b;
    if (gap < 0) continue; // chevauchement (passerelle au-dessus d'un sol) : pas un saut obligatoire
    const w = `${a.kind}@${a.x}→${b.kind}@${b.x}`;
    const br = bridged(a, b);
    if (br) { br.forEach(pb => err(tag, `${w} (via passerelles mobiles): ${pb}`)); if (!br.length) console.log(`info    [${tag}] ${w}: franchi par passerelle(s) mobile(s) — à valider avec tools/playtest.mjs`); continue; }
    // Saut d'ascendance (v6, §3f) : ravin trop large pour un saut normal, franchi en planant dans une
    // ascendance thermique qui couvre l'appel et la réception.
    const tmz = (L.thermals || []).find((t) => t.x1 <= a.x + a.w - 40 && t.x2 >= b.x + 40);
    if (tmz && gap > LIMITS.softGap) {
      const sMin = Math.min(...(L.rivals || []).map((r) => r.speed)), edge = a.x + a.w;
      const [rS] = thermReach(sMin, tmz.lift, tmz.fall, up), [rP, fP] = thermReach(1, tmz.lift, tmz.fall, up);
      const rNorm = jumpReach(1, up) + 30 + 0.11 * 352;
      if (up > LIMITS.maxUp) err(tag, `${w}: montée ${up} px > ${LIMITS.maxUp} (l'ascendance ne porte qu'à la descente)`);
      if (gap > rS + 30 - 40) err(tag, `${w}: saut d'ascendance ${gap} px trop long (rival le plus lent ${sMin} : portée ≈ ${Math.round(rS + 30)} px, marge < 40)`);
      if (fP > 78) err(tag, `${w}: vol d'ascendance trop long (${fP} images > 78 : l'IA ne le voit pas finir ; éviter les réceptions plus basses)`);
      if (gap < rNorm) warn(tag, `${w}: saut d'ascendance de ${gap} px franchissable sans elle (portée normale ≈ ${Math.round(rNorm)} px) : mécanique sans effet`);
      if (a.w < 150) warn(tag, `${w}: plateforme d'appel ${a.w} px < 150 pour attendre l'ascendance`);
      const wx1 = edge - 150, hit = (x1, x2) => x2 > wx1 && x1 < edge;
      if (L.hazards.some((hz) => hit(hz.x, hz.x + hz.w)) || L.solids.some((sd) => (sd.kind === "rock" || sd.kind === "log") && hit(sd.x, sd.x + sd.w)) || (L.rockfalls || []).some((fl) => hit(fl.x, fl.x + fl.size)) || (L.patrols || []).some((dg) => hit(dg.x1, dg.x2)))
        warn(tag, `${w}: saut d'ascendance sans aire d'attente sûre (150 px sans danger avant le bord)`);
      info(tag, `${w}: SAUT D'ASCENDANCE (écart ${gap} px, montée ${up} ; portée en planant ≈ ${Math.round(rP + 30)} px joueur / ${Math.round(rS + 30)} px rival ${sMin}, ${fP} images ; sans ascendance ≈ ${Math.round(rNorm)} px) — valider avec tools/playtest.mjs --human`);
      continue;
    }
    // Tyrolienne (v8, §3h) : câble qui part du bord de `a` et se termine au-dessus de `b` (glisse sans gravité).
    const zlz = (L.ziplines || []).find((z) => z.x1 >= a.x + a.w - 60 && z.x1 <= a.x + a.w + 30 && z.x2 > b.x + 40 && z.x2 < b.x + b.w);
    if (zlz) {
      const gx = zlz.x1 + (zlz.grab ?? 8), rise = Math.round(a.y - 118 - (zlz.y1 + ((zlz.y2 - zlz.y1) * (gx - zlz.x1)) / (zlz.x2 - zlz.x1))), drop = b.y - (zlz.y2 + 118);
      if (rise < 85 || rise > 134) err(tag, `${w}: tyrolienne à ${rise} px au-dessus des mains (il faut 85–134 : un saut complet monte de 137, prise à ±3 px du câble)`);
      if (drop < 10 || drop > 80) err(tag, `${w}: lâcher de la tyrolienne à ${drop} px au-dessus du sol d'arrivée (il faut 10–80)`);
      if (b.x + b.w - zlz.x2 < 150) err(tag, `${w}: sol d'arrivée trop court après le bout du câble (${b.x + b.w - zlz.x2} px < 150)`);
      info(tag, `${w}: TYROLIENNE (écart ${gap} px, câble ${zlz.x2 - zlz.x1} px, ${rise} px à monter pour l'attraper, poignée à ${gx - zlz.x1} px, lâcher ${drop} px au-dessus du sol) — valider avec tools/playtest.mjs --human`);
      continue;
    }
    // Rebond d'amanite (v7, §3g) : depuis le chapeau, la relance (vy = −bounce) remplace le saut.
    if (a.bounce) {
      const sMin = Math.min(...(L.rivals || []).map((r) => r.speed));
      const [rS] = bounceReach(sMin, a.bounce, up), [rP, fP, apex] = bounceReach(1, a.bounce, up);
      const mid = a.x + a.w / 2;
      if (up > apex - 40) err(tag, `${w}: rebond trop haut (montée ${up} px, apex du rebond ≈ ${Math.round(apex)} px, marge < 40)`);
      if (b.x > mid + rS + 30 - 30) err(tag, `${w}: rebond trop court pour le rival le plus lent ${sMin} (depuis le milieu du chapeau ≈ ${Math.round(rS)} px, il faut ${b.x - mid} px + 30 de marge)`);
      if (b.x + b.w < mid + rP + 40) warn(tag, `${w}: réception trop courte après le rebond (on la dépasse)`);
      if (fP > 75) warn(tag, `${w}: vol de rebond de ${fP} images (> 75 : l'IA voit mal la fin)`);
      info(tag, `${w}: REBOND D'AMANITE (écart ${gap} px, montée ${up} ; portée depuis le chapeau ≈ ${Math.round(rP)} px joueur / ${Math.round(rS)} px rival ${sMin}, apex ${Math.round(apex)} px, ${fP} images) — valider avec tools/playtest.mjs --human`);
      continue;
    }
    // Saut depuis un tapis roulant (v11, §3k) : la vitesse de la bande est gardée en vol. Tapis vert :
    // ravin plus long qu'un saut normal ; tapis rouge : le ravin doit rester court. Tapis farceur :
    // on ne franchit qu'au vert (on attend le vert sur le tapis ou sur le sol d'avant).
    if (a.belt != null) {
      const fou = typeof a.belt !== "number", bv = fou ? a.belt.fwd : a.belt;
      const sMin = Math.min(...(L.rivals || []).map((r) => r.speed));
      // portée normale sans tapis : sans coyote (rNorm0) et en sautant à la dernière image du coyote (rNorm)
      const rS = beltReach(sMin, bv, up) + 30, rP = beltReach(1, bv, up) + 30, rNorm0 = jumpReach(1, Math.max(-60, up)) + 30, rNorm = rNorm0 + 0.11 * 352;
      if (up > LIMITS.maxUp) err(tag, `${w}: montée ${up} px > ${LIMITS.maxUp}`);
      if (gap > rS - 30) err(tag, `${w}: saut de tapis ${gap} px trop long (tapis ${bv} px/s : portée ≈ ${Math.round(rS)} px pour le rival le plus lent ${sMin}, marge < 30)`);
      if (bv > 0 && gap > LIMITS.softGap) {
        if (gap < rNorm0) warn(tag, `${w}: saut de tapis de ${gap} px franchissable sans lui (portée normale ≈ ${Math.round(rNorm0)} px)`);
        info(tag, `${w}: SAUT DE TAPIS ${fou ? "FARCEUR (au vert) " : ""}(écart ${gap} px, montée ${up} ; portée ≈ ${Math.round(rP)} px joueur / ${Math.round(rS)} px rival ${sMin} ; sans tapis ≈ ${Math.round(rNorm0)} px, ${Math.round(rNorm)} px en sautant à la dernière image du coyote) — valider avec tools/playtest.mjs --human`);
      } else if (bv < 0) info(tag, `${w}: saut depuis un tapis ROUGE (écart ${gap} px, montée ${up} ; portée ≈ ${Math.round(rP)} px joueur / ${Math.round(rS)} px rival ${sMin})`);
      else if (gap > LIMITS.maxGap) err(tag, `${w}: écart ${gap} px > ${LIMITS.maxGap}`);
      continue;
    }
    // Saut de geyser (v10, §3j) : ravin trop large / trop haut pour un saut, franchi par le souffle.
    {
      const gys = L.geysers || [];
      const gyOn = gys.find((g) => g.x < a.x + a.w && g.x + g.w > a.x + a.w - 80 && Math.abs(g.y - a.y) < 24);
      const gyPit = gys.find((g) => g.x >= a.x + a.w - 40 && g.x + g.w <= b.x + 40);
      const gy = gyOn || gyPit;
      if (gy && (gap > LIMITS.softGap || up > LIMITS.maxUp)) {
        const takeX = gyOn ? Math.min(a.x + a.w, gy.x + gy.w) - 30 : gy.x + gy.w / 2;
        const [rP, fP, apex] = geyserReach(gy.push, gy.boost, up);
        const need = b.x - takeX;
        if (up > apex - 40) err(tag, `${w}: souffle trop bas (montée ${up} px, apex ≈ ${Math.round(apex)} px, marge < 40)`);
        else if (need > rP + 30 - 20) err(tag, `${w}: saut de geyser ${gap} px trop long (portée depuis l'évent ≈ ${Math.round(rP)} px, il faut ${Math.round(need)} px)`);
        const rNorm = jumpReach(1, Math.max(0, up)) + 30;
        if (gap < rNorm && up <= LIMITS.maxUp) warn(tag, `${w}: saut de geyser de ${gap} px franchissable sans lui (portée normale ≈ ${Math.round(rNorm)} px)`);
        if (gyOn && a.w < 150) warn(tag, `${w}: plateforme d'attente ${a.w} px < 150 avant le geyser`);
        if (gyPit) {
          const wait = L.solids.some((sd) => !sd.move && sd.kind === "ground" && sd.x + sd.w <= (gy.x + 2) && sd.x + sd.w >= gy.x - 200 && Math.abs(sd.y - a.y) < 8 && sd.w >= 150);
          if (!wait && a.w < 150) warn(tag, `${w}: pas d'aire d'attente sûre (≥ 150 px) avant le geyser du ravin`);
        }
        info(tag, `${w}: SAUT DE GEYSER (écart ${gap} px, montée ${up} ; portée ≈ ${Math.round(rP)} px, apex ${Math.round(apex)} px, ${fP} images) — valider avec tools/playtest.mjs --human`);
        continue;
      }
    }
    if (up > LIMITS.maxUp) err(tag, `${w}: montée ${up} px > ${LIMITS.maxUp}`);
    if (gap > LIMITS.maxGap) err(tag, `${w}: écart ${gap} px > ${LIMITS.maxGap}`);
    else if (gap > LIMITS.softGap) warn(tag, `${w}: écart ${gap} px (rivaux lents en difficulté)`);
    if (up > 20 && gap > LIMITS.softUpGap) warn(tag, `${w}: montée ${up} px avec écart ${gap} px`);
    if (gap === 0 && up > 0) warn(tag, `${w}: marche montante sans trou (${up} px), les rivaux peuvent se bloquer`);
  }
  for (const hz of L.hazards) {
    const g = L.solids.find(s => s.y === hz.y + hz.h && hz.x >= s.x && hz.x + hz.w <= s.x + s.w);
    if (!g) { err(tag, `ronce @${hz.x}: pas posée sur un sol/passerelle de même hauteur`); continue; }
    if (g.x + g.w - hz.x < LIMITS.afterHazard) warn(tag, `ronce @${hz.x}: seulement ${g.x + g.w - hz.x} px avant le bord (≥${LIMITS.afterHazard})`);
    for (const cp of L.checkpoints) if (hz.x > cp.x && hz.x - cp.x < LIMITS.afterCheckpoint) warn(tag, `ronce @${hz.x} trop près du fanion @${cp.x}`);
    if (hz.x - L.spawnX < LIMITS.afterCheckpoint) warn(tag, `ronce @${hz.x} trop près du départ`);
  }
  for (const b of L.solids.filter(s => s.kind === "rock" || s.kind === "log")) {
    const g = grounds.find(s => s.y === b.y + b.h && b.x >= s.x && b.x + b.w <= s.x + s.w);
    if (!g) { err(tag, `${b.kind} @${b.x}: pas posé sur un sol (utiliser h(x, yDuSol) / g(x, yDuSol))`); continue; }
    if (g.x + g.w - b.x < LIMITS.afterBlock) warn(tag, `${b.kind} @${b.x}: seulement ${g.x + g.w - b.x} px avant le bord (≥${LIMITS.afterBlock})`);
  }
  L.checkpoints.forEach((cp, i) => {
    if (cp.id !== `${L.id}-cp${i + 1}`) err(tag, `fanion ${i + 1}: id ${cp.id} (index doit suivre 1,2,3…)`);
    if (i && cp.x <= L.checkpoints[i - 1].x) err(tag, `fanions pas triés par x`);
    const g = under(cp.x + 20, cp.y);
    if (!g) err(tag, `fanion @${cp.x}: pas de sol dont le dessus est y=${cp.y}`);
    else if (g.x + g.w - cp.x < 360) warn(tag, `fanion @${cp.x}: moins de 360 px de sol après (rivaux verrouillés à la réapparition)`);
  });
  // Chutes de pierres
  for (const fl of L.rockfalls || []) {
    const tagf = `chute de pierres @${fl.x}`;
    const g = L.solids.find(s => !s.move && s.y === fl.groundY && fl.x >= s.x && fl.x + fl.size <= s.x + s.w);
    if (!g) err(tag, `${tagf}: pas de sol de dessus y=${fl.groundY} sous la colonne [${fl.x}, ${fl.x + fl.size}]`);
    const tFall = Math.sqrt((2 * (fl.groundY - fl.size - fl.top)) / fl.g);
    if (!(fl.period * (1 - fl.warn) >= tFall + 0.25)) err(tag, `${tagf}: period trop courte (min ${((tFall + 0.25) / (1 - fl.warn)).toFixed(2)} s)`);
    if (fl.period < 1.8) warn(tag, `${tagf}: cadence très rapide (${fl.period} s)`);
    for (const cp of L.checkpoints) if (fl.x + fl.size > cp.x - 10 && fl.x < cp.x + 90) err(tag, `${tagf}: tombe sur la zone de réapparition du fanion @${cp.x}`);
    if (fl.x < L.spawnX + 160) err(tag, `${tagf}: tombe sur le départ`);
  }
  // Patous
  for (const dg of L.patrols || []) {
    const tagp = `patou ${dg.x1}–${dg.x2}`;
    const g = L.solids.find(s => !s.move && s.y === dg.groundY && dg.x1 >= s.x && dg.x2 <= s.x + s.w);
    if (!g) err(tag, `${tagp}: la ronde doit tenir sur UN sol de dessus y=${dg.groundY}`);
    if (dg.x2 - dg.x1 < dg.w + 60) warn(tag, `${tagp}: ronde très courte`);
    const sp = (2 * (dg.x2 - dg.x1 - dg.w)) / dg.period;
    if (sp > 260) err(tag, `${tagp}: trop rapide (${sp.toFixed(0)} px/s)`); else if (sp > 220) warn(tag, `${tagp}: rapide (${sp.toFixed(0)} px/s)`);
    for (const cp of L.checkpoints) if (cp.x + 60 > dg.x1 - 40 && cp.x < dg.x2) err(tag, `${tagp}: passe sur la zone de réapparition du fanion @${cp.x}`);
    if (dg.x1 < L.spawnX + 300) err(tag, `${tagp}: trop près du départ`);
  }
  // Jets de cascade (v3)
  for (const jt of L.jets || []) {
    const tagj = `jet @${jt.x}`, off = jt.period * (1 - jt.on);
    if (!(jt.w >= 30 && jt.w <= 120)) err(tag, `${tagj}: largeur ${jt.w} hors 30–120`);
    if (!(jt.bottom > jt.top)) err(tag, `${tagj}: bottom doit être > top`);
    if (!(jt.period >= 2 && jt.period <= 6)) err(tag, `${tagj}: period ${jt.period} hors 2–6 s`);
    if (!(jt.on >= 0.2 && jt.on <= 0.6)) err(tag, `${tagj}: on ${jt.on} hors 0.2–0.6`);
    if (off < 1.2) err(tag, `${tagj}: pause ${off.toFixed(2)} s < 1,2 s (passage trop serré)`);
    if (!(jt.warn >= 0.4 && jt.warn <= off - 0.3)) err(tag, `${tagj}: warn ${jt.warn} s hors [0,4 ; pause − 0,3]`);
    // un endroit sûr pour attendre juste avant le jet (sol ou passerelle fixe qui finit ≤ 120 px avant)
    const wait = L.solids.some(sd => !sd.move && sd.x + sd.w <= jt.x + 2 && sd.x + sd.w >= jt.x - 120 && sd.y >= jt.top && sd.y <= jt.bottom);
    const under = L.solids.some(sd => !sd.move && sd.x < jt.x + jt.w && sd.x + sd.w > jt.x && sd.y >= jt.top && sd.y <= jt.bottom);
    if (!wait && !under) warn(tag, `${tagj}: aucun sol pour attendre dans les 120 px avant le jet`);
    if (!under) info(tag, `${tagj}: au-dessus d'un ravin (passage chronométré, à valider avec tools/playtest.mjs --human)`);
    for (const cp of L.checkpoints) if (cp.x + 60 > jt.x - 60 && cp.x < jt.x + jt.w + 60) err(tag, `${tagj}: trop près du fanion @${cp.x}`);
    if (jt.x < L.spawnX + 300) err(tag, `${tagj}: trop près du départ`);
  }
  // Rafales de vent de face (v4, LEVELS.md §3d)
  const gs = (L.gusts || []).slice().sort((a, b) => a.x1 - b.x1);
  gs.forEach((gu, gi) => {
    const tagg = `rafale ${gu.x1}–${gu.x2}`, calm = gu.period * (1 - gu.on);
    if (!(gu.x2 - gu.x1 >= 200)) err(tag, `${tagg}: zone trop étroite (< 200 px)`);
    if (!(gu.period >= 2.5 && gu.period <= 7)) err(tag, `${tagg}: period ${gu.period} hors 2,5–7 s`);
    if (!(gu.on >= 0.25 && gu.on <= 0.6)) err(tag, `${tagg}: on ${gu.on} hors 0,25–0,6`);
    if (calm < 1.4) err(tag, `${tagg}: calme ${calm.toFixed(2)} s < 1,4 s (passage trop serré)`);
    else if (calm < 1.8) warn(tag, `${tagg}: calme court (${calm.toFixed(2)} s)`);
    if (!(gu.warn >= 0.6 && gu.warn <= calm - 0.4)) err(tag, `${tagg}: warn ${gu.warn} s hors [0,6 ; calme − 0,4] (la rafale doit être annoncée assez tôt)`);
    if (!(gu.slow >= 0.45 && gu.slow <= 0.7)) err(tag, `${tagg}: slow ${gu.slow} hors 0,45–0,7`);
    if (gu.x1 < L.spawnX + 300) err(tag, `${tagg}: trop près du départ`);
    if (gu.x2 > L.width) err(tag, `${tagg}: sort du monde`);
    if (gi && gu.x1 < gs[gi - 1].x2) err(tag, `${tagg}: chevauche la rafale ${gs[gi - 1].x1}–${gs[gi - 1].x2}`);
    if (!L.solids.some(sd => !sd.move && sd.kind === "ground" && gu.x1 - 14 >= sd.x && gu.x1 - 14 <= sd.x + sd.w)) warn(tag, `${tagg}: pas de sol à x1−14 pour la manche à air (annonce moins lisible)`);
    // une seule mécanique à la fois : pas de passerelle mobile ni de jet dans le vent
    for (const m of movers.map(env)) if (m.x2 > gu.x1 && m.x1 < gu.x2) warn(tag, `${tagg}: passerelle mobile @${m.m.move.x0} dans la zone (combinaison peu lisible)`);
    for (const jt of L.jets || []) if (jt.x + jt.w > gu.x1 && jt.x < gu.x2) warn(tag, `${tagg}: jet @${jt.x} dans la zone (combinaison peu lisible)`);
    // sauts sous la rafale : il faut pouvoir attendre le calme sur la plateforme d'appel
    let reach2 = walk[0];
    for (let i = 1; i < walk.length; i++) {
      const a = reach2, b = walk[i], gap = b.x - (a.x + a.w);
      if (b.x + b.w > a.x + a.w) reach2 = b;
      if (gap <= 0 || b.x < gu.x1 || a.x + a.w > gu.x2) continue;
      if (a.w < 150) warn(tag, `${tagg}: plateforme d'appel ${a.kind}@${a.x} trop courte (${a.w} px < 150) pour attendre le calme`);
      info(tag, `${tagg}: saut ${a.kind}@${a.x}→${b.kind}@${b.x} (écart ${gap}) sous la rafale — passage chronométré, à valider avec tools/playtest.mjs --human`);
      // « Ravin au calme » (revue 21/10) : la rafale fait TOMBER (même appel au ras du bord, avec le
      // temps de coyote) alors qu'on passe au calme. Il faut alors : un panneau (signs) dont le texte
      // parle du calme, dans les 900 px avant le bord ; une aire d'attente ≥ 150 px sans danger
      // juste avant le bord (ni ronce, ni rocher/tronc, ni pierres, ni patou).
      const up2 = a.y - b.y, edge = a.x + a.w;
      const rGust = jumpReach(gu.slow, up2) + 30 + 0.11 * 352 * gu.slow, rCalm = jumpReach(1, up2) + 30;
      if (gap >= rGust) {
        if (gap > rCalm - 40) warn(tag, `${tagg}: ravin au calme ${a.kind}@${a.x}→${b.kind}@${b.x} : écart ${gap} px trop près de la portée au calme (${Math.round(rCalm)} px, marge < 40)`);
        info(tag, `${tagg}: RAVIN AU CALME ${a.kind}@${a.x}→${b.kind}@${b.x} (écart ${gap} px ; portée sous la rafale ≈ ${Math.round(rGust)} px, au calme ≈ ${Math.round(rCalm)} px) : la rafale fait tomber — valider avec tools/playtest.mjs --human`);
        const sg = (L.signs || []).find((sn) => sn.x <= edge && sn.x >= edge - 900 && /calme/i.test(sn.text || ""));
        if (!sg) warn(tag, `${tagg}: ravin au calme @${edge} sans panneau (signs: panneau(x, yDuSol, "Ravin :|saute au calme")) dans les 900 px avant le bord`);
        const wx1 = edge - 150, hit = (x1, x2) => x2 > wx1 && x1 < edge;
        const blocked = L.hazards.some((hz) => hit(hz.x, hz.x + hz.w)) || L.solids.some((sd) => (sd.kind === "rock" || sd.kind === "log") && hit(sd.x, sd.x + sd.w))
          || (L.rockfalls || []).some((fl) => hit(fl.x, fl.x + fl.size)) || (L.patrols || []).some((dg) => hit(dg.x1, dg.x2));
        if (a.w < 150 || blocked) warn(tag, `${tagg}: ravin au calme @${edge} sans aire d'attente sûre (≥ 150 px de sol sans danger avant le bord)`);
      }
    }
  });
  // Ascendances thermiques (v6, LEVELS.md §3f)
  const tms = (L.thermals || []).slice().sort((a, b) => a.x1 - b.x1);
  tms.forEach((tm, ti) => {
    const tagt = `ascendance ${tm.x1}–${tm.x2}`, onT = tm.period * tm.on, off = tm.period - onT;
    if (!(tm.x2 - tm.x1 >= 200)) err(tag, `${tagt}: zone trop étroite (< 200 px)`);
    if (!(tm.period >= 3 && tm.period <= 7)) err(tag, `${tagt}: period ${tm.period} hors 3–7 s`);
    if (!(tm.on >= 0.35 && tm.on <= 0.7)) err(tag, `${tagt}: on ${tm.on} hors 0,35–0,7`);
    if (onT < 1.8) err(tag, `${tagt}: ascendance ${onT.toFixed(2)} s < 1,8 s (un vol dure ≈ 1,2 s)`);
    if (off < 1.2) err(tag, `${tagt}: repos ${off.toFixed(2)} s < 1,2 s (illisible)`);
    if (!(tm.warn >= 0.6 && tm.warn <= off - 0.3)) err(tag, `${tagt}: warn ${tm.warn} s hors [0,6 ; repos − 0,3] (l'ascendance doit être annoncée assez tôt)`);
    if (!(tm.fade >= 0.4 && tm.fade <= onT - 1)) err(tag, `${tagt}: fade ${tm.fade} s hors [0,4 ; ascendance − 1]`);
    if (!(tm.lift >= 0.3 && tm.lift <= 0.6)) err(tag, `${tagt}: lift ${tm.lift} hors 0,3–0,6`);
    if (!(tm.fall >= 250 && tm.fall <= 450)) err(tag, `${tagt}: fall ${tm.fall} hors 250–450 px/s`);
    if (tm.x1 < L.spawnX + 300) err(tag, `${tagt}: trop près du départ`);
    if (tm.x2 > L.width) err(tag, `${tagt}: sort du monde`);
    if (ti && tm.x1 < tms[ti - 1].x2) err(tag, `${tagt}: chevauche l'ascendance ${tms[ti - 1].x1}–${tms[ti - 1].x2}`);
    for (const cp of L.checkpoints) if (cp.x + 60 > tm.x1 && cp.x < tm.x2) warn(tag, `${tagt}: fanion @${cp.x} dans la zone`);
    if (!L.solids.some((sd) => !sd.move && sd.kind === "ground" && tm.x1 - 14 >= sd.x && tm.x1 - 14 <= sd.x + sd.w)) warn(tag, `${tagt}: pas de sol à x1−14 pour la flamme (annonce moins lisible)`);
    if (movers.some((m) => { const e = env(m); return e.x2 > tm.x1 && e.x1 < tm.x2; }) || (L.jets || []).some((jt) => jt.x + jt.w > tm.x1 && jt.x < tm.x2) || (L.gusts || []).some((gu) => gu.x2 > tm.x1 && gu.x1 < tm.x2) || L.solids.some((sd) => sd.sink && sd.x < tm.x2 && sd.x + sd.w > tm.x1))
      warn(tag, `${tagt}: autre mécanique dans la zone (combinaison peu lisible)`);
    if (ti === 0 && !(L.signs || []).some((sn) => sn.x <= tm.x1 && sn.x >= tm.x1 - 1500 && /ascendance/i.test(sn.text || ""))) warn(tag, `${tagt}: première ascendance sans panneau (texte « ascendance ») dans les 1500 px avant`);
  });
  if (tms.length) info(tag, `${tms.length} ascendance(s) thermique(s) : passages chronométrés, à valider avec tools/playtest.mjs --human`);
  // Mottes plongeantes (v5, LEVELS.md §3e) : passerelles qui plongent périodiquement (plus de sol)
  const sinks = L.solids.filter((sd) => sd.sink).sort((a, b) => a.x - b.x);
  sinks.forEach((sd, si) => {
    const sk = sd.sink, tagk = `motte @${sd.x}`, upT = sk.period * sk.on, downT = sk.period - upT;
    if (sd.kind !== "plank" || !sd.oneWay || sd.move) err(tag, `${tagk}: doit être une passerelle fixe (helper motte())`);
    if (sk.y0 !== sd.y) err(tag, `${tagk}: y0 ≠ y (utiliser motte(x, y, w, …))`);
    if (!(sk.period >= 3 && sk.period <= 7)) err(tag, `${tagk}: period ${sk.period} hors 3–7 s`);
    if (!(sk.on >= 0.4 && sk.on <= 0.8)) err(tag, `${tagk}: on ${sk.on} hors 0,4–0,8`);
    if (upT < 1.8) err(tag, `${tagk}: à flot ${upT.toFixed(2)} s < 1,8 s (passage trop serré)`);
    if (downT < 1) err(tag, `${tagk}: plongée ${downT.toFixed(2)} s < 1 s (illisible)`);
    if (!(sk.warn >= 0.6 && sk.warn <= upT - 0.8)) err(tag, `${tagk}: warn ${sk.warn} s hors [0,6 ; à flot − 0,8] (la plongée doit être annoncée assez tôt)`);
    if (sd.w < 140) warn(tag, `${tagk}: largeur ${sd.w} < 140 (on n'a pas le temps de s'y poser et repartir)`);
    if (sd.y < 120 || sd.y > 600) err(tag, `${tagk}: hauteur hors [120, 600]`);
    if (L.hazards.some((hz) => hz.x < sd.x + sd.w && hz.x + hz.w > sd.x && hz.y + hz.h === sd.y)) err(tag, `${tagk}: pas de ronce sur une motte`);
    if (L.solids.some((o) => o !== sd && !o.sink && o.x < sd.x + sd.w && o.x + o.w > sd.x && o.y > sd.y && o.y - sd.y < 200 && (o.kind === "ground" || o.kind === "plank")))
      warn(tag, `${tagk}: un sol/passerelle juste dessous (la plongée ne fait pas tomber : mécanique illisible)`);
    for (const cp of L.checkpoints) if (cp.x + 60 > sd.x - 120 && cp.x < sd.x + sd.w + 60) err(tag, `${tagk}: trop près du fanion @${cp.x}`);
    if (sd.x < L.spawnX + 600) err(tag, `${tagk}: trop près du départ`);
    if (movers.some((m) => { const e = env(m); return e.x2 > sd.x - 300 && e.x1 < sd.x + sd.w + 300; }) || (L.jets || []).some((jt) => jt.x + jt.w > sd.x - 300 && jt.x < sd.x + sd.w + 300) || (L.gusts || []).some((gu) => gu.x2 > sd.x - 300 && gu.x1 < sd.x + sd.w + 300))
      warn(tag, `${tagk}: autre mécanique à moins de 300 px (combinaison peu lisible)`);
    // première motte d'une suite : une plateforme fixe ≥ 150 px juste avant, pour attendre la remontée
    const prev = walk.filter((o) => !o.sink && o.x + o.w <= sd.x + 2).pop();
    if (!si || sinks[si - 1].x + sinks[si - 1].w < (prev ? prev.x : 0)) {
      if (!prev || prev.w < 150 || sd.x - (prev.x + prev.w) > 160) warn(tag, `${tagk}: pas de plateforme fixe ≥ 150 px juste avant pour attendre la remontée`);
      const sg = (L.signs || []).find((sn) => sn.x <= sd.x && sn.x >= sd.x - 1500);
      if (si === 0 && !sg) warn(tag, `${tagk}: première motte sans panneau de sentier dans les 1500 px avant (annonce de la mécanique)`);
    }
  });
  if (sinks.length) info(tag, `${sinks.length} motte(s) plongeante(s) : passages chronométrés, à valider avec tools/playtest.mjs --human`);
  // Amanites rebondissantes (v7, LEVELS.md §3g) : chapeaux qui relancent vers le haut, au-dessus du vide
  const bns = L.solids.filter((sd) => sd.bounce).sort((a, b) => a.x - b.x);
  bns.forEach((bn, bi) => {
    const tagb = `amanite @${bn.x}`;
    if (bn.kind !== "plank" || !bn.oneWay || bn.move || bn.sink) err(tag, `${tagb}: doit être une passerelle fixe (helper amanite())`);
    if (!(bn.bounce >= 850 && bn.bounce <= 1150)) err(tag, `${tagb}: bounce ${bn.bounce} hors 850–1150`);
    if (bn.w < 120) warn(tag, `${tagb}: largeur ${bn.w} < 120 (cible trop petite)`);
    if (bn.y < 300 || bn.y > 600) err(tag, `${tagb}: hauteur hors [300, 600]`);
    if (L.hazards.some((hz) => hz.x < bn.x + bn.w && hz.x + hz.w > bn.x && hz.y + hz.h === bn.y)) err(tag, `${tagb}: pas de ronce sur une amanite`);
    if (L.solids.some((o) => o !== bn && o.x < bn.x + bn.w && o.x + o.w > bn.x && o.y > bn.y && o.y - bn.y < 200 && (o.kind === "ground" || o.kind === "plank")))
      warn(tag, `${tagb}: un sol juste dessous (l'amanite doit être au-dessus du vide : mécanique illisible)`);
    for (const cp of L.checkpoints) if (cp.x + 60 > bn.x - 120 && cp.x < bn.x + bn.w + 60) err(tag, `${tagb}: trop près du fanion @${cp.x}`);
    if (bn.x < L.spawnX + 600) err(tag, `${tagb}: trop près du départ`);
    if (movers.some((m) => { const e = env(m); return e.x2 > bn.x - 300 && e.x1 < bn.x + bn.w + 300; }) || (L.jets || []).some((jt) => jt.x + jt.w > bn.x - 300 && jt.x < bn.x + bn.w + 300) || (L.gusts || []).some((gu) => gu.x2 > bn.x - 300 && gu.x1 < bn.x + bn.w + 300) || (L.thermals || []).some((tm) => tm.x2 > bn.x - 300 && tm.x1 < bn.x + bn.w + 300) || L.solids.some((sd) => sd.sink && sd.x < bn.x + bn.w + 300 && sd.x + sd.w > bn.x - 300))
      warn(tag, `${tagb}: autre mécanique à moins de 300 px (combinaison peu lisible)`);
    if (bi === 0 && !(L.signs || []).some((sn) => sn.x <= bn.x && sn.x >= bn.x - 1500 && /amanite/i.test(sn.text || ""))) warn(tag, `${tagb}: première amanite sans panneau (texte « amanite ») dans les 1500 px avant`);
  });
  if (bns.length) info(tag, `${bns.length} amanite(s) rebondissante(s) : à valider avec tools/playtest.mjs --human`);
  // Croûtes de lave (v9, LEVELS.md §3i) : dalles qui s'effondrent `delay` s après la réception de chaque coureur
  const crs = L.solids.filter((sd) => sd.crumb).sort((a, b) => a.x - b.x);
  const sMinC = Math.min(...(L.rivals || []).map((r) => r.speed));
  crs.forEach((cr, ci) => {
    const tagc = `croûte @${cr.x}`, cm = cr.crumb;
    if (cr.kind !== "plank" || !cr.oneWay || cr.move || cr.sink || cr.bounce) err(tag, `${tagc}: doit être une passerelle fixe (helper croute())`);
    if (!(cm.delay >= 0.4 && cm.delay <= 1.2)) err(tag, `${tagc}: delay ${cm.delay} hors 0,4–1,2 s`);
    if (!(cm.regrow >= 1.5 && cm.regrow <= 6)) err(tag, `${tagc}: regrow ${cm.regrow} hors 1,5–6 s`);
    if (cr.w < 80 || cr.w > 400) err(tag, `${tagc}: largeur ${cr.w} hors 80–400`);
    if (cr.y < 200 || cr.y > 600) err(tag, `${tagc}: hauteur hors [200, 600]`);
    if (L.hazards.some((hz) => hz.x < cr.x + cr.w && hz.x + hz.w > cr.x && hz.y + hz.h === cr.y)) err(tag, `${tagc}: pas de ronce sur une croûte (elle flotterait après l'effondrement)`);
    if (L.solids.some((o) => (o.kind === "rock" || o.kind === "log") && o.x < cr.x + cr.w && o.x + o.w > cr.x && o.y + o.h === cr.y)) err(tag, `${tagc}: pas de rocher/tronc sur une croûte`);
    if (L.solids.some((o) => o !== cr && !o.crumb && o.x < cr.x + cr.w && o.x + o.w > cr.x && o.y > cr.y && o.y - cr.y < 200 && (o.kind === "ground" || o.kind === "plank")))
      warn(tag, `${tagc}: un sol juste dessous (la croûte doit être au-dessus de la lave : mécanique sans risque)`);
    for (const cp of L.checkpoints) if (cp.x + 60 > cr.x - 120 && cp.x < cr.x + cr.w + 60) err(tag, `${tagc}: trop près du fanion @${cp.x}`);
    if (cr.x < L.spawnX + 600) err(tag, `${tagc}: trop près du départ`);
    if (movers.some((m) => { const e = env(m); return e.x2 > cr.x - 300 && e.x1 < cr.x + cr.w + 300; }) || (L.jets || []).some((jt) => jt.x + jt.w > cr.x - 300 && jt.x < cr.x + cr.w + 300) || (L.gusts || []).some((gu) => gu.x2 > cr.x - 300 && gu.x1 < cr.x + cr.w + 300) || (L.thermals || []).some((tm) => tm.x2 > cr.x - 300 && tm.x1 < cr.x + cr.w + 300) || (L.ziplines || []).some((zl) => zl.x2 > cr.x - 300 && zl.x1 < cr.x + cr.w + 300) || L.solids.some((sd) => (sd.sink || sd.bounce) && sd.x < cr.x + cr.w + 300 && sd.x + sd.w > cr.x - 300))
      warn(tag, `${tagc}: autre mécanique à moins de 300 px (combinaison peu lisible)`);
    if (ci === 0 && !(L.signs || []).some((sn) => sn.x <= cr.x && sn.x >= cr.x - 1500 && /croûte/i.test(sn.text || ""))) warn(tag, `${tagc}: première croûte sans panneau (texte « croûte ») dans les 1500 px avant`);
    if (ci === 0) {
      // Repartir à temps (chaîne) : l'IA (rivaux) saute avant la casse ou le bord, sans « coyote » planifié ;
      // on suit, élément par élément, la réception la plus profonde possible (saut le plus tardif) et l'on
      // vérifie qu'on atteint l'appui suivant, avec le rival le plus lent et le joueur.
      for (const sp of [sMinC, 1]) {
        const vf = 352 * sp, who = sp === 1 ? "joueur" : `rival ${sp}`;
        let take = null, prevEl = null;
        for (const a of walk) {
          if (take != null && prevEl) {
            const contiguous = a.x <= prevEl.x + prevEl.w && a.y === prevEl.y;
            let land;
            if (contiguous) land = a.x - 29;
            else {
              const R = jumpReach(sp, prevEl.y - a.y, vf), margin = take + R + 30 - (a.x + 5);
              if (prevEl.crumb || a.crumb) {
                const wtag = `${prevEl.crumb ? "croûte" : prevEl.kind}@${prevEl.x}→${a.crumb ? "croûte" : a.kind}@${a.x}`;
                if (margin < 10) err(tag, `${wtag}: ${who} n'atteint pas l'appui suivant en partant avant la casse (marge ${Math.round(margin)} px)`);
                else if (margin < 40 && sp !== 1) warn(tag, `${wtag}: marge faible depuis la croûte (${who} : ${Math.round(margin)} px)`);
              }
              land = Math.max(a.x - 29, take + R);
            }
            take = a.crumb ? Math.min(a.x + a.w - 1, land + vf * a.crumb.delay - vf / 60) : a.x + a.w - 1;
            if (a.crumb && !contiguous && sp === 1 && a.w > 352 * a.crumb.delay)
              info(tag, `croûte @${a.x}: CROÛTE LARGE (${a.w} px > course avant la casse ${Math.round(352 * a.crumb.delay)} px) — atterrir loin et repartir à temps, à valider avec tools/playtest.mjs --human`);
          } else take = a.x + a.w - 1;
          prevEl = a;
        }
      }
    }
  });
  if (crs.length) info(tag, `${crs.length} croûte(s) de lave : à valider avec tools/playtest.mjs --human`);
  // Tyroliennes (v8, LEVELS.md §3h) : câbles attrapés en l'air au-dessus des crevasses
  if (L.ziplines != null && !Array.isArray(L.ziplines)) err(tag, `ziplines doit être un tableau (ou absent)`);
  const zls = (L.ziplines || []).slice().sort((a, b) => a.x1 - b.x1);
  zls.forEach((zl, zi) => {
    const tagz = `tyrolienne @${zl.x1}`;
    if (!(zl.x2 - zl.x1 >= 200 && zl.x2 - zl.x1 <= 1000)) err(tag, `${tagz}: longueur ${zl.x2 - zl.x1} hors 200–1000`);
    if (!(zl.y2 >= zl.y1 && (zl.y2 - zl.y1) / (zl.x2 - zl.x1) <= 0.35)) err(tag, `${tagz}: le câble doit descendre (pente 0–0,35)`);
    if (!(zl.speed >= 380 && zl.speed <= 560)) err(tag, `${tagz}: speed ${zl.speed} hors 380–560`);
    if (!((zl.grab ?? 8) >= 8 && (zl.grab ?? 8) <= 90)) err(tag, `${tagz}: grab ${zl.grab} hors 8–90 (poignée trop loin du bord)`);
    const gr = (px) => L.solids.find((sd) => !sd.move && sd.kind === "ground" && px >= sd.x && px <= sd.x + sd.w);
    if (!gr(zl.x1) || !gr(zl.x2)) err(tag, `${tagz}: pylône sans sol dessous (x1 et x2 doivent être au-dessus d'un sol fixe)`);
    const zy = (x) => zl.y1 + ((zl.y2 - zl.y1) * (x - zl.x1)) / (zl.x2 - zl.x1);
    for (const sd of L.solids) {
      const x1 = Math.max(sd.x, zl.x1 + 8), x2 = Math.min(sd.x + sd.w, zl.x2);
      if (x1 >= x2) continue;
      // pieds du coureur en glisse : câble + 118 ; il faut 20 px de marge au-dessus de tout obstacle
      if (Math.max(zy(x1), zy(x2)) + 118 + 20 > sd.y) err(tag, `${tagz}: le coureur en glisse touche ${sd.kind}@${sd.x} (câble trop bas)`);
      if (!sd.ledge && sd.y - Math.min(zy(x1), zy(x2)) < 118 + 6 + 85 && (sd.kind === "ground" || sd.kind === "plank") && x2 - x1 > 40 && x1 > zl.x1 + 40 && x2 < zl.x2 - 70)
        warn(tag, `${tagz}: un sol sous le câble d'où l'on peut l'attraper en marchant (mécanique sans risque)`);
    }
    for (const cp of L.checkpoints) if (cp.x > zl.x1 - 150 && cp.x < zl.x2 + 60) err(tag, `${tagz}: trop près du fanion @${cp.x}`);
    if (zl.x1 < L.spawnX + 600) err(tag, `${tagz}: trop près du départ`);
    if (L.hazards.some((hz) => hz.x < zl.x2 + 150 && hz.x + hz.w > zl.x2 - 60)) err(tag, `${tagz}: ronce sous le lâcher (150 px après le bout du câble)`);
    if (movers.some((m) => { const e = env(m); return e.x2 > zl.x1 - 300 && e.x1 < zl.x2 + 300; }) || (L.jets || []).some((jt) => jt.x + jt.w > zl.x1 - 300 && jt.x < zl.x2 + 300) || (L.gusts || []).some((gu) => gu.x2 > zl.x1 - 300 && gu.x1 < zl.x2 + 300) || (L.thermals || []).some((tm) => tm.x2 > zl.x1 - 300 && tm.x1 < zl.x2 + 300) || L.solids.some((sd) => (sd.sink || sd.bounce) && sd.x < zl.x2 + 300 && sd.x + sd.w > zl.x1 - 300))
      warn(tag, `${tagz}: autre mécanique à moins de 300 px (combinaison peu lisible)`);
    if (zi === 0 && !(L.signs || []).some((sn) => sn.x <= zl.x1 && sn.x >= zl.x1 - 1500 && /tyrolienne/i.test(sn.text || ""))) warn(tag, `${tagz}: première tyrolienne sans panneau (texte « tyrolienne ») dans les 1500 px avant`);
  });
  if (zls.length) info(tag, `${zls.length} tyrolienne(s) : à valider avec tools/playtest.mjs --human`);
  // Revue 30/10 : raccourcis zipDrop (lâcher le câble vers une corniche)
  for (const q of (L.shortcuts || []).filter((s) => s.kind === "zipDrop")) {
    const tagz = `zipDrop « ${q.name || "?"} »`;
    const zl = zls.find((z) => z.x1 === q.zipX1);
    if (!zl) { err(tag, `${tagz}: aucune tyrolienne à zipX1=${q.zipX1}`); continue; }
    if (!(q.from >= zl.x1 + 40 && q.to <= zl.x2 - 30 && q.to - q.from >= 60))
      err(tag, `${tagz}: fenêtre [${q.from},${q.to}] hors câble ${zl.x1}–${zl.x2} ou trop courte`);
    const corn = L.solids.find((sd) => !sd.move && (sd.kind === "ground" || sd.kind === "plank") && sd.x <= q.land + 20 && sd.x + sd.w >= q.land + 80 && Math.abs(sd.y - q.landY) <= 5);
    if (!corn) err(tag, `${tagz}: pas de corniche (sol) à land=${q.land} landY=${q.landY}`);
    else {
      const zy = (x) => zl.y1 + ((zl.y2 - zl.y1) * (x - zl.x1)) / (zl.x2 - zl.x1);
      // glisseurs : pieds câble+118 + marge 20 sous le dessus de la corniche
      for (const x of [Math.max(corn.x, zl.x1), Math.min(corn.x + corn.w, zl.x2)]) {
        if (x < zl.x1 || x > zl.x2) continue;
        if (zy(x) + 118 + 20 > corn.y) err(tag, `${tagz}: un glisseur jusqu'au pylône touche la corniche @x=${Math.round(x)} (câble trop bas / corniche trop haute)`);
      }
      // atteignabilité approx. : même formule que zipRelease (vx plafonnée 320, vy = j×0,12)
      const mid = (q.from + q.to) / 2, jImp = -770 * 0.12, g = 1080, feet0 = zy(mid) + 118;
      let vx = Math.min(zl.speed || 480, 320), vy = jImp, x = mid, y = feet0, hit = false;
      for (let i = 0; i < 120; i++) {
        vy = Math.min(1080, vy + g / 60);
        x += vx / 60; y += vy / 60;
        if (y >= corn.y && x + 20 > corn.x && x < corn.x + corn.w) { hit = true; break; }
        if (y > corn.y + 80) break;
      }
      if (!hit) err(tag, `${tagz}: lâcher au milieu de la fenêtre n'atteint pas la corniche (simu approx.)`);
      else info(tag, `${tagz}: CORNICHE sous tyrolienne @${zl.x1} (fenêtre ${q.from}–${q.to}, landY ${q.landY}) — valider avec playtest --human`);
    }
    if (!(L.signs || []).some((sn) => sn.x <= q.from && sn.x >= q.from - 1200 && /corniche|lâche/i.test(sn.text || "")))
      warn(tag, `${tagz}: pas de panneau (texte « corniche » / « lâche ») dans les 1200 px avant`);
  }
  // Sources jaillissantes (v10, LEVELS.md §3j)
  const gys = (L.geysers || []).slice().sort((a, b) => a.x - b.x);
  gys.forEach((gy, gi) => {
    const tagg = `geyser @${gy.x}`, off = gy.period * (1 - gy.on), onT = gy.period * gy.on;
    if (!(gy.w >= 100 && gy.w <= 240)) err(tag, `${tagg}: largeur ${gy.w} hors 100–240`);
    if (!(gy.y >= 200 && gy.y <= 600)) err(tag, `${tagg}: hauteur y=${gy.y} hors [200, 600]`);
    if (!(gy.period >= 3 && gy.period <= 6)) err(tag, `${tagg}: period ${gy.period} hors 3–6 s`);
    if (!(gy.on >= 0.18 && gy.on <= 0.4)) err(tag, `${tagg}: on ${gy.on} hors 0,18–0,4`);
    if (onT < 0.7) err(tag, `${tagg}: éruption ${onT.toFixed(2)} s < 0,7 s (trop courte pour s'y lancer)`);
    if (off < 1.8) err(tag, `${tagg}: repos ${off.toFixed(2)} s < 1,8 s`);
    if (!(gy.warn >= 0.6 && gy.warn <= off - 0.4)) err(tag, `${tagg}: warn ${gy.warn} s hors [0,6 ; repos − 0,4]`);
    if (!(gy.boost >= 850 && gy.boost <= 1200)) err(tag, `${tagg}: boost ${gy.boost} hors 850–1200`);
    if (!(gy.push >= 300 && gy.push <= 500)) err(tag, `${tagg}: push ${gy.push} hors 300–500`);
    if (gy.x < L.spawnX + 600) err(tag, `${tagg}: trop près du départ`);
    if (gi && gy.x < gys[gi - 1].x + gys[gi - 1].w) err(tag, `${tagg}: chevauche le geyser @${gys[gi - 1].x}`);
    for (const cp of L.checkpoints) if (cp.x + 60 > gy.x - 120 && cp.x < gy.x + gy.w + 60) err(tag, `${tagg}: trop près du fanion @${cp.x}`);
    const onSolid = L.solids.some((sd) => !sd.move && (sd.kind === "ground" || sd.kind === "plank") && Math.abs(sd.y - gy.y) < 8 && sd.x < gy.x + gy.w && sd.x + sd.w > gy.x);
    if (onSolid && L.hazards.some((hz) => hz.x < gy.x + gy.w && hz.x + hz.w > gy.x && Math.abs(hz.y + hz.h - gy.y) < 8))
      err(tag, `${tagg}: pas de ronce sur l'évent`);
    if (movers.some((m) => { const e = env(m); return e.x2 > gy.x - 300 && e.x1 < gy.x + gy.w + 300; }) || (L.jets || []).some((jt) => jt.x + jt.w > gy.x - 300 && jt.x < gy.x + gy.w + 300) || (L.gusts || []).some((gu) => gu.x2 > gy.x - 300 && gu.x1 < gy.x + gy.w + 300) || (L.thermals || []).some((tm) => tm.x2 > gy.x - 300 && tm.x1 < gy.x + gy.w + 300) || (L.ziplines || []).some((zl) => zl.x2 > gy.x - 300 && zl.x1 < gy.x + gy.w + 300) || L.solids.some((sd) => (sd.sink || sd.bounce || sd.crumb) && sd.x < gy.x + gy.w + 300 && sd.x + sd.w > gy.x - 300))
      warn(tag, `${tagg}: autre mécanique à moins de 300 px (combinaison peu lisible)`);
    if (gi === 0 && !(L.signs || []).some((sn) => sn.x <= gy.x && sn.x >= gy.x - 1500 && /geyser|souffle/i.test(sn.text || "")))
      warn(tag, `${tagg}: première source sans panneau (texte « geyser » ou « souffle ») dans les 1500 px avant`);
  });
  if (gys.length) info(tag, `${gys.length} geyser(s) : à valider avec tools/playtest.mjs --human`);
  // Tapis roulants (v11, LEVELS.md §3k)
  const bls = L.solids.filter((sd) => sd.belt != null).sort((a, b) => a.x - b.x);
  bls.forEach((bt, bi) => {
    const tagb = `tapis @${bt.x}`, B = bt.belt;
    if (bt.kind !== "ground" || bt.move) err(tag, `${tagb}: un tapis est un sol fixe (helpers tapis() / tapisFou())`);
    if (bt.w < 200) err(tag, `${tagb}: largeur ${bt.w} < 200 (pas le temps de lire le sens)`);
    if (typeof B === "number") {
      if (!(Math.abs(B) >= 60 && B <= 280 && B >= -170)) err(tag, `${tagb}: vitesse ${B} hors [−170, −60] ∪ [60, 280] px/s`);
    } else {
      const onT = B.period * B.on, offT = B.period - onT;
      if (!(B.fwd >= 100 && B.fwd <= 280)) err(tag, `${tagb}: fwd ${B.fwd} hors 100–280`);
      if (!(B.back >= -170 && B.back <= -60)) err(tag, `${tagb}: back ${B.back} hors −170…−60`);
      if (!(B.period >= 3 && B.period <= 7)) err(tag, `${tagb}: period ${B.period} hors 3–7 s`);
      if (onT < 1.5) err(tag, `${tagb}: phase verte ${onT.toFixed(2)} s < 1,5 s (trop courte pour courir et sauter)`);
      if (offT < 1) err(tag, `${tagb}: phase rouge ${offT.toFixed(2)} s < 1 s`);
      if (!(B.warn >= 0.5 && B.warn <= Math.min(onT, offT) - 0.3)) err(tag, `${tagb}: warn ${B.warn} s hors [0,5 ; phase la plus courte − 0,3]`);
      const prev = L.solids.find((sd) => sd !== bt && !sd.move && sd.kind === "ground" && sd.belt == null && sd.x + sd.w === bt.x && sd.y === bt.y && sd.w >= 150);
      if (!prev) warn(tag, `${tagb}: tapis farceur sans sol d'attente (≥ 150 px, même hauteur, accolé avant) : au rouge on recule dans le vide`);
    }
    for (const cp of L.checkpoints) if (cp.x + 90 > bt.x && cp.x - 10 < bt.x + bt.w && cp.y === bt.y) err(tag, `${tagb}: fanion sur le tapis @${cp.x} (on réapparaîtrait sur une bande qui bouge)`);
    if (bt.x < L.spawnX + 600) err(tag, `${tagb}: trop près du départ`);
    if (bi === 0 && !(L.signs || []).some((sn) => sn.x <= bt.x && sn.x >= bt.x - 1800 && /tapis/i.test(sn.text || "")))
      warn(tag, `${tagb}: premier tapis sans panneau (texte « tapis ») dans les 1800 px avant`);
  });
  if (bls.some((bt) => typeof bt.belt !== "number") && !(L.signs || []).some((sn) => /farceur|vert/i.test(sn.text || "") && sn.x <= bls.find((bt) => typeof bt.belt !== "number").x && sn.x >= bls.find((bt) => typeof bt.belt !== "number").x - 1500))
    warn(tag, `premier tapis farceur sans panneau (texte « farceur » / « vert ») dans les 1500 px avant`);
  if (bls.length) info(tag, `${bls.length} tapis roulant(s) : à valider avec tools/playtest.mjs --human`);
  // Panneaux de sentier (facultatifs, décor) : posés sur un sol, texte court
  if (L.signs != null && !Array.isArray(L.signs)) err(tag, `signs doit être un tableau (ou absent)`);
  for (const sn of L.signs || []) {
    if (typeof sn.text !== "string" || !sn.text.trim()) { err(tag, `panneau @${sn.x}: texte manquant`); continue; }
    if (!L.solids.some((sd) => !sd.move && sd.kind === "ground" && sd.y === sn.y && sn.x - 10 >= sd.x && sn.x + 10 <= sd.x + sd.w)) err(tag, `panneau @${sn.x}: pas planté sur un sol de dessus y=${sn.y}`);
    // Revue Boss 2/11 : panneau trop près du spawn → caché par le peloton au départ
    if (sn.x - L.spawnX < 400) warn(tag, `panneau @${sn.x}: à moins de 400 px du spawn (risque d'être caché par le peloton au départ)`);
    const lines = sn.text.split("|");
    if (lines.length > 2 || lines.some((t) => t.trim().length > 20)) warn(tag, `panneau @${sn.x}: texte trop long (2 lignes de 20 caractères max, séparées par « | »)`);
    // Balise trop proche d'un panneau (revue 28/10) : planche 164×(16+16·lignes), texte à
    // y ∈ [sol−64−bh, sol−64] ; balise visuelle ≈ 11 px de rayon. Avertissement si une balise
    // est à hauteur du texte et à moins de 40 px du bord horizontal de la planche.
    const bw = 164, bh = 16 + lines.length * 16, top = sn.y - 64 - bh, bot = top + bh;
    const x0 = sn.x - bw / 2, x1 = x0 + bw;
    for (const c of L.coins) {
      if (c.y + 11 < top || c.y - 11 > bot) continue;
      const gap = c.x < x0 ? x0 - c.x : c.x > x1 ? c.x - x1 : 0;
      if (gap < 40) warn(tag, `balise trop proche d'un panneau @${sn.x} (balise @${Math.round(c.x)},${Math.round(c.y)} : ${Math.round(gap)} px < 40)`);
    }
  }
  const cids = new Set(L.coins.map(c => c.id));
  if (cids.size !== L.coins.length) err(tag, `ids de balises en double (utiliser un seul v(id) par niveau)`);
  for (const c of L.coins) if (c.x < 0 || c.x > L.width || c.y < 0 || c.y > 760) warn(tag, `balise hors monde @${c.x},${c.y}`);
  const extra = [movers.length && `${movers.length} passerelle(s) mobile(s)`, (L.rockfalls || []).length && `${L.rockfalls.length} chute(s) de pierres`, (L.patrols || []).length && `${L.patrols.length} patou(s)`, (L.jets || []).length && `${L.jets.length} jet(s) de cascade`, (L.gusts || []).length && `${L.gusts.length} rafale(s) de vent`, L.solids.some((sd) => sd.sink) && `${L.solids.filter((sd) => sd.sink).length} motte(s) plongeante(s)`, (L.thermals || []).length && `${L.thermals.length} ascendance(s)`, L.solids.some((sd) => sd.bounce) && `${L.solids.filter((sd) => sd.bounce).length} amanite(s)`, (L.ziplines || []).length && `${L.ziplines.length} tyrolienne(s)`, crs.length && `${crs.length} croûte(s) de lave`, (L.geysers || []).length && `${L.geysers.length} geyser(s)`, bls.length && `${bls.length} tapis roulant(s)`, (L.signs || []).length && `${L.signs.length} panneau(x)`].filter(Boolean).join(", ");
  for (const a of accepting) if (!a.used) warn(tag, `acceptedWarnings obsolète : "${a.match}" ne correspond plus à aucun avertissement (le retirer)`);
  accepting = [];
  console.log(`ok      [${tag}] ${L.name} — ${L.difficulty} — ${Math.round(L.finishX / 10)} m — ${L.coins.length} balises, ${L.checkpoints.length} fanions${extra ? ", " + extra : ""}`);
});
if (acceptedList.length) console.log(`\nAvertissements acceptés (acceptedWarnings, justifiés dans levels.js) :\n` + acceptedList.map((x) => "  " + x).join("\n"));
console.log(`\n${LEVELS.length} niveaux, ${errors} erreur(s), ${warnings} avertissement(s) non justifié(s), ${acceptedList.length} accepté(s)`);
process.exit(errors ? 1 : 0);
