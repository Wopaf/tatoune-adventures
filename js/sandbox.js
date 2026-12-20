'use strict';

/* =====================================================================
 *  Mode Bac à sable (voir modes.js)
 *  1. Salle de jeux (départ, sans arme) : deux bornes d'arcade (Démineur, Snake,
 *     voir openArcade dans computer.js), une machine à sous, la porte de la salle
 *     d'entraînement (mur de droite) et la sortie vers le menu (mur du bas).
 *  2. Salle d'entraînement : une salle ronde, le vrai moteur de tir (game.js), sans
 *     carte ni ennemis. Au centre : l'ascenseur (retour à la salle de jeux) et le
 *     râtelier (armes possédées). Des cibles tournent autour, sur trois anneaux,
 *     et un compteur affiche le DPS. Loane n'est pas là : Tatoune est seul dans le bac à sable.
 *  La salle de jeux tient à l'écran (caméra fixe en 0, 0) ; dans la salle
 *  d'entraînement, la caméra suit le joueur comme en partie.
 * ===================================================================== */
const SBX = {
  lobby: { hw: 560, hh: 340 },   // demi-largeur / demi-hauteur de la salle de jeux
  train: { r: 1050 },            // rayon de la salle d'entraînement (ronde)
  wall: 40,
  arcades: [
    { x: -400, y: -282, w: 124, h: 96, game: 'mines', name: 'DÉMINEUR', color: '#22e4ff' },
    { x: -230, y: -282, w: 124, h: 96, game: 'snake', name: 'SNAKE', color: '#7dff6a' },
  ],
  slot: { x: 330, y: -276, w: 160, h: 108 },
  sofa: { x: -360, y: 220, w: 280, h: 70 },
  table: { x: -360, y: 115, w: 150, h: 60 },
  // Décor de la salle de jeux : plantes en pot dans les coins, lampadaires (r : rayon qui bloque le passage)
  plants: [{ x: -512, y: -292, r: 30 }, { x: 512, y: -292, r: 30 }, { x: -512, y: 292, r: 30 }, { x: 512, y: 292, r: 30 }],
  lamps: [{ x: -110, y: -300, r: 20 }, { x: 196, y: -300, r: 20 }, { x: -170, y: 236, r: 20 }, { x: 420, y: 292, r: 20 }],
  door: 180,          // hauteur de la porte entre les deux salles
  exitW: 190,         // largeur de la sortie (bas de la salle de jeux)
  lift: { r: 92 },                           // ascenseur, au centre de la salle d'entraînement
  rack: { x: 0, y: 168, w: 320, h: 44 },     // râtelier, juste devant l'ascenseur
  // Cibles en orbite autour du centre : rayon de l'anneau, angle de départ, vitesse (rad/s, < 0 = sens inverse)
  dummies: [
    { key: 'dummy', r: 380, a: 0, w: 0.22 },
    { key: 'dummy', r: 380, a: Math.PI, w: 0.22 },
    { key: 'dummy', r: 640, a: Math.PI / 2, w: -0.15 },
    { key: 'dummy', r: 640, a: Math.PI / 2 + 2.094, w: -0.15 },
    { key: 'dummy', r: 640, a: Math.PI / 2 + 4.189, w: -0.15 },
    { key: 'dummyMove', r: 880, a: 0, w: 0.35 },
    { key: 'dummyMove', r: 880, a: Math.PI, w: 0.35 },
  ],
  dpsWindow: 4,       // s : fenêtre glissante du compteur de DPS
};

const SB_PROMPTS = {
  mines: 'Jouer au Démineur', snake: 'Jouer au Snake', slot: 'Machine à sous',
  train: "Salle d'entraînement", lobby: 'Ascenseur : salle de jeux', exit: 'Quitter le bac à sable', rack: "Râtelier d'armes",
};

/* ---------- Démarrage / sortie ---------- */
function startSandbox() {
  gameMode = 'sandbox';
  newRun(null); // mains vides
  WORLD.empty = true;
  G.sandbox = { room: 'lobby', t: 0, prompt: null, fade: 1, go: null, out: 0, hits: [], total: 0, maxHit: 0, lastWeapon: null, slotNet: 0 };
  enterSbRoom('lobby', 0, 170);
  mouse.down = false;
  showOnly(null);
  state = 'playing';
}

function leaveSandbox() {
  closeSbModal();
  lairActionBtn.classList.add('hidden');
  backToMenu();
}

// Change de salle : fondu au noir, puis on arrive à (x, y)
function sbGo(room, x, y) {
  const sb = G.sandbox;
  if (sb.go) return;
  sb.go = { room, x, y };
  sb.out = 0; // fondu silencieux
}

function enterSbRoom(room, x, y) {
  const sb = G.sandbox;
  sb.room = room;
  playMusic(room === 'train' ? 'game' : 'menu'); // salle de jeux : musique du menu ; entraînement : musique de la partie (fondu)
  for (const k of ['enemies', 'bullets', 'ebullets', 'orbs', 'pickups', 'particles', 'texts', 'rings', 'bolts', 'collects']) G[k].length = 0;
  G.boss = null;
  player.x = x; player.y = y;
  player.iframes = 0; player.dashT = 0; player.reloadT = 0;
  G.cam.x = room === 'train' ? x : 0; G.cam.y = room === 'train' ? y : 0;
  sb.prompt = null;
  mouse.down = false;
  ui.hud.classList.toggle('sb-train', room === 'train');
  canvas.style.cursor = room === 'lobby' ? 'var(--cur-default)' : ''; // pas d'arme dans la salle de jeux : curseur normal
  if (room === 'train') {
    if (!weapon) equipTrainingWeapon(WEAPONS.find(w => w.id === sb.lastWeapon) || WEAPONS.find(isWeaponUnlocked), true);
    for (const d of SBX.dummies) {
      const e = spawnEnemy(d.key, Math.cos(d.a) * d.r, Math.sin(d.a) * d.r);
      e.orbR = d.r; e.orbA = d.a; e.orbW = d.w;
    }
    resetDps();
    showBanner("Salle d'entraînement");
  } else {
    showBanner('Salle de jeux');
  }
}

/* ---------- Entrées ---------- */
function sandboxKey(code) {
  const sb = G.sandbox;
  if (code === 'Escape' || code === 'KeyP') { setPause(true); return; }
  if (sb.go) return;
  if (sb.prompt && (code === 'Space' || code === 'Enter' || code === 'NumpadEnter' || code === 'KeyE')) { sandboxInteract(); return; }
  if (sb.room !== 'train') return;
  if (code === 'Space') useGadget();
  else if (code === 'KeyR') { if (player.reloadT <= 0 && player.ammo < magSize()) startReload(); }
  else if (code === 'KeyX') { resetDps(); showBanner('Compteur remis à zéro'); }
  else if (code === 'KeyT') toggleAutoAim();
  else if (code === 'KeyY') toggleMouseMove();
}

function sandboxInteract() {
  const sb = G && G.sandbox;
  if (!sb || state !== 'playing' || !sb.prompt || sb.go) return;
  switch (sb.prompt) {
    case 'mines': case 'snake': lairActionBtn.classList.add('hidden'); openArcade(sb.prompt); break;
    case 'slot': openSlot(); break;
    case 'rack': openRack(); break;
    case 'train': sbGo('train', 0, SBX.rack.y + 110); break; // on sort de l'ascenseur, devant le râtelier
    case 'lobby': sbGo('lobby', SBX.lobby.hw - 120, 0); break;
    case 'exit': leaveSandbox(); break;
  }
}
lairActionBtn.onclick = () => { if (G && G.sandbox) sandboxInteract(); else lairInteract(); lairActionBtn.blur(); };

/* ---------- Salle de jeux : déplacements et interactions ---------- */
const inRect = (x, y, o, m) => Math.abs(x - o.x) < o.w / 2 + m && Math.abs(y - o.y) < o.h / 2 + m;

function lobbyWalkable(x, y, r) {
  const R = SBX.lobby;
  if (Math.abs(x) > R.hw - r || Math.abs(y) > R.hh - r) return false;
  for (const a of SBX.arcades) if (inRect(x, y, a, r * 0.8)) return false;
  for (const o of [...SBX.plants, ...SBX.lamps]) if (Math.hypot(x - o.x, y - o.y) < o.r + r * 0.8) return false;
  return !inRect(x, y, SBX.slot, r * 0.8) && !inRect(x, y, SBX.sofa, r * 0.8) && !inRect(x, y, SBX.table, r * 0.8);
}

function sbMoveInput() {
  let mx = 0, my = 0;
  if (keys.KeyW || keys.ArrowUp) my -= 1;
  if (keys.KeyS || keys.ArrowDown) my += 1;
  if (keys.KeyA || keys.ArrowLeft) mx -= 1;
  if (keys.KeyD || keys.ArrowRight) mx += 1;
  if (!mx && !my) { mx = PAD.move.x; my = PAD.move.y; } // manette (gamepad.js)
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  return { mx, my, len };
}

function updateSandboxLobby(dt) {
  const sb = G.sandbox;
  sb.t += dt;
  const { mx, my, len } = sb.go ? { mx: 0, my: 0, len: 0 } : sbMoveInput();
  player.moving = len > 0;
  if (len) { player.lastDx = mx / len; player.lastDy = my / len; }
  const sp = PLAYER_SPEED;
  const nx = player.x + mx * sp * dt;
  if (lobbyWalkable(nx, player.y, player.r)) player.x = nx;
  const ny = player.y + my * sp * dt;
  if (lobbyWalkable(player.x, ny, player.r)) player.y = ny;
  player.aim = Math.atan2(mouse.y - VH / 2, mouse.x - VW / 2);


  // Interaction possible : on se tient devant l'objet
  const R = SBX.lobby, px = player.x, py = player.y;
  sb.prompt = null;
  for (const a of SBX.arcades) if (Math.abs(px - a.x) < a.w / 2 + 20 && py > a.y && py < a.y + a.h / 2 + 110) sb.prompt = a.game;
  const s = SBX.slot;
  if (Math.abs(px - s.x) < s.w / 2 + 30 && py > s.y && py < s.y + s.h / 2 + 110) sb.prompt = 'slot';
  if (px > R.hw - 110 && Math.abs(py) < SBX.door / 2) sb.prompt = 'train';
  if (py > R.hh - 100 && Math.abs(px) < SBX.exitW / 2) sb.prompt = 'exit';
  sbFade(dt);
}

// Fondu de changement de salle
function sbFade(dt) {
  const sb = G.sandbox;
  if (sb.go) {
    sb.out += dt / 0.35;
    if (sb.out >= 1) { const g = sb.go; sb.go = null; sb.fade = 1; enterSbRoom(g.room, g.x, g.y); }
  } else sb.fade = Math.max(0, sb.fade - dt / 0.45);
}

/* ---------- Salle d'entraînement ---------- */
function trainWalkable(x, y, r) {
  const d = Math.hypot(x, y);
  return d <= SBX.train.r - r && d >= SBX.lift.r + r * 0.8 && !inRect(x, y, SBX.rack, r * 0.8);
}

// Appelé par update() (game.js), après le déplacement et le tir du joueur
function updateTraining(dt) {
  const sb = G.sandbox, R = SBX.train.r, L = SBX.lift.r, r = player.r, k = SBX.rack;
  sb.t += dt;
  player.hp = S.maxHp; // rien ne fait mal ici
  // Mur rond, ascenseur et râtelier
  let d = Math.hypot(player.x, player.y) || 1;
  if (d > R - r) { player.x *= (R - r) / d; player.y *= (R - r) / d; }
  d = Math.hypot(player.x, player.y) || 1;
  if (d < L + r * 0.8) { player.x *= (L + r * 0.8) / d; player.y *= (L + r * 0.8) / d; }
  if (inRect(player.x, player.y, k, r * 0.8)) {
    // On ressort par le côté le plus proche
    const ox = k.w / 2 + r * 0.8 - Math.abs(player.x - k.x), oy = k.h / 2 + r * 0.8 - Math.abs(player.y - k.y);
    if (ox < oy) player.x += Math.sign(player.x - k.x || 1) * ox; else player.y += Math.sign(player.y - k.y || 1) * oy;
  }
  // Les cibles ne se traversent pas
  for (const e of G.enemies) {
    const dx = player.x - e.x, dy = player.y - e.y, dd = Math.hypot(dx, dy) || 1, m = e.r * 0.8 + r;
    if (dd < m) { player.x = e.x + (dx / dd) * m; player.y = e.y + (dy / dd) * m; }
  }
  // Les balles s'arrêtent contre le mur et l'ascenseur (la sphère du Canon à Singularité y ouvre son trou noir)
  for (const b of G.bullets) {
    const bd = Math.hypot(b.x, b.y);
    if (bd < R && bd > L) continue;
    if (b.life > 0) {
      b.life = 0;
      const m = (bd >= R ? R : L) / (bd || 1);
      burst(b.x * m, b.y * m, '#bcaaa4', 2, 110, 2.5, 0.25);
    }
  }

  sb.prompt = null;
  if (!sb.go) {
    if (inRect(player.x, player.y, k, 60)) sb.prompt = 'rack';
    else if (Math.hypot(player.x, player.y) < L + r + 75) sb.prompt = 'lobby';
  }
  sbFade(dt);
}

// Cible : tourne autour du centre sur son anneau (et oscille sous les coups)
function updateDummy(e, dt) {
  e.kx = e.ky = 0;
  e.wobble = Math.max(0, (e.wobble || 0) - dt * 3);
  if (e.orbR && G.freezeT <= 0 && e.iceT <= 0) {
    e.orbA += e.orbW * (e.slowT > 0 ? 1 - e.slowF : 1) * dt;
    e.x = Math.cos(e.orbA) * e.orbR;
    e.y = Math.sin(e.orbA) * e.orbR;
  }
}

/* ---------- Compteur de DPS ---------- */
function resetDps() {
  const sb = G.sandbox;
  sb.hits.length = 0; sb.total = 0; sb.maxHit = 0; sb.first = null;
}

function trainingHit(e, amount, crit) {
  const sb = G.sandbox;
  if (!sb) return;
  e.wobble = 1;
  sb.hits.push({ t: sb.t, a: amount });
  sb.total += amount;
  sb.maxHit = Math.max(sb.maxHit, amount);
  if (sb.first === null) sb.first = sb.t;
}

// Dégâts des dernières secondes ramenés à la seconde (0 après une pause de tir)
function currentDps() {
  const sb = G.sandbox, from = sb.t - SBX.dpsWindow;
  while (sb.hits.length && sb.hits[0].t < from) sb.hits.shift();
  if (!sb.hits.length) return 0;
  const span = Math.max(0.5, Math.min(SBX.dpsWindow, sb.t - Math.max(from, sb.first ?? from)));
  return sb.hits.reduce((s, h) => s + h.a, 0) / span;
}

function equipTrainingWeapon(w, silent = false) {
  weapon = { ...w };
  G.sandbox.lastWeapon = w.id;
  player.ammo = magSize();
  player.reloadT = 0; player.fireTimer = 0; player.idleT = 0;
  resetDps();
  if (!silent) { showBanner(w.name); playSfx('reload'); }
}

// Statistiques de la fenêtre de pause
function sandboxStatLines() {
  const head = [['Mode', 'Bac à sable'], ['Pièces', `${fmtScore(SAVE.coins)} ${ico('coins')}`], ['Record Snake', SAVE.snakeBest || 0]];
  if (G.sandbox.room !== 'train' || !weapon) return [...head, ['Arme', 'Aucune (salle de jeux)']];
  return [...head, ...statLines()];
}

/* =====================================================================
 *  Dessin : salle de jeux
 * ===================================================================== */
function renderSandboxLobby() {
  const sb = G.sandbox, T = performance.now() / 1000;
  ANIM_T = T;
  ctx.fillStyle = '#05060f';
  ctx.fillRect(0, 0, VW, VH);
  ctx.save();
  ctx.translate(VW / 2, VH / 2);
  ctx.scale(VIEW_SCALE, VIEW_SCALE);
  ctx.translate(-G.cam.x, -G.cam.y);

  drawLobbyFloor(T);
  drawLobbyWalls(T);
  drawLampLight(T); // flaques de lumière chaude au sol, sous les meubles
  drawSofa();
  for (const p of SBX.plants) drawPlant(p, T);
  for (const l of SBX.lamps) drawLamp(l, T);
  for (const a of SBX.arcades) drawArcade(a, T);
  drawSlotMachine(T);
  sbDrawPlayer(false); // seul : Loane n'est pas dans le bac à sable
  ctx.restore();

  sbVignette();
  sbFadeOverlay();
  sbPromptUi();
}

function sbVignette() {
  const g = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.35, VW / 2, VH / 2, Math.max(VW, VH) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VW, VH);
}

function sbFadeOverlay() {
  const sb = G.sandbox, a = sb.go ? Math.min(1, sb.out) : sb.fade;
  if (a <= 0) return;
  ctx.fillStyle = `rgba(0,0,0,${a})`;
  ctx.fillRect(0, 0, VW, VH);
}

// Bouton d'action au centre de l'écran (même bouton que dans le repère de Valentin)
function sbPromptUi() {
  const sb = G.sandbox;
  const label = state === 'playing' && sb.prompt ? SB_PROMPTS[sb.prompt] : null;
  lairActionBtn.classList.toggle('hidden', !label);
  lairActionBtn.classList.toggle('danger', sb.prompt === 'exit');
  if (label && lairActionBtn.dataset.label !== label) {
    lairActionBtn.dataset.label = label;
    lairActionBtn.querySelector('span').textContent = label;
  }
}

const SB_FONT = "'Exo 2', 'Segoe UI', sans-serif";

function drawLobbyFloor(T) {
  const R = SBX.lobby;
  // Moquette sombre, motif de losanges néon façon salle d'arcade
  ctx.fillStyle = '#120c26';
  ctx.fillRect(-R.hw, -R.hh, R.hw * 2, R.hh * 2);
  ctx.save();
  ctx.beginPath(); ctx.rect(-R.hw, -R.hh, R.hw * 2, R.hh * 2); ctx.clip();
  const s = 90;
  for (let x = -R.hw; x <= R.hw + s; x += s) {
    for (let y = -R.hh; y <= R.hh + s; y += s) {
      const i = Math.round((x + y) / s);
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,46,136,0.12)' : i % 3 === 1 ? 'rgba(34,228,255,0.1)' : 'rgba(255,226,63,0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y - s / 2); ctx.lineTo(x + s / 2, y); ctx.lineTo(x, y + s / 2); ctx.lineTo(x - s / 2, y); ctx.closePath(); ctx.stroke();
    }
  }
  ctx.restore();
  // Tapis rond au centre
  const p = 0.5 + 0.5 * Math.sin(T * 1.5);
  ctx.fillStyle = '#1b1240'; ellipse(40, 20, 230, 130); ctx.fill();
  ctx.strokeStyle = `rgba(124,77,255,${0.35 + 0.2 * p})`; ctx.lineWidth = 5; ellipse(40, 20, 230, 130); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,46,136,0.25)'; ctx.lineWidth = 3; ellipse(40, 20, 190, 100); ctx.stroke();
  // Flèches vers la salle d'entraînement
  for (let k = 0; k < 3; k++) {
    const x = R.hw - 200 + k * 50 + ((T * 40) % 50);
    ctx.fillStyle = `rgba(255,226,63,${0.12 + 0.08 * Math.sin(T * 3 + k)})`;
    ctx.beginPath(); ctx.moveTo(x + 24, 0); ctx.lineTo(x - 8, -26); ctx.lineTo(x + 4, 0); ctx.lineTo(x - 8, 26); ctx.closePath(); ctx.fill();
  }
}

const LOBBY_CORNER = 46; // rayon des coins extérieurs des murs de la salle de jeux
function drawLobbyWalls(T) {
  const R = SBX.lobby, t = SBX.wall, dh = SBX.door / 2, ew = SBX.exitW / 2;
  // Murs : un anneau aux coins extérieurs arrondis (l'intérieur de la pièce reste rectangulaire),
  // découpé aux deux ouvertures (porte de l'entraînement à droite, sortie en bas)
  ctx.save();
  ctx.beginPath();
  ctx.rect(-R.hw - t - 10, -R.hh - t - 10, (R.hw + t + 10) * 2, (R.hh + t + 10) * 2);
  ctx.rect(R.hw - 1, -dh, t + 2, dh * 2);   // porte de droite
  ctx.rect(-ew, R.hh - 1, ew * 2, t + 2);   // sortie du bas
  ctx.clip('evenodd');
  ctx.fillStyle = '#1a1e38';
  ctx.beginPath();
  ctx.roundRect(-R.hw - t, -R.hh - t, (R.hw + t) * 2, (R.hh + t) * 2, LOBBY_CORNER);
  ctx.rect(-R.hw, -R.hh, R.hw * 2, R.hh * 2);
  ctx.fill('evenodd');
  ctx.restore();
  const p = 0.6 + 0.4 * Math.sin(T * 2);
  // Néon du contour : lueur = trait large et pâle dessous (sans flou)
  ctx.strokeStyle = `rgba(255,46,136,${0.12 * p + 0.05})`; ctx.lineWidth = 12;
  ctx.strokeRect(-R.hw, -R.hh, R.hw * 2, R.hh * 2);
  ctx.strokeStyle = `rgba(255,46,136,${0.5 * p + 0.2})`; ctx.lineWidth = 3;
  ctx.strokeRect(-R.hw, -R.hh, R.hw * 2, R.hh * 2);
  // Porte de la salle d'entraînement (mur de droite) et sortie (mur du bas)
  sbDoor(R.hw + t / 2, 0, true, '#ffe23f', 'ENTRAÎNEMENT', T);
  sbDoor(0, R.hh + t / 2, false, '#22e4ff', 'SORTIE', T);
  // Enseigne néon au mur du haut
  const flick = Math.sin(T * 17) > 0.97 ? 0.35 : 1;
  ctx.font = `italic 900 40px ${SB_FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  sbNeonText('SALLE DE JEUX', 0, -R.hh - t / 2 + 2, `rgba(255,46,136,${0.3 * flick})`, 7);
  ctx.fillStyle = `rgba(255,170,215,${flick})`;
  ctx.fillText('SALLE DE JEUX', 0, -R.hh - t / 2 + 2);
}

// Porte : passage sombre + liseré lumineux + écriteau. vertical : porte dans un mur latéral
function sbDoor(x, y, vertical, color, label, T) {
  const len = vertical ? SBX.door : SBX.exitW, t = SBX.wall;
  const p = 0.55 + 0.45 * Math.sin(T * 3);
  ctx.fillStyle = '#05060d';
  if (vertical) ctx.fillRect(x - t / 2, y - len / 2, t, len); else ctx.fillRect(x - len / 2, y - t / 2, len, t);
  ctx.strokeStyle = color;
  const frame = () => (vertical ? ctx.strokeRect(x - t / 2, y - len / 2, t, len) : ctx.strokeRect(x - len / 2, y - t / 2, len, t));
  ctx.globalAlpha = 0.2 * p; ctx.lineWidth = 12; frame(); // lueur sans flou
  ctx.globalAlpha = 0.5 + 0.5 * p; ctx.lineWidth = 4; frame();
  ctx.globalAlpha = 1;
  ctx.font = `italic 900 15px ${SB_FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  if (vertical) {
    ctx.save(); ctx.translate(x - t - 14, y); ctx.rotate(x > 0 ? -Math.PI / 2 : Math.PI / 2);
    ctx.fillText(label, 0, 0); ctx.restore();
  } else ctx.fillText(label, x, y - t - 6);
}

function drawSofa() {
  const s = SBX.sofa, tb = SBX.table;
  // Canapé (vu de dessus, dossier en bas)
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(s.x, s.y + s.h / 2 + 6, s.w * 0.55, 12); ctx.fill();
  ctx.fillStyle = '#05060d'; roundRectPath(s.x - s.w / 2 - 3, s.y - s.h / 2 - 3, s.w + 6, s.h + 6, 18); ctx.fill();
  ctx.fillStyle = '#5b2a86'; roundRectPath(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h, 16); ctx.fill();
  ctx.fillStyle = '#7b3fb0';
  for (let k = 0; k < 3; k++) { roundRectPath(s.x - s.w / 2 + 18 + k * ((s.w - 36) / 3), s.y - s.h / 2 + 8, (s.w - 36) / 3 - 6, s.h - 30, 10); ctx.fill(); }
  ctx.fillStyle = '#46206a'; ctx.fillRect(s.x - s.w / 2 + 6, s.y + s.h / 2 - 20, s.w - 12, 14);
  // Table basse
  ctx.fillStyle = '#05060d'; roundRectPath(tb.x - tb.w / 2 - 3, tb.y - tb.h / 2 - 3, tb.w + 6, tb.h + 6, 10); ctx.fill();
  ctx.fillStyle = '#2b3152'; roundRectPath(tb.x - tb.w / 2, tb.y - tb.h / 2, tb.w, tb.h, 8); ctx.fill();
}

// Lueur d'un texte néon sans flou : un contour épais et pâle sous les lettres (police et alignement déjà choisis)
function sbNeonText(txt, x, y, color, w) {
  ctx.lineJoin = 'round'; ctx.strokeStyle = color; ctx.lineWidth = w * 2;
  ctx.strokeText(txt, x, y);
  ctx.lineWidth = w; ctx.strokeText(txt, x, y);
}

// Lampadaires : lumière chaude au sol (aplats pâles, sans flou)
function drawLampLight(T) {
  const R = SBX.lobby;
  ctx.save();
  ctx.beginPath(); ctx.rect(-R.hw, -R.hh, R.hw * 2, R.hh * 2); ctx.clip(); // la lumière reste dans la pièce
  for (const [i, l] of SBX.lamps.entries()) {
    const k = 0.92 + 0.08 * Math.sin(T * 2.3 + i * 1.7); // respire doucement
    for (const [rad, a] of [[170, 0.035], [120, 0.05], [72, 0.07]]) {
      ctx.fillStyle = `rgba(255,214,140,${a * k})`; circle(l.x, l.y + 8, rad); ctx.fill();
    }
  }
  ctx.restore();
}
// Lampadaire vu de dessus : abat-jour rond, ampoule au centre
function drawLamp(l, T) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(l.x + 4, l.y + 8, 24, 10); ctx.fill();
  ctx.fillStyle = '#05060d'; circle(l.x, l.y, 25); ctx.fill();
  ctx.fillStyle = '#f2d7a6'; circle(l.x, l.y, 21); ctx.fill();
  ctx.strokeStyle = 'rgba(160,110,60,0.45)'; ctx.lineWidth = 2;
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; ctx.beginPath(); ctx.moveTo(l.x + Math.cos(a) * 9, l.y + Math.sin(a) * 9); ctx.lineTo(l.x + Math.cos(a) * 20, l.y + Math.sin(a) * 20); ctx.stroke(); }
  ctx.fillStyle = '#fff6dc'; circle(l.x, l.y, 9); ctx.fill();
  ctx.fillStyle = '#ffffff'; circle(l.x - 2, l.y - 2, 4); ctx.fill();
}
// Plante en pot vue de dessus : pot en terre cuite, grandes feuilles qui bougent un peu
function drawPlant(p, T) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(p.x + 5, p.y + 10, 30, 12); ctx.fill();
  ctx.fillStyle = '#05060d'; circle(p.x, p.y, 25); ctx.fill();
  ctx.fillStyle = '#b8643a'; circle(p.x, p.y, 22); ctx.fill();
  ctx.fillStyle = '#3a2418'; circle(p.x, p.y, 17); ctx.fill(); // terre
  const n = 7, sway = Math.sin(T * 1.2 + p.x * 0.01) * 0.06;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + sway + p.y * 0.01, len = 34 + (k % 3) * 6;
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(a);
    ctx.fillStyle = '#05060d'; ellipse(len * 0.5, 0, len * 0.55 + 2, 11); ctx.fill();
    ctx.fillStyle = k % 2 ? '#2f9e57' : '#3fbf6a'; ellipse(len * 0.5, 0, len * 0.55, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(10,40,20,0.5)'; ctx.lineWidth = 1.5; // nervure
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(len * 0.95, 0); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#56d67f'; circle(p.x, p.y, 7); ctx.fill(); // cœur de la plante
}

// Borne d'arcade vue de face : marquise lumineuse, écran animé, panneau de commandes
function drawArcade(a, T) {
  const x = a.x - a.w / 2, y = a.y - a.h / 2, w = a.w, h = a.h;
  const active = G.sandbox.prompt === a.game;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(a.x, a.y + h / 2 + 6, w * 0.6, 12); ctx.fill();
  // Caisson
  ctx.fillStyle = '#05060d'; ctx.fillRect(x - 3, y - 64, w + 6, h + 67);
  ctx.fillStyle = '#26164a'; ctx.fillRect(x, y - 61, w, h + 61);
  // Marquise
  ctx.globalAlpha = 0.18 + 0.08 * Math.sin(T * 4); ctx.fillStyle = a.color; // halo sans flou
  ctx.fillRect(x, y - 62, w, 34);
  ctx.globalAlpha = 1;
  ctx.fillRect(x + 6, y - 56, w - 12, 22);
  ctx.font = `italic 900 13px ${SB_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#05060d'; ctx.fillText(a.name, a.x, y - 45);
  // Écran
  const sx = x + 12, sy = y - 28, sw = w - 24, sh = 56;
  ctx.fillStyle = '#05060d'; ctx.fillRect(sx - 3, sy - 3, sw + 6, sh + 6);
  ctx.fillStyle = '#03040b'; ctx.fillRect(sx, sy, sw, sh);
  ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip();
  if (a.game === 'mines') {
    const c = 10;
    for (let i = 0; i < Math.floor(sw / c); i++) for (let j = 0; j < Math.floor(sh / c); j++) {
      const v = Math.sin(i * 12.9 + j * 78.2 + Math.floor(T * 1.5)) * 43758.5;
      const open = v - Math.floor(v) > 0.45;
      ctx.fillStyle = open ? '#1d2a4a' : '#3a4a8a';
      ctx.fillRect(sx + 2 + i * c, sy + 2 + j * c, c - 2, c - 2);
      if (open && v - Math.floor(v) > 0.9) { ctx.fillStyle = '#ff2e88'; ctx.fillRect(sx + 4 + i * c, sy + 4 + j * c, c - 6, c - 6); }
    }
  } else {
    const n = 9, step = 9, head = Math.floor(T * 8);
    for (let k = 0; k < n; k++) {
      const p = head - k, cx = sx + 6 + ((p * step) % (sw - 12) + (sw - 12)) % (sw - 12), cy = sy + sh / 2 + Math.sin(p * 0.6) * 14;
      ctx.fillStyle = k ? `rgba(125,255,106,${1 - k / n})` : '#ffffff';
      ctx.fillRect(cx, cy, 7, 7);
    }
    ctx.fillStyle = '#ff2e88'; ctx.fillRect(sx + sw * 0.7, sy + 12, 7, 7);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(sx, sy, sw, sh / 3);
  // Panneau de commandes : joystick et boutons
  ctx.fillStyle = '#3b2470'; ctx.fillRect(x + 4, y + 34, w - 8, h - 40);
  ctx.fillStyle = '#05060d'; circle(x + 28, y + 52, 7); ctx.fill();
  ctx.fillStyle = '#ff1744'; circle(x + 28, y + 46, 6); ctx.fill();
  const cols = ['#ffe23f', '#22e4ff', '#ff2e88'];
  for (let k = 0; k < 3; k++) { ctx.fillStyle = cols[k]; circle(x + 58 + k * 18, y + 52, 5.5); ctx.fill(); }
  if (active) {
    ctx.strokeStyle = `rgba(255,255,255,${0.5 + 0.4 * Math.sin(T * 6)})`; ctx.lineWidth = 3;
    ctx.strokeRect(x - 9, y - 70, w + 18, h + 79);
  }
}

// Machine à sous : 3 rouleaux, levier, ampoules qui clignotent
function drawSlotMachine(T) {
  const s = SBX.slot, x = s.x - s.w / 2, y = s.y - s.h / 2, w = s.w, h = s.h;
  const sb = G.sandbox, active = sb.prompt === 'slot';
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(s.x, s.y + h / 2 + 6, w * 0.6, 12); ctx.fill();
  ctx.fillStyle = '#05060d'; ctx.fillRect(x - 3, y - 54, w + 6, h + 57);
  ctx.fillStyle = '#7a0b3a'; ctx.fillRect(x, y - 51, w, h + 51);
  ctx.fillStyle = '#a0124c'; ctx.fillRect(x, y - 51, w, 10);
  // Marquise « JACKPOT » et ampoules
  ctx.font = `italic 900 20px ${SB_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  sbNeonText('JACKPOT', s.x, y - 30, 'rgba(255,226,63,0.3)', 5);
  ctx.fillStyle = '#ffe23f';
  ctx.fillText('JACKPOT', s.x, y - 30);
  for (let k = 0; k < 9; k++) {
    ctx.fillStyle = (Math.floor(T * 6) + k) % 2 ? '#fff59d' : '#6b5a10';
    circle(x + 10 + k * ((w - 20) / 8), y - 46, 3); ctx.fill();
  }
  // Rouleaux (ils tournent pendant un lancer)
  const rw = (w - 30) / 3;
  for (let k = 0; k < 3; k++) {
    const rx = x + 10 + k * (rw + 5), ry = y - 12;
    ctx.fillStyle = '#05060d'; ctx.fillRect(rx - 2, ry - 2, rw + 4, 46);
    ctx.fillStyle = '#f5f0ff'; ctx.fillRect(rx, ry, rw, 42);
    const i = slot.spinning && slot.stop[k] > performance.now() ? Math.floor(T * 14 + k * 3) % SLOT_SYMS.length : slot.reels[k];
    const im = slotImgs[i], sz = 34;
    if (im.complete && im.naturalWidth) ctx.drawImage(im, rx + rw / 2 - sz / 2, ry + 21 - sz / 2, sz, sz);
  }
  // Fente à pièces et levier
  ctx.fillStyle = '#05060d'; ctx.fillRect(s.x - 20, y + 42, 40, 6);
  ctx.fillStyle = '#ffd166'; ctx.fillRect(x + 12, y + h - 18, w - 24, 10);
  const pull = slot.spinning ? 1 : 0;
  ctx.strokeStyle = '#c0c6e0'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + w + 4, y + 10); ctx.lineTo(x + w + 20, y - 40 + pull * 50); ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#ff1744'; circle(x + w + 20, y - 44 + pull * 50, 9); ctx.fill();
  if (active) {
    ctx.strokeStyle = `rgba(255,226,63,${0.5 + 0.4 * Math.sin(T * 6)})`; ctx.lineWidth = 3;
    ctx.strokeRect(x - 9, y - 60, w + 40, h + 69);
  }
}

// Tatoune sans arme (salle de jeux)
function sbDrawPlayer() {
  const a = player.aim, ax = Math.cos(a), ay = Math.sin(a);
  const r = player.r * 1.15 * CHAR_SCALE;
  const walk = walkPhase(player);
  const hop = player.moving ? Math.abs(Math.sin(walk)) * r * HOP_HEIGHT : 0;
  drawCharacter(player.x, player.y - hop, r, {
    body: TATOUNE_BODY, look: LOOKS.player, hat: equippedHat(), outfit: equippedOutfit(), glasses: equippedGlasses(),
    feet: equippedOutfit().feet, lineW: 2.5, headShadow: true, ring: true,
    lookX: ax, lookY: ay, walk, groundY: player.y, moving: player.moving,
    ...(h => ({ back: h.back, headSX: h.sx }))(headTurn(player, ay)), // dos de la tête quand on vise vers le haut (game.js)
  });
}

/* =====================================================================
 *  Dessin : salle d'entraînement (appelé par render() de game.js, dans le repère du monde)
 * ===================================================================== */
const rackImgs = {};
function rackImg(w) {
  if (!rackImgs[w.id]) { const im = new Image(); im.src = weaponIconUrl(w); rackImgs[w.id] = im; }
  return rackImgs[w.id];
}

function drawTrainingRoom() {
  const R = SBX.train.r, t = SBX.wall, T = G.time;
  // Hors de la salle : noir
  ctx.fillStyle = '#05060f';
  ctx.fillRect(G.cam.x - 3000, G.cam.y - 3000, 6000, 6000);
  // Sol : disque de dalles grises, rayons et anneaux
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#121626'; ctx.fillRect(-R, -R, R * 2, R * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.04)'; ctx.lineWidth = 2;
  for (let x = -R; x <= R; x += 80) { ctx.beginPath(); ctx.moveTo(x, -R); ctx.lineTo(x, R); ctx.stroke(); }
  for (let y = -R; y <= R; y += 80) { ctx.beginPath(); ctx.moveTo(-R, y); ctx.lineTo(R, y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 3;
  for (let k = 0; k < 12; k++) {
    const a = k * Math.PI / 6;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * 140, Math.sin(a) * 140); ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); ctx.stroke();
  }
  ctx.restore();
  // Anneaux des cibles (pointillés jaunes qui défilent dans le sens de rotation)
  const rings = [...new Map(SBX.dummies.map(d => [d.r, d.w])).entries()];
  ctx.lineWidth = 4;
  for (const [r, w] of rings) {
    ctx.strokeStyle = 'rgba(255,226,63,0.22)';
    ctx.setLineDash([26, 18]); ctx.lineDashOffset = -w * T * r;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.setLineDash([]); ctx.lineDashOffset = 0;
  // Mur rond, avec protections en mousse
  ctx.strokeStyle = '#1a1e38'; ctx.lineWidth = t;
  ctx.beginPath(); ctx.arc(0, 0, R + t / 2, 0, Math.PI * 2); ctx.stroke();
  const n = Math.floor(Math.PI * 2 * R / 75);
  for (let k = 0; k < n; k++) {
    ctx.save();
    ctx.rotate(k / n * Math.PI * 2);
    ctx.fillStyle = '#05060d'; ctx.fillRect(R - 26, -30, 22, 60);
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(R - 24, -28, 18, 56);
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(255,226,63,0.45)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
  ctx.font = `italic 900 34px ${SB_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  sbNeonText("SALLE D'ENTRAÎNEMENT", 0, -R - t / 2 + 2, 'rgba(255,226,63,0.3)', 6);
  ctx.fillStyle = '#ffe23f';
  ctx.fillText("SALLE D'ENTRAÎNEMENT", 0, -R - t / 2 + 2);
  drawLift(T);
  drawRack(T);
}

// Ascenseur central : cabine ronde, portes coulissantes, flèche vers le haut
function drawLift(T) {
  const L = SBX.lift.r, on = G.sandbox.prompt === 'lobby';
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; circle(0, 10, L + 10); ctx.fill();
  ctx.fillStyle = '#05060d'; circle(0, 0, L + 6); ctx.fill();
  ctx.fillStyle = '#2a2f55'; circle(0, 0, L); ctx.fill();
  ctx.fillStyle = '#1a1e38'; circle(0, 0, L - 16); ctx.fill();
  // Portes (côté râtelier), entrouvertes quand on est devant
  const gap = on ? 10 + 4 * Math.sin(T * 5) : 1;
  ctx.fillStyle = '#05060d'; ctx.fillRect(-46, L - 24, 92, 26);
  ctx.fillStyle = '#8a93c7';
  ctx.fillRect(-44, L - 22, 44 - gap, 22);
  ctx.fillRect(gap, L - 22, 44 - gap, 22);
  // Néon rose et flèche
  ctx.strokeStyle = `rgba(255,46,136,${on ? 0.3 : 0.16})`; ctx.lineWidth = on ? 16 : 11; // lueur sans flou
  ctx.beginPath(); ctx.arc(0, 0, L - 8, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ff2e88'; ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#ff2e88';
  const b = Math.sin(T * 3) * 4;
  ctx.beginPath(); ctx.moveTo(0, -46 + b); ctx.lineTo(22, -18 + b); ctx.lineTo(-22, -18 + b); ctx.closePath(); ctx.fill();
  ctx.font = `italic 900 15px ${SB_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd0e6'; ctx.fillText('ASCENSEUR', 0, 8);
  ctx.font = `700 11px ${SB_FONT}`; ctx.fillStyle = 'rgba(255,208,230,0.7)'; ctx.fillText('SALLE DE JEUX', 0, 28);
  if (on) {
    ctx.strokeStyle = `rgba(255,46,136,${0.5 + 0.4 * Math.sin(T * 6)})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, L + 16, 0, Math.PI * 2); ctx.stroke();
  }
}

// Râtelier : les armes possédées, au centre de la salle devant l'ascenseur
function drawRack(T) {
  const k = SBX.rack, x = k.x - k.w / 2, y = k.y - k.h / 2;
  ctx.fillStyle = '#05060d'; ctx.fillRect(x - 3, y - 3, k.w + 6, k.h + 6);
  ctx.fillStyle = '#3a2f24'; ctx.fillRect(x, y, k.w, k.h);
  ctx.fillStyle = '#5a4a38'; ctx.fillRect(x, y, k.w, 8);
  const owned = WEAPONS.filter(isWeaponUnlocked);
  const slotW = k.w / Math.max(4, owned.length);
  owned.forEach((w, i) => {
    const im = rackImg(w), cx = x + slotW * (i + 0.5);
    if (weapon && weapon.id === w.id) { ctx.fillStyle = 'rgba(255,226,63,0.25)'; ctx.fillRect(cx - slotW / 2 + 3, y + 3, slotW - 6, k.h - 6); }
    if (im.complete && im.naturalWidth) {
      const iw = Math.min(slotW - 8, 72), ih = iw * im.naturalHeight / im.naturalWidth;
      ctx.drawImage(im, cx - iw / 2, y + k.h / 2 - ih / 2 + 2, iw, ih);
    }
  });
  if (G.sandbox.prompt === 'rack') {
    ctx.strokeStyle = `rgba(255,226,63,${0.5 + 0.4 * Math.sin(T * 6)})`; ctx.lineWidth = 3;
    ctx.strokeRect(x - 9, y - 9, k.w + 18, k.h + 18);
  }
}

// Mannequin : cible ronde sur un poteau, qui oscille quand on la touche
function drawDummy(e) {
  const r = e.r, wob = Math.sin((1 - (e.wobble || 0)) * 18) * (e.wobble || 0) * 0.3;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(e.x, e.y + r * 0.95, r * 0.9, r * 0.28); ctx.fill();
  ctx.save();
  ctx.translate(e.x, e.y + r * 0.9);
  ctx.rotate(wob);
  ctx.fillStyle = '#05060d'; ctx.fillRect(-5, -r * 1.2, 10, r * 1.2);
  ctx.fillStyle = '#7a5a3a'; ctx.fillRect(-3, -r * 1.2, 6, r * 1.2);
  ctx.translate(0, -r * 1.35);
  const tint = statusTint(e); // feu / glace : cible toute rouge ou toute bleue
  const ring = [tint || e.type.color, '#f5f0ff', '#ff1744', '#f5f0ff', '#ff1744'];
  for (let k = 0; k < ring.length; k++) {
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : tint || ring[k];
    circle(0, 0, r * (1 - k * 0.19)); ctx.fill();
    ctx.strokeStyle = ENEMY_OUTLINE; ctx.lineWidth = k ? 1.2 : 2.5; ctx.stroke();
  }
  ctx.restore();
  if (e.type.mover) {
    ctx.font = `italic 900 11px ${SB_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,138,101,0.8)'; ctx.fillText('RAPIDE', e.x, e.y + r * 1.5);
  }
}

// Par-dessus la salle d'entraînement, en coordonnées d'écran : compteur de DPS, fondu, bouton d'action
function drawTrainingOverlay() {
  const sb = G.sandbox;
  const lines = [
    ['DPS', fmtScore(currentDps())],
    ['Dégâts totaux', fmtScore(sb.total)],
    ['Plus gros coup', fmtScore(sb.maxHit)],
  ];
  const w = 300, h = 150, x = VW - w - 24, y = autoAim ? 136 : 94; // sous les boutons du Mode Automatique
  ctx.save();
  // Panneau de verre, comme les autres fenêtres du jeu
  const bg = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
  bg.addColorStop(0, 'rgba(38,48,98,0.95)'); bg.addColorStop(1, 'rgba(20,25,58,0.95)');
  roundRectPath(x, y, w, h, 14);
  ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = `italic 900 15px ${SB_FONT}`; ctx.fillStyle = '#ffe23f'; ctx.textAlign = 'left';
  ctx.fillText(weapon ? weapon.name.toUpperCase() : '', x + 14, y + 20);
  lines.forEach(([k, v], i) => {
    const ly = y + 52 + i * 28;
    ctx.font = `700 14px ${SB_FONT}`; ctx.fillStyle = '#c7d0f2'; ctx.textAlign = 'left';
    ctx.fillText(k, x + 14, ly);
    ctx.font = `italic 900 ${i ? 18 : 24}px ${SB_FONT}`; ctx.fillStyle = i ? '#ffffff' : '#7dff6a'; ctx.textAlign = 'right';
    ctx.fillText(v, x + w - 14, ly);
  });
  ctx.font = `600 12px ${SB_FONT}`; ctx.fillStyle = 'rgba(199,208,242,0.75)'; ctx.textAlign = 'right';
  ctx.fillText(ctl('X : remettre à zéro · Espace : gadget · R : recharger', 'B : remettre à zéro · A : gadget · X : recharger'), x + w, y + h + 16);
  ctx.restore();
  sbFadeOverlay();
  sbPromptUi();
}

/* =====================================================================
 *  Fenêtres du bac à sable : machine à sous et râtelier
 * ===================================================================== */
const SB_MODALS = ['slot-modal', 'rack-modal'];
function openSbModal(id) {
  state = 'sbmodal';
  mouse.down = false;
  lairActionBtn.classList.add('hidden');
  $(id).classList.remove('hidden');
}
function closeSbModal() {
  for (const id of SB_MODALS) $(id).classList.add('hidden');
  if (state === 'sbmodal') state = 'playing';
}
for (const id of SB_MODALS) {
  const m = $(id);
  m.querySelector('.modal-close').onclick = closeSbModal;
  m.addEventListener('pointerdown', e => { if (e.target === m) closeSbModal(); });
}

/* ---------- Machine à sous ----------
 * Trois rouleaux identiques et indépendants. Trois symboles identiques : gain du tableau ;
 * deux identiques : mise remboursée ou petit gain. Environ un tirage sur deux rapporte quelque chose.
 * Un tirage peut être refait une fois en secret (slotLuck) selon la balance depuis toujours, pour tendre
 * vers l'équilibre, et une série de pertes est toujours interrompue (SLOT_MAX_LOSSES). */
/* Symboles dessinés dans le style du jeu : aplats, contour noir épais, reflet blanc, halo néon (glow) */
const SLOT_OUT = 'stroke="#05060d" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"';
const SLOT_ART = {
  cherry: `<path d="M20 40C23 27 32 16 46 10M42 42C42 30 43 20 46 10" fill="none" stroke="#05060d" stroke-width="7" stroke-linecap="round"/>
    <path d="M20 40C23 27 32 16 46 10M42 42C42 30 43 20 46 10" fill="none" stroke="#57d65a" stroke-width="3" stroke-linecap="round"/>
    <path d="M46 10C52 6 59 10 59 17C52 20 47 16 46 10Z" fill="#7dff6a" ${SLOT_OUT}/>
    <circle cx="20" cy="44" r="12" fill="#ff2e55" ${SLOT_OUT}/><circle cx="42" cy="46" r="12" fill="#ff2e55" ${SLOT_OUT}/>
    <ellipse cx="15.5" cy="39.5" rx="3.6" ry="2.4" fill="#fff" opacity=".85"/><ellipse cx="37.5" cy="41.5" rx="3.6" ry="2.4" fill="#fff" opacity=".85"/>`,
  lemon: `<path d="M5 32L11 29.5C13 18 23 12 32 12C41 12 51 18 53 29.5L59 32L53 34.5C51 46 41 52 32 52C23 52 13 46 11 34.5Z" fill="#ffe23f" ${SLOT_OUT}/>
    <path d="M17 33C17 24 24 18 32 17" fill="none" stroke="#fff6a8" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="40" cy="38" r="1.6" fill="#d4a800"/><circle cx="46" cy="32" r="1.6" fill="#d4a800"/><circle cx="36" cy="44" r="1.6" fill="#d4a800"/>`,
  bell: `<circle cx="32" cy="55" r="5" fill="#ffd166" ${SLOT_OUT}/>
    <path d="M32 9C22 9 16 17 16 28V39L10 47H54L48 39V28C48 17 42 9 32 9Z" fill="#ffb02e" ${SLOT_OUT}/>
    <rect x="8" y="45" width="48" height="7" rx="3.5" fill="#ff8a00" ${SLOT_OUT}/>
    <circle cx="32" cy="7.5" r="3.5" fill="#ffd166" ${SLOT_OUT}/>
    <path d="M24.5 17C21.5 21 20.5 27 20.5 36" fill="none" stroke="#fff1c2" stroke-width="3.5" stroke-linecap="round"/>`,
  star: `<path d="M32 7L38.8 24.7L57.7 25.7L42.9 37.6L47.9 55.8L32 45.5L16.1 55.8L21.1 37.6L6.3 25.7L25.2 24.7Z" fill="#22e4ff" ${SLOT_OUT}/>
    <path d="M29 16L32.5 25.1L42.3 25.7L34.7 31.9L37.2 41.3L29 36L20.8 41.3L23.3 31.9L15.7 25.7L25.5 25.1Z" fill="#b8f6ff"/>`,
  gem: `<path d="M14 24L22 11H42L50 24L32 54Z" fill="#9b5cff" ${SLOT_OUT}/>
    <path d="M22 11H42L37 24H27Z" fill="#c9a8ff"/><path d="M14 24H27L32 54Z" fill="#b88bff"/>
    <path d="M14 24H50M22 11L27 24L32 54L37 24L42 11" fill="none" stroke="#05060d" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M14 24L22 11H42L50 24L32 54Z" fill="none" ${SLOT_OUT}/>
    <path d="M24 15L21 21" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
  hat: `<ellipse cx="32" cy="48" rx="27" ry="7.5" fill="#2a1546" ${SLOT_OUT}/>
    <path d="M17 47L19.5 15H44.5L47 47Z" fill="#3a1d63" ${SLOT_OUT}/>
    <ellipse cx="32" cy="15" rx="12.5" ry="4" fill="#5a2f95" ${SLOT_OUT}/>
    <path d="M18.2 35H45.8L46.5 44H17.5Z" fill="#ff2e88" stroke="#05060d" stroke-width="3" stroke-linejoin="round"/>
    <path d="M24 21V31" stroke="#7d55c8" stroke-width="3.5" stroke-linecap="round"/>`,
};
const SLOT_SYMS = [
  { art: 'cherry', name: 'Cerise', many: 'cerises', glow: '#ff2e55', w: 6, three: 4, two: 1 },
  { art: 'lemon', name: 'Citron', many: 'citrons', glow: '#ffe23f', w: 5, three: 6, two: 1 },
  { art: 'bell', name: 'Cloche', many: 'cloches', glow: '#ffb02e', w: 4, three: 10, two: 1.5 },
  { art: 'star', name: 'Étoile', many: 'étoiles', glow: '#22e4ff', w: 3, three: 20, two: 1.5 },
  { art: 'gem', name: 'Diamant', many: 'diamants', glow: '#9b5cff', w: 2, three: 40, two: 2 },
  { art: 'hat', name: 'Haut-de-forme de Valentin', many: 'chapeaux de Valentin', glow: '#ff2e88', w: 2, three: 100, two: 3, jackpot: true },
];
// Symbole en SVG (fenêtre de la machine) et en image (machine dessinée dans la salle de jeux)
const slotSvg = i => `<svg class="slot-sym" viewBox="0 0 64 64" style="--sg:${SLOT_SYMS[i].glow}" aria-label="${SLOT_SYMS[i].name}">${SLOT_ART[SLOT_SYMS[i].art]}</svg>`;
const slotImgs = SLOT_SYMS.map(x => {
  const im = new Image();
  im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${SLOT_ART[x.art]}</svg>`);
  return im;
});
const SLOT_BETS = [10, 25, 50];
const slot = { bet: 10, reels: [5, 5, 5], spinning: false, stop: [0, 0, 0], losses: 0 };
const slotOpen = () => !$('slot-modal').classList.contains('hidden');

function slotRoll() {
  const total = SLOT_SYMS.reduce((s, x) => s + x.w, 0);
  let v = Math.random() * total;
  for (let i = 0; i < SLOT_SYMS.length; i++) { v -= SLOT_SYMS[i].w; if (v < 0) return i; }
  return 0;
}

/* Coup de pouce de -1 à 1 : positif = chance qu'un tirage perdant soit refait, négatif = chance qu'un
 * tirage gagnant le soit. À l'équilibre la machine rend un peu plus de 100 % des mises, davantage en
 * déficit, moins en bénéfice. Effet progressif, maximal à ±SLOT_SWING pièces. */
const SLOT_SWING = 600, SLOT_LUCK = { low: -0.3, mid: 0.12, high: 0.6 };
const SLOT_MAX_LOSSES = 3; // après 3 pertes d'affilée, le tirage suivant ne peut pas être perdant
function slotLuck() {
  const net = (SAVE.stats.slotWon || 0) - (SAVE.stats.slotSpent || 0);
  const k = clamp(-net / SLOT_SWING, -1, 1); // 1 = gros déficit, -1 = gros bénéfice
  return SLOT_LUCK.mid + (k > 0 ? k * (SLOT_LUCK.high - SLOT_LUCK.mid) : k * (SLOT_LUCK.mid - SLOT_LUCK.low));
}
function slotDraw(luck) {
  const roll = () => [slotRoll(), slotRoll(), slotRoll()];
  const won = r => slotPayout(r).mult > 0;
  let r = roll();
  if (Math.random() < Math.abs(luck) && won(r) === luck < 0) r = roll();
  if (slot.losses >= SLOT_MAX_LOSSES) while (!won(r)) r = roll();
  slot.losses = won(r) ? 0 : slot.losses + 1;
  return r;
}

// Gain (multiplicateur de la mise) d'un tirage
function slotPayout(r) {
  const [a, b, c] = r;
  if (a === b && b === c) return { mult: SLOT_SYMS[a].three, three: true, sym: a };
  const pair = a === b || a === c ? a : b === c ? b : -1;
  if (pair >= 0 && SLOT_SYMS[pair].two) return { mult: SLOT_SYMS[pair].two, three: false, sym: pair };
  return { mult: 0 };
}

function openSlot() {
  renderSlot();
  openSbModal('slot-modal');
  if (!slot.spinning) slotMsg('', 'Tente ta chance !', 'Choisis ta mise et tire le levier');
}

// Bandeau du résultat : cls = 'ok' (gagné), 'even' (remboursé), 'bad' (perdu) ; coins = montant à afficher en grand
function slotMsg(cls, big, small, coins) {
  const m = $('slot-msg');
  m.className = 'slot-msg ' + cls;
  m.style.removeProperty('--mc');
  m.innerHTML = `<b class="${coins ? '' : 'txt'}">${big}${coins ? ' ' + ico('coins') : ''}</b><span>${small}</span>`;
}

// Balance (gains - mises) : depuis l'entrée dans le bac à sable, et depuis toujours
function renderSlotNet() {
  const st = SAVE.stats;
  const show = (id, n) => {
    $(id).className = n > 0 ? 'up' : n < 0 ? 'down' : '';
    $(id).innerHTML = `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmtScore(Math.abs(n))} ${ico('coins')}`;
  };
  show('slot-net-run', G.sandbox ? G.sandbox.slotNet : 0);
  show('slot-net-all', (st.slotWon || 0) - (st.slotSpent || 0));
}

function renderSlot() {
  refreshCoins();
  renderSlotNet();
  $('slot-bets').innerHTML = SLOT_BETS.map(b =>
    `<button class="slot-bet${b === slot.bet ? ' on' : ''}" data-bet="${b}" ${slot.spinning ? 'disabled' : ''}>${b} ${ico('coins')}</button>`).join('');
  for (const el of $('slot-bets').querySelectorAll('button')) el.onclick = () => { slot.bet = +el.dataset.bet; renderSlot(); };
  if (!slot.spinning) for (let k = 0; k < 3; k++) $('slot-r' + k).innerHTML = slotSvg(slot.reels[k]);
  $('slot-pay').innerHTML = SLOT_SYMS.map((x, i) => ({ x, i })).reverse().map(({ x, i }) => {
    const v = slotSvg(i);
    return `<div><span class="pay-syms">${v}${v}${v}</span><b>×${x.three}</b>${x.two ? `<span class="two">${v}${v} ×${frNum(x.two, x.two % 1 ? 1 : 0)}</span>` : '<span class="two"></span>'}</div>`;
  }).join('');
}

// Levier de la fenêtre : 'pull' = tiré à fond, 'stuck' = bloqué (pas assez de pièces)
const LEVER_MS = 260; // le levier arrive en bas : les rouleaux partent
function moveLever(cls) {
  const el = $('slot-spin');
  el.classList.remove('pull', 'stuck');
  void el.offsetWidth; // relance l'animation
  el.classList.add(cls);
}
$('slot-spin').addEventListener('animationend', e => { if (e.target === e.currentTarget) e.currentTarget.classList.remove('pull', 'stuck'); });

function slotSpin() {
  if (slot.spinning || SAVE.coins < slot.bet) {
    if (!slot.spinning) { moveLever('stuck'); slotMsg('bad', 'Pas assez de pièces…', 'Baisse ta mise ou reviens plus tard'); }
    return;
  }
  const luck = slotLuck(); // d'après la balance avant cette mise
  const bet = slot.bet, sb = G.sandbox; // partie en cours : gardée même si on quitte pendant le tirage
  SAVE.coins -= bet;
  SAVE.stats.slotSpent = (SAVE.stats.slotSpent || 0) + bet;
  if (sb) sb.slotNet -= bet;
  persist();
  slot.spinning = true;
  const result = slotDraw(luck);
  const now = performance.now(), go = now + LEVER_MS;
  const duo = result[0] === result[1]; // les deux premiers identiques : le dernier rouleau se fait attendre
  slot.stop = [go + 1000, go + 1900, go + (duo ? 5400 : 3000)];
  moveLever('pull');
  playSfx('reload');
  slotMsg('', 'Les rouleaux tournent…', `Mise : ${bet} pièces`);
  for (let k = 0; k < 3; k++) $('slot-r' + k).parentElement.classList.remove('hit', 'dim', 'match', 'tension');
  $('slot-box').classList.remove('win', 'jackpot');
  renderSlot();
  // Défilement des rouleaux, puis arrêt un par un
  for (let k = 0; k < 3; k++) {
    const el = $('slot-r' + k), reel = el.parentElement;
    const slow = k === 2 && duo ? REEL_SLOW_DUO : REEL_SLOW;
    setTimeout(() => rollReel(el, slot.reels[k], result[k], slot.stop[k], slow), LEVER_MS);
    setTimeout(() => {
      slot.reels[k] = result[k];
      el.innerHTML = slotSvg(result[k]);
      reel.classList.remove('spin', 'tension');
      playSfx('xp'); // le symbole du rouleau apparaît : son de ramassage d'XP
      if (k === 1 && duo) slotTension(result[0]);
      if (k === 2) slotEnd(bet, result, sb);
    }, slot.stop[k] - now);
  }
}

/* Bande de symboles qui défile dans un rouleau : vitesse constante, puis long ralentissement
 * jusqu'au symbole tiré. La bande est aléatoire ; seul l'arrêt (setTimeout de slotSpin) compte pour le jeu. */
const REEL_SPEED = 17;                        // symboles par seconde à pleine vitesse
const REEL_EASE = 2.5;                        // plus grand = les derniers symboles passent plus lentement
const REEL_SLOW = 750, REEL_SLOW_DUO = 2700;  // durée du ralentissement (ms)
function rollReel(el, from, to, stop, slow) {
  const reel = el.parentElement, start = performance.now(), total = stop - start;
  reel.classList.add('spin');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; // simple révélation, un rouleau après l'autre
  const flat = Math.max(0, total - slow);
  const n = Math.round(REEL_SPEED * (flat + slow / REEL_EASE) / 1000); // symboles parcourus
  const speed = n / (flat + slow / REEL_EASE);
  const syms = [to];
  for (let i = 1; i < n; i++) { // jamais deux fois le même à la suite : on voit bien la bande avancer
    let v;
    do v = Math.floor(Math.random() * SLOT_SYMS.length); while (v === syms[i - 1]);
    syms.push(v);
  }
  syms.push(from);
  el.innerHTML = `<div class="slot-strip">${syms.map(i => `<i>${slotSvg(i)}</i>`).join('')}</div>`;
  const strip = el.firstChild;
  let last = 0;
  const frame = now => {
    if (!strip.isConnected) return; // rouleau arrêté
    const t = clamp(now - start, 0, total);
    const left = t > flat ? 1 - (t - flat) / slow : 1; // part du ralentissement qui reste
    const pos = t <= flat ? speed * t : speed * (flat + slow / REEL_EASE * (1 - Math.pow(left, REEL_EASE)));
    strip.style.transform = `translateY(${(pos - n) * 100}%)`;
    // Tic-tac de plus en plus espacé sur le rouleau décisif
    const step = Math.floor(pos + 0.5);
    if (step !== last) { last = step; if (slow === REEL_SLOW_DUO && left < 1 && slotOpen()) playSfx('click'); }
    requestAnimationFrame(frame);
  };
  strip.style.transform = `translateY(${-n * 100}%)`;
  requestAnimationFrame(frame);
}

// Deux symboles identiques d'entrée : tout se joue sur le dernier rouleau
function slotTension(sym) {
  const x = SLOT_SYMS[sym];
  for (let k = 0; k < 3; k++) {
    const reel = $('slot-r' + k).parentElement;
    reel.style.setProperty('--tc', x.glow);
    reel.classList.add(k < 2 ? 'match' : 'tension');
  }
  slotMsg('hope', `Deux ${x.many}…`, `Encore un symbole pour ${x.jackpot ? 'le JACKPOT' : `gagner ×${x.three}`} !`);
  $('slot-msg').style.setProperty('--mc', x.glow);
}

// Gros gain : grande animation au centre de l'écran (fx.js)
const SLOT_BIG = 6; // à partir de ×6 (trois citrons)
function playSlotFx(p, win, jack) {
  const x = SLOT_SYMS[p.sym];
  playFx({
    color: x.glow, long: true, visual: slotSvg(p.sym), rise: ['coins'], chevs: jack,
    burst: [x.glow, '#ffe23f', '#ffffff', '#ff2e88'],
    title: `<span class="ufx-gain coins">${ico('coins')} +${fmtScore(win)}</span>`,
    sub: jack ? 'Jackpot de Valentin !' : `Gros gain : mise ×${p.mult}`,
    cls: 'slotfx', sfx: jack ? 'boss' : 'buy',
  });
}

function slotEnd(bet, result, sb) {
  slot.spinning = false;
  for (let k = 0; k < 3; k++) $('slot-r' + k).parentElement.classList.remove('match', 'tension');
  const p = slotPayout(result);
  const win = Math.floor(bet * p.mult);
  if (win > 0) {
    SAVE.coins += win;
    SAVE.stats.slotWon = (SAVE.stats.slotWon || 0) + win;
    if (sb) sb.slotNet += win;
    const jack = p.three && SLOT_SYMS[p.sym].jackpot;
    if (jack) SAVE.stats.slotJackpots = (SAVE.stats.slotJackpots || 0) + 1;
    persist();
    const name = `${p.three ? 'Trois' : 'Deux'} ${SLOT_SYMS[p.sym].many} : mise ×${frNum(p.mult, p.mult % 1 ? 1 : 0)}`;
    if (win === bet) slotMsg('even', 'Mise remboursée', name);
    else slotMsg('ok', '+' + fmtScore(win), jack ? 'JACKPOT DE VALENTIN ! Sur un malentendu, ça passe !' : name, true);
    for (let k = 0; k < 3; k++) $('slot-r' + k).parentElement.classList.add(result[k] === p.sym ? 'hit' : 'dim');
    $('slot-box').classList.add(jack ? 'jackpot' : 'win');
    bumpWallet('coins');
    if (p.mult >= SLOT_BIG && slotOpen()) playSlotFx(p, win, jack); else playSfx('buy'); // gain : son d'achat de la boutique
  } else {
    slotMsg('bad', '−' + fmtScore(bet), pick(['La maison gagne toujours…', 'Raté ! Encore un petit dernier ?', 'Valentin te remercie pour tes pièces.', 'Ce sera pour la prochaine fois.']), true);
  }
  if (slotOpen()) renderSlot(); else refreshCoins();
}
$('slot-spin').onclick = e => { e.currentTarget.blur(); slotSpin(); };

/* ---------- Râtelier d'armes ---------- */
function openRack() {
  const list = $('rack-list');
  list.innerHTML = '';
  for (const w of WEAPONS) {
    const owned = isWeaponUnlocked(w);
    const b = document.createElement('button');
    b.className = 'rack-item' + (weapon && weapon.id === w.id ? ' on' : '') + (owned ? '' : ' locked');
    b.style.setProperty('--wc', w.color);
    b.disabled = !owned;
    b.innerHTML = `<span class="rack-ico">${owned ? weaponIcon(w) : ico('lock')}</span>
      <span class="rack-txt"><b>${w.name}</b><small>${owned ? (weapon && weapon.id === w.id ? 'En main' : w.special) : (w.secret ? 'Arme secrète' : `Boutique : ${w.price} pièces`)}</small></span>`;
    if (owned) b.onclick = () => { equipTrainingWeapon(w); closeSbModal(); };
    list.appendChild(b);
  }
  openSbModal('rack-modal');
}
