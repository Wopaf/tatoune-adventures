'use strict';

/* =====================================================================
 *  Les deux chats (en bas à gauche de l'écran, pendant la partie)
 *  - le Maine Coon gris-bleu dort tout le temps (respiration + « z z z ») ;
 *  - le tigré brun clair est réveillé : ses yeux suivent le curseur, il cligne,
 *    remue la queue et commente la partie dans une petite bulle ; il porte le chapeau et les lunettes
 *    du personnage principal (Tatoune en Histoire, le personnage choisi en Survivor).
 *
 *  game.js appelle : catReset() au début d'une partie, catEvent(nom) quand
 *  il se passe quelque chose, catsUpdate(dt) à chaque image, drawCats() au rendu.
 * ===================================================================== */
const CAT_LINE = '#15161d';

/* Répliques par événement. Une réplique est tirée au hasard. */
const CAT_LINES = {
  start:    ['C\'est parti ! Je surveille tes arrières.', 'Bonne chance ! Moi je reste là, au chaud.', 'Allez, montre-leur qui est le patron !'],
  wave:     ['Encore une vague ? Ils ne se fatiguent jamais…', 'Vague suivante. Tu tiens le coup ?', 'Ils sont de plus en plus nombreux, non ?'],
  boss:     ['Attention, un gros arrive !', 'Oh oh… celui-là a l\'air méchant.', 'Boss en vue ! Je me cache derrière le canapé.'],
  final:    ['C\'est Valentin ! Courage !', 'Le Techno-Sorcier en personne… vas-y, Tatoune !'],
  bossdown: ['Bien joué ! Il est tombé !', 'Bravo ! Je savais que tu y arriverais.', 'Trop fort ! Il a mangé la poussière.'],
  lowhp:    ['Attention, tu n\'as presque plus de vie !', 'Cherche un cœur, vite !', 'Aïe aïe aïe… fais attention !'],
  hit:      ['Ouille !', 'Esquive avec Espace !', 'Ça pique, hein ?'],
  heal:     ['Miam, un cœur !', 'Ça va mieux ?'],
  box:      ['Un coffre ! Je veux voir ce qu\'il y a dedans !', 'Ooh, un coffre tout brillant !'],
  levelup:  ['Niveau supérieur ! Choisis bien.', 'Tu deviens de plus en plus fort !'],
  kills:    ['Quel carnage ! Continue comme ça.', 'Tu en as déjà eu une sacrée pile !', 'Impressionnant !'],
  idle:     ['Tu fais une pause ? Ils arrivent…', 'Hé ! Bouge un peu !'],
  chat:     ['Il ronfle encore, celui-là…', 'Tu crois qu\'il y a des croquettes après ?', 'Je pourrais t\'aider, mais j\'ai la flemme.',
             'Chut… ne réveille pas mon frère.', 'Tu vises bien, pour un humain.', 'Miaou. Enfin… je veux dire : bravo.'],
};
/* Priorité : les événements importants passent même si le chat vient de parler */
const CAT_PRIORITY = { boss: 1, final: 1, bossdown: 1, lowhp: 1 };
/* Chance de commenter un événement courant (pour ne pas parler tout le temps) */
const CAT_CHANCE = { wave: 0.5, hit: 0.12, heal: 0.6, levelup: 0.35, kills: 1, box: 1, idle: 1, chat: 1, start: 1 };
const CAT_GAP = 9;            // secondes minimum entre deux répliques normales
const CAT_SAME_GAP = 25;      // secondes minimum avant de répéter le même événement
const CAT_SHOW = 3.6;         // durée d'affichage d'une bulle

const cat = { since: 99, last: {}, bubbleT: 0, chatT: 0, blinkT: 3, eyes: { x: 0, y: 0 } };
const catBubble = document.getElementById('cat-bubble');

function catReset() {
  cat.since = 99; cat.last = {}; cat.bubbleT = 0;
  cat.chatT = rand(35, 55);
  catBubble.classList.add('hidden');
  setTimeout(() => catEvent('start'), 1200);
}

function catEvent(name) {
  if (!G || state !== 'playing' || !CAT_LINES[name]) return;
  const prio = CAT_PRIORITY[name];
  if (!prio) {
    if (cat.since < CAT_GAP) return;
    if (Math.random() > (CAT_CHANCE[name] ?? 1)) return;
  }
  if (G.time - (cat.last[name] ?? -99) < (prio ? 6 : CAT_SAME_GAP)) return;
  cat.last[name] = G.time;
  cat.since = 0;
  cat.bubbleT = CAT_SHOW;
  catBubble.textContent = pick(CAT_LINES[name]);
  catBubble.classList.remove('hidden');
  catBubble.style.animation = 'none'; void catBubble.offsetWidth; catBubble.style.animation = '';
}

function catsUpdate(dt) {
  cat.since += dt;
  if (cat.bubbleT > 0) {
    cat.bubbleT -= dt;
    if (cat.bubbleT <= 0) catBubble.classList.add('hidden');
  }
  // Bavardage de temps en temps, et remarque si Tatoune reste immobile
  cat.chatT -= dt;
  if (cat.chatT <= 0) { cat.chatT = rand(40, 70); catEvent('chat'); }
  if (player && player.moving) player.catIdle = 0;
  else if (player) {
    player.catIdle = (player.catIdle || 0) + dt;
    if (player.catIdle > 7) { player.catIdle = -20; catEvent('idle'); }
  }
}

function catHideBubble() { catBubble.classList.add('hidden'); cat.bubbleT = 0; }

/* ---------- Dessin ---------- */
function catEar(x, y, s, dir, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.55 * dir, y + s * 0.2);
  ctx.lineTo(x + s * 0.1 * dir, y - s * 0.75);
  ctx.lineTo(x + s * 0.55 * dir, y + s * 0.05);
  ctx.closePath(); ctx.fill(); ctx.stroke();
}

/* Contour « poilu » : ellipse bordée de petites touffes (n bosses, amp = hauteur des touffes) */
function fluffyEllipse(cx, cy, rx, ry, n, amp, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a0 = (i / n) * TAU, a1 = ((i + 0.5) / n) * TAU, a2 = ((i + 1) / n) * TAU;
    const p = (a, e) => {
      const x = Math.cos(a) * (rx + e), y = Math.sin(a) * (ry + e);
      return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)];
    };
    const [x0, y0] = p(a0, 0), [x1, y1] = p(a1, amp), [x2, y2] = p(a2, 0);
    if (i === 0) ctx.moveTo(x0, y0);
    if (i < n) ctx.quadraticCurveTo(x1, y1, x2, y2);
  }
  ctx.closePath();
}

/* « z » du chat endormi, dessiné une fois en grand (CAT_Z_FONT px, dans un carré de CAT_Z_BOX px).
 * Préparé seulement quand la police Exo 2 est chargée, pour ne pas garder une police de secours. */
const CAT_Z_FONT = 48, CAT_Z_BOX = 72;
let catZImg = null;
function catZImage() {
  if (catZImg) return catZImg;
  const font = `italic 900 ${CAT_Z_FONT}px 'Exo 2', sans-serif`;
  if (!document.fonts || !document.fonts.check(font)) return null;
  const c = document.createElement('canvas'); c.width = c.height = CAT_Z_BOX;
  const g = c.getContext('2d');
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#9fd8ff';
  g.fillText('z', CAT_Z_BOX / 2, CAT_Z_BOX / 2);
  return (catZImg = c);
}

/* Chat endormi : Maine Coon gris-bleu à poil long, roulé en boule
 * (gros poils, collerette crème, queue très touffue, oreilles à plumets). x, y = sol au centre ; k = échelle */
function drawSleepyCat(x, y, k, t) {
  const fur = '#8f7f70', dark = '#5f5147', cream = '#dccfb6'; // gris-brun (un peu marron)
  const breathe = 1 + Math.sin(t * 1.8) * 0.045;
  ctx.lineWidth = 2.4 * k; ctx.strokeStyle = CAT_LINE; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // Ombre
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(x, y, 50 * k, 7 * k, 0, 0, TAU); ctx.fill();
  // Corps poilu (respire)
  ctx.fillStyle = fur;
  fluffyEllipse(x + 6 * k, y - 21 * k * breathe, 40 * k, 20 * k * breathe, 18, 3.2 * k);
  ctx.fill(); ctx.stroke();
  // Rayures tigrées sombres sur le dos
  ctx.strokeStyle = dark; ctx.lineWidth = 3.2 * k;
  for (const dx of [0, 12, 24, 35]) {
    ctx.beginPath(); ctx.moveTo(x + dx * k, y - 39 * k * breathe); ctx.quadraticCurveTo(x + (dx + 6) * k, y - 30 * k, x + (dx - 1) * k, y - 21 * k); ctx.stroke();
  }
  // Mèche claire sur le flanc
  ctx.strokeStyle = 'rgba(230,225,215,.55)'; ctx.lineWidth = 4 * k;
  ctx.beginPath(); ctx.moveTo(x + 14 * k, y - 14 * k); ctx.quadraticCurveTo(x + 26 * k, y - 18 * k, x + 36 * k, y - 12 * k); ctx.stroke();
  // Queue très touffue enroulée devant (contour, fourrure, bout plus sombre)
  ctx.strokeStyle = CAT_LINE; ctx.lineWidth = 19 * k;
  ctx.beginPath(); ctx.moveTo(x + 44 * k, y - 11 * k); ctx.quadraticCurveTo(x + 10 * k, y + 6 * k, x - 30 * k, y - 6 * k); ctx.stroke();
  ctx.strokeStyle = fur; ctx.lineWidth = 14 * k; ctx.stroke();
  ctx.strokeStyle = dark; ctx.lineWidth = 9 * k;
  ctx.beginPath(); ctx.moveTo(x - 6 * k, y + 0.5 * k); ctx.quadraticCurveTo(x - 20 * k, y - 1 * k, x - 30 * k, y - 6 * k); ctx.stroke();
  ctx.strokeStyle = CAT_LINE; ctx.lineWidth = 2.4 * k;
  // Tête posée sur les pattes, collerette crème autour
  const hx = x - 26 * k, hy = y - 23 * k;
  ctx.fillStyle = cream;
  fluffyEllipse(hx + 1 * k, hy + 7 * k, 19 * k, 11 * k, 12, 2.6 * k);
  ctx.fill(); ctx.stroke();
  catEar(hx - 10 * k, hy - 10 * k, 14 * k, -1, fur);
  catEar(hx + 9 * k, hy - 12 * k, 14 * k, 1, fur);
  // Plumets au bout des oreilles (typiques du Maine Coon)
  ctx.lineWidth = 1.6 * k;
  ctx.beginPath(); ctx.moveTo(hx - 9 * k, hy - 20 * k); ctx.lineTo(hx - 11 * k, hy - 26 * k);
  ctx.moveTo(hx + 10 * k, hy - 22 * k); ctx.lineTo(hx + 12 * k, hy - 28 * k); ctx.stroke();
  ctx.lineWidth = 2.4 * k;
  ctx.fillStyle = fur;
  fluffyEllipse(hx, hy, 17 * k, 15 * k, 12, 1.8 * k, -0.15);
  ctx.fill(); ctx.stroke();
  // « M » sombre sur le front et museau crème
  ctx.strokeStyle = dark; ctx.lineWidth = 2.2 * k;
  ctx.beginPath(); ctx.moveTo(hx - 7 * k, hy - 7 * k); ctx.lineTo(hx - 4 * k, hy - 12 * k); ctx.lineTo(hx - 1 * k, hy - 8 * k);
  ctx.lineTo(hx + 2 * k, hy - 13 * k); ctx.lineTo(hx + 5 * k, hy - 8 * k); ctx.stroke();
  ctx.fillStyle = cream;
  ctx.beginPath(); ctx.ellipse(hx - 0.5 * k, hy + 6 * k, 7 * k, 4.5 * k, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = CAT_LINE;
  // Yeux fermés + nez
  ctx.lineWidth = 2 * k;
  ctx.beginPath(); ctx.arc(hx - 7 * k, hy - 1 * k, 4 * k, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(hx + 6 * k, hy - 2 * k, 4 * k, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.fillStyle = '#d98b8b';
  ctx.beginPath(); ctx.moveTo(hx - 3 * k, hy + 4 * k); ctx.lineTo(hx + 2 * k, hy + 4 * k); ctx.lineTo(hx - 0.5 * k, hy + 7 * k); ctx.closePath(); ctx.fill();
  // « z z z » qui montent : un seul « z » préparé dans une image, agrandi en montant
  // (avant : une police de taille différente à chaque image, que le navigateur redessinait à chaque fois)
  const z = catZImage();
  for (let i = 0; i < 3; i++) {
    const p = ((t * 0.45 + i / 3) % 1), size = (10 + p * 10) * k, zx = hx + (6 + p * 22) * k, zy = hy - (26 + p * 38) * k;
    ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9;
    if (z) { const s = size * CAT_Z_BOX / CAT_Z_FONT; ctx.drawImage(z, zx - s / 2, zy - s / 2, s, s); continue; }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; // police pas encore chargée : texte direct, en attendant
    ctx.fillStyle = '#9fd8ff'; ctx.font = `italic 900 ${size}px 'Exo 2', sans-serif`;
    ctx.fillText('z', zx, zy);
  }
  ctx.globalAlpha = 1;
}

/* Chat réveillé : tigré argenté à poil court et rayures noires, assis ;
 * ses yeux (jaune-vert) suivent le curseur. x, y = sol au centre */
function drawAwakeCat(x, y, k, t) {
  ctx.lineWidth = 2.4 * k; ctx.strokeStyle = CAT_LINE; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const fur = '#a99381', light = '#d8cab9', stripe = '#30251d'; // tigré brun clair
  // Ombre
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(x, y, 30 * k, 6 * k, 0, 0, TAU); ctx.fill();
  // Queue qui remue, annelée de noir, bout noir
  const sway = Math.sin(t * 2.4) * 10 * k;
  const tail = () => { ctx.beginPath(); ctx.moveTo(x + 16 * k, y - 8 * k); ctx.quadraticCurveTo(x + 44 * k, y - 10 * k, x + 38 * k + sway, y - 46 * k); };
  ctx.lineWidth = 11 * k; tail(); ctx.stroke();
  ctx.strokeStyle = fur; ctx.lineWidth = 6.5 * k; tail(); ctx.stroke();
  ctx.strokeStyle = stripe; ctx.lineWidth = 6.5 * k; ctx.setLineDash([4 * k, 5 * k]); tail(); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = stripe; ctx.beginPath(); ctx.arc(x + 38 * k + sway, y - 46 * k, 3.6 * k, 0, TAU); ctx.fill();
  ctx.strokeStyle = CAT_LINE; ctx.lineWidth = 2.4 * k;
  // Corps assis
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.ellipse(x, y - 26 * k, 24 * k, 27 * k, 0, 0, TAU); ctx.fill();
  // Rayures noires du corps (découpées à la forme du corps)
  ctx.save(); ctx.clip();
  ctx.strokeStyle = stripe; ctx.lineWidth = 3.4 * k;
  for (const dy of [-44, -34, -24, -14]) {
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(x + s * 25 * k, y + dy * k); ctx.quadraticCurveTo(x + s * 15 * k, y + (dy + 6) * k, x + s * 11 * k, y + (dy + 2) * k); ctx.stroke();
    }
  }
  ctx.restore();
  ctx.beginPath(); ctx.ellipse(x, y - 26 * k, 24 * k, 27 * k, 0, 0, TAU); ctx.stroke();
  // Poitrail clair avec colliers sombres
  ctx.fillStyle = light;
  ctx.beginPath(); ctx.ellipse(x, y - 22 * k, 11 * k, 17 * k, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = stripe; ctx.lineWidth = 2.2 * k;
  for (const dy of [-34, -27]) { ctx.beginPath(); ctx.moveTo(x - 9 * k, y + dy * k); ctx.quadraticCurveTo(x, y + (dy + 4) * k, x + 9 * k, y + dy * k); ctx.stroke(); }
  ctx.strokeStyle = CAT_LINE; ctx.lineWidth = 2.4 * k;
  // Pattes avant rayées
  for (const dx of [-8, 8]) {
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.ellipse(x + dx * k, y - 3 * k, 7 * k, 5 * k, 0, 0, TAU); ctx.fill(); ctx.stroke();
  }
  // Tête
  const hx = x, hy = y - 62 * k;
  catEar(hx - 13 * k, hy - 12 * k, 15 * k, -1, fur);
  catEar(hx + 13 * k, hy - 12 * k, 15 * k, 1, fur);
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.ellipse(hx, hy, 22 * k, 19 * k, 0, 0, TAU); ctx.fill(); ctx.stroke();
  // Museau et joues plus clairs
  ctx.fillStyle = light;
  ctx.beginPath(); ctx.ellipse(hx, hy + 8 * k, 11 * k, 7 * k, 0, 0, TAU); ctx.fill();
  // « M » et rayures noires du front, traits sur les joues
  ctx.strokeStyle = stripe; ctx.lineWidth = 2.4 * k;
  ctx.beginPath(); ctx.moveTo(hx - 9 * k, hy - 8 * k); ctx.lineTo(hx - 5 * k, hy - 16 * k); ctx.lineTo(hx, hy - 9 * k); ctx.lineTo(hx + 5 * k, hy - 16 * k); ctx.lineTo(hx + 9 * k, hy - 8 * k); ctx.stroke();
  for (const dx of [-3, 3]) { ctx.beginPath(); ctx.moveTo(hx + dx * k, hy - 18.5 * k); ctx.lineTo(hx + dx * k, hy - 12 * k); ctx.stroke(); }
  for (const sd of [-1, 1]) {
    for (const dy of [1, 6]) { ctx.beginPath(); ctx.moveTo(hx + sd * 21 * k, hy + dy * k); ctx.quadraticCurveTo(hx + sd * 17 * k, hy + (dy - 1) * k, hx + sd * 13 * k, hy + (dy + 1) * k); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(hx + sd * 14 * k, hy - 2 * k); ctx.lineTo(hx + sd * 20 * k, hy - 4 * k); ctx.stroke(); // trait au coin de l'œil
  }
  ctx.strokeStyle = CAT_LINE;
  // Yeux : suivent le curseur, clignent de temps en temps
  const dx = mouse.x - hx, dy = mouse.y - hy, d = Math.hypot(dx, dy) || 1;
  const tx = (dx / d) * 3.6 * k * Math.min(1, d / 120), ty = (dy / d) * 3.2 * k * Math.min(1, d / 120);
  cat.eyes.x += (tx - cat.eyes.x) * 0.3; cat.eyes.y += (ty - cat.eyes.y) * 0.3;
  const blink = (t % 4.2) < 0.13;
  for (const ex of [-8.5, 8.5]) {
    const cx = hx + ex * k, cy = hy - 1 * k;
    if (blink) {
      ctx.lineWidth = 2 * k;
      ctx.beginPath(); ctx.moveTo(cx - 5 * k, cy); ctx.lineTo(cx + 5 * k, cy); ctx.stroke();
      continue;
    }
    ctx.lineWidth = 1.6 * k;
    ctx.fillStyle = '#d7cf7e'; // jaune-vert pâle
    ctx.beginPath(); ctx.ellipse(cx, cy, 6 * k, 6.5 * k, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = CAT_LINE;
    ctx.beginPath(); ctx.ellipse(cx + cat.eyes.x, cy + cat.eyes.y, 2.3 * k, 4.6 * k, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(cx + cat.eyes.x - 1.2 * k, cy + cat.eyes.y - 2 * k, 1.1 * k, 0, TAU); ctx.fill();
  }
  // Nez rosé, bouche, moustaches
  ctx.fillStyle = '#c98585';
  ctx.beginPath(); ctx.moveTo(hx - 3 * k, hy + 6 * k); ctx.lineTo(hx + 3 * k, hy + 6 * k); ctx.lineTo(hx, hy + 9.5 * k); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 1.5 * k;
  ctx.beginPath(); ctx.moveTo(hx, hy + 9.5 * k); ctx.quadraticCurveTo(hx - 3 * k, hy + 13 * k, hx - 6 * k, hy + 11 * k); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hx, hy + 9.5 * k); ctx.quadraticCurveTo(hx + 3 * k, hy + 13 * k, hx + 6 * k, hy + 11 * k); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.1 * k;
  for (const s of [-1, 1]) {
    for (const wy of [-1.5, 1, 3.5]) {
      ctx.beginPath(); ctx.moveTo(hx + s * 9 * k, hy + 7 * k); ctx.lineTo(hx + s * 28 * k, hy + (7 + wy * 1.6) * k); ctx.stroke();
    }
  }
  const hatOn = drawCatGear(hx, hy, k);
  return { headX: hx, headTop: hy - (hatOn ? 38 : 26) * k }; // avec un chapeau, la bulle monte un peu
}

/* Chapeau et lunettes du personnage principal sur le chat qui parle :
 * Tatoune en mode Histoire, le personnage choisi en Survivor (equippedHat / equippedGlasses passent par gearOf).
 * Mêmes dessins que sur les têtes : origine au centre de la tête, u = demi-hauteur de la tête. */
function drawCatGear(hx, hy, k) {
  const gl = typeof equippedGlasses === 'function' ? equippedGlasses() : null;
  const hat = typeof equippedHat === 'function' ? equippedHat() : null;
  if (hat) { // posé sur le haut du crâne, entre les oreilles
    const u = 21 * k;
    ctx.save(); ctx.translate(hx, hy - 4 * k); drawHat(hat, u, false); ctx.restore();
  }
  if (gl) { // les verres tombent sur ses yeux (±8,5 k ; yeux des lunettes à ±0,29 u, 0,095 u sous le centre) ; devant le chapeau
    const u = 8.5 * k / GL_EYE_X;
    ctx.save(); ctx.translate(hx, hy - 1 * k - GL_EYE_Y * u); drawGlasses(gl, u, false); ctx.restore();
  }
  return !!hat;
}

/* Dessin des deux chats, en coordonnées écran (appelé à la fin du rendu) */
// Les chats ont leur propre petit canvas (au-dessus du vignetage CSS, qui couvre le canvas du jeu)
const catCanvas = document.getElementById('cats-canvas');
const catCtx = catCanvas.getContext('2d');
const CAT_W = 300, CAT_H = 230; // taille CSS du canvas (voir #cats-canvas)
let catDpr = 0, catsShown = false;
// Efface les chats (écrans où ils ne sont pas dessinés : repère, salle de jeux, mort…). Ne travaille qu'une fois.
function clearCats() {
  if (!catsShown) return;
  catsShown = false;
  catCtx.setTransform(1, 0, 0, 1, 0, 0); catCtx.clearRect(0, 0, catCanvas.width, catCanvas.height);
}
function drawCats() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (dpr !== catDpr) { catDpr = dpr; catCanvas.width = Math.round(CAT_W * dpr); catCanvas.height = Math.round(CAT_H * dpr); }
  catsShown = true; clearCats(); catsShown = true;
  const k = clamp(Math.min(VW, VH * 1.6) / 1500, 0.6, 1.05);
  const t = performance.now() / 1000;
  const groundY = CAT_H - 2 * k; // les chats sont posés sur le bord bas de l'écran
  const mainCtx = ctx;
  ctx = catCtx; // les fonctions de dessin des chats utilisent ctx
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  try {
    drawSleepyCat(70 * k, groundY, k, t);
    var head = drawAwakeCat(128 * k, groundY, k, t); // collé au chat endormi
  } finally { ctx = mainCtx; }
  head.headTop += VH - CAT_H; // repère du petit canvas -> repère de l'écran
  // La bulle se place au-dessus du chat réveillé
  catBubble.style.left = Math.max(8, head.headX - 28 * k) + 'px';
  catBubble.style.bottom = (VH - head.headTop + 10) + 'px';
}
