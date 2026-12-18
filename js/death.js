'use strict';

/* =====================================================================
 *  Mort de Tatoune : petite scène avant l'écran de fin
 *  L'action se fige, le temps ralentit (la musique aussi), la caméra zoome sur Tatoune qui tombe,
 *  l'écran vire au rouge, puis l'écran de score s'affiche (gameOver, game.js).
 *  Échap ou Entrée : passe la scène.
 * ===================================================================== */
const DEATH = {
  dur: 3,         // s : durée de la scène
  stop: 0.16,     // s : arrêt sur image au moment du coup
  slow: 0.22,     // vitesse du temps juste après le coup…
  slowEnd: 0.05,  // … et à la fin de la scène
  zoom: 2.5,      // agrandissement final
  tilt: 0.1,      // inclinaison finale de la caméra (radians)
  fall: 0.45,     // s : Tatoune commence à tomber
  fade: 0.55,     // s : fondu final
  music: 0.45,    // vitesse finale de la musique
  musicVol: 0.15, // volume final de la musique (part de son volume normal), atteint progressivement pendant la scène
};
const calmMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeOut = (k, p = 3) => 1 - Math.pow(1 - clamp(k, 0, 1), p);

// Appelé par damagePlayer quand les PV tombent à 0
function startDeath() {
  if (state !== 'playing') return;
  if (G.sandbox || G.tuto) { gameOver(); return; } // pas de vraie mort dans ces modes
  state = 'dying';
  player.hp = 0;
  player.iframes = 0;
  mouse.down = false;
  catHideBubble();
  const calm = calmMotion(), side = Math.cos(player.aim) < 0 ? 1 : -1; // tombe à l'opposé de la visée
  G.death = { t: 0, calm, dur: calm ? 1.1 : DEATH.dur, time: G.time, side, bits: [], waves: [], boom: false, landed: false };
  G.shake = calm ? 0 : 30;
  ui.hud.classList.add('dying');
  playSfx('boss');
  fadeMusicOut(DEATH.musicVol, G.death.dur); // la musique s'éloigne pendant toute la scène (audio.js)
}

// Éclats qui partent de Tatoune
function deathBurst(n, speed, y) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), v = speed * rand(0.25, 1);
    G.death.bits.push({
      x: player.x, y: player.y + y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: rand(0, TAU), vr: rand(-6, 6),
      size: rand(2.5, 7), color: pick(['#ff2e55', '#ff6b7d', '#ffffff', '#ffb02e']), t: 0, life: rand(1, 2.4),
    });
  }
}

function updateDeath(dt) {
  const D = G.death;
  D.t += dt;
  if (D.t >= D.dur) { endDeath(); return; }
  if (D.calm) return;
  if (D.t < DEATH.stop) return; // arrêt sur image : seule la caméra tremble
  if (!D.boom) {
    D.boom = true;
    deathBurst(46, 420, 0);
    for (let i = 0; i < 3; i++) D.waves.push({ t: -i * 0.16, dur: 1.1, r: 190 + i * 90 });
  }
  const k = clamp((D.t - DEATH.stop) / (D.dur - DEATH.stop), 0, 1);
  musicSpeed(1 - (1 - DEATH.music) * easeOut(k * 1.6, 2));
  const sdt = dt * (DEATH.slow + (DEATH.slowEnd - DEATH.slow) * k); // temps ralenti
  G.time += sdt;
  // Le monde continue au ralenti : ennemis et projectiles glissent, plus rien ne blesse
  for (const e of G.enemies) {
    const dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (d > 70 + e.r) { e.x += dx / d * 90 * sdt; e.y += dy / d * 90 * sdt; }
  }
  for (const list of [G.bullets, G.ebullets]) for (const b of list) { b.x += (b.vx || 0) * sdt; b.y += (b.vy || 0) * sdt; }
  updateFx(sdt);
  G.shake = Math.max(0, G.shake - dt * 34); // le tremblement, lui, s'arrête en temps réel
  for (const b of D.bits) {
    b.t += dt;
    const f = Math.exp(-2.2 * dt);
    b.vx *= f; b.vy = b.vy * f + 60 * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt;
    if (b.t >= b.life) b.dead = true;
  }
  compact(D.bits);
  for (const w of D.waves) w.t += dt;
  if (!D.landed && D.t > DEATH.fall + 0.42) { // il touche le sol
    D.landed = true;
    G.shake = 9;
    deathBurst(14, 150, 14);
    D.waves.push({ t: 0, dur: 0.7, r: 90 });
    playSfx('hit');
  }
}

function endDeath() {
  if (state !== 'dying') return;
  G.death.t = G.death.dur; // image finale : reste derrière l'écran de score
  G.time = G.death.time;   // le ralenti ne compte pas dans le temps de jeu
  G.shake = 0;
  musicSpeed(1);
  duckMusic(false); // écran de score : la musique revient en fondu
  gameOver();
}
// Onglet fermé pendant la scène : la partie est quand même enregistrée
window.addEventListener('pagehide', endDeath);

/* ---------- Dessin ---------- */
// Caméra : zoom et inclinaison autour de Tatoune (il est au centre de l'écran)
function deathCamera() {
  const D = G.death;
  if (D.calm) return;
  const k = easeOut((D.t - DEATH.stop) / (D.dur * 0.8), 3), punch = D.t < DEATH.stop ? 0.12 * (D.t / DEATH.stop) : 0.12 * (1 - k);
  const z = 1 + (DEATH.zoom - 1) * k + punch;
  ctx.rotate(DEATH.tilt * k * D.side);
  ctx.scale(z, z);
}

// Par-dessus le monde, dans le repère du jeu : voile rouge, ondes, puis Tatoune en pleine couleur
function drawDeathWorld() {
  const D = G.death, r = player.r * 1.15 * CHAR_SCALE;
  const red = easeOut(D.t / 0.9, 2), W = WW * 1.5, H = WH * 1.8;
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = `rgba(255, 34, 58, ${0.9 * red})`;
  ctx.fillRect(player.x - W / 2, player.y - H / 2, W, H);
  ctx.restore();
  const g = ctx.createRadialGradient(player.x, player.y, r * 0.5, player.x, player.y, r * 8);
  g.addColorStop(0, `rgba(255, 50, 75, ${0.5 * red})`);
  g.addColorStop(1, 'rgba(255, 30, 60, 0)');
  ctx.fillStyle = g;
  circle(player.x, player.y, r * 8); ctx.fill();

  for (const w of D.waves) {
    if (w.t <= 0 || w.t >= w.dur) continue;
    const k = w.t / w.dur;
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = '#ff5468'; ctx.lineWidth = 9 * (1 - k) + 1;
    circle(player.x, player.y, w.r * easeOut(k, 3)); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  drawDeathPlayer(D, r);
  for (const b of D.bits) {
    ctx.save();
    ctx.globalAlpha = 1 - b.t / b.life;
    ctx.translate(b.x, b.y); ctx.rotate(b.rot);
    ctx.fillStyle = b.color;
    ctx.fillRect(-b.size / 2, -b.size / 2, b.size, b.size);
    ctx.restore();
  }
}

function drawDeathPlayer(D, r) {
  const ground = player.y + r * 0.92, t = D.calm ? 0 : D.t;
  const f = clamp((t - DEATH.fall) / 0.42, 0, 1);
  const after = t - DEATH.fall - 0.42; // petit rebond une fois au sol
  const bounce = after > 0 ? Math.exp(-after * 7) * Math.abs(Math.sin(after * 13)) : 0;
  const ang = D.side * (f * f * 1.45 - bounce * 0.25);
  const hop = Math.sin(Math.min(1, t / (DEATH.fall + 0.2)) * Math.PI) * r * 0.5; // le coup le soulève un peu
  // Ombre au sol, qui s'allonge quand il tombe
  ctx.fillStyle = 'rgba(0, 0, 0, .4)';
  ctx.beginPath(); ctx.ellipse(player.x + D.side * r * 0.55 * f, ground, r * (0.72 + 0.5 * f), r * 0.2, 0, 0, TAU); ctx.fill();
  // L'arme lui échappe et retombe à côté
  const gk = clamp((t - DEATH.stop) / 0.95, 0, 1), ax = Math.cos(player.aim), ay = Math.sin(player.aim);
  const gx = player.x + ax * r * 0.4 - D.side * r * 1.5 * gk;
  const gy = player.y + r * 0.2 + (ay * r * 0.1 + r * 0.55) * gk - Math.sin(gk * Math.PI) * r * 2;
  drawHeldGun(weapon, gx, gy, player.aim - D.side * gk * TAU * 1.5, r);
  ctx.save();
  ctx.translate(player.x, ground - hop);
  ctx.rotate(ang);
  ctx.translate(-player.x, -ground);
  const o = equippedOutfit();
  drawCharacter(player.x, player.y, r, {
    body: TATOUNE_BODY, look: slotLook('tatoune'), hat: equippedHat(), outfit: o, glasses: equippedGlasses(), feet: o.feet,
    lineW: 2.5, headShadow: true, flash: !D.calm && t < DEATH.stop && Math.floor(t * 25) % 2 === 0,
    lookX: ax, lookY: 0.2, walk: 0, moving: false,
    groundY: player.y + 1e5, // son ombre est dessinée plus haut, à plat
  });
  ctx.restore();
  // Étoiles qui tournent autour de la tête
  const s = easeOut(after / 0.4, 3);
  if (s > 0) {
    const hx = player.x + D.side * r * 1.45, hy = ground - r * 0.75;
    for (let i = 0; i < 4; i++) {
      const a = t * 3.2 + i * TAU / 4;
      drawDeathStar(hx + Math.cos(a) * r * 0.85, hy - r * 0.55 + Math.sin(a) * r * 0.24, r * (0.17 + 0.05 * Math.sin(a)) * s, t * 2 + i);
    }
  }
}

function drawDeathStar(x, y, R, rot) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot + i * Math.PI / 5, q = i % 2 ? R * 0.45 : R;
    ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = R * 0.4; ctx.strokeStyle = '#05060d'; ctx.stroke();
  ctx.fillStyle = '#ffe23f'; ctx.fill();
}

// Par-dessus tout, dans le repère de l'écran : bords sombres qui battent, bandes de cinéma, éclair, fondu
function drawDeathOverlay() {
  const D = G.death, k = easeOut(D.t / 1.1, 2), m = Math.max(VW, VH);
  const beat = D.calm ? 0 : Math.pow(Math.max(0, Math.sin(D.t * 5.2)), 6); // battement de cœur
  const g = ctx.createRadialGradient(VW / 2, VH / 2, m * 0.16, VW / 2, VH / 2, m * (0.62 - 0.05 * beat));
  g.addColorStop(0, 'rgba(120, 0, 18, 0)');
  g.addColorStop(0.6, `rgba(130, 0, 22, ${(0.4 + 0.2 * beat) * k})`);
  g.addColorStop(1, `rgba(22, 0, 6, ${0.94 * k})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  if (!D.calm) {
    const h = VH * 0.1 * easeOut((D.t - DEATH.stop) / 0.6, 3);
    ctx.fillStyle = '#05060d';
    ctx.fillRect(0, 0, VW, h); ctx.fillRect(0, VH - h, VW, h);
    const flash = 1 - D.t / (DEATH.stop * 2.2);
    if (flash > 0) { ctx.fillStyle = `rgba(255, 70, 90, ${0.55 * flash})`; ctx.fillRect(0, 0, VW, VH); }
  }
  const out = clamp((D.t - (D.dur - DEATH.fade)) / DEATH.fade, 0, 1);
  if (out > 0) { ctx.fillStyle = `rgba(12, 2, 8, ${out * out})`; ctx.fillRect(0, 0, VW, VH); }
}
