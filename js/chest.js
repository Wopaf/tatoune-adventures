'use strict';

/* =====================================================================
 *  Coffre de boss : dessin (aussi utilisé en jeu) et fenêtre d'ouverture
 *
 *  Style « aventure néon » : coque bleu nuit cerclée de noir, couvercle rose,
 *  bande de danger jaune, coutures cyan qui s'allument, serrure-étoile.
 *
 *  Déroulé de l'ouverture :
 *  1. drop   : le coffre tombe et s'écrase (écrasement + poussière) ;
 *  2. charge : on tape dessus pour le charger (il se charge aussi tout seul) :
 *              il sursaute, les néons s'allument, la jauge de la serrure se remplit ;
 *  3. open   : le couvercle est éjecté, flash, ondes de choc, confettis, pièces, rayons BD ;
 *  4. item   : l'objet (chapeau / tenue) sort du coffre dans un faisceau de lumière ;
 *     coins  : « Suivant » → fontaine de pièces et compteur.
 * ===================================================================== */
const CHEST_DROP = 0.42;      // durée de la chute (s)
const CHEST_AUTO = 2.6;       // temps pour que le coffre se charge tout seul (s)
const CHEST_TAP = 0.2;        // charge ajoutée par clic
const CHEST_OPEN_HOLD = 0.3;  // temps entre l'explosion et l'apparition de la récompense (s)

const CW = 460, CH = 350;          // taille du canvas de la fenêtre
const C_CX = CW / 2, C_BASE = 282; // milieu du bas du coffre dans la fenêtre
const CHEST_W = 176, CHEST_H = 88; // taille du coffre (repère : milieu du bas)

const CHEST_OUT = '#05060d';
const CONFETTI = ['#ff2e88', '#22e4ff', '#3d8bff', '#9fe8ff', '#7dff6a', '#ffffff'];
const C_BLUE = '#3d8bff';           // bleu d'accent du coffre (remplace l'ancien rose)
const IX = C_CX, IY = CH / 2;       // centre de la fenêtre : la récompense y apparaît à la place du coffre

const chest = {
  raf: 0, last: 0, clock: 0,
  phase: 'idle', t: 0, result: null, revealed: false,
  charge: 0, y: 0, rot: 0, rotV: 0, wob: 0, sq: 0, sqV: 0, shake: 0, flash: 0,
  lid: null, parts: [], rings: [],
  item: null, itemT: 0,
};

/* =====================================================================
 *  Dessin du coffre (repère : milieu du bas du coffre)
 *  o.charge : 0 → 1, allume les néons et remplit la jauge de la serrure
 *  o.open   : couvercle parti, on voit l'intérieur lumineux
 *  o.t      : temps (s) pour les pulsations
 * ===================================================================== */
function chestBodyPath(g) {
  g.beginPath();
  g.roundRect(-CHEST_W / 2, -CHEST_H, CHEST_W, CHEST_H, 12);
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
    inner.addColorStop(0.45, '#bfe0ff');
    inner.addColorStop(1, '#ff2e88');
    g.fillStyle = inner;
    g.strokeStyle = CHEST_OUT; g.lineWidth = 5;
    g.beginPath(); g.ellipse(0, top + 2, w / 2 - 4, 15, 0, 0, TAU); g.fill(); g.stroke();
  }

  // Coque
  const body = g.createLinearGradient(0, top, 0, 0);
  body.addColorStop(0, '#34449a');
  body.addColorStop(1, '#141c4d');
  g.fillStyle = body;
  chestBodyPath(g); g.fill();

  g.save();
  chestBodyPath(g); g.clip();
  // Reflet du haut
  g.fillStyle = 'rgba(255,255,255,.1)';
  g.fillRect(-w / 2, top, w, 16);
  // Bande de danger jaune et noire
  g.fillStyle = '#ff2e88';
  g.fillRect(-w / 2, -26, w, 17);
  g.fillStyle = CHEST_OUT;
  for (let x = -w / 2 - 24; x < w / 2 + 24; x += 20) {
    g.beginPath();
    g.moveTo(x, -26); g.lineTo(x + 10, -26); g.lineTo(x - 7, -9); g.lineTo(x - 17, -9);
    g.closePath(); g.fill();
  }
  g.fillRect(-w / 2, -27, w, 3);
  g.fillRect(-w / 2, -10, w, 3);
  g.restore();

  g.strokeStyle = CHEST_OUT; g.lineWidth = 5;
  chestBodyPath(g); g.stroke();

  // Coutures néon cyan (s'allument avec la charge)
  const glow = 0.35 + 0.65 * charge;
  g.save();
  g.strokeStyle = `rgba(34, 228, 255, ${glow})`;
  g.shadowColor = '#22e4ff'; g.shadowBlur = 4 + 16 * charge;
  g.lineWidth = 3.5;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * (w / 2 - 14), top + 22);
    g.lineTo(s * 36, top + 22);
    g.moveTo(s * (w / 2 - 14), top + 44);
    g.lineTo(s * 44, top + 44);
    g.stroke();
  }
  g.restore();

  // Coins renforcés bleus
  g.fillStyle = '#4fa8ff'; g.strokeStyle = CHEST_OUT; g.lineWidth = 3.5;
  for (const sx of [-1, 1]) {
    for (const [y0, dy] of [[top, 1], [0, -1]]) {
      const x0 = sx * w / 2;
      g.beginPath();
      g.moveTo(x0, y0 + dy * 6);
      g.lineTo(x0, y0 + dy * 26);
      g.lineTo(x0 - sx * 10, y0 + dy * 18);
      g.lineTo(x0 - sx * 10, y0 + dy * 10);
      g.lineTo(x0 - sx * 18, y0 + dy * 10);
      g.lineTo(x0 - sx * 26, y0);
      g.lineTo(x0 - sx * 6, y0);
      g.closePath(); g.fill(); g.stroke();
    }
  }

  // Serrure : hexagone noir, jauge de charge jaune autour, étoile au centre
  const ly = top + 33, lr = 24;
  g.fillStyle = CHEST_OUT;
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + i * TAU / 6;
    g.lineTo(Math.cos(a) * lr, ly + Math.sin(a) * lr);
  }
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(34, 228, 255, .35)'; g.lineWidth = 3;
  g.beginPath(); g.arc(0, ly, lr - 6, 0, TAU); g.stroke();
  if (charge > 0) {
    g.save();
    g.strokeStyle = '#ff2e88'; g.shadowColor = '#ff2e88'; g.shadowBlur = 10;
    g.beginPath(); g.arc(0, ly, lr - 6, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, charge)); g.stroke();
    g.restore();
  }
  const pulse = 1 + 0.12 * Math.sin(t * (6 + 14 * charge)) * (0.3 + charge);
  drawChestStar(g, 0, ly, 10 * pulse, charge > 0.02 ? '#ff2e88' : '#7a2a55', charge);

  // Couvercle posé (fermé)
  if (!o.open) {
    g.save();
    g.translate(0, top);
    drawChestLid(g, charge, t);
    g.restore();
  }
  g.restore();
}

/* Couvercle bleu bombé. Repère : milieu du bord bas du couvercle */
function drawChestLid(g, charge = 0, t = 0) {
  const w = CHEST_W + 12;
  g.save();
  g.lineJoin = 'round';
  const path = () => {
    g.beginPath();
    g.moveTo(-w / 2, 0);
    g.lineTo(-w / 2 + 4, -24);
    g.quadraticCurveTo(0, -60, w / 2 - 4, -24);
    g.lineTo(w / 2, 0);
    g.closePath();
  };
  const grd = g.createLinearGradient(0, -48, 0, 0);
  grd.addColorStop(0, '#6fc8ff');
  grd.addColorStop(1, '#2560d8');
  g.fillStyle = grd;
  path(); g.fill();
  g.save();
  path(); g.clip();
  // Reflet arrondi
  g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(-w / 2 + 22, -24); g.quadraticCurveTo(-20, -44, 18, -44); g.stroke();
  // Rebord jaune
  g.fillStyle = '#ff2e88';
  g.fillRect(-w / 2, -11, w, 11);
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.fillRect(-w / 2, -3, w, 3);
  g.restore();
  g.strokeStyle = CHEST_OUT; g.lineWidth = 5;
  path(); g.stroke();
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(-w / 2 + 2, -11); g.lineTo(w / 2 - 2, -11); g.stroke();
  // Emblème étoile
  drawChestStar(g, 0, -30, 11, '#ff2e88', charge, true);
  g.restore();
}

/* Étoile à 5 branches cernée de noir, lueur selon la charge */
function drawChestStar(g, x, y, r, color, charge = 0, outlined = true) {
  g.save();
  g.translate(x, y);
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  if (charge > 0.05) { g.shadowColor = color; g.shadowBlur = 6 + 14 * charge; }
  g.fillStyle = color; g.fill();
  g.shadowBlur = 0;
  if (outlined) { g.strokeStyle = CHEST_OUT; g.lineWidth = 2.5; g.stroke(); }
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
function openChestModal() {
  const r = openBox();
  if (!r) return;
  Object.assign(chest, {
    result: r, phase: 'drop', t: 0, clock: 0, revealed: false,
    charge: 0, y: -CH, rot: 0, rotV: 0, wob: 0, sq: 0, sqV: 0, shake: 0, flash: 0,
    lid: null, parts: [], rings: [], item: null, itemT: 0,
  });
  chest.last = performance.now();
  // Image de l'objet gagné, dessinée une fois puis posée dans la scène
  const item = r.hat || r.outfit;
  if (item) {
    const c = document.createElement('canvas');
    if (r.hat) drawHatIcon(c, r.hat, 130); else drawOutfitIcon(c, r.outfit, 130);
    chest.item = c;
  }
  // Mise à jour immédiate de la page Personnages (la récompense est déjà enregistrée)
  renderHatButton(); renderOutfitButton(); renderCharacter(); refreshCoins(); refreshMenuChest(); refreshNewDots();

  const m = $('chest-modal');
  m.classList.remove('revealed');
  $('chest-reward').innerHTML = '';
  $('chest-center').innerHTML = '';
  $('chest-actions').innerHTML = '';
  $('chest-hint').classList.remove('hidden');
  $('chest-left').textContent = SAVE.boxes > 0 ? `Encore ${SAVE.boxes} ${SAVE.boxes > 1 ? 'coffres' : 'coffre'}` : 'Dernier coffre';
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
      pick(['#ff2e88', '#22e4ff', '#ffffff']), 0.45, { g: 300 }));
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
    c.wob = Math.sin(c.clock * 38) * 0.045 * k * k;
    c.y = -Math.abs(Math.sin(c.clock * 11)) * 9 * Math.max(0, k - 0.55) * 2.2;
    // L'énergie est aspirée vers la serrure
    if (Math.random() < 0.15 + 0.9 * k) {
      const a = rand(0, TAU), d = rand(150, 210);
      const x = C_CX + Math.cos(a) * d, y = C_BASE - 55 + Math.sin(a) * d * 0.7;
      chest.parts.push(part('streak', x, y, 0, 0, pick(['#22e4ff', '#ff2e88', C_BLUE]), 0.5, { tx: C_CX, ty: C_BASE - 55, g: 0 }));
    }
    if (k >= 1) chestExplode();
  }

  if (c.phase === 'open' && c.t >= CHEST_OPEN_HOLD && !c.revealed) chestReveal();
  if (c.item && c.revealed && c.phase === 'item') c.itemT += dt;

  // Étincelles qui scintillent autour de la récompense (objet)
  if (c.phase === 'item' && Math.random() < 0.3) {
    const a = rand(0, TAU), d = rand(70, 120);
    chest.parts.push(part('spark', IX + Math.cos(a) * d, IY + Math.sin(a) * d, Math.cos(a) * 30, Math.sin(a) * 30 - 40,
      pick(['#ff2e88', '#ffffff', '#22e4ff']), 0.8, { g: 0 }));
  }

  // Ressort d'écrasement / étirement et rotation
  c.sqV += (-260 * c.sq - 13 * c.sqV) * dt;
  c.sq += c.sqV * dt;
  c.rotV += (-240 * c.rot - 12 * c.rotV) * dt;
  c.rot += c.rotV * dt;
  if (c.phase !== 'charge') c.wob = 0;

  // Couvercle éjecté
  if (c.lid) {
    c.lid.vy += 1700 * dt;
    c.lid.x += c.lid.vx * dt; c.lid.y += c.lid.vy * dt; c.lid.rot += c.lid.vr * dt;
    if (c.lid.y > CH + 200) c.lid = null;
  }

  // Particules
  for (const p of c.parts) {
    if (p.kind === 'streak') { // aspirée vers la serrure
      p.x += (p.tx - p.x) * Math.min(1, dt * 7);
      p.y += (p.ty - p.y) * Math.min(1, dt * 7);
    } else {
      p.vy += p.g * dt;
      if (p.kind === 'confetti') { p.vx *= 0.985; p.vy = Math.min(p.vy, 170); } // flotte en retombant
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    p.rot += p.vr * dt;
    p.life -= dt;
  }
  c.parts = c.parts.filter(p => p.life > 0);
  for (const r of c.rings) r.t += dt;
  c.rings = c.rings.filter(r => r.t < r.dur);

  c.shake = Math.max(0, c.shake - dt * 40);
  c.flash = Math.max(0, c.flash - dt * 2.8);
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
  const c = chest;
  c.phase = 'open'; c.t = 0; c.charge = 1;
  c.sqV = 8;                 // étirement vers le haut
  c.shake = 16; c.flash = 1;
  c.lid = { x: C_CX, y: C_BASE - CHEST_H + c.y, vx: rand(-160, 160) || 80, vy: -1050, rot: 0, vr: rand(6, 11) * (Math.random() < 0.5 ? -1 : 1) };
  playSfx('levelup');
  const ox = C_CX, oy = C_BASE - CHEST_H;
  for (let i = 0; i < 80; i++) { // confettis
    const a = -Math.PI / 2 + rand(-1.25, 1.25), sp = rand(320, 760);
    c.parts.push(part('confetti', ox + rand(-50, 50), oy, Math.cos(a) * sp, Math.sin(a) * sp, pick(CONFETTI), rand(1.6, 2.6),
      { g: 700, vr: rand(-14, 14), size: rand(0.8, 1.3) }));
  }
  // Le coffre vole en éclats : morceaux de coque et de couvercle (il disparaît, la récompense prend sa place)
  for (let i = 0; i < 16; i++) {
    const a = rand(0, TAU), sp = rand(260, 560);
    c.parts.push(part('shard', C_CX + rand(-60, 60), C_BASE - CHEST_H / 2 + rand(-30, 30), Math.cos(a) * sp, Math.sin(a) * sp - 200,
      pick(['#34449a', '#141c4d', '#4fa8ff', '#2560d8', '#ff2e88']), rand(0.7, 1.1), { g: 1100, vr: rand(-16, 16), size: rand(0.7, 1.4) }));
  }
  for (let i = 0; i < 26; i++) { // étoiles
    const a = rand(0, TAU), sp = rand(200, 520);
    c.parts.push(part('spark', ox, oy - 10, Math.cos(a) * sp, Math.sin(a) * sp, pick(['#ff2e88', '#ffffff', '#22e4ff', C_BLUE]), rand(0.5, 0.9), { g: 200 }));
  }
  const ry = C_BASE - CHEST_H / 2;
  c.rings.push({ x: C_CX, y: ry, r: 230, t: 0, dur: 0.45, color: '#ff2e88' });
  c.rings.push({ x: C_CX, y: ry, r: 150, t: -0.08, dur: 0.4, color: '#22e4ff' });
  c.rings.push({ x: C_CX, y: ry, r: 90, t: -0.16, dur: 0.35, color: C_BLUE });
}

/* ---------- Scène ---------- */
function drawChestScene() {
  const g = $('chest-canvas').getContext('2d');
  const c = chest, t = c.clock;
  const opened = c.phase === 'open' || c.phase === 'item' || c.phase === 'coins';
  const saved = ctx;
  ctx = g;
  try {
    g.clearRect(0, 0, CW, CH);
    g.save();
    g.translate((Math.random() - 0.5) * c.shake, (Math.random() - 0.5) * c.shake);

    // Rayons façon BD, jaunes et bleus en alternance, qui tournent au centre (après l'ouverture)
    if (opened) {
      const a = Math.min(1, (c.phase === 'open' ? c.t : 1) * 3);
      g.save();
      g.translate(IX, IY);
      g.rotate(t * 0.3);
      const n = 16;
      for (let i = 0; i < n; i++) {
        g.fillStyle = i % 2 ? `rgba(61, 139, 255, ${0.24 * a})` : `rgba(255, 46, 136, ${0.28 * a})`;
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, 420, (i / n) * TAU, ((i + 0.5) / n) * TAU);
        g.closePath(); g.fill();
      }
      g.restore();
    }

    // Halo : derrière le coffre pendant la charge (grandit), puis derrière la récompense
    const k = c.phase === 'charge' ? c.charge : opened ? 1 : 0;
    const hx = opened ? IX : C_CX, hy = opened ? IY : C_BASE - CHEST_H + c.y + 20;
    const hr = 90 + 80 * k;
    const halo = g.createRadialGradient(hx, hy, 6, hx, hy, hr);
    halo.addColorStop(0, `rgba(${opened ? '255, 46, 136' : '34, 228, 255'}, ${0.18 + 0.4 * k})`);
    halo.addColorStop(1, 'rgba(34, 228, 255, 0)');
    g.fillStyle = halo;
    g.beginPath(); g.arc(hx, hy, hr, 0, TAU); g.fill();

    // Coffre et son ombre : seulement avant l'ouverture (ensuite il a volé en éclats)
    if (!opened) {
      const lift = Math.min(1, -c.y / 200);
      g.fillStyle = `rgba(0, 0, 0, ${0.55 - 0.35 * lift})`;
      g.beginPath(); g.ellipse(C_CX, C_BASE + 6, (CHEST_W / 2 + 14) * (1 - 0.5 * lift) * (1 + c.sq), 15 * (1 - 0.5 * lift), 0, 0, TAU); g.fill();

      g.save();
      g.translate(C_CX, C_BASE + c.y);
      g.rotate(c.rot + c.wob);
      g.scale(1 + c.sq * 0.5, 1 - c.sq * 0.5);
      drawChest(g, { charge: c.charge, t });
      g.restore();
    }

    // Objet gagné : apparaît au centre de la fenêtre, à la place du coffre, puis flotte
    if (c.item && c.phase === 'item') {
      const e = Math.min(1, c.itemT / 0.45);
      const ease = 1 - Math.pow(1 - e, 3);
      const pop = e < 1 ? 0.2 + 1.0 * ease - 0.25 * Math.sin(e * Math.PI) : 1 + 0.04 * Math.sin(t * 3);
      const iy = IY + (e >= 1 ? Math.sin(t * 2.4) * 6 : 0);
      // Étoile BD derrière l'objet
      g.save();
      g.translate(IX, iy);
      g.rotate(-t * 0.6);
      g.scale(pop, pop);
      g.beginPath();
      for (let i = 0; i < 24; i++) {
        const a = i * TAU / 24, r = i % 2 ? 58 : 84;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      g.fillStyle = '#ff2e88'; g.strokeStyle = CHEST_OUT; g.lineWidth = 5;
      g.fill(); g.stroke();
      g.restore();
      g.save();
      g.translate(IX, iy);
      g.scale(pop, pop);
      g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowOffsetX = 5; g.shadowOffsetY = 5;
      g.drawImage(c.item, -65, -65, 130, 130);
      g.restore();
    }

    // Couvercle éjecté qui tournoie
    if (c.lid) {
      g.save();
      g.translate(c.lid.x, c.lid.y);
      g.rotate(c.lid.rot);
      drawChestLid(g, 1, t);
      g.restore();
    }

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

    // Flash blanc à l'explosion
    if (c.flash > 0) {
      g.fillStyle = `rgba(255, 255, 255, ${0.9 * c.flash * c.flash})`;
      g.fillRect(0, 0, CW, CH);
    }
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
    if (p.kind === 'shard') { // éclat du coffre : petit triangle cerclé de noir
      g.fillStyle = p.color; g.strokeStyle = CHEST_OUT; g.lineWidth = 2.5; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(-9, -6); g.lineTo(10, -3); g.lineTo(-2, 9); g.closePath(); g.fill(); g.stroke();
    } else if (p.kind === 'confetti') {
      g.fillStyle = p.color;
      g.scale(1, Math.cos(p.rot * 2)); // tourne sur lui-même
      g.fillRect(-6, -3.5, 12, 7);
    } else if (p.kind === 'dust') {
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
   Étape 1 : l'objet sort du coffre (chapeau ou tenue) → « Suivant »
   Étape 2 : fontaine de pièces et compteur → « Merci ! » (ou coffre suivant) */
function chestReveal() {
  chest.revealed = true;
  const r = chest.result;
  $('chest-modal').classList.add('revealed');
  $('chest-hint').classList.add('hidden');
  const item = r.hat || r.outfit;
  if (!item) { chestShowCoins(); return; }
  chest.phase = 'item'; chest.itemT = 0;
  const secret = !item.shop;
  $('chest-reward').innerHTML = `
    <div class="cr-kind">${r.hat ? `${ico('top-hat')} Nouveau chapeau` : `${ico('shirt')} Nouvelle tenue`}</div>
    <div class="cr-name">${item.name}</div>
    ${secret ? `<div class="cr-secret">${ico('sparkles')} Objet secret ${ico('sparkles')}</div>` : ''}`;
  chestActions([['Suivant ' + ico('chevron-right'), '', chestShowCoins]]);
}

function chestShowCoins() {
  const r = chest.result;
  chest.phase = 'coins';
  $('chest-modal').classList.add('revealed');
  $('chest-hint').classList.add('hidden');
  // Juste le montant, au centre de la fenêtre (à la place du coffre)
  $('chest-reward').innerHTML = '';
  $('chest-center').innerHTML = `
    <div class="cr-kind">${ico('coins')} Pièces d'or</div>
    <div class="cr-name cr-gold">+${r.coins}</div>`;
  playSfx('xp');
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
  if ((chest.phase !== 'charge' && chest.phase !== 'drop') || e.target.closest('.modal-close')) return;
  chestTap();
  e.stopImmediatePropagation();
});
