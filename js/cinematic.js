'use strict';

/* =====================================================================
 *  Cinématique d'introduction (première partie en mode Histoire)
 *  Une suite de plans dessinés sur leur propre canvas, avec les personnages du jeu
 *  (drawCharacter / drawEnemy), des mouvements de caméra et une narration en bas de l'écran :
 *    1. la colline sous l'orage ;  2-3. Valentin complote derrière son bureau ;
 *    4-5. la famille endormie dans les capsules (et une capsule vide…) ;
 *    6-7. le hangar des clones et le Duplicateur ;  8. Loane rejoint Tatoune ;
 *    9-11. préparation (montage) ;  12. Tatoune et Loane face à la colline, titre.
 *  À la fin de chaque plan, l'image reste vivante et un bouton « Suivant » apparaît : on passe au plan suivant
 *  en cliquant dessus (ou Espace, possible à tout moment).
 *  Échap / Entrée, bouton « Passer » : passer, seulement si elle a déjà été vue en entier (cineCanSkip).
 *  Repère d'un plan : scène de 1280 × 720 unités centrée sur (0, 0), y vers le bas.
 *  Sans flou (aucun shadowBlur ni filtre de flou) : les lueurs sont des aplats pâles, comme dans le reste du jeu.
 *  Seul l'étalonnage des couleurs passe par un filtre CSS (saturate/sepia), fait par la carte graphique.
 * ===================================================================== */
const CINE_REF_W = 1280, CINE_REF_H = 720;
const CINE_FADE_END = 0.9;      // s : fondu au noir à la fin du dernier plan
const CINE_NEXT_EARLY = 7;      // s : le bouton « Suivant » apparaît bien avant la fin du plan…
const CINE_NEXT_MIN = 2;        // s : …mais jamais dans les 2 premières secondes
const CINE_MID_Y = 0.5;         // centre de l'image, en part de la hauteur de l'écran (plein écran, sans bandes noires)

const cine = {
  el: $('cine'), cv: $('cine-canvas'), g: null, text: $('cine-text'), nextBtn: $('cine-next'),
  wait: false, endT: -1, // wait : plan terminé, on attend « Suivant » · endT ≥ 0 : fondu de fin en cours (s)
  W: 0, H: 0, s: 1, dpr: 1,
  shots: null, i: 0, t: 0, raf: 0, last: 0, onDone: null, prevState: null,
  flash: 0, flashColor: '#fff', shake: 0, whip: 0, bolt: null,
  calm: false, sprites: null, stars: null, rain: null, fx: [], belt: [], beltT: 0, beat: 0,
};
cine.g = cine.cv.getContext('2d');

/* ---------- Outils ---------- */
const cLerp = (a, b, k) => a + (b - a) * k;
const cEase = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2); // accélère puis freine
const cOut = (k, p = 3) => 1 - Math.pow(1 - clamp(k, 0, 1), p);
// Petit générateur pseudo-aléatoire : le décor (étoiles, armée…) est le même à chaque lecture
function cSeed(n) {
  return () => { n = (n + 0x6D2B79F5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const cineWeapon = () => weapon || WEAPONS.find(w => w.id === 'pistol') || WEAPONS[0];

function cineResize() {
  // Résolution 1:1 (pas de ×2 sur les écrans haute densité) : la scène est entièrement redessinée à chaque image,
  // quatre fois moins de pixels sur un écran Retina ; le texte de narration (HTML) reste net.
  const dpr = 1, W = window.innerWidth, H = window.innerHeight;
  if (W === cine.W && H === cine.H && dpr === cine.dpr) return;
  cine.W = W; cine.H = H; cine.dpr = dpr;
  cine.cv.width = Math.floor(W * dpr); cine.cv.height = Math.floor(H * dpr);
  cine.cv.style.width = W + 'px'; cine.cv.style.height = H + 'px';
  cine.s = Math.min(W / CINE_REF_W, H / CINE_REF_H);
  cine.vignette = null; // à refaire à la nouvelle taille
}

// Zone de la scène visible avec la caméra c (marge pour l'inclinaison)
function cineView(c) {
  const hw = cine.W / 2 / (cine.s * c.z) * 1.25 + 40, hh = cine.H * 0.55 / (cine.s * c.z) * 1.25 + 40;
  return { x0: c.x - hw, x1: c.x + hw, y0: c.y - hh, y1: c.y + hh };
}

// Caméra du plan au temps t : images clés [t, x, y, zoom, inclinaison], interpolées en douceur
function cineCam(shot, t) {
  const K = shot.cam;
  let a = K[0], b = K[K.length - 1];
  for (let k = 0; k < K.length - 1; k++) if (t >= K[k][0] && t <= K[k + 1][0]) { a = K[k]; b = K[k + 1]; break; }
  if (t >= b[0]) a = b;
  const k = a === b ? 0 : cEase(clamp((t - a[0]) / (b[0] - a[0]), 0, 1));
  const c = { x: cLerp(a[1], b[1], k), y: cLerp(a[2], b[2], k), z: cLerp(a[3], b[3], k), r: cLerp(a[4] || 0, b[4] || 0, k) };
  if (cine.calm) c.r = 0;
  return c;
}

/* ---------- Personnages ---------- */
// Tatoune ou Loane, avec l'équipement choisi, l'arme en main. a : angle de visée (null : sans arme)
function cineHero(who, x, y, r, o = {}) {
  const isL = who === 'loane';
  const a = o.aim ?? null, ax = a == null ? (o.lookX ?? 0) : Math.cos(a), ay = a == null ? (o.lookY ?? 1) : Math.sin(a);
  const lineW = r * 0.085;
  const walk = o.walk ?? 0, moving = !!o.moving;
  const hop = moving ? Math.abs(Math.sin(walk)) * r * HOP_HEIGHT : 0;
  const py = y - hop;
  const gx = x + ax * r * 0.4, gy = py + r * 0.2;
  const gun = () => {
    if (a == null) return;
    drawHeldGun(cineWeapon(), gx, gy, a, r);
    drawHand(gx, gy, r, HAND_SKIN, false, isL ? ENEMY_OUTLINE : null, lineW);
  };
  if (ay < -0.3) gun();
  if (isL) hatLineOverride = lineW;
  drawCharacter(x, py, r, {
    body: isL ? ALLY_BODY : TATOUNE_BODY, look: slotLook(isL ? 'loane' : 'tatoune'),
    outline: isL ? ENEMY_OUTLINE : undefined, headShadow: true, lineW,
    hat: isL ? loaneHat() : equippedHat(), outfit: isL ? loaneOutfit() : equippedOutfit(),
    glasses: isL ? loaneGlasses() : equippedGlasses(), feet: (isL ? loaneOutfit() : equippedOutfit())?.feet,
    lookX: ax, lookY: ay, walk, moving, groundY: hop ? y : undefined, phase: isL ? 1.7 : 0,
    gripSide: a == null ? undefined : ax < 0 ? -1 : 1,
  });
  hatLineOverride = 0;
  if (ay >= -0.3) gun();
}

// Un ennemi dessiné exactement comme en jeu (clones, boss), de taille r, regardant le point look
function cineEnemy(key, x, y, r, look = { x: 0, y: 1000 }, t = ANIM_T) {
  const T = ENEMY_TYPES[key], k = r / T.r;
  const savedT = ANIM_T;
  ANIM_T = t;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  drawEnemy({
    type: T, key, x: 0, y: 0, r: T.r, hp: 1, maxHp: 1, flash: 0, burnT: 0, slowT: 0, chargeState: null, cdx: 1, cdy: 0,
    id: key.length * 13, preview: true, previewScale: 1,
    lookAt: { x: (look.x - x) / k, y: (look.y - y) / k },
  });
  ctx.restore();
  ANIM_T = savedT;
}

// Membre de la vraie famille (capsules) : sans les accessoires des clones
function cineFamily(key, x, y, r, o = {}) {
  drawCharacter(x, y, r, {
    body: familyType(key).color, look: LOOKS[key], outline: ENEMY_OUTLINE, headShadow: true,
    lineW: r * 0.07, lookX: o.lookX ?? 0, lookY: o.lookY ?? 1, moving: false, phase: x,
  });
}

// Valentin derrière son bureau : corps, cape, tête dessinée à part et deux mains gantées qui se frottent
function cineValentin(x, y, r, t, evil) {
  const T = ENEMY_TYPES.valentin, L = LOOKS.valentin, lineW = r * 0.05;
  const pulse = 0.5 + 0.5 * Math.sin(t * 4);
  // Anneau néon et cape (comme en jeu)
  ctx.strokeStyle = evil ? `rgba(255,46,136,${0.45 + 0.35 * pulse})` : `rgba(34,228,255,${0.3 + 0.3 * pulse})`;
  ctx.lineWidth = r * 0.08;
  circle(x, y, r * (1.3 + 0.06 * pulse)); ctx.stroke();
  const wave = Math.sin(t * 3) * r * 0.08;
  ctx.fillStyle = '#12002b';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.55, y - r * 0.2); ctx.lineTo(x + r * 0.55, y - r * 0.2);
  ctx.lineTo(x + r * 0.8 + wave, y + r * 0.85); ctx.lineTo(x - r * 0.8 + wave, y + r * 0.85);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = ENEMY_OUTLINE; ctx.lineWidth = lineW; ctx.lineJoin = 'round'; ctx.stroke();
  drawCharacter(x, y, r, { body: T.color, look: L, outline: ENEMY_OUTLINE, headShadow: true, lineW, bodyOnly: true });
  // Tête (portrait), qui se balance doucement en ricanant
  if (L.headImg) {
    const ih = r * HEAD_SIZE, iw = ih * L.headImg.naturalWidth / L.headImg.naturalHeight;
    ctx.save();
    ctx.translate(x, y - r * 0.55 + (evil ? Math.abs(Math.sin(t * 14)) * r * -0.04 : 0));
    ctx.rotate(Math.sin(t * (evil ? 7 : 1.3)) * (evil ? 0.05 : 0.03));
    ctx.drawImage(L.headImg, -iw / 2, -ih / 2, iw, ih);
    hatLineOverride = lineW;
    drawHat(hatById(ENEMY_GEAR.valentin.hat), ih / 2, false);
    drawGlasses(ENEMY_GEAR.valentin.glasses, ih / 2, false); // lunettes devant le chapeau
    hatLineOverride = 0;
    // Reflet qui passe sur les lunettes
    const u = ih / 2, gk = (t * 0.6) % 1;
    if (gk < 0.25) {
      const sx = -u * 0.5 + gk * 4 * u;
      ctx.save();
      ctx.translate(sx, GL_EYE_Y * u + (L.glassesY || 0) * ih);
      cineSparkle(0, 0, u * 0.16, '#ffffff', 1);
      ctx.restore();
    }
    ctx.restore();
  }
  // Mains gantées qui se frottent devant lui
  const rub = Math.sin(t * (evil ? 16 : 9));
  for (const s of [-1, 1]) {
    drawHand(x + s * r * (0.2 + 0.07 * rub * s), y + r * 0.6 + rub * s * r * 0.03, r * 1.15, L.hands, false, ENEMY_OUTLINE, lineW);
  }
  // Cubes de données en orbite
  for (let k = 0; k < 3; k++) {
    const a = t * (evil ? 3 : 1.6) + (k / 3) * TAU;
    const ox = x + Math.cos(a) * r * 1.25, oy = y + Math.sin(a) * r * 0.55, s = r * 0.16;
    ctx.save();
    ctx.translate(ox, oy); ctx.rotate(a * 2);
    ctx.fillStyle = evil ? '#ff1744' : '#22e4ff';
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.strokeStyle = ENEMY_OUTLINE; ctx.lineWidth = lineW; ctx.strokeRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  }
}

// Étoile à quatre branches (reflets, étincelles)
function cineSparkle(x, y, s, color, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.22, y - s * 0.22); ctx.lineTo(x + s, y); ctx.lineTo(x + s * 0.22, y + s * 0.22);
  ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.22, y + s * 0.22); ctx.lineTo(x - s, y); ctx.lineTo(x - s * 0.22, y - s * 0.22);
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
}

/* Sprites des clones (hangar) : dessinés une seule fois dans de petits canvas, puis recopiés.
 * Une armée de 150 clones coûte alors 150 copies d'image par image : léger même sur un petit portable. */
const CINE_SPRITE_R = 100;
function cineBuildSprites() {
  if (cine.sprites) return;
  cine.sprites = {};
  for (const key of ['minival', 'runner', 'shooter']) {
    const r = CINE_SPRITE_R, w = r * 3.2, h = r * 3.6, c = document.createElement('canvas');
    c.width = w; c.height = h;
    const saved = ctx;
    ctx = c.getContext('2d');
    try { cineEnemy(key, w / 2, r * 2.35, r, { x: w / 2 + (key === 'shooter' ? 60 : 0), y: 9999 }, 0.3); }
    finally { ctx = saved; }
    cine.sprites[key] = { c, ox: w / 2, oy: r * 2.35 };
  }
}
function cineSprite(key, x, y, r) {
  const S = cine.sprites[key], k = r / CINE_SPRITE_R;
  ctx.drawImage(S.c, x - S.ox * k, y - S.oy * k, S.c.width * k, S.c.height * k);
}

/* ---------- Décors partagés ---------- */
function cineSky(v, top, bottom, horizon) {
  const g = ctx.createLinearGradient(0, v.y0, 0, horizon);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, horizon - v.y0 + 2);
}
function cineStars(v, t, alpha = 1) {
  ctx.fillStyle = '#ffffff';
  for (const s of cine.stars) {
    if (s.x < v.x0 || s.x > v.x1 || s.y < v.y0) continue;
    ctx.globalAlpha = alpha * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.tw + s.ph)));
    ctx.fillRect(s.x, s.y, s.s, s.s);
  }
  ctx.globalAlpha = 1;
}
/* La colline de Valentin : une forteresse futuriste. Colline blindée (plaques, néons qui défilent), porte blindée,
 * tour à œil rouge qui scrute (cornes, flèche, anneau), bunker à radar et cheminées, canon laser, bobine Tesla
 * (l'éclair du plan 1 la frappe : sommet en (150, -290)), drones en patrouille, bouclier d'énergie.
 * Repère : pied de la colline en (0, 0), plateau à y = -140. Sans flou : les lueurs sont des aplats pâles. */
const CINE_HILL_WIN = (() => { const r = cSeed(11); return Array.from({ length: 24 }, () => r()); })(); // fenêtres allumées / qui clignotent
const CINE_HILL_DARK = '#05060d', CINE_HILL_METAL = '#1a1e38', CINE_HILL_SHADE = '#10132a';
function cineHill(cx, base, sc, t, light = true) {
  ctx.save();
  ctx.translate(cx, base);
  ctx.scale(sc, sc);
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.lineJoin = 'round';
  // Deux projecteurs qui balaient le ciel depuis la couronne de la tour
  if (light) {
    ctx.fillStyle = 'rgba(179,136,255,0.09)';
    ctx.beginPath();
    for (const [ox, ph] of [[-46, 0], [46, 2.2]]) {
      const a = -Math.PI / 2 + Math.sin(t * 0.6 + ph) * 0.8;
      ctx.moveTo(ox, -372);
      ctx.lineTo(ox + Math.cos(a - 0.09) * 1500, -372 + Math.sin(a - 0.09) * 1500);
      ctx.lineTo(ox + Math.cos(a + 0.09) * 1500, -372 + Math.sin(a + 0.09) * 1500);
      ctx.closePath();
    }
    ctx.fill();
  }
  // Bouclier d'énergie : lueur derrière la forteresse (son quadrillage est tracé à la fin, devant)
  ctx.fillStyle = `rgba(120,90,255,${0.05 + 0.03 * pulse})`;
  ctx.beginPath(); ctx.ellipse(0, -60, 400, 450, 0, Math.PI, 0); ctx.fill();
  cineHillDrones(t, true);

  // Colline blindée : plateau, plaques de métal, néons
  cineHillPath();
  ctx.fillStyle = '#0a0c22'; ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = CINE_HILL_DARK; ctx.lineWidth = 2;
  ctx.beginPath();
  for (const [y0, y1, off] of [[-140, -110, 0], [-110, -75, 35], [-75, -35, 0], [-35, 0, 35]]) {
    for (let x = -600 + off; x < 600; x += 70) { ctx.moveTo(x, y0); ctx.lineTo(x, y1); }
  }
  ctx.stroke();
  ctx.strokeStyle = `rgba(124,77,255,${0.3 + 0.15 * pulse})`; ctx.lineWidth = 3;
  ctx.beginPath(); for (const y of [-110, -75, -35]) { ctx.moveTo(-600, y); ctx.lineTo(600, y); } ctx.stroke();
  ctx.fillStyle = '#ff2e88'; // lumières qui courent le long des néons
  for (let k = 0; k < 8; k++) {
    const y = [-110, -75, -35][k % 3], dir = k % 2 ? 1 : -1;
    ctx.fillRect((((t * 140 * dir + k * 150) % 1200) + 1200) % 1200 - 600, y - 3, 14, 6);
  }
  ctx.restore();
  cineHillPath();
  ctx.strokeStyle = 'rgba(124,77,255,0.5)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = `rgba(34,228,255,${0.5 + 0.25 * pulse})`; ctx.lineWidth = 4; // bord du plateau
  ctx.beginPath(); ctx.moveTo(-280, -140); ctx.lineTo(280, -140); ctx.stroke();
  // Gros tuyaux qui descendent dans la colline
  ctx.lineCap = 'round';
  for (const [w, c] of [[16, CINE_HILL_DARK], [9, '#2b3152']]) {
    ctx.strokeStyle = c; ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(-190, -140); ctx.quadraticCurveTo(-250, -60, -110, -8);
    ctx.moveTo(110, -140); ctx.quadraticCurveTo(170, -70, 100, -8);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';

  // Porte blindée, cadre à bandes de danger, gyrophares
  ctx.fillStyle = `rgba(255,46,136,${0.18 + 0.12 * pulse})`; ctx.fillRect(-76, -104, 152, 104);
  ctx.fillStyle = CINE_HILL_METAL; ctx.fillRect(-62, -92, 124, 92);
  ctx.save();
  ctx.beginPath(); ctx.rect(-62, -92, 124, 13); ctx.clip();
  ctx.fillStyle = '#ffd740'; ctx.fillRect(-62, -92, 124, 13);
  ctx.fillStyle = CINE_HILL_DARK; ctx.beginPath();
  for (let x = -70; x < 70; x += 20) { ctx.moveTo(x, -79); ctx.lineTo(x + 10, -79); ctx.lineTo(x + 20, -92); ctx.lineTo(x + 10, -92); ctx.closePath(); }
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = CINE_HILL_DARK; ctx.fillRect(-50, -79, 100, 79);
  ctx.strokeStyle = '#2b3152'; ctx.lineWidth = 3;
  ctx.beginPath(); for (let y = -64; y < 0; y += 16) { ctx.moveTo(-46, y); ctx.lineTo(-6, y); ctx.moveTo(6, y); ctx.lineTo(46, y); } ctx.stroke();
  ctx.fillStyle = `rgba(255,46,136,${0.6 + 0.4 * pulse})`; ctx.fillRect(-2, -79, 4, 79); ctx.fillRect(-58, -4, 116, 4);
  ctx.strokeStyle = CINE_HILL_DARK; ctx.lineWidth = 4; ctx.strokeRect(-62, -92, 124, 92);
  const alarm = Math.sin(t * 6) > 0;
  for (const s of [-1, 1]) {
    const on = alarm === (s > 0);
    ctx.fillStyle = on ? 'rgba(255,23,68,0.3)' : 'rgba(255,23,68,0.08)'; circle(s * 78, -76, 16); ctx.fill();
    ctx.fillStyle = on ? '#ff1744' : '#5a0010'; circle(s * 78, -76, 7); ctx.fill();
  }

  // Bunker gauche : fenêtres, mât, radar tournant, cheminées
  ctx.beginPath(); ctx.moveTo(-270, -140); ctx.lineTo(-270, -192); ctx.lineTo(-242, -216); ctx.lineTo(-112, -216); ctx.lineTo(-100, -140); ctx.closePath();
  ctx.fillStyle = CINE_HILL_SHADE; ctx.fill(); ctx.strokeStyle = CINE_HILL_DARK; ctx.lineWidth = 4; ctx.stroke();
  for (let k = 0; k < 6; k++) {
    const w = CINE_HILL_WIN[k], lit = w > 0.2 && (w < 0.85 || Math.sin(t * 9 + k) > 0);
    ctx.fillStyle = lit ? 'rgba(179,136,255,0.85)' : '#1d1238';
    ctx.fillRect(-252 + k * 23, -190, 13, 9);
  }
  ctx.strokeStyle = '#22e4ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-268, -170); ctx.lineTo(-102, -170); ctx.stroke();
  for (const [sx, w, top] of [[-258, 18, -275], [-232, 14, -258]]) { // cheminées
    ctx.fillStyle = CINE_HILL_METAL; ctx.fillRect(sx - w / 2, top, w, -216 - top + 2);
    ctx.fillStyle = '#ff2e88'; ctx.fillRect(sx - w / 2 - 3, top, w + 6, 5);
  }
  ctx.strokeStyle = CINE_HILL_DARK; ctx.lineWidth = 4; // mât d'antenne
  ctx.beginPath(); ctx.moveTo(-124, -216); ctx.lineTo(-124, -290); ctx.moveTo(-136, -250); ctx.lineTo(-112, -250); ctx.moveTo(-132, -272); ctx.lineTo(-116, -272); ctx.stroke();
  cineHillBeacon(-124, -294, Math.sin(t * 4 + 1) > 0.3);
  ctx.beginPath(); ctx.moveTo(-182, -216); ctx.lineTo(-170, -268); ctx.lineTo(-158, -216); ctx.moveTo(-178, -232); ctx.lineTo(-162, -232); ctx.stroke(); // pylône du radar
  ctx.fillStyle = '#2b3152';
  ctx.beginPath(); ctx.ellipse(-170, -276, 36, 6 + 16 * Math.abs(Math.cos(t * 0.9)), -0.35, 0, Math.PI); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = CINE_HILL_DARK; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-170, -276); ctx.lineTo(-170 + 22 * Math.cos(t * 0.9), -306); ctx.stroke();
  for (const [sx, top, ph] of [[-258, -275, 0], [-232, -258, 0.5]]) { // fumée violette qui monte et part avec le vent
    for (let k = 0; k < 3; k++) {
      const p = (t * 0.35 + k / 3 + ph) % 1;
      ctx.fillStyle = `rgba(90,60,140,${0.4 * (1 - p)})`;
      circle(sx + p * 50, top - 8 - p * 130, 8 + p * 24); ctx.fill();
    }
  }

  // Canon laser à droite, qui vise le ciel en cherchant sa cible
  const ga = -1.15 + Math.sin(t * 0.5) * 0.18;
  ctx.save();
  ctx.translate(232, -158); ctx.rotate(ga);
  ctx.fillStyle = CINE_HILL_METAL; ctx.fillRect(0, -10, 112, 20); ctx.fillRect(100, -14, 22, 28);
  ctx.strokeStyle = CINE_HILL_DARK; ctx.lineWidth = 3; ctx.strokeRect(0, -10, 112, 20); ctx.strokeRect(100, -14, 22, 28);
  ctx.fillStyle = '#22e4ff'; for (let k = 0; k < 4; k++) ctx.fillRect(18 + k * 20, -3, 10, 6); // bobines de charge
  ctx.fillStyle = `rgba(255,46,136,${0.25 + 0.3 * pulse})`; circle(126, 0, 16); ctx.fill();
  ctx.fillStyle = '#ff2e88'; circle(126, 0, 6); ctx.fill();
  ctx.restore();
  ctx.fillStyle = CINE_HILL_METAL; ctx.beginPath(); ctx.arc(232, -140, 34, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = CINE_HILL_DARK; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ff2e88'; ctx.fillRect(214, -156, 36, 4);

  // Bobine Tesla : anneaux de cuivre, boule, arcs électriques (bien plus forts quand l'éclair tombe)
  const surge = cine.bolt && cine.bolt.t < 0.7;
  ctx.fillStyle = CINE_HILL_DARK; ctx.fillRect(122, -162, 56, 22);
  ctx.fillStyle = '#2b3152'; ctx.fillRect(142, -272, 16, 112);
  ctx.strokeStyle = '#c77a3a'; ctx.lineWidth = 5;
  ctx.beginPath(); for (let y = -180; y >= -260; y -= 20) { ctx.moveTo(150 + 22, y); ctx.ellipse(150, y, 22, 6, 0, 0, TAU); } ctx.stroke();
  ctx.fillStyle = surge ? 'rgba(34,228,255,0.45)' : `rgba(34,228,255,${0.12 + 0.1 * pulse})`; circle(150, -290, surge ? 46 : 32); ctx.fill();
  ctx.fillStyle = '#3a4170'; circle(150, -290, 18); ctx.fill();
  ctx.strokeStyle = CINE_HILL_DARK; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = surge ? '#ffffff' : '#22e4ff'; circle(144, -296, 6); ctx.fill();
  const rnd = cSeed(Math.floor(t * 14) + 1);
  ctx.beginPath();
  for (let k = 0; k < (surge ? 7 : 3); k++) {
    if (!surge && rnd() < 0.45) continue;
    let a = -Math.PI / 2 + (rnd() - 0.5) * 3.4, len = (surge ? 70 : 34) + rnd() * (surge ? 80 : 40);
    let x = 150 + Math.cos(a) * 18, y = -290 + Math.sin(a) * 18;
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) { a += (rnd() - 0.5) * 1.2; x += Math.cos(a) * len / 4; y += Math.sin(a) * len / 4; ctx.lineTo(x, y); }
  }
  ctx.strokeStyle = 'rgba(34,228,255,0.3)'; ctx.lineWidth = 8; ctx.stroke();
  ctx.strokeStyle = '#e0fbff'; ctx.lineWidth = 2.5; ctx.stroke();

  // Tour centrale : face éclairée et face dans l'ombre, néons, fenêtres, emblème « V »
  ctx.beginPath(); ctx.moveTo(-70, -140); ctx.lineTo(-44, -352); ctx.lineTo(44, -352); ctx.lineTo(70, -140); ctx.closePath();
  ctx.fillStyle = '#161a34'; ctx.fill();
  ctx.fillStyle = CINE_HILL_SHADE; ctx.beginPath(); ctx.moveTo(0, -140); ctx.lineTo(0, -352); ctx.lineTo(44, -352); ctx.lineTo(70, -140); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-70, -140); ctx.lineTo(-44, -352); ctx.lineTo(44, -352); ctx.lineTo(70, -140); ctx.closePath();
  ctx.strokeStyle = CINE_HILL_DARK; ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = `rgba(34,228,255,${0.45 + 0.3 * pulse})`; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-62, -150); ctx.lineTo(-40, -342); ctx.moveTo(62, -150); ctx.lineTo(40, -342); ctx.stroke();
  for (let r = 0; r < 6; r++) {
    const y = -168 - r * 30, hw = 70 - ((-140 - y) / 212) * 26;
    for (const s of [-1, 1]) {
      if (y < -232 && y > -290) continue; // place de l'emblème
      const w = CINE_HILL_WIN[6 + r * 2 + (s > 0)], lit = w > 0.18 && (w < 0.82 || Math.sin(t * 7 + r) > 0);
      ctx.fillStyle = lit ? (s > 0 ? 'rgba(179,136,255,0.6)' : 'rgba(179,136,255,0.9)') : '#1d1238';
      ctx.fillRect(s * hw * 0.5 - 6, y, 12, 15);
    }
  }
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-22, -284); ctx.lineTo(0, -240); ctx.lineTo(22, -284);
  ctx.strokeStyle = 'rgba(255,46,136,0.3)'; ctx.lineWidth = 16; ctx.stroke();
  ctx.strokeStyle = '#ff2e88'; ctx.lineWidth = 6; ctx.stroke();
  ctx.lineCap = 'butt';
  // Couronne et cornes
  ctx.fillStyle = CINE_HILL_METAL; ctx.fillRect(-64, -368, 128, 18);
  ctx.strokeStyle = CINE_HILL_DARK; ctx.lineWidth = 4; ctx.strokeRect(-64, -368, 128, 18);
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 62, -364); ctx.quadraticCurveTo(s * 104, -392, s * 94, -452); ctx.quadraticCurveTo(s * 80, -402, s * 38, -368); ctx.closePath();
    ctx.fillStyle = CINE_HILL_METAL; ctx.fill(); ctx.stroke();
    ctx.fillStyle = `rgba(255,46,136,${0.5 + 0.5 * pulse})`; circle(s * 94, -452, 5); ctx.fill();
  }
  // L'œil rouge qui scrute les alentours (et cligne de temps en temps)
  ctx.fillStyle = `rgba(255,23,68,${0.2 + 0.15 * pulse})`; circle(0, -400, 46); ctx.fill();
  ctx.fillStyle = CINE_HILL_DARK; circle(0, -400, 30); ctx.fill();
  ctx.strokeStyle = '#2b3152'; ctx.lineWidth = 4; ctx.stroke();
  if (t % 4.7 < 0.14) {
    ctx.strokeStyle = '#ff1744'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-18, -400); ctx.lineTo(18, -400); ctx.stroke();
  } else {
    const lx = Math.sin(t * 0.8) * 9, ly = Math.cos(t * 1.3) * 5;
    ctx.fillStyle = '#ff1744'; circle(lx, -400 + ly, 17); ctx.fill();
    ctx.fillStyle = CINE_HILL_DARK; ellipse(lx, -400 + ly, 4, 12); ctx.fill();
    ctx.fillStyle = '#ffd0d8'; circle(lx - 6, -406 + ly, 3.5); ctx.fill();
  }
  // Flèche, anneau qui tourne, balise
  ctx.fillStyle = CINE_HILL_METAL; ctx.beginPath(); ctx.moveTo(-11, -430); ctx.lineTo(11, -430); ctx.lineTo(0, -502); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = CINE_HILL_DARK; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = '#22e4ff'; ctx.lineWidth = 2.5; ellipse(0, -452, 40, 8); ctx.stroke();
  ctx.fillStyle = '#e0fbff'; circle(Math.cos(t * 3) * 40, -452 + Math.sin(t * 3) * 8, 4); ctx.fill();
  cineHillBeacon(0, -506, Math.sin(t * 5) > 0);

  cineHillDrones(t, false);
  // Quadrillage du bouclier, devant tout, mais seulement au-dessus de la colline (il plonge dans le sol)
  cineHillPath(); ctx.rect(-700, -600, 1400, 600); ctx.clip('evenodd');
  ctx.strokeStyle = `rgba(160,130,255,${0.14 + 0.1 * pulse})`; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -60, 400, 450, 0, Math.PI, 0);
  for (const k of [0.4, 0.75]) { ctx.moveTo(-400 * k, -60); ctx.ellipse(0, -60, 400 * k, 450, 0, Math.PI, 0); }
  for (const k of [0.45, 0.75, 0.92]) { const hw = 400 * Math.sqrt(1 - k * k); ctx.moveTo(-hw, -60 - 450 * k); ctx.lineTo(hw, -60 - 450 * k); }
  ctx.stroke();
  ctx.restore();
}
function cineHillPath() {
  ctx.beginPath(); ctx.moveTo(-600, 0);
  ctx.bezierCurveTo(-470, -30, -380, -130, -280, -140); ctx.lineTo(280, -140);
  ctx.bezierCurveTo(380, -130, 470, -30, 600, 0); ctx.closePath();
}
// Petite lumière rouge clignotante (haut des mâts)
function cineHillBeacon(x, y, on) {
  ctx.fillStyle = on ? 'rgba(255,23,68,0.35)' : 'rgba(255,23,68,0.1)'; circle(x, y, 14); ctx.fill();
  ctx.fillStyle = on ? '#ff1744' : '#5a0010'; circle(x, y, 6); ctx.fill();
}
// Drones en patrouille autour de la tour : ceux de derrière (back) avant la forteresse, les autres après
function cineHillDrones(t, back) {
  for (let k = 0; k < 3; k++) {
    const a = t * 0.7 + (k / 3) * TAU;
    if ((Math.sin(a) < 0) !== back) continue;
    const x = Math.cos(a) * 270, y = -300 + Math.sin(a) * 40 + Math.sin(t * 2 + k) * 6;
    ctx.fillStyle = 'rgba(255,46,136,0.07)';
    ctx.beginPath(); ctx.moveTo(x - 4, y + 4); ctx.lineTo(x - 26, y + 70); ctx.lineTo(x + 26, y + 70); ctx.lineTo(x + 4, y + 4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = CINE_HILL_DARK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 20, y - 6); ctx.lineTo(x + 20, y - 6); ctx.stroke();
    const rw = 8 * Math.abs(Math.sin(t * 30 + k)) + 2; // hélices
    ctx.fillStyle = '#2b3152'; ctx.fillRect(x - 20 - rw, y - 9, rw * 2, 3); ctx.fillRect(x + 20 - rw, y - 9, rw * 2, 3);
    ctx.fillStyle = CINE_HILL_METAL; ellipse(x, y, 14, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = Math.sin(t * 8 + k * 2) > 0 ? '#ff1744' : '#5a0010'; circle(x, y + 1, 3); ctx.fill();
  }
}
// Maison de la famille : murs, toit, fenêtres chaudes (avec des têtes de la famille qui rient), cheminée
function cineHouse(x, base, sc, t, heads = true) {
  ctx.save();
  ctx.translate(x, base);
  ctx.scale(sc, sc);
  ctx.fillStyle = '#05060d'; ctx.fillRect(-130, -160, 260, 164); // contour
  ctx.fillStyle = '#2a2244'; ctx.fillRect(-126, -156, 252, 156);
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 2;
  ctx.beginPath(); for (let y = -140; y < 0; y += 22) { ctx.moveTo(-126, y); ctx.lineTo(126, y); } ctx.stroke();
  // Fumée qui monte de la cheminée
  for (let k = 0; k < 5; k++) {
    const s = (t * 0.22 + k / 5) % 1;
    ctx.fillStyle = `rgba(170,170,215,${0.16 * (1 - s)})`;
    circle(87 + s * 46 + Math.sin(t * 0.8 + k) * 6, -262 - s * 130, 10 + s * 24); ctx.fill();
  }
  ctx.fillStyle = '#05060d'; ctx.fillRect(70, -250, 34, 80); // cheminée
  ctx.fillStyle = '#3a1f2f'; ctx.fillRect(74, -246, 26, 76);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = -238; y < -170; y += 12) ctx.fillRect(74, y, 26, 2); // briques
  ctx.fillStyle = '#05060d'; ctx.fillRect(64, -258, 46, 12); // chapeau
  ctx.fillStyle = '#05060d';
  ctx.beginPath(); ctx.moveTo(-158, -150); ctx.lineTo(0, -262); ctx.lineTo(158, -150); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4a2236';
  ctx.beginPath(); ctx.moveTo(-142, -154); ctx.lineTo(0, -250); ctx.lineTo(142, -154); ctx.closePath(); ctx.fill();
  // Rangées de tuiles et reflet de lune sur le versant gauche
  ctx.save(); ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let y = -238; y < -154; y += 13) { ctx.moveTo(-150, y); ctx.lineTo(150, y); }
  for (let y = -238, r = 0; y < -154; y += 13, r++) for (let x = -150 + (r % 2) * 14; x < 150; x += 28) { ctx.moveTo(x, y); ctx.lineTo(x, y + 13); }
  ctx.stroke();
  ctx.fillStyle = 'rgba(200,190,255,0.08)';
  ctx.beginPath(); ctx.moveTo(-142, -154); ctx.lineTo(0, -250); ctx.lineTo(0, -232); ctx.lineTo(-116, -154); ctx.closePath(); ctx.fill();
  ctx.restore();
  // Fenêtres chaudes
  const wins = [[-78, -110, 'runner'], [78, -110, 'jeje']];
  for (const [wx, wy, key] of wins) {
    ctx.fillStyle = 'rgba(255,207,107,0.16)'; ctx.fillRect(wx - 54, wy - 50, 108, 100); // lueur sans flou
    for (const s of [-1, 1]) { // volets
      ctx.fillStyle = '#05060d'; ctx.fillRect(wx + s * 44 - 9, wy - 34, 18, 68);
      ctx.fillStyle = '#3b2a52'; ctx.fillRect(wx + s * 44 - 6, wy - 31, 12, 62);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; for (let y = wy - 26; y < wy + 30; y += 9) ctx.fillRect(wx + s * 44 - 6, y, 12, 2);
    }
    ctx.fillStyle = '#05060d'; ctx.fillRect(wx - 36, wy - 32, 72, 64);
    ctx.fillStyle = '#ffcf6b'; ctx.fillRect(wx - 32, wy - 28, 64, 56);
    const img = LOOKS[key].headImg;
    if (heads && img) {
      const h = 42, w = h * img.naturalWidth / img.naturalHeight, bob = Math.abs(Math.sin(t * 7 + wx)) * 4; // ils rient
      ctx.save(); ctx.beginPath(); ctx.rect(wx - 32, wy - 28, 64, 56); ctx.clip();
      ctx.drawImage(img, wx - w / 2, wy - 12 - bob, w, h);
      ctx.restore();
    }
    ctx.fillStyle = '#05060d'; ctx.fillRect(wx - 2, wy - 28, 4, 56); ctx.fillRect(wx - 32, wy - 2, 64, 4);
  }
  // Porte
  ctx.fillStyle = '#05060d'; ctx.fillRect(-26, -78, 52, 78);
  ctx.fillStyle = '#5a3a2a'; ctx.fillRect(-22, -74, 44, 74);
  ctx.fillStyle = '#ffcf6b'; circle(12, -38, 3.5); ctx.fill();
  ctx.fillStyle = '#05060d'; ctx.fillRect(-36, -4, 72, 8); // marche
  // Lanterne à côté de la porte
  ctx.fillStyle = 'rgba(255,207,107,0.14)'; circle(40, -66, 20); ctx.fill();
  ctx.fillStyle = '#05060d'; ctx.fillRect(34, -76, 12, 18);
  ctx.fillStyle = '#ffcf6b'; ctx.fillRect(37, -73, 6, 12);
  // Buissons au pied des murs
  for (const [bx, br] of [[-104, 26], [-78, 18], [100, 24], [122, 16]]) {
    ctx.fillStyle = '#05060d'; circle(bx, -4, br + 3); ctx.fill();
    ctx.fillStyle = '#0e1a2c'; circle(bx, -4, br); ctx.fill();
    ctx.fillStyle = '#16283f'; circle(bx - br * 0.3, -4 - br * 0.3, br * 0.5); ctx.fill();
  }
  ctx.restore();
}
const CINE_TREE_BLOBS = [[0, -112, 50], [-38, -82, 40], [38, -84, 40], [-20, -140, 34], [22, -136, 32]];
function cineTree(x, base, s) {
  // Tronc évasé, avec une branche
  ctx.fillStyle = '#05060d';
  ctx.beginPath();
  ctx.moveTo(x - 14 * s, base); ctx.quadraticCurveTo(x - 6 * s, base - 26 * s, x - 6 * s, base - 76 * s);
  ctx.lineTo(x + 6 * s, base - 76 * s); ctx.quadraticCurveTo(x + 6 * s, base - 26 * s, x + 14 * s, base);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#05060d'; ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, base - 56 * s); ctx.lineTo(x + 24 * s, base - 80 * s); ctx.stroke(); ctx.lineCap = 'butt';
  // Feuillage : contour extérieur seul (cercles plus grands derrière), volumes, reflets de lune en haut à gauche
  ctx.fillStyle = '#05060d';
  ctx.beginPath(); for (const [dx, dy, r] of CINE_TREE_BLOBS) { ctx.moveTo(x + dx * s + (r + 3) * s, base + dy * s); ctx.arc(x + dx * s, base + dy * s, (r + 3) * s, 0, TAU); } ctx.fill();
  ctx.fillStyle = '#0e1a2c';
  ctx.beginPath(); for (const [dx, dy, r] of CINE_TREE_BLOBS) { ctx.moveTo(x + dx * s + r * s, base + dy * s); ctx.arc(x + dx * s, base + dy * s, r * s, 0, TAU); } ctx.fill();
  ctx.fillStyle = '#152740';
  ctx.beginPath(); for (const [dx, dy, r] of CINE_TREE_BLOBS) { const cx = x + (dx - r * 0.25) * s, cy = base + (dy - r * 0.25) * s; ctx.moveTo(cx + r * 0.55 * s, cy); ctx.arc(cx, cy, r * 0.55 * s, 0, TAU); } ctx.fill();
}
// Lune : halos pâles (sans flou), ombre douce et cratères
function cineMoon(x, y, r) {
  for (const [k, a] of [[2.3, 0.04], [1.7, 0.06], [1.3, 0.1]]) { ctx.fillStyle = `rgba(220,215,255,${a})`; circle(x, y, r * k); ctx.fill(); }
  ctx.fillStyle = '#ece8ff'; circle(x, y, r); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = 'rgba(110,100,180,0.18)'; circle(x + r * 0.5, y + r * 0.25, r * 0.95); ctx.fill();
  ctx.fillStyle = 'rgba(140,130,205,0.3)';
  for (const [dx, dy, cr] of [[-0.35, -0.25, 0.2], [0.2, 0.3, 0.14], [-0.12, 0.48, 0.1], [0.32, -0.38, 0.09], [-0.55, 0.18, 0.08]]) { circle(x + dx * r, y + dy * r, cr * r); ctx.fill(); }
  ctx.restore();
}
// Nuage en volumes, avec un liseré éclairé sur le dessus
function cineCloud(x, y, w, body, rim) {
  const h = w * 0.3, parts = [[-0.32, 0.05, 0.5], [-0.05, -0.25, 0.68], [0.26, -0.02, 0.52], [0.42, 0.14, 0.34]];
  for (const [col, off] of [[rim, -4], [body, 0]]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (const [dx, dy, r] of parts) { ctx.moveTo(x + dx * w + r * h, y + dy * h + off); ctx.arc(x + dx * w, y + dy * h + off, r * h, 0, TAU); }
    ctx.rect(x - w * 0.32, y + off, w * 0.74, h * 0.5);
    ctx.fill();
  }
}
// Clôture en piquets
function cineFence(x0, x1, base, s) {
  ctx.fillStyle = '#05060d';
  ctx.fillRect(x0 - 6 * s, base - 32 * s, x1 - x0 + 12 * s, 5 * s);
  ctx.fillRect(x0 - 6 * s, base - 16 * s, x1 - x0 + 12 * s, 5 * s);
  ctx.beginPath();
  for (let x = x0; x <= x1; x += 24 * s) { ctx.moveTo(x - 5 * s, base); ctx.lineTo(x - 5 * s, base - 40 * s); ctx.lineTo(x, base - 47 * s); ctx.lineTo(x + 5 * s, base - 40 * s); ctx.lineTo(x + 5 * s, base); ctx.closePath(); }
  ctx.fill();
}
// Touffes d'herbe le long de la ligne du sol (même couleur que le sol), qui ondulent un peu
function cineGrass(v, y, color, t, step = 28) {
  ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let x = Math.floor(v.x0 / step) * step; x < v.x1; x += step) {
    const h = 10 + (Math.abs(x * 7) % 12), sw = Math.sin(t * 2 + x * 0.03) * 4;
    ctx.moveTo(x, y + 2); ctx.quadraticCurveTo(x + sw * 0.5, y - h * 0.5, x + sw + 3, y - h);
    ctx.moveTo(x + 8, y + 2); ctx.quadraticCurveTo(x + 8 + sw * 0.4, y - h * 0.35, x + 6 + sw, y - h * 0.65);
  }
  ctx.stroke(); ctx.lineCap = 'butt';
}
// Éclair : ligne brisée blanche (lueur = trait large et pâle dessous)
function cineMakeBolt(x, y0, y1) {
  const pts = [[x, y0]];
  let cx = x;
  // Zigzag au hasard, ramené peu à peu vers x : l'éclair finit pile sur sa cible (ex. la bobine Tesla de la colline)
  for (let y = y0; y < y1; y += rand(30, 60)) { const k = (y - y0) / (y1 - y0); cx = cLerp(cx + rand(-45, 45), x, k * k); pts.push([cx, y]); }
  pts.push([x, y1]);
  return { pts, t: 0 };
}
function cineDrawBolt() {
  const b = cine.bolt;
  if (!b || b.t > 0.35) return;
  const a = 1 - b.t / 0.35;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath(); b.pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = `rgba(190,170,255,${0.35 * a})`; ctx.lineWidth = 22; ctx.stroke();
  ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 5; ctx.stroke();
}
function cineThunder(x, y0, y1) {
  cine.bolt = cineMakeBolt(x, y0, y1);
  cineFlash(0.75, '#dcd6ff');
  cine.shake = 10;
  playSfx('explosion', 0.7, 0.55); // grondement grave
}
function cineFlash(a, color = '#fff') { cine.flash = cine.calm ? Math.min(a, 0.35) : a; cine.flashColor = color; }

// Lignes de vitesse façon manga, autour du centre de l'écran (repère écran)
function cineSpeedLines(color, t, n = 42) {
  const W = cine.W, H = cine.H, cx = W / 2, cy = H / 2, R = Math.hypot(W, H) / 2;
  const rnd = cSeed(Math.floor(t * 20));
  ctx.fillStyle = color;
  for (let k = 0; k < n; k++) {
    const a = rnd() * TAU, w = 0.004 + rnd() * 0.012, r0 = R * (0.42 + rnd() * 0.25);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a - w) * R * 1.1, cy + Math.sin(a - w) * R * 1.1);
    ctx.lineTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a + w) * R * 1.1, cy + Math.sin(a + w) * R * 1.1);
    ctx.closePath(); ctx.fill();
  }
}

/* ---------- Plans ---------- */
// Bureau de Valentin (plans 2 et 3) ; evil : écrans rouges, il éclate de rire
function cineOffice(v, t, evil) {
  ctx.fillStyle = '#080a1a'; ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
  // Mur à panneaux
  ctx.strokeStyle = 'rgba(90,110,255,0.08)'; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = Math.floor(v.x0 / 120) * 120; x < v.x1; x += 120) { ctx.moveTo(x, v.y0); ctx.lineTo(x, 120); }
  ctx.stroke();
  // Lumière des écrans sur le mur
  const glow = ctx.createRadialGradient(0, -150, 40, 0, -150, 760);
  glow.addColorStop(0, evil ? 'rgba(255,23,68,0.28)' : 'rgba(34,228,255,0.2)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
  // Câbles au plafond
  ctx.strokeStyle = '#05060d'; ctx.lineWidth = 12; ctx.lineCap = 'round';
  for (const [x0, x1, sag] of [[-900, -200, 120], [200, 900, 140], [-500, 500, 70]]) {
    ctx.beginPath(); ctx.moveTo(x0, -460); ctx.quadraticCurveTo((x0 + x1) / 2, -460 + sag, x1, -460); ctx.stroke();
  }
  ctx.lineCap = 'butt';
  // Écrans des membres de la famille
  const side = [[-470, -330, 'runner', 'CAPUCINE'], [470, -330, 'shooter', 'ADÉLAÏDE'], [-470, -130, 'therese', 'THÉRÈSE'], [470, -130, 'jeje', 'JÉJÉ']];
  side.forEach(([x, y, key, name], i) => cineScreen(x, y, 230, 150, t, evil, LOOKS[key].headImg, name, evil ? 'À COPIER' : 'POTENTIEL : 100 %', i));
  // Grand écran central : Tatoune dans le viseur
  cineScreen(0, -300, 360, 200, t, evil, LOOKS.player.headImg, evil ? 'ORIGINAUX PARFAITS' : 'CIBLE : TATOUNE', '', 9, true);
  // Plan punaisé au mur : capsules
  ctx.save(); ctx.translate(-250, -70); ctx.rotate(-0.08);
  ctx.fillStyle = '#05060d'; ctx.fillRect(-74, -54, 148, 108);
  ctx.fillStyle = '#1d4f91'; ctx.fillRect(-70, -50, 140, 100);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
  for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.roundRect(-58 + k * 30, -30, 22, 50, 8); ctx.stroke(); }
  ctx.font = "800 11px 'Exo 2', sans-serif"; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.fillText('PLAN SECRET', 0, -36);
  ctx.fillStyle = '#ff1744'; circle(0, -46, 5); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.translate(255, -60); ctx.rotate(0.07);
  ctx.fillStyle = '#05060d'; ctx.fillRect(-64, -46, 128, 92);
  ctx.fillStyle = '#e9e3c9'; ctx.fillRect(-60, -42, 120, 84);
  ctx.strokeStyle = '#c62828'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-40, 20); ctx.lineTo(-10, -18); ctx.lineTo(20, 10); ctx.lineTo(42, -24); ctx.stroke();
  ctx.font = "900 12px 'Exo 2', sans-serif"; ctx.fillStyle = '#05060d'; ctx.textAlign = 'center';
  ctx.fillText('ARMÉE DE CLONES', 0, -24);
  ctx.fillStyle = '#ff1744'; circle(0, -34, 5); ctx.fill();
  ctx.restore();

  cineValentin(0, 30, 96, t, evil);

  // Bureau
  ctx.fillStyle = '#05060d';
  ctx.beginPath(); ctx.moveTo(-470, 95); ctx.lineTo(470, 95); ctx.lineTo(500, 140); ctx.lineTo(-500, 140); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2e3459';
  ctx.beginPath(); ctx.moveTo(-464, 99); ctx.lineTo(464, 99); ctx.lineTo(490, 136); ctx.lineTo(-490, 136); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#05060d'; ctx.fillRect(-500, 136, 1000, 600);
  ctx.fillStyle = '#1b1f3a'; ctx.fillRect(-494, 142, 988, 600);
  ctx.fillStyle = evil ? '#ff1744' : '#ff2e88'; ctx.fillRect(-494, 142, 988, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let k = -3; k <= 3; k++) ctx.fillRect(k * 130 - 50, 190, 100, 120);
  // Clavier, mug, gros bouton rouge, papiers
  ctx.fillStyle = '#05060d'; ctx.fillRect(-120, 104, 240, 26);
  ctx.fillStyle = '#11142a'; ctx.fillRect(-116, 107, 232, 20);
  ctx.fillStyle = evil ? 'rgba(255,23,68,0.8)' : 'rgba(34,228,255,0.6)';
  for (let k = 0; k < 14; k++) ctx.fillRect(-108 + k * 16, 111, 10, 5), ctx.fillRect(-100 + k * 15, 119, 9, 4);
  ctx.fillStyle = '#05060d'; ctx.fillRect(290, 70, 46, 54);
  ctx.fillStyle = '#7c4dff'; ctx.fillRect(294, 74, 38, 46);
  ctx.strokeStyle = '#05060d'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(338, 96, 12, -1.2, 1.2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3;
  for (let k = 0; k < 2; k++) { // vapeur
    const s = (t * 0.8 + k * 0.5) % 1;
    ctx.globalAlpha = 1 - s;
    ctx.beginPath(); ctx.moveTo(305 + k * 14, 64 - s * 40); ctx.quadraticCurveTo(315 + k * 14 + Math.sin(t * 3 + k) * 8, 50 - s * 40, 305 + k * 14, 36 - s * 40); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#05060d'; circle(-330, 112, 26); ctx.fill();
  ctx.fillStyle = '#5a5f7c'; circle(-330, 112, 22); ctx.fill();
  ctx.fillStyle = `rgba(255,23,68,${0.2 + 0.15 * Math.sin(t * 5)})`; circle(-330, 104, 30); ctx.fill();
  ctx.fillStyle = '#ff1744'; circle(-330, 106, 16); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; ellipse(-335, 101, 6, 3.5); ctx.fill();
  ctx.save(); ctx.translate(-200, 118); ctx.rotate(0.12);
  ctx.fillStyle = '#1d4f91'; ctx.fillRect(-40, -12, 80, 24);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5; ctx.strokeRect(-34, -7, 68, 14);
  ctx.restore();
}

// Écran mural : visage d'un membre de la famille (ou de Tatoune), viseur, lignes de balayage
function cineScreen(x, y, w, h, t, evil, img, title, sub, seed, target = false) {
  ctx.fillStyle = '#05060d'; ctx.fillRect(x - w / 2 - 6, y - h / 2 - 6, w + 12, h + 12);
  ctx.fillStyle = evil ? '#2a0610' : '#071e2c'; ctx.fillRect(x - w / 2, y - h / 2, w, h);
  const col = evil ? '#ff1744' : target ? '#ff2e88' : '#22e4ff';
  if (img) {
    const ih = h * 0.82, iw = ih * img.naturalWidth / img.naturalHeight;
    ctx.save(); ctx.beginPath(); ctx.rect(x - w / 2, y - h / 2, w, h); ctx.clip();
    ctx.globalAlpha = 0.9;
    ctx.drawImage(img, x - iw / 2, y - ih / 2 + 8 + Math.sin(t * 2 + seed) * 2, iw, ih);
    ctx.globalAlpha = 1;
    ctx.fillStyle = evil ? 'rgba(255,23,68,0.28)' : 'rgba(34,228,255,0.14)'; ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; // lignes de balayage
    for (let yy = y - h / 2 + ((t * 30) % 6); yy < y + h / 2; yy += 6) ctx.fillRect(x - w / 2, yy, w, 2);
    ctx.restore();
  }
  if (target) { // viseur qui tourne
    ctx.save(); ctx.translate(x, y + 8); ctx.rotate(t * 1.4);
    ctx.strokeStyle = col; ctx.lineWidth = 4;
    circle(0, 0, h * 0.36); ctx.stroke();
    for (let k = 0; k < 4; k++) { ctx.rotate(TAU / 4); ctx.beginPath(); ctx.moveTo(h * 0.24, 0); ctx.lineTo(h * 0.46, 0); ctx.stroke(); }
    ctx.restore();
  }
  ctx.font = `900 ${Math.round(h * 0.11)}px 'Exo 2', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = col;
  if (Math.sin(t * 6 + seed) > -0.6) ctx.fillText(title, x, y - h / 2 + h * 0.1);
  if (sub) { ctx.font = `800 ${Math.round(h * 0.085)}px 'Exo 2', sans-serif`; ctx.fillText(sub, x, y + h / 2 - h * 0.09); }
  ctx.strokeStyle = col; ctx.globalAlpha = 0.6; ctx.lineWidth = 2; ctx.strokeRect(x - w / 2, y - h / 2, w, h); ctx.globalAlpha = 1;
}

// Salle des capsules (plans 4 et 5)
const CINE_CAPS = [['runner', 'CAPUCINE'], ['shooter', 'ADÉLAÏDE'], ['therese', 'THÉRÈSE'], ['jeje', 'JÉJÉ'], [null, 'LOANE']];
const cineCapX = i => (i - 2) * 320;
function cineCapsules(v, t, cam) {
  ctx.fillStyle = '#090b1c'; ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
  // Tuyaux au mur
  for (const [y, c] of [[-330, '#22e4ff'], [-296, '#ff2e88']]) {
    ctx.fillStyle = '#05060d'; ctx.fillRect(v.x0, y - 9, v.x1 - v.x0, 18);
    ctx.fillStyle = '#1a1e38'; ctx.fillRect(v.x0, y - 6, v.x1 - v.x0, 12);
    const px = ((t * 260) % 400);
    ctx.fillStyle = c;
    for (let x = Math.floor(v.x0 / 400) * 400 + px; x < v.x1; x += 400) ctx.fillRect(x, y - 3, 40, 6);
  }
  // Sol en perspective
  ctx.fillStyle = '#0c0f24'; ctx.fillRect(v.x0, 175, v.x1 - v.x0, v.y1 - 175);
  ctx.strokeStyle = 'rgba(90,110,255,0.12)'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = Math.floor(v.x0 / 120) * 120; x < v.x1; x += 120) { ctx.moveTo(x, 175); ctx.lineTo(x * 1.9, v.y1); }
  for (const y of [205, 250, 320, 420]) { ctx.moveTo(v.x0, y); ctx.lineTo(v.x1, y); }
  ctx.stroke();
  for (let i = 0; i < CINE_CAPS.length; i++) cineCapsule(i, t, cam);
}
function cineCapsule(i, t, cam) {
  const [key, name] = CINE_CAPS[i], x = cineCapX(i), w = 150, h = 270, top = -150, bot = top + h, broken = !key;
  // Câbles vers le plafond
  ctx.strokeStyle = '#05060d'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(x - 40, top - 40); ctx.lineTo(x - 50, -500); ctx.moveTo(x + 40, top - 40); ctx.lineTo(x + 60, -500); ctx.stroke();
  // Halo au sol
  ctx.fillStyle = broken ? 'rgba(255,145,0,0.12)' : 'rgba(34,228,255,0.12)'; ellipse(x, bot + 40, 140, 26); ctx.fill();
  // Membre de la famille endormi qui flotte
  if (!broken) cineFamily(key, x, top + h * 0.5 + Math.sin(t * 1.3 + i) * 7, 50);
  // Liquide, bulles, vitre
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x - w / 2, top, w, h, 26); ctx.clip();
  if (!broken) {
    ctx.fillStyle = 'rgba(34,228,255,0.18)'; ctx.fillRect(x - w / 2, top, w, h);
    ctx.fillStyle = 'rgba(200,250,255,0.4)';
    for (let k = 0; k < 8; k++) {
      const by = bot - ((t * 50 + k * 37 + i * 19) % h);
      circle(x - w / 2.6 + ((k * 29 + i * 13) % (w * 0.76)), by, 2 + (k % 3)); ctx.fill();
    }
  } else {
    ctx.fillStyle = 'rgba(34,228,255,0.12)'; ctx.fillRect(x - w / 2, bot - 22, w, 22); // fond de liquide
  }
  ctx.restore();
  if (!broken) {
    ctx.strokeStyle = 'rgba(34,228,255,0.3)'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.roundRect(x - w / 2, top, w, h, 26); ctx.stroke();
    ctx.strokeStyle = '#22e4ff'; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(x - w / 2 + 14, top + 22, 10, h - 44);
    // Zzz qui montent
    ctx.font = "italic 900 20px 'Exo 2', sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let k = 0; k < 3; k++) {
      const s = (t * 0.45 + k / 3 + i * 0.13) % 1;
      ctx.globalAlpha = Math.sin(s * Math.PI) * 0.85;
      ctx.fillStyle = '#e8f7ff';
      ctx.fillText('z', x + 26 + s * 26 + Math.sin(s * 9) * 5, top + 70 - s * 60);
    }
    ctx.globalAlpha = 1;
  } else {
    // Vitre brisée : bords dentelés, éclats au sol
    ctx.strokeStyle = '#22e4ff'; ctx.lineWidth = 3.5; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - w / 2, bot - 4); ctx.lineTo(x - w / 2, bot - 70); ctx.lineTo(x - w / 2 + 22, bot - 40); ctx.lineTo(x - 20, bot - 92);
    ctx.lineTo(x + 8, bot - 50); ctx.lineTo(x + 34, bot - 80); ctx.lineTo(x + w / 2, bot - 46); ctx.lineTo(x + w / 2, bot - 4);
    ctx.moveTo(x - w / 2, top + 30); ctx.lineTo(x - w / 2 + 30, top + 56); ctx.lineTo(x - 6, top + 22); ctx.lineTo(x + 30, top + 64); ctx.lineTo(x + w / 2, top + 24);
    ctx.stroke();
    ctx.fillStyle = 'rgba(200,250,255,0.7)';
    for (let k = 0; k < 9; k++) {
      const sx = x - 120 + k * 31 + (k % 2) * 9, sy = bot + 30 + (k % 3) * 9;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 10, sy - 6); ctx.lineTo(sx + 14, sy + 4); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(34,228,255,0.2)'; ellipse(x + 30, bot + 40, 110, 14); ctx.fill(); // flaque
    // Empreintes de pas qui s'éloignent
    ctx.fillStyle = 'rgba(34,228,255,0.35)';
    for (let k = 0; k < 4; k++) { ellipse(x + 120 + k * 70, bot + 52 + (k % 2) * 16, 10, 5); ctx.fill(); }
  }
  // Socle et chapeau métalliques
  for (const [y0, hh] of [[bot - 6, 46], [top - 40, 46]]) {
    ctx.fillStyle = '#05060d'; ctx.fillRect(x - w / 2 - 14, y0, w + 28, hh);
    ctx.fillStyle = '#2b3152'; ctx.fillRect(x - w / 2 - 10, y0 + 4, w + 20, hh - 8);
  }
  const on = Math.sin(t * 4 + i) > 0;
  ctx.fillStyle = broken ? (on ? '#ff9100' : '#4a2a00') : (on ? '#ff1744' : '#5a0010');
  circle(x, top - 17, 7); ctx.fill();
  // Plaque du nom : apparaît quand la caméra passe devant
  const near = clamp(1 - Math.abs(cam.x - x) / 260, 0, 1);
  ctx.globalAlpha = 0.35 + 0.65 * near;
  ctx.font = "italic 900 22px 'Exo 2', sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#05060d'; ctx.fillRect(x - 80, bot + 2, 160, 32);
  ctx.fillStyle = broken ? '#ff9100' : '#22e4ff';
  ctx.fillText(name, x, bot + 19);
  ctx.globalAlpha = 1;
  if (broken && cam.x > 500) { // tampon « ÉVADÉE »
    const k = cOut((cam.x - 500) / 120, 4);
    ctx.save(); ctx.translate(x, top + 110); ctx.rotate(-0.25); ctx.scale(2.2 - 1.2 * k, 2.2 - 1.2 * k);
    ctx.globalAlpha = k;
    ctx.strokeStyle = '#ff1744'; ctx.lineWidth = 5; ctx.strokeRect(-92, -26, 184, 52);
    ctx.font = "900 34px 'Exo 2', sans-serif"; ctx.fillStyle = '#ff1744'; ctx.fillText('ÉVADÉE', 0, 2);
    ctx.restore();
  }
}

// Hangar des clones (plans 6 et 7)
const CINE_ROWS = 8;
function cineArmy() {
  if (cine.army) return cine.army;
  const rnd = cSeed(42), rows = [];
  for (let r = 0; r < CINE_ROWS; r++) {
    const d = r / (CINE_ROWS - 1), sc = cLerp(0.32, 1.15, d * d), y = cLerp(-60, 430, Math.pow(d, 1.35));
    const sp = 92 * sc, list = [];
    for (let x = -1500; x <= 1500; x += sp) {
      if (Math.abs(x) < 70 * sc + 40) continue; // allée centrale
      const p = rnd();
      list.push({ x: x + (rnd() - 0.5) * sp * 0.12, key: p < 0.55 ? 'minival' : p < 0.8 ? 'runner' : 'shooter', ph: rnd() });
    }
    rows.push({ y, sc, list });
  }
  return (cine.army = rows);
}
function cineHangar(v, t, march) {
  // Mur du fond : panneaux, poutres, grande porte rayée
  ctx.fillStyle = '#0d1128'; ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, -80 - v.y0);
  ctx.fillStyle = '#121735';
  for (let x = Math.floor(v.x0 / 160) * 160; x < v.x1; x += 160) ctx.fillRect(x, v.y0, 18, -80 - v.y0);
  ctx.strokeStyle = '#05060d'; ctx.lineWidth = 10;
  ctx.beginPath();
  for (let x = Math.floor(v.x0 / 180) * 180; x < v.x1; x += 180) { ctx.moveTo(x, -760); ctx.lineTo(x + 90, -660); ctx.lineTo(x + 180, -760); }
  ctx.moveTo(v.x0, -760); ctx.lineTo(v.x1, -760); ctx.moveTo(v.x0, -660); ctx.lineTo(v.x1, -660);
  ctx.stroke();
  // Grande porte
  ctx.fillStyle = '#05060d'; ctx.fillRect(-430, -620, 860, 540);
  ctx.fillStyle = '#1e2444'; ctx.fillRect(-420, -610, 840, 530);
  ctx.save(); ctx.beginPath(); ctx.rect(-420, -610, 840, 40); ctx.clip();
  ctx.fillStyle = '#ffe23f'; ctx.fillRect(-420, -610, 840, 40);
  ctx.fillStyle = '#05060d';
  for (let k = -2; k < 30; k++) { ctx.beginPath(); ctx.moveTo(-420 + k * 40, -570); ctx.lineTo(-400 + k * 40, -610); ctx.lineTo(-380 + k * 40, -610); ctx.lineTo(-400 + k * 40, -570); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  // Panneau lumineux au-dessus du Duplicateur
  const count = Math.min(1024, Math.floor(180 + t * 140));
  ctx.fillStyle = '#05060d'; ctx.fillRect(-300, -550, 600, 96);
  ctx.fillStyle = march ? '#2a0610' : '#071e2c'; ctx.fillRect(-294, -544, 588, 84);
  ctx.font = "italic 900 34px 'Exo 2', sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = march ? '#ff1744' : '#22e4ff';
  if (!march || Math.sin(t * 8) > -0.5) ctx.fillText(march ? 'ORDRE : ANÉANTIR TATOUNE' : `COPIES : ${count}`, 0, -502);
  // Duplicateur
  cineDuplicator(t);
  // Sol
  ctx.fillStyle = '#0a0c1d'; ctx.fillRect(v.x0, -80, v.x1 - v.x0, v.y1 + 80);
  ctx.strokeStyle = 'rgba(255,46,136,0.12)'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let k = -16; k <= 16; k++) { ctx.moveTo(k * 70, -80); ctx.lineTo(k * 260, v.y1 + 200); }
  for (let k = 1; k < 9; k++) { const y = -80 + k * k * 9; ctx.moveTo(v.x0, y); ctx.lineTo(v.x1, y); }
  ctx.stroke();
  // Projecteurs qui balaient le sol
  for (const [sx, ph] of [[-760, 0], [760, 2.1]]) {
    const tx = sx * 0.2 + Math.sin(t * 0.8 + ph) * 520;
    ctx.fillStyle = 'rgba(255,250,220,0.06)';
    ctx.beginPath(); ctx.moveTo(sx - 14, -720); ctx.lineTo(tx - 170, 330); ctx.lineTo(tx + 170, 330); ctx.lineTo(sx + 14, -720); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,250,220,0.07)'; ellipse(tx, 330, 170, 40); ctx.fill();
    ctx.fillStyle = '#05060d'; ctx.fillRect(sx - 26, -740, 52, 30);
    ctx.fillStyle = '#fffbe0'; ctx.fillRect(sx - 18, -716, 36, 8);
  }
  // Gyrophares rouges
  for (const sx of [-1080, 1080]) {
    const a = t * 5;
    ctx.fillStyle = 'rgba(255,23,68,0.12)';
    ctx.beginPath(); ctx.moveTo(sx, -420); ctx.arc(sx, -420, 520, a - 0.3, a + 0.3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#05060d'; circle(sx, -420, 22); ctx.fill();
    ctx.fillStyle = Math.sin(a * 2) > 0 ? '#ff1744' : '#8a0b20'; circle(sx, -420, 16); ctx.fill();
  }
  // Boss sur leurs socles
  for (const [key, x] of [['therese', -560], ['jeje', 560]]) {
    ctx.fillStyle = '#05060d'; ellipse(x, -24, 150, 38); ctx.fill();
    ctx.fillStyle = '#2b3152'; ellipse(x, -30, 142, 32); ctx.fill();
    ctx.strokeStyle = `rgba(255,46,136,${0.5 + 0.4 * Math.sin(t * 3 + x)})`; ctx.lineWidth = 5; ellipse(x, -30, 122, 25); ctx.stroke();
    cineEnemy(key, x, -130, 105, { x: x * 0.4, y: 1200 }, t * 0.15);
  }
  // Armée : du fond vers le devant, au pas (petits bonds synchronisés)
  const rows = cineArmy();
  const beat = march ? Math.abs(Math.sin(t * Math.PI * 2)) : 0;
  for (const row of rows) {
    const r = 30 * row.sc;
    for (const c of row.list) {
      if (c.x + r * 2 < v.x0 || c.x - r * 2 > v.x1) continue;
      const hop = march ? beat * r * 0.22 : Math.abs(Math.sin(t * 2 + c.ph * 6)) * r * 0.04;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(c.x, row.y + r * 0.92, r * 0.7, r * 0.2); ctx.fill();
      cineSprite(c.key, c.x, row.y - hop, r);
    }
  }
}
function cineDuplicator(t) {
  const x = 0, y = -260;
  // Tapis roulant
  ctx.fillStyle = '#05060d'; ctx.fillRect(-1300, -138, 2600, 40);
  ctx.fillStyle = '#232846'; ctx.fillRect(-1300, -132, 2600, 28);
  ctx.fillStyle = '#3a4170';
  const off = (t * 120) % 40;
  for (let k = -34; k < 34; k++) ctx.fillRect(k * 40 + (k < 0 ? -off : off), -128, 6, 20);
  // Clones imprimés qui glissent sur le tapis
  for (const b of cine.belt) {
    ctx.save();
    if (b.t < 0.25) { const k = cOut(b.t / 0.25, 2); ctx.translate(b.x, -160); ctx.scale(k, k); ctx.translate(-b.x, 160); }
    cineSprite('minival', b.x, -160, 26);
    ctx.restore();
  }
  // Machine
  ctx.fillStyle = '#05060d'; ctx.fillRect(x - 196, y - 136, 392, 262);
  ctx.fillStyle = '#232846'; ctx.fillRect(x - 188, y - 128, 376, 246);
  ctx.fillStyle = '#2e3459'; ctx.fillRect(x - 188, y - 128, 376, 22);
  ctx.fillStyle = '#05060d';
  ctx.beginPath(); ctx.moveTo(x - 120, y - 136); ctx.lineTo(x - 60, y - 230); ctx.lineTo(x + 60, y - 230); ctx.lineTo(x + 120, y - 136); ctx.closePath(); ctx.fill();
  // Cœur rose qui pulse
  const p = 0.5 + 0.5 * Math.sin(t * 7);
  ctx.fillStyle = `rgba(255,46,136,${0.2 + 0.2 * p})`; circle(x, y - 10, 92 + 10 * p); ctx.fill();
  ctx.fillStyle = '#05060d'; circle(x, y - 10, 70); ctx.fill();
  ctx.fillStyle = '#ff2e88'; circle(x, y - 10, 60); ctx.fill();
  ctx.save(); ctx.translate(x, y - 10); ctx.rotate(t * 2);
  ctx.strokeStyle = '#ffd6ea'; ctx.lineWidth = 6; ctx.setLineDash([22, 14]);
  circle(0, 0, 44); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
  ctx.fillStyle = '#fff'; circle(x, y - 10, 14 + 5 * p); ctx.fill();
  // Tubes latéraux
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#05060d'; ctx.fillRect(x + s * 190 - 20, y - 90, 40, 200);
    ctx.fillStyle = 'rgba(34,228,255,0.4)'; ctx.fillRect(x + s * 190 - 14, y - 84, 28, 188);
    const lv = (t * 0.9 + (s > 0 ? 0.5 : 0)) % 1;
    ctx.fillStyle = '#22e4ff'; ctx.fillRect(x + s * 190 - 14, y + 104 - 188 * lv, 28, 10);
  }
  ctx.font = "italic 900 30px 'Exo 2', sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#05060d'; ctx.fillRect(x - 150, y + 82, 300, 40);
  ctx.fillStyle = '#ff2e88'; ctx.fillText('DUPLICATEUR', x, y + 103);
  // Sortie
  ctx.fillStyle = '#05060d'; ctx.fillRect(x - 50, y + 126, 100, 34);
  ctx.fillStyle = `rgba(255,255,255,${0.3 + 0.5 * (cine.beltT < 0.15 ? 1 : 0)})`; ctx.fillRect(x - 42, y + 130, 84, 26);
}
function cineUpdateBelt(dt) {
  cine.beltT += dt;
  if (cine.beltT > 0.55) {
    cine.beltT = 0;
    cine.belt.push({ x: 0, dir: cine.belt.length % 2 ? 1 : -1, t: 0 });
  }
  for (const b of cine.belt) { b.t += dt; b.x += b.dir * 120 * dt; }
  cine.belt = cine.belt.filter(b => Math.abs(b.x) < 1400);
}

// Devant la maison, sous la pluie (plan 8)
function cineYard(v, t) {
  cineSky(v, '#05071a', '#1b1240', -60);
  cineStars(v, t, 0.4);
  cineHill(980, -60, 0.6, t);
  ctx.fillStyle = '#0b0d22'; ctx.fillRect(v.x0, -60, v.x1 - v.x0, 260);
  cineTree(-760, 160, 1.6); cineTree(620, 160, 1.3);
  cineHouse(-330, 160, 1.6, t, false);
  ctx.fillStyle = 'rgba(255,207,107,0.12)'; ctx.fillRect(-372, 36, 84, 124); // porte ouverte : lumière chaude
  ctx.fillStyle = '#ffcf6b'; ctx.fillRect(-364, 44, 68, 116);
  // Sol mouillé avec reflets
  ctx.fillStyle = '#080a1a'; ctx.fillRect(v.x0, 160, v.x1 - v.x0, v.y1 - 160);
  ctx.fillStyle = 'rgba(255,207,107,0.16)'; ctx.fillRect(-364, 168, 68, 70);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let k = 0; k < 14; k++) ctx.fillRect(-900 + k * 140, 190 + (k % 3) * 26, 70, 3);
  cineFence(260, 520, 160, 1.1);
  cineGrass(v, 160, '#080a1a', t);
  // Flaques : la pluie y dessine des ronds qui s'élargissent
  ctx.lineWidth = 2;
  for (const [px, py, w] of [[-600, 240, 100], [200, 268, 130], [640, 222, 80]]) {
    ctx.fillStyle = 'rgba(120,140,230,0.09)'; ellipse(px, py, w, w * 0.16); ctx.fill();
    for (let k = 0; k < 3; k++) {
      const s = (((t * 0.9 + k / 3 + Math.abs(px) * 0.0007) % 1) + 1) % 1, ox = ((k * 37 + Math.abs(px)) % 60) - 30; // toujours entre 0 et 1 (px peut être négatif)
      ctx.strokeStyle = `rgba(190,205,255,${0.4 * (1 - s)})`;
      ellipse(px + ox * w / 100, py, 6 + s * w * 0.35, (6 + s * w * 0.35) * 0.18); ctx.stroke();
    }
  }
}

// Montage : gros plan sur une arme (Tatoune puis Loane), lignes de vitesse
function cineGearUp(who, t) {
  const L = who === 'loane', a = L ? Math.PI + 0.25 : -0.25;
  cineHero(who, 0, 0, 70, { aim: a });
  // Éclat au moment du rechargement
  if (t > 0.35 && t < 0.75) {
    const k = (t - 0.35) / 0.4, gx = (L ? -1 : 1) * 70 * 1.05, gy = 0;
    cineSparkle(gx, gy - 6, 26 * (1 - k) + 6, '#fff', 1 - k);
    cineSparkle(gx, gy - 6, 50 * k, L ? '#1de9b6' : '#5aa0ff', (1 - k) * 0.7);
  }
}

// Dernier plan : Tatoune et Loane à l'aube, la colline de Valentin à l'horizon
function cineDawn(v, t) {
  cineSky(v, '#2a1250', '#ff8a50', 40);
  const g = ctx.createRadialGradient(0, 40, 20, 0, 40, 520);
  g.addColorStop(0, 'rgba(255,230,150,0.9)'); g.addColorStop(0.25, 'rgba(255,170,90,0.35)'); g.addColorStop(1, 'rgba(255,140,80,0)');
  ctx.fillStyle = g; ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, 40 - v.y0);
  // Rayons du soleil qui tournent lentement (aplats pâles)
  ctx.save(); ctx.translate(0, 30); ctx.rotate(t * 0.04);
  ctx.fillStyle = 'rgba(255,235,170,0.07)';
  ctx.beginPath();
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; ctx.moveTo(0, 0); ctx.arc(0, 0, 1100, a, a + 0.13); ctx.closePath(); }
  ctx.fill();
  ctx.restore();
  for (const [cx, cy, w] of [[-560, -250, 300], [380, -320, 360], [660, -150, 220], [-160, -380, 200]]) { // nuages dorés
    cineCloud(cx + t * 8, cy, w, 'rgba(120,50,110,0.85)', 'rgba(255,180,120,0.9)');
  }
  ctx.fillStyle = 'rgba(255,243,196,0.25)'; circle(0, 30, 92); ctx.fill();
  ctx.fillStyle = '#fff3c4'; circle(0, 30, 70); ctx.fill();
  cineHill(0, 50, 0.55, t, false);
  // Oiseaux au loin
  ctx.strokeStyle = '#2a1640'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let k = 0; k < 5; k++) {
    const bx = -800 + ((t * 55 + k * 70) % 1700), by = -210 + (k % 3) * 24 + Math.sin(t * 1.5 + k) * 6, f = Math.sin(t * 9 + k * 1.3) * 6, w = 12;
    ctx.moveTo(bx - w, by - f); ctx.quadraticCurveTo(bx - w * 0.4, by - 4 - f * 0.3, bx, by);
    ctx.quadraticCurveTo(bx + w * 0.4, by - 4 - f * 0.3, bx + w, by - f);
  }
  ctx.stroke(); ctx.lineCap = 'butt';
  ctx.fillStyle = '#2a1640';
  ctx.beginPath(); ctx.moveTo(v.x0, 60); ctx.quadraticCurveTo(-500, 0, -260, 50); ctx.quadraticCurveTo(300, 20, v.x1, 60); ctx.lineTo(v.x1, v.y1); ctx.lineTo(v.x0, v.y1); ctx.closePath(); ctx.fill();
  // Crête au premier plan
  ctx.fillStyle = '#120b24';
  ctx.beginPath(); ctx.moveTo(v.x0, 210); ctx.quadraticCurveTo(0, 150, v.x1, 210); ctx.lineTo(v.x1, v.y1); ctx.lineTo(v.x0, v.y1); ctx.closePath(); ctx.fill();
  // Herbes qui ondulent dans le vent
  ctx.strokeStyle = '#120b24'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let x = Math.floor(v.x0 / 26) * 26; x < v.x1; x += 26) {
    const by = 210 - 60 * (1 - (x / 1200) ** 2) * 0.5 - 2, h = 22 + (Math.abs(x * 7) % 18), sw = Math.sin(t * 3 + x * 0.02) * 9 + 8;
    ctx.moveTo(x, by + 6); ctx.quadraticCurveTo(x + sw * 0.4, by - h * 0.5, x + sw, by - h);
  }
  ctx.stroke(); ctx.lineCap = 'butt';
  // Les deux héros, armes levées
  cineHero('tatoune', -95, 120, 74, { aim: Math.PI + 0.22 });
  cineHero('loane', 95, 120, 74, { aim: -0.22 });
}

/* Liste des plans.
 * dur : durée (s) · cam : images clés de la caméra · enter : transition d'entrée (fade, flash, whip, cut)
 * text : narration (absente : on garde celle du plan précédent)
 * vivid : couleurs vives, sans l'étalonnage « film » (à partir du moment où Tatoune et Loane passent à l'action)
 * chain : enchaîne seul sur le plan suivant, sans attendre « Suivant » (montage en plusieurs plans)
 * slow : le plan est ralenti d'autant (durée, caméra et événements), pour laisser le temps de lire la narration
 * at : événements [temps, fonction] · draw(t, v, cam) : dessin dans le repère de la scène · over(t) : par-dessus, repère écran */
function cineShots() {
  const slow = S => {
    const k = S.slow || 1;
    S.dur *= k;
    S.cam = S.cam.map(([t, ...rest]) => [t * k, ...rest]);
    if (S.at) S.at = S.at.map(([t, f]) => [t * k, f]);
    return S;
  };
  return [
    {
      dur: 8, slow: 1.95, enter: 'fade',
      text: 'Dans une petite maison vivait une famille bruyante et joyeuse. Mais sous la colline d\'en face, quelqu\'un ne supportait pas de les entendre rire.',
      cam: [[0, -430, -40, 1.8], [2.4, -400, -40, 1.65], [6.8, 330, -70, 1.1], [8, 350, -75, 1.12]],
      at: [[0, () => playMusic('intro1')], [3.3, () => cineThunder(590, -700, -170)], [6.1, () => cineThunder(180, -700, -40)]],
      draw(t, v) {
        cineSky(v, '#05071a', '#1d1442', 120);
        cineStars(v, t);
        cineMoon(-120, -330, 46);
        for (let k = 0; k < 5; k++) { // nuages qui passent devant la lune
          const cx = ((t * 18 + k * 260) % 1400) - 700;
          cineCloud(cx, -330 + (k % 2) * 40, 270, '#0d0f2a', 'rgba(150,140,220,0.3)');
        }
        ctx.fillStyle = '#0d1030';
        ctx.beginPath(); ctx.moveTo(v.x0, 120); ctx.quadraticCurveTo(-200, 10, 120, 90); ctx.quadraticCurveTo(500, 40, v.x1, 120); ctx.closePath(); ctx.fill();
        cineDrawBolt();
        cineHill(440, 120, 1, t);
        cineTree(-700, 120, 1); cineTree(-210, 120, 0.9); cineTree(-90, 120, 1.05);
        cineHouse(-430, 120, 1, t, false); // fenêtres allumées, sans les têtes
        cineFence(-650, -585, 120, 0.8); cineFence(-275, -235, 120, 0.8);
        ctx.fillStyle = '#06081a'; ctx.fillRect(v.x0, 118, v.x1 - v.x0, v.y1 - 118);
        cineGrass(v, 118, '#06081a', t);
        ctx.strokeStyle = 'rgba(255,207,107,0.18)'; ctx.lineWidth = 16; // petit chemin
        ctx.beginPath(); ctx.moveTo(-430, 124); ctx.quadraticCurveTo(-200, 200, -320, 400); ctx.stroke();
      },
      rain: 1,
    },
    {
      dur: 8.5, slow: 1.9, enter: 'fade',
      text: 'C\'est là que vivait Valentin le Techno-Sorcier. Depuis longtemps, il observait cette famille : chacun y était doué dans un domaine. Les modèles parfaits pour une armée de clones.',
      cam: [[0, 0, -300, 3.1], [1.4, 0, -300, 2.9], [4.6, 0, -50, 1.05], [8.5, 0, -30, 1.15]],
      draw(t, v) { cineOffice(v, t, false); },
    },
    {
      dur: 6.5, slow: 1.6, enter: 'flash',
      text: '« Des originaux parfaits pour mes clones… Et en prime, plus personne ne rira jamais dans cette maison ! »',
      cam: [[0, 0, -10, 1.9, -0.07], [0.5, 0, -25, 2.15, -0.09], [6.5, 0, -45, 2.6, -0.12]],
      at: [[0, () => { playMusic('intro2'); playSfx('boss'); cine.shake = 14; }], [0.9, () => { cine.shake = 10; }], [2.4, () => { cine.shake = 8; }]],
      draw(t, v) { cineOffice(v, t, true); },
      over(t) { cineComic('MOUAHAHA !', t - 0.6, cine.W * 0.73, cine.H * 0.3, -0.12); },
    },
    {
      dur: 9, slow: 2, enter: 'fade',
      text: 'Par une nuit d\'orage, il enleva toute la famille et la plongea dans un profond sommeil, enfermée dans des capsules de verre : Capucine, Adélaïde, tante Thérèse… et Jéjé. Mais Tatoune avait réussi à lui glisser entre les doigts.',
      cam: [[0, -640, 0, 1.75, 0.03], [8.6, 320, 0, 1.7, -0.02], [9, 330, 0, 1.7, -0.02]],
      at: [[0.4, () => playSfx('heartbeat', 0.7)], [1.3, () => playSfx('heartbeat', 0.6)], [4.4, () => playSfx('heartbeat', 0.6)], [5.3, () => playSfx('heartbeat', 0.5)]],
      draw(t, v, cam) { cineCapsules(v, t, cam); },
    },
    {
      dur: 5, slow: 1.4, enter: 'whip',
      text: 'Toute la famille ? Pas tout à fait… Une capsule était vide.',
      cam: [[0, 480, 0, 1.5, 0], [1.6, 640, -10, 1.75, 0.05], [5, 650, -15, 1.9, 0.06]],
      at: [[1.4, () => { cine.shake = 8; playSfx('hitWall', 0.8, 0.8); }]],
      draw(t, v, cam) { cineCapsules(v, t + 9, cam); },
    },
    {
      dur: 8, slow: 1.3, enter: 'fade',
      text: 'Avec sa machine, le Duplicateur, il se clona lui-même et chaque membre de la famille. Encore. Et encore. Et encore…',
      cam: [[0, 0, -420, 1.9], [1.8, 0, -380, 1.75], [6.6, 0, 20, 0.88], [8, 0, 30, 0.86]],
      update(dt) { cineUpdateBelt(dt); },
      draw(t, v) { cineHangar(v, t, false); },
    },
    {
      dur: 7.5, slow: 1.85, enter: 'whip',
      text: 'Des centaines de copies au même visage… mais au regard vide. Elles n\'obéissent qu\'à un seul ordre : anéantir Tatoune, le dernier à lui résister… et à rire encore.',
      cam: [[0, -950, 300, 2.25, 0.04], [7.5, 950, 290, 2.25, -0.04]],
      update(dt) {
        cineUpdateBelt(dt);
        const b = Math.floor(cine.t * 2); // un pas toutes les demi-secondes (secousse seule, sans son)
        if (b !== cine.beat && !cine.wait) { cine.beat = b; cine.shake = Math.max(cine.shake, 3); }
      },
      draw(t, v) { cineHangar(v, t + 8, true); },
    },
    {
      dur: 14, enter: 'fade',
      at: [[0, () => playMusic(null)]], // la musique se coupe en fondu
      text: 'Mais Valentin avait oublié une chose : Loane, elle, avait réussi à s\'échapper. Elle courut sous la pluie retrouver Tatoune pour tout lui raconter.',
      cam: [[0, 760, 30, 1.6], [3, 40, 20, 1.5], [14, -30, 10, 1.75]],
      draw(t, v) {
        cineYard(v, t);
        const k = cOut(t / 3, 2), lx = cLerp(1150, 70, k), running = t < 3;
        if (running && Math.floor(t * 6) !== cine.dust) { cine.dust = Math.floor(t * 6); cine.fx.push({ x: lx + 30, y: 162, t: 0, kind: 'dust' }); }
        cineFx();
        cineHero('tatoune', -170, 105, 62, { lookX: t < 1.2 ? 0 : 1, lookY: t < 1.2 ? 1 : 0.15 });
        cineHero('loane', lx, 105, 62, { lookX: -1, lookY: 0.1, moving: running, walk: t * 16 });
        if (t > 3.4 && t < 8.6) cineBubble('Tatoune ! Valentin a enlevé toute la famille !', lx, 105 - 62 * 2.2, t - 3.4);
        if (t > 8.5) cineBubble('Alors on va les chercher.', -170, 105 - 62 * (equippedHat() ? 2.3 : 1.6), t - 8.5);
      },
      rain: 0.6,
    },
    {
      dur: 3, enter: 'whip', chain: true, vivid: true,
      text: 'Tatoune n\'hésita pas une seconde. Loane non plus. Même arme, même courage : ensemble, ils iraient chercher leur famille.',
      cam: [[0, 50, 10, 3.4, -0.08], [3, 62, 10, 4.1, -0.13]],
      at: [[0, () => playMusic('game')], [0.35, () => { playSfx('reload', 2); cine.shake = 6; }]],
      under(t) { ctx.fillStyle = '#0b1d4a'; ctx.fillRect(0, 0, cine.W, cine.H); cineSpeedLines('rgba(90,160,255,0.35)', t); },
      draw(t) { cineGearUp('tatoune', t); },
    },
    {
      dur: 3, enter: 'whip', chain: true, vivid: true,
      cam: [[0, -50, 10, 3.4, 0.08], [3, -62, 10, 4.1, 0.13]],
      at: [[0.35, () => { playSfx('reload', 2); cine.shake = 6; }]],
      under(t) { ctx.fillStyle = '#073a33'; ctx.fillRect(0, 0, cine.W, cine.H); cineSpeedLines('rgba(29,233,182,0.35)', t); },
      draw(t) { cineGearUp('loane', t); },
    },
    {
      dur: 2.4, slow: 2, enter: 'whip', split: true, vivid: true,
      cam: [[0, 0, 0, 1, 0], [2.4, 0, 0, 1, 0]],
      at: [[0.1, () => { cine.shake = 10; playSfx('punch', 0.6, 1.1); }]],
      over(t) { cineSplit(t); },
    },
    {
      dur: 11, enter: 'flash', vivid: true,
      text: 'Tatoune et Loane, toujours partants pour l\'aventure !',
      cam: [[0, 0, 60, 0.85, 0], [5, 0, 10, 1.2, -0.02], [11, 0, 0, 1.3, -0.025]],
      at: [[4.6, () => { playSfx('levelup'); cine.shake = 16; cineFlash(0.6); }]],
      draw(t, v) { cineDawn(v, t); },
      over(t) { cineTitle(t - 4.6); },
      leaves: true,
    },
  ].map(slow);
}

/* ---------- Effets par-dessus (repère écran) ---------- */
function cineComic(txt, t, x, y, rot) {
  if (t < 0) return;
  const k = t < 0.25 ? cOut(t / 0.25, 2) * 1.25 : 1 + 0.25 * Math.max(0, 1 - (t - 0.25) / 0.2);
  const s = Math.min(cine.W, cine.H * 1.6) / 1000;
  ctx.save();
  ctx.translate(x + Math.sin(t * 40) * 3, y);
  ctx.rotate(rot + Math.sin(t * 9) * 0.03);
  ctx.scale(k * s, k * s);
  ctx.font = "italic 900 92px 'Exo 2', sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#05060d'; ctx.lineWidth = 18; ctx.strokeText(txt, 6, 6);
  ctx.strokeText(txt, 0, 0);
  ctx.fillStyle = '#ff2e88'; ctx.fillText(txt, 4, 4);
  ctx.fillStyle = '#ffe23f'; ctx.fillText(txt, 0, 0);
  ctx.restore();
}
// Bulle de parole (repère de la scène)
function cineBubble(txt, x, top, t) {
  const a = clamp(t / 0.2, 0, 1);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = "italic 800 17px 'Exo 2', 'Segoe UI', sans-serif";
  const w = ctx.measureText(txt).width + 26, h = 34, bx = x - w / 2, by = top - h - 14 + (1 - a) * 10;
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#05060d'; ctx.lineWidth = 3;
  roundRectPath(bx, by, w, h, 11); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 8, by + h - 1); ctx.lineTo(x, by + h + 11); ctx.lineTo(x + 8, by + h - 1); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 8, by + h); ctx.lineTo(x, by + h + 11); ctx.lineTo(x + 8, by + h); ctx.stroke();
  ctx.fillStyle = '#05060d'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(txt, x, by + h / 2 + 1);
  ctx.restore();
}
// Écran partagé en diagonale : Tatoune à gauche, Loane à droite, en très gros plan
function cineSplit(t) {
  const W = cine.W, H = cine.H, s = cine.s, slide = cOut(t / 0.35, 3), push = 1 + Math.min(t, 4.8) * 0.06; // le zoom s'arrête en fin de plan (attente de « Suivant »)
  const half = (who, color, lines, side) => {
    ctx.save();
    ctx.beginPath();
    if (side < 0) { ctx.moveTo(0, 0); ctx.lineTo(W * 0.56, 0); ctx.lineTo(W * 0.44, H); ctx.lineTo(0, H); }
    else { ctx.moveTo(W * 0.56, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H); ctx.lineTo(W * 0.44, H); }
    ctx.closePath(); ctx.clip();
    ctx.fillStyle = color; ctx.fillRect(0, 0, W, H);
    cineSpeedLines(lines, t + (side > 0 ? 0.5 : 0), 30);
    ctx.translate(W / 2 + side * W * 0.24 + side * (1 - slide) * W * 0.5, H * 0.62);
    ctx.scale(s * 4.4 * push, s * 4.4 * push);
    cineHero(who, 0, 0, 40, { lookX: -side * 0.45, lookY: 0.9 });
    ctx.restore();
  };
  half('tatoune', '#0b1d4a', 'rgba(90,160,255,0.3)', -1);
  half('loane', '#073a33', 'rgba(29,233,182,0.3)', 1);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(W * 0.56, -10); ctx.lineTo(W * 0.44, H + 10); ctx.stroke();
  ctx.strokeStyle = '#05060d'; ctx.lineWidth = 4; ctx.stroke();
}
// Titre du jeu qui s'écrase à l'écran
const cineLogo = new Image();
cineLogo.src = 'assets/logo.png';
function cineTitle(t) {
  if (t < 0 || !cineLogo.complete || !cineLogo.naturalWidth) return;
  const k = t < 0.3 ? 2.4 - 1.5 * cOut(t / 0.3, 2) : 0.9 + 0.04 * Math.sin(Math.min(1, (t - 0.3) / 0.5) * Math.PI);
  const w = Math.min(cine.W * 0.5, 720) * k, h = w * cineLogo.naturalHeight / cineLogo.naturalWidth;
  ctx.save();
  ctx.globalAlpha = clamp(t / 0.15, 0, 1);
  ctx.translate(cine.W / 2, cine.H * 0.28);
  ctx.rotate(-0.04);
  ctx.drawImage(cineLogo, -w / 2, -h / 2, w, h);
  ctx.restore();
}

/* Étalonnage « film » : couleurs ternies, légère teinte chaude, noirs délavés, grain, bord sombre.
 * Les couleurs passent par le filtre CSS du canvas (classe « graded », voir style.css) : une seule passe faite
 * par la carte graphique, au lieu de quatre modes de fusion plein écran recalculés à chaque image (très lents
 * sur un petit portable). Le grain et la vignette sont de simples copies d'images préparées une fois. */
const CINE_GRAIN = 0.05;  // opacité du grain
let cineNoise = null;
function cineGrade(g, vivid = false) {
  const W = cine.W, H = cine.H;
  cine.cv.classList.toggle('graded', !vivid); // vivid : couleurs d'origine, seul le grain reste
  if (!cineNoise) { // petite texture de bruit, faite une seule fois puis répétée
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), img = x.createImageData(128, 128);
    for (let k = 0; k < img.data.length; k += 4) { const v = Math.random() * 255; img.data[k] = img.data[k + 1] = img.data[k + 2] = v; img.data[k + 3] = 255; }
    x.putImageData(img, 0, 0);
    cineNoise = g.createPattern(c, 'repeat');
  }
  g.save();
  g.globalAlpha = CINE_GRAIN;
  g.translate(Math.random() * 128, Math.random() * 128); // le grain bouge à chaque image
  g.fillStyle = cineNoise; g.fillRect(-128, -128, W + 128, H + 128);
  g.restore();
  // Bord sombre (vignette) : dégradé radial dessiné une fois par taille d'écran, puis recopié
  if (!cine.vignette) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    const vg = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
    x.fillStyle = vg; x.fillRect(0, 0, W, H);
    cine.vignette = c;
  }
  g.drawImage(cine.vignette, 0, 0);
}

// Particules : poussière (course de Loane)
function cineFx() {
  for (const f of cine.fx) {
    const k = f.t / 0.6;
    ctx.fillStyle = `rgba(160,170,210,${0.35 * (1 - k)})`;
    circle(f.x + k * 30, f.y - k * 16, 8 + k * 14); ctx.fill();
  }
}
// Pluie (repère écran) : quelques traits inclinés qui tombent, en un seul tracé
function cineRain(amount, dt) {
  const W = cine.W, H = cine.H;
  ctx.strokeStyle = 'rgba(170,190,255,0.32)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  const n = Math.floor(cine.rain.length * amount);
  for (let k = 0; k < n; k++) {
    const d = cine.rain[k];
    d.y += d.v * dt; d.x -= d.v * 0.25 * dt;
    if (d.y > 1.1) { d.y -= 1.2; d.x = Math.random() * 1.3; }
    if (d.x < -0.1) d.x += 1.3;
    const x = d.x * W, y = d.y * H;
    ctx.moveTo(x, y); ctx.lineTo(x - d.l * 0.25 * H, y + d.l * H);
  }
  ctx.stroke();
}
// Feuilles portées par le vent (dernier plan)
function cineLeaves(t) {
  const W = cine.W, H = cine.H, rnd = cSeed(7);
  for (let k = 0; k < 16; k++) {
    const sp = 0.12 + rnd() * 0.15, ph = rnd(), y0 = rnd();
    const x = ((ph + t * sp) % 1.2 - 0.1) * W, y = (y0 * 0.7 + 0.1) * H + Math.sin(t * 2 + k) * 24;
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * 3 + k);
    ctx.fillStyle = k % 3 ? '#ff9e5e' : '#ffd36b';
    ellipse(0, 0, 7, 3.5); ctx.fill();
    ctx.restore();
  }
}

/* ---------- Lecture ---------- */
function playCinematic(onDone) {
  cineResize();
  cine.calm = calmMotion();
  cine.shots = cineShots();
  cine.onDone = onDone;
  cine.prevState = state;
  cine.i = -1;
  cine.endT = -1;
  cineShowNext(false);
  $('cine-skip').classList.toggle('hidden', !cineCanSkip()); // « Passer » : seulement si elle a déjà été vue en entier
  cine.text.textContent = '';
  const rnd = cSeed(3);
  cine.stars = Array.from({ length: 110 }, () => ({ x: rnd() * 3200 - 1600, y: rnd() * 900 - 900, s: 1 + rnd() * 2.2, tw: 1 + rnd() * 3, ph: rnd() * 6 }));
  cine.rain = Array.from({ length: 140 }, () => ({ x: Math.random() * 1.3, y: Math.random() * 1.2 - 0.1, v: 1.4 + Math.random() * 0.8, l: 0.03 + Math.random() * 0.03 }));
  cine.belt = []; cine.beltT = 0; cine.fx = [];
  cineBuildSprites();
  mouse.down = false;
  state = 'cinematic';
  showOnly(cine.el);
  cine.el.classList.remove('ending');
  cineNext();
  cine.last = performance.now();
  cancelAnimationFrame(cine.raf);
  cine.raf = requestAnimationFrame(cineFrame);
}

function cineShowNext(on) {
  cine.wait = on;
  // Dernier plan : le bouton invite à lancer la partie
  if (on) $('cine-next-label').textContent = cine.i === cine.shots.length - 1 ? 'Partir à l\'aventure' : 'Suivant';
  cine.nextBtn.classList.toggle('hidden', !on);
}

function cineNext() {
  if (cine.endT >= 0) return; // fondu de fin déjà lancé
  cineShowNext(false);
  if (cine.i === cine.shots.length - 1) { cine.endT = 0; return; } // dernier plan : fondu au noir, puis fin
  cine.i++;
  if (cine.i >= cine.shots.length) { endCinematic(true); return; } // regardée jusqu'au bout
  const S = cine.shots[cine.i];
  cine.t = 0;
  S.fired = 0;
  if (S.text) { // narration : toute la phrase d'un coup, en fondu
    cine.text.textContent = S.text;
    cine.text.classList.remove('show'); void cine.text.offsetWidth; cine.text.classList.add('show');
  }
  cine.enter = S.enter;
  if (S.enter === 'flash') cineFlash(0.9);
  if (S.enter === 'whip') { cine.whip = 1; playSfx('page', 0.6, 1.4); }
}

function cineSkipShot() {
  if (state === 'cinematic') cineNext();
}

/* full : la cinématique a été regardée jusqu'au bout. Passée avant la fin (Échap, « Passer »), elle ne compte pas :
 * elle se rejouera à la prochaine partie en mode Histoire, et le joueur reste « au premier lancement »
 * (Personnages, Boutique, Succès et Encyclopédie verrouillés, voir pagesLocked dans menu.js). */
function endCinematic(full = false) {
  if (state !== 'cinematic') return;
  cancelAnimationFrame(cine.raf);
  cine.bolt = null; cine.flash = 0; cine.shake = 0;
  cineShowNext(false);
  if (full && !SAVE.introSeen) { SAVE.introSeen = true; persist(); }
  state = cine.prevState === 'cinematic' ? 'menu' : cine.prevState;
  const done = cine.onDone;
  cine.onDone = null;
  cine.el.classList.add('hidden');
  if (done) done();
}

function cineFrame(now) {
  if (state !== 'cinematic') return;
  const dt = clamp((now - cine.last) / 1000, 0, 0.05); // jamais négatif (horloge de l'image un peu en retard sur performance.now)
  cine.last = now;
  cineResize();
  const S = cine.shots[cine.i];
  cine.t += dt;
  // Événements du plan
  if (S.at) while (S.fired < S.at.length && cine.t >= S.at[S.fired][0]) S.at[S.fired++][1]();
  if (S.update) S.update(dt);
  for (const f of cine.fx) f.t += dt;
  cine.fx = cine.fx.filter(f => f.t < 0.6);
  if (cine.bolt) cine.bolt.t += dt;

  const g = cine.g, savedCtx = ctx, savedT = ANIM_T;
  ctx = g;
  ANIM_T = cine.t;
  try {
    g.setTransform(cine.dpr, 0, 0, cine.dpr, 0, 0);
    g.fillStyle = '#000'; g.fillRect(0, 0, cine.W, cine.H);
    if (S.under) S.under(cine.t);
    const cam = cineCam(S, cine.t);
    const sh = cine.calm ? 0 : cine.shake;
    cine.shake = Math.max(0, cine.shake - dt * 30);
    const whipX = cine.whip > 0 ? cine.whip * cine.whip * cine.W * 0.5 : 0;
    cine.whip = Math.max(0, cine.whip - dt / 0.28);
    if (S.draw) {
      g.save();
      g.translate(cine.W / 2 + (Math.random() - 0.5) * sh + whipX, cine.H * CINE_MID_Y + (Math.random() - 0.5) * sh);
      g.scale(cine.s * cam.z, cine.s * cam.z);
      g.rotate(cam.r);
      g.translate(-cam.x, -cam.y);
      S.draw(cine.t, cineView(cam), cam);
      g.restore();
    }
    if (S.over) S.over(cine.t);
    if (S.rain) cineRain(S.rain, dt);
    if (S.leaves) cineLeaves(cine.t);
    // Transition « fouet » : traînées horizontales pendant l'arrivée du plan
    if (whipX > 1) {
      g.fillStyle = 'rgba(255,255,255,0.22)';
      const rnd = cSeed(cine.i * 31);
      for (let k = 0; k < 14; k++) g.fillRect(0, rnd() * cine.H, cine.W, 2 + rnd() * 10 * cine.whip);
    }
    // Entrée en fondu depuis le noir
    if (cine.enter === 'fade' && cine.t < 0.6) { g.fillStyle = `rgba(0,0,0,${1 - cine.t / 0.6})`; g.fillRect(0, 0, cine.W, cine.H); }
    // Éclair / flash blanc
    if (cine.flash > 0) {
      g.globalAlpha = cine.flash; g.fillStyle = cine.flashColor; g.fillRect(0, 0, cine.W, cine.H); g.globalAlpha = 1;
      cine.flash = Math.max(0, cine.flash - dt * 3.2);
    }
    // Fin : fondu au noir, lancé par « Suivant » sur le dernier plan
    if (cine.endT >= 0) { g.fillStyle = `rgba(0,0,0,${clamp(cine.endT / CINE_FADE_END, 0, 1)})`; g.fillRect(0, 0, cine.W, cine.H); }
    cineGrade(g, !!S.vivid); // grain + vignette (les couleurs : filtre CSS du canvas)
  } finally {
    ctx = savedCtx;
    ANIM_T = savedT;
  }
  // Plan terminé : l'image continue de vivre (la caméra reste sur sa dernière position) et « Suivant » apparaît
  if (cine.endT >= 0) { cine.endT += dt; if (cine.endT >= CINE_FADE_END) { endCinematic(true); return; } }
  else if (S.chain) { if (cine.t >= S.dur) cineNext(); }
  else if (!cine.wait && cine.t >= Math.max(CINE_NEXT_MIN, S.dur - CINE_NEXT_EARLY)) cineShowNext(true);
  if (state === 'cinematic') cine.raf = requestAnimationFrame(cineFrame);
}

// Seuls les boutons réagissent au clic : cliquer ailleurs ne change pas de plan
$('cine-skip').addEventListener('click', () => { if (cineCanSkip()) endCinematic(); });
cine.nextBtn.addEventListener('click', () => cineSkipShot());

// À lancer avant le dialogue de la partie en mode Histoire, tant qu'elle n'a pas été vue en entier
const shouldPlayIntro = () => !SAVE.introSeen;
// On ne peut passer la cinématique (bouton « Passer », Échap / Entrée, Start) qu'après l'avoir vue une fois en entier
const cineCanSkip = () => !!SAVE.introSeen;
