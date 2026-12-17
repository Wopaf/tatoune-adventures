'use strict';

/* =====================================================================
 *  Coffre de boss : dessin (aussi utilisé en jeu) et fenêtre d'ouverture
 *
 *  Style « coffre-fort futuriste » : acier blindé brossé aux coins coupés, renforts d'angle,
 *  boulons, bande de danger jaune, fentes lumineuses cyan qui s'allument avec la charge,
 *  serrure-cadran avec jauge en segments et cœur d'énergie. Pas de flou (portable léger).
 *
 *  Déroulé de l'ouverture :
 *  1. drop   : le coffre tombe et s'écrase (écrasement + poussière) ;
 *  2. charge : on tape dessus pour le charger (il se charge aussi tout seul) :
 *              il sursaute, les néons s'allument, la jauge de la serrure se remplit ;
 *  3. open   : le coffre explose, la grande animation de récompense prend tout l'écran (fx.js) ;
 *  4. item   : l'objet (chapeau / tenue) est dans le losange ;
 *     coins  : « Suivant » → même animation, dorée, avec les pièces gagnées.
 * ===================================================================== */
const CHEST_DROP = 0.42;      // durée de la chute (s)
const CHEST_AUTO = 2.6;       // temps pour que le coffre se charge tout seul (s)
const CHEST_TAP = 0.2;        // charge ajoutée par clic
const CHEST_OPEN_HOLD = 0.7;  // temps entre l'explosion et l'apparition du bouton (s)

const CW = 460, CH = 350;          // taille du canvas de la fenêtre
const C_CX = CW / 2, C_BASE = 282; // milieu du bas du coffre dans la fenêtre
const CHEST_W = 176, CHEST_H = 88; // taille du coffre (repère : milieu du bas)

const CHEST_OUT = '#05060d';
const CHEST_BITS = ['#b4bfcc', '#737f8e', '#3b4451', '#22e4ff', '#ffffff', '#ffd21f']; // éclats du coffre (acier, cyan, jaune) et confettis
const C_BLUE = '#3d8bff';           // bleu d'accent du coffre (remplace l'ancien rose)

const chest = {
  raf: 0, last: 0, clock: 0,
  phase: 'idle', t: 0, result: null, revealed: false,
  charge: 0, y: 0, rot: 0, rotV: 0, wob: 0, sq: 0, sqV: 0, shake: 0,
  parts: [], rings: [],
};

/* =====================================================================
 *  Dessin du coffre (repère : milieu du bas du coffre)
 *  o.charge : 0 → 1, allume les fentes lumineuses et remplit la jauge de la serrure
 *  o.open   : couvercle parti, on voit l'intérieur lumineux
 *  o.t      : temps (s) pour les pulsations
 * ===================================================================== */
// Coque : rectangle aux coins coupés (blindage)
const CHEST_CUT = 12;
function chestBodyPath(g) {
  const w = CHEST_W / 2, h = CHEST_H, c = CHEST_CUT;
  g.beginPath();
  g.moveTo(-w + c, -h); g.lineTo(w - c, -h); g.lineTo(w, -h + c); g.lineTo(w, -c);
  g.lineTo(w - c, 0); g.lineTo(-w + c, 0); g.lineTo(-w, -c); g.lineTo(-w, -h + c);
  g.closePath();
}

// Fente lumineuse cyan (s'allume avec la charge). Pas de flou : un trait large et pâle sous un trait fin.
function chestLightSlot(g, x1, y, x2, charge) {
  g.lineCap = 'round';
  g.strokeStyle = '#0b1018'; g.lineWidth = 7;
  g.beginPath(); g.moveTo(x1, y); g.lineTo(x2, y); g.stroke();
  const on = 0.25 + 0.75 * charge;
  g.strokeStyle = `rgba(34, 228, 255, ${0.25 * on})`; g.lineWidth = 9;
  g.beginPath(); g.moveTo(x1, y); g.lineTo(x2, y); g.stroke();
  g.strokeStyle = `rgba(140, 245, 255, ${on})`; g.lineWidth = 3;
  g.beginPath(); g.moveTo(x1, y); g.lineTo(x2, y); g.stroke();
}

// Boulon d'acier
function chestBolt(g, x, y, r = 3.6) {
  g.fillStyle = '#dfe6ee'; g.strokeStyle = CHEST_OUT; g.lineWidth = 1.6;
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.beginPath(); g.arc(x + r * 0.25, y + r * 0.25, r * 0.45, 0, TAU); g.fill();
}

// Renfort d'angle en acier sombre, le long du coin coupé (sx, sy : ±1 pour choisir le coin)
function chestCornerGuard(g, sx, sy, top) {
  const w = CHEST_W / 2, c = CHEST_CUT, y0 = sy < 0 ? top : 0, d = -sy; // d : vers l'intérieur (vertical)
  g.lineJoin = 'miter';
  g.strokeStyle = '#252b34'; g.lineWidth = 9;
  g.beginPath();
  g.moveTo(sx * (w - 4), y0 + d * (c + 20));
  g.lineTo(sx * (w - 4), y0 + d * (c + 1));
  g.lineTo(sx * (w - c - 1), y0 + d * 4);
  g.lineTo(sx * (w - c - 22), y0 + d * 4);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(sx * (w - 7), y0 + d * (c + 18));
  g.lineTo(sx * (w - 7), y0 + d * (c + 2));
  g.lineTo(sx * (w - c - 2), y0 + d * 7);
  g.lineTo(sx * (w - c - 20), y0 + d * 7);
  g.stroke();
  g.lineJoin = 'round';
}

function drawChest(g, o = {}) {
  const charge = o.charge || 0, t = o.t || 0;
  const w = CHEST_W, h = CHEST_H, top = -h;
  g.save();
  g.lineJoin = 'round'; g.lineCap = 'round';

  // Intérieur lumineux (derrière le bord avant)
  if (o.open) {
    const inner = g.createRadialGradient(0, top, 4, 0, top, w / 2);
    inner.addColorStop(0, '#ffffff');
    inner.addColorStop(0.45, '#9ff6ff');
    inner.addColorStop(1, '#1d6bff');
    g.fillStyle = inner;
    g.strokeStyle = CHEST_OUT; g.lineWidth = 5;
    g.beginPath(); g.ellipse(0, top + 2, w / 2 - 4, 15, 0, 0, TAU); g.fill(); g.stroke();
  }

  // Coque en acier
  const body = g.createLinearGradient(0, top, 0, 0);
  body.addColorStop(0, '#b4bfcc');
  body.addColorStop(0.5, '#737f8e');
  body.addColorStop(1, '#3b4451');
  g.fillStyle = body;
  chestBodyPath(g); g.fill();

  g.save();
  chestBodyPath(g); g.clip();
  // Acier brossé : fines lignes horizontales
  g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1;
  for (let y = top + 4; y < 0; y += 6) { g.beginPath(); g.moveTo(-w / 2, y); g.lineTo(w / 2, y); g.stroke(); }
  // Reflet du haut
  g.fillStyle = 'rgba(255,255,255,.2)';
  g.fillRect(-w / 2, top, w, 5);
  // Bande de danger jaune et noire, en bas
  g.fillStyle = '#ffd21f';
  g.fillRect(-w / 2, -19, w, 11);
  g.fillStyle = CHEST_OUT;
  for (let x = -w / 2 - 20; x < w / 2 + 20; x += 16) {
    g.beginPath();
    g.moveTo(x, -19); g.lineTo(x + 8, -19); g.lineTo(x - 3, -8); g.lineTo(x - 11, -8);
    g.closePath(); g.fill();
  }
  g.fillRect(-w / 2, -20, w, 2.5);
  g.fillRect(-w / 2, -9, w, 2.5);
  // Socle sombre
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(-w / 2, -7, w, 7);
  g.restore();

  // Jointures des plaques de blindage (creux sombre + arête claire)
  for (const s of [-1, 1]) {
    g.strokeStyle = 'rgba(5,6,13,.6)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(s * 40, top + 6); g.lineTo(s * 40, -21); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(s * 42, top + 6); g.lineTo(s * 42, -21); g.stroke();
  }

  // Plaques latérales : fentes lumineuses et boulons
  for (const s of [-1, 1]) {
    chestLightSlot(g, s * 54, top + 28, s * (w / 2 - 22), charge);
    chestLightSlot(g, s * 54, top + 44, s * (w / 2 - 22), charge);
    for (const bx of [s * 50, s * (w / 2 - 14)]) for (const by of [top + 14, -28]) chestBolt(g, bx, by);
  }

  // Renforts d'angle
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) chestCornerGuard(g, sx, sy, top);

  g.strokeStyle = CHEST_OUT; g.lineWidth = 5;
  chestBodyPath(g); g.stroke();

  // Module de serrure : plaque centrale, cadran de coffre-fort, jauge de charge en segments, cœur d'énergie
  const plate = g.createLinearGradient(0, top + 6, 0, -22);
  plate.addColorStop(0, '#606b78');
  plate.addColorStop(1, '#2b323c');
  g.fillStyle = plate;
  g.beginPath(); g.roundRect(-32, top + 6, 64, h - 28, 6); g.fill();
  g.strokeStyle = CHEST_OUT; g.lineWidth = 3.5; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(-28, top + 9); g.lineTo(28, top + 9); g.stroke();

  const ly = top + 36, lr = 21;
  g.fillStyle = '#161b22';
  g.beginPath(); g.arc(0, ly, lr, 0, TAU); g.fill();
  g.strokeStyle = CHEST_OUT; g.lineWidth = 3; g.stroke();
  g.strokeStyle = '#8994a2'; g.lineWidth = 2;
  g.beginPath(); g.arc(0, ly, lr - 2.5, 0, TAU); g.stroke();
  // Jauge : 12 segments qui s'allument avec la charge
  const SEG = 12;
  g.lineWidth = 4; g.lineCap = 'butt';
  for (let i = 0; i < SEG; i++) {
    const a0 = -Math.PI / 2 + i * TAU / SEG + 0.07, a1 = a0 + TAU / SEG - 0.14;
    g.strokeStyle = i < Math.round(charge * SEG) ? '#5ff1ff' : '#2b3644';
    g.beginPath(); g.arc(0, ly, lr - 7.5, a0, a1); g.stroke();
  }
  g.lineCap = 'round';
  // Cœur d'énergie hexagonal, qui bat plus vite avec la charge
  const pulse = 1 + 0.12 * Math.sin(t * (6 + 14 * charge)) * (0.3 + charge);
  if (charge > 0.02) {
    g.fillStyle = `rgba(34, 228, 255, ${0.3 * charge})`;
    g.beginPath(); g.arc(0, ly, 12 * pulse, 0, TAU); g.fill();
  }
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + i * TAU / 6, r = 7.5 * pulse;
    g.lineTo(Math.cos(a) * r, ly + Math.sin(a) * r);
  }
  g.closePath();
  const core = g.createRadialGradient(0, ly, 0, 0, ly, 8);
  core.addColorStop(0, charge > 0.02 ? '#ffffff' : '#7fa2b4');
  core.addColorStop(1, charge > 0.02 ? '#22c8ff' : '#1d4256');
  g.fillStyle = core; g.fill();
  g.strokeStyle = CHEST_OUT; g.lineWidth = 2; g.stroke();

  // Couvercle posé (fermé)
  if (!o.open) {
    g.save();
    g.translate(0, top);
    drawChestLid(g, charge, t);
    g.restore();
  }
  g.restore();
}

/* Couvercle blindé, bord supérieur biseauté. Repère : milieu du bord bas du couvercle */
function drawChestLid(g, charge = 0, t = 0) {
  const w = CHEST_W + 10, hw = w / 2;
  g.save();
  g.lineJoin = 'round';
  const path = () => {
    g.beginPath();
    g.moveTo(-hw, 0); g.lineTo(-hw, -14); g.lineTo(-hw + 16, -34);
    g.lineTo(hw - 16, -34); g.lineTo(hw, -14); g.lineTo(hw, 0);
    g.closePath();
  };
  const grd = g.createLinearGradient(0, -34, 0, 0);
  grd.addColorStop(0, '#d2dae3');
  grd.addColorStop(1, '#7c8794');
  g.fillStyle = grd;
  path(); g.fill();
  g.save();
  path(); g.clip();
  // Face supérieure biseautée, plus claire
  g.fillStyle = 'rgba(255,255,255,.22)';
  g.beginPath(); g.moveTo(-hw, -14); g.lineTo(-hw + 16, -34); g.lineTo(hw - 16, -34); g.lineTo(hw, -14); g.closePath(); g.fill();
  // Acier brossé
  g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1;
  for (let y = -32; y < 0; y += 5) { g.beginPath(); g.moveTo(-hw, y); g.lineTo(hw, y); g.stroke(); }
  // Rebord sombre
  g.fillStyle = '#2a313b';
  g.fillRect(-hw, -9, w, 9);
  g.restore();
  g.strokeStyle = CHEST_OUT; g.lineWidth = 5;
  path(); g.stroke();
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(-hw + 2, -14); g.lineTo(hw - 2, -14); g.stroke();
  g.beginPath(); g.moveTo(-hw + 2, -9); g.lineTo(hw - 2, -9); g.stroke();

  // Grilles d'aération de chaque côté
  g.strokeStyle = '#1c222a'; g.lineWidth = 3; g.lineCap = 'round';
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const x = s * (hw - 30 - k * 8);
    g.beginPath(); g.moveTo(x, -29); g.lineTo(x, -18); g.stroke();
  }
  // Arête centrale avec fente lumineuse
  const ridge = g.createLinearGradient(0, -36, 0, -14);
  ridge.addColorStop(0, '#8d98a6'); ridge.addColorStop(1, '#4a5360');
  g.fillStyle = ridge;
  g.beginPath(); g.roundRect(-30, -37, 60, 22, 5); g.fill();
  g.strokeStyle = CHEST_OUT; g.lineWidth = 3.5; g.stroke();
  chestLightSlot(g, -18, -26, 18, charge);
  // Boulons du rebord
  for (const bx of [-hw + 12, -44, 44, hw - 12]) chestBolt(g, bx, -4.5, 3);
  g.restore();
}

/* Coffre au sol en jeu (bonus lâché par un boss). (x, y) : milieu du bas, s : échelle */
function drawChestPickup(g, x, y, s, t) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  drawChest(g, { charge: 0.45 + 0.35 * Math.sin(t * 5), t });
  g.restore();
}

/* =====================================================================
 *  Fenêtre d'ouverture
 * ===================================================================== */
/* Icône d'un lot de coffres (boutique) : un coffre devant, les autres derrière */
function drawChestPackIcon(canvas, pack, size) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.height = size * dpr;
  canvas.style.width = canvas.style.height = size + 'px';
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  // x, y du bas du coffre et largeur, en part de la taille de l'icône (du fond vers l'avant)
  const spots = { 1: [[.5, .84, .8]], 3: [[.5, .55, .46], [.27, .88, .46], [.73, .88, .46]],
    5: [[.3, .45, .38], [.7, .45, .38], [.5, .67, .4], [.22, .9, .4], [.78, .9, .4]] }[pack.n];
  for (const [x, y, w] of spots) {
    g.save();
    g.translate(x * size, y * size);
    g.scale(w * size / CHEST_W, w * size / CHEST_W);
    drawChest(g);
    g.restore();
  }
}

const chestOpen = () => !$('chest-modal').classList.contains('hidden');

function openChestModal() {
  const r = openBox();
  if (!r) return;
  Object.assign(chest, {
    result: r, phase: 'drop', t: 0, clock: 0, revealed: false,
    charge: 0, y: -CH, rot: 0, rotV: 0, wob: 0, sq: 0, sqV: 0, shake: 0,
    parts: [], rings: [],
  });
  chest.last = performance.now();
  // Mise à jour immédiate de la page Personnages (la récompense est déjà enregistrée)
  renderCharacter(); refreshCoins(); refreshMenuChest(); refreshNewDots();
  if (state === 'shop') renderShop(); // ouvert depuis la boutique : nombre de coffres et objets à jour

  const m = $('chest-modal');
  m.classList.remove('opened');
  m.style.setProperty('--k', 0);
  m.querySelector('.ufx')?.remove();
  $('chest-actions').innerHTML = '';
  $('chest-left').textContent = SAVE.boxes > 0 ? `Encore ${SAVE.boxes} ${SAVE.boxes > 1 ? 'coffres' : 'coffre'}` : 'Dernier coffre';
  document.activeElement?.blur(); // Entrée ne doit pas rappuyer sur le bouton resté derrière
  showModal('chest-modal');
  sizeChestCanvas();
  cancelAnimationFrame(chest.raf);
  chest.raf = requestAnimationFrame(chestFrame);
}

function sizeChestCanvas() {
  const c = $('chest-canvas'), dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = CW * dpr; c.height = CH * dpr;
  c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
}

/* Clic sur la fenêtre pendant la charge : le coffre sursaute et se charge plus vite */
function chestTap() {
  if (chest.phase === 'drop') { chest.t = CHEST_DROP; return; } // on saute la chute
  if (chest.phase !== 'charge') return;
  chest.charge = Math.min(1, chest.charge + CHEST_TAP);
  chest.sqV -= 5 + 4 * chest.charge;               // écrasement
  chest.rotV += (Math.random() < 0.5 ? -1 : 1) * (3 + 4 * chest.charge);
  chest.shake = Math.max(chest.shake, 3 + 5 * chest.charge);
  playSfx('click');
  for (let i = 0; i < 6; i++) {
    const a = rand(0, TAU), sp = rand(120, 260);
    chest.parts.push(part('spark', C_CX + Math.cos(a) * 40, C_BASE - 50 + Math.sin(a) * 26, Math.cos(a) * sp, Math.sin(a) * sp - 80,
      pick(['#ffd21f', '#22e4ff', '#ffffff']), 0.45, { g: 300 }));
  }
}

function part(kind, x, y, vx, vy, color, life, extra) {
  return Object.assign({ kind, x, y, vx, vy, color, life, max: life, rot: rand(0, TAU), vr: rand(-9, 9), g: 900, size: 1 }, extra);
}

function chestFrame(now) {
  const m = $('chest-modal');
  if (m.classList.contains('hidden')) return; // fenêtre fermée : on arrête
  const dt = Math.min(0.05, (now - chest.last) / 1000);
  chest.last = now;
  chest.clock += dt;
  chest.t += dt;
  updateChest(dt);
  if (chest.revealed) return; // la suite est animée en CSS
  drawChestScene();
  chest.raf = requestAnimationFrame(chestFrame);
}

function updateChest(dt) {
  const c = chest;

  // Chute puis atterrissage
  if (c.phase === 'drop') {
    const k = Math.min(1, c.t / CHEST_DROP);
    c.y = -CH * (1 - k * k);
    if (k >= 1) chestLand();
  }

  // Charge : automatique + clics ; le coffre tremble de plus en plus
  if (c.phase === 'charge') {
    c.charge = Math.min(1, c.charge + dt / CHEST_AUTO);
    const k = c.charge;
    $('chest-modal').style.setProperty('--k', k.toFixed(3)); // les rayons du fond montent avec la charge
    c.wob = Math.sin(c.clock * 38) * 0.045 * k * k;
    c.y = -Math.abs(Math.sin(c.clock * 11)) * 9 * Math.max(0, k - 0.55) * 2.2;
    // L'énergie est aspirée vers la serrure
    if (Math.random() < 0.15 + 0.9 * k) {
      const a = rand(0, TAU), d = rand(150, 210);
      const x = C_CX + Math.cos(a) * d, y = C_BASE - 55 + Math.sin(a) * d * 0.7;
      chest.parts.push(part('streak', x, y, 0, 0, pick(['#22e4ff', '#ffffff', C_BLUE]), 0.5, { tx: C_CX, ty: C_BASE - 55, g: 0 }));
    }
    if (k >= 1) chestExplode();
  }

  if (c.phase === 'open' && c.t >= CHEST_OPEN_HOLD && !c.revealed) chestReveal();

  // Ressort d'écrasement / étirement et rotation
  c.sqV += (-260 * c.sq - 13 * c.sqV) * dt;
  c.sq += c.sqV * dt;
  c.rotV += (-240 * c.rot - 12 * c.rotV) * dt;
  c.rot += c.rotV * dt;
  if (c.phase !== 'charge') c.wob = 0;

  // Particules
  for (const p of c.parts) {
    if (p.kind === 'streak') { // aspirée vers la serrure
      p.x += (p.tx - p.x) * Math.min(1, dt * 7);
      p.y += (p.ty - p.y) * Math.min(1, dt * 7);
    } else {
      p.vy += p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    p.rot += p.vr * dt;
    p.life -= dt;
  }
  c.parts = c.parts.filter(p => p.life > 0);
  for (const r of c.rings) r.t += dt;
  c.rings = c.rings.filter(r => r.t < r.dur);

  c.shake = Math.max(0, c.shake - dt * 40);
}

function chestLand() {
  const c = chest;
  c.phase = 'charge'; c.t = 0; c.y = 0;
  c.sqV = -9;                // gros écrasement à l'impact
  c.shake = 10;
  playSfx('hit');
  for (let i = 0; i < 14; i++) { // nuages de poussière de chaque côté
    const s = i % 2 ? 1 : -1;
    chest.parts.push(part('dust', C_CX + s * rand(60, 100), C_BASE - rand(0, 10), s * rand(80, 220), rand(-90, -20),
      'rgba(180, 190, 230, .5)', rand(0.4, 0.7), { g: 120, size: rand(0.7, 1.3) }));
  }
  c.rings.push({ x: C_CX, y: C_BASE, r: 130, t: 0, dur: 0.35, color: '#ffffff', flat: true });
}

function chestExplode() {
  chest.phase = 'open'; chest.t = 0; chest.charge = 1;
  $('chest-modal').classList.add('opened'); // le coffre et le titre laissent la place à l'animation
  playSfx('chestOpen');
  if (chestItem(chest.result)) chestItemFx(); else chestCoinsFx(true);
}

const chestItem = r => r.hat || r.outfit || r.glasses; // objet gagné (null : seulement des pièces)

// Objet gagné : il s'écrase dans le losange, le coffre vole en éclats
function chestItemFx() {
  const r = chest.result, item = chestItem(r);
  playFx({
    color: '#22a7ff', hold: true, parent: $('chest-modal'), burst: CHEST_BITS, rise: ['sparkles'], sfx: false, // ChestOpen suffit (chestExplode)
    visual: fxCanvas(r.hat ? drawHatIcon : r.outfit ? drawOutfitIcon : drawGlassesIcon, item),
    title: `${item.name} <span>${unlockedWord(item.name)} !</span>`,
    sub: (r.hat ? 'Nouveau chapeau' : r.outfit ? 'Nouvelle tenue' : 'Nouvelles lunettes') + (item.shop ? '' : ' · objet secret'),
  });
}

// Pièces gagnées : même animation, en doré
function chestCoinsFx(explode) {
  playFx({
    color: '#ffc21f', hold: true, parent: $('chest-modal'), burst: explode ? CHEST_BITS : null, rise: ['coins'],
    visual: ico('coins'), title: `<span class="ufx-gain coins">+${chest.result.coins}</span>`, sub: 'Pièces d\'or',
    sfx: explode ? false : 'xp', // à l'ouverture, ChestOpen suffit (chestExplode)
  });
}

/* ---------- Scène ---------- */
function drawChestScene() {
  const g = $('chest-canvas').getContext('2d');
  const c = chest, t = c.clock;
  const saved = ctx;
  ctx = g;
  try {
    g.clearRect(0, 0, CW, CH);
    if (c.phase === 'open') return; // le coffre a volé en éclats
    g.save();
    g.translate((Math.random() - 0.5) * c.shake, (Math.random() - 0.5) * c.shake);

    // Halo derrière le coffre : grandit pendant la charge
    const k = c.phase === 'charge' ? c.charge : 0;
    const hx = C_CX, hy = C_BASE - CHEST_H + c.y + 20;
    const hr = 90 + 80 * k;
    const halo = g.createRadialGradient(hx, hy, 6, hx, hy, hr);
    halo.addColorStop(0, `rgba(34, 228, 255, ${0.18 + 0.4 * k})`);
    halo.addColorStop(1, 'rgba(34, 228, 255, 0)');
    g.fillStyle = halo;
    g.beginPath(); g.arc(hx, hy, hr, 0, TAU); g.fill();

    // Coffre et son ombre
    const lift = Math.min(1, -c.y / 200);
    g.fillStyle = `rgba(0, 0, 0, ${0.55 - 0.35 * lift})`;
    g.beginPath(); g.ellipse(C_CX, C_BASE + 6, (CHEST_W / 2 + 14) * (1 - 0.5 * lift) * (1 + c.sq), 15 * (1 - 0.5 * lift), 0, 0, TAU); g.fill();

    g.save();
    g.translate(C_CX, C_BASE + c.y);
    g.rotate(c.rot + c.wob);
    g.scale(1 + c.sq * 0.5, 1 - c.sq * 0.5);
    drawChest(g, { charge: c.charge, t });
    g.restore();

    // Ondes de choc
    for (const r of c.rings) {
      if (r.t < 0) continue;
      const e = r.t / r.dur, rad = r.r * (0.2 + 0.8 * (1 - Math.pow(1 - e, 2)));
      g.globalAlpha = 1 - e;
      g.strokeStyle = r.color; g.lineWidth = 8 * (1 - e) + 2;
      g.beginPath();
      if (r.flat) g.ellipse(r.x, r.y, rad, rad * 0.22, 0, 0, TAU);
      else g.arc(r.x, r.y, rad, 0, TAU);
      g.stroke();
      g.globalAlpha = 1;
    }

    drawChestParts(g);
    g.restore();

  } finally {
    ctx = saved;
  }
}

function drawChestParts(g) {
  for (const p of chest.parts) {
    const a = Math.max(0, Math.min(1, (p.life / p.max) * 2));
    g.save();
    g.globalAlpha = a;
    g.translate(p.x, p.y);
    g.rotate(p.rot);
    g.scale(p.size, p.size);
    if (p.kind === 'dust') {
      g.fillStyle = p.color;
      g.beginPath(); g.arc(0, 0, 12 * (1.4 - a * 0.4), 0, TAU); g.fill();
    } else if (p.kind === 'streak') {
      g.rotate(-p.rot);
      g.strokeStyle = p.color; g.lineWidth = 3; g.lineCap = 'round';
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy) || 1;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(-dx / d * 16, -dy / d * 16); g.stroke();
    } else {
      g.fillStyle = p.color;
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? 2.2 : 7.5, an = i * Math.PI / 4;
        g.lineTo(Math.cos(an) * r, Math.sin(an) * r);
      }
      g.closePath(); g.fill();
    }
    g.restore();
  }
}

/* ---------- Récompense ----------
   Étape 1 : l'objet (chapeau ou tenue) → « Suivant »
   Étape 2 : les pièces → « Merci ! » (ou coffre suivant) */
function chestReveal() {
  chest.revealed = true;
  if (!chestItem(chest.result)) { chestCoinsReady(); return; }
  chest.phase = 'item';
  chestActions([['Suivant ' + ico('chevron-right'), '', () => { chestCoinsFx(false); chestCoinsReady(); }]]);
}

function chestCoinsReady() {
  chest.phase = 'coins';
  bumpWallet('coins');
  const acts = [];
  if (SAVE.boxes > 0) acts.push([`${ico('gift')} Coffre suivant (${SAVE.boxes})`, 'secondary', openChestModal]);
  acts.push(['Merci !', '', closeModals]);
  chestActions(acts);
}

function chestActions(list) {
  const box = $('chest-actions');
  box.innerHTML = '';
  let last;
  for (const [html, cls, fn] of list) {
    const b = document.createElement('button');
    b.className = cls; b.innerHTML = html; b.onclick = fn;
    box.appendChild(b); last = b;
  }
  last.focus({ preventScroll: true });
}

$('chest-modal').addEventListener('pointerdown', e => {
  if (chest.phase !== 'charge' && chest.phase !== 'drop') return;
  chestTap();
  e.stopImmediatePropagation();
});
