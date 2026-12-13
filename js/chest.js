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
const CHEST_BITS = ['#34449a', '#4fa8ff', '#2560d8', '#22e4ff', '#ffffff', '#ffe23f']; // éclats du coffre et confettis
const C_BLUE = '#3d8bff';           // bleu d'accent du coffre (remplace l'ancien rose)

const chest = {
  raf: 0, last: 0, clock: 0,
  phase: 'idle', t: 0, result: null, revealed: false,
  charge: 0, y: 0, rot: 0, rotV: 0, wob: 0, sq: 0, sqV: 0, shake: 0,
  parts: [], rings: [],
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
      chest.parts.push(part('streak', x, y, 0, 0, pick(['#22e4ff', '#ff2e88', C_BLUE]), 0.5, { tx: C_CX, ty: C_BASE - 55, g: 0 }));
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
  if (chestItem(chest.result)) chestItemFx(); else chestCoinsFx(true);
}

const chestItem = r => r.hat || r.outfit || r.glasses; // objet gagné (null : seulement des pièces)

// Objet gagné : il s'écrase dans le losange, le coffre vole en éclats
function chestItemFx() {
  const r = chest.result, item = chestItem(r);
  playFx({
    color: '#22a7ff', hold: true, parent: $('chest-modal'), burst: CHEST_BITS, rise: ['sparkles'],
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
    sfx: explode ? 'levelup' : 'xp',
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
