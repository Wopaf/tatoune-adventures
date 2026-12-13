'use strict';

/* =====================================================================
 *  Canvas & UI
 * ===================================================================== */
const canvas = document.getElementById('game');
let ctx = canvas.getContext('2d'); // `let` : remplacé temporairement pour dessiner les aperçus de l'encyclopédie
let ANIM_T = 0;                      // horloge des animations de dessin des personnages
let VW = 0, VH = 0;            // taille de l'écran (pixels)
let WW = 0, WH = 0;            // taille de la zone visible du monde
let VIEW_SCALE = 1;
const REF_W = 1920, REF_H = 1080; // zone de monde visible de référence (= plein écran 1080p)

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  VW = window.innerWidth;
  VH = window.innerHeight;
  // Zoom automatique : on voit toujours (au moins) la même zone du monde,
  // que le jeu soit en plein écran ou dans une petite fenêtre.
  VIEW_SCALE = clamp(Math.min(VW / REF_W, VH / REF_H), 0.45, 2);
  WW = VW / VIEW_SCALE;
  WH = VH / VIEW_SCALE;
  canvas.width = Math.floor(VW * dpr);
  canvas.height = Math.floor(VH * dpr);
  canvas.style.width = VW + 'px';
  canvas.style.height = VH + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const $ = id => document.getElementById(id);
const ui = {
  hud: $('hud'), menu: $('menu'), weapons: $('weapons'),
  levelup: $('levelup'), choices: $('choices'), reroll: $('reroll'),
  pause: $('pause'), pauseStats: $('pausestats'),
  gameover: $('gameover'), goStats: $('gostats'),
  xpFill: $('xpfill'), lvlText: $('lvltext'), hpFill: $('hpfill'), hpText: $('hptext'),
  dashFill: $('dashfill'), wave: $('wave'), timer: $('timer'), kills: $('kills'), aim: $('aimmode'),
  bossBar: $('bossbar'), bossFill: $('bossfill'), bossName: $('bossname'),
  upgList: $('upglist'), banner: $('banner'),
};

/* =====================================================================
 *  État global
 * ===================================================================== */
let state = 'menu';            // menu | weaponselect | shop | codex | controls | howto | dialogue | playing | levelup | paused | gameover
let G = null;                  // données de la partie
let S = null;                  // statistiques du joueur (modifiées par les améliorations)
let player = null;
let weapon = null;
let autoAim = false;
let nextId = 1;
let currentChoices = [];

const grid = new SpatialGrid(64, 80); // marge >= plus grand rayon d'ennemi
const keys = {};
const mouse = { x: 0, y: 0, down: false };
const RELOAD_IDLE_DELAY = 1; // secondes sans tirer avant le rechargement automatique

// Dégâts fixes (indépendants de l'arme) des sources secondaires, multipliés par S.dmg
const DRONE_DAMAGE = 10;   // par tir de drone
const SHARD_DAMAGE = 10;   // par éclat (synergie Éclats)
const ORBIT_DAMAGE = 14;   // par coup de lame orbitale

function baseStats() {
  return {
    dmg: 1, rate: 1, projSpeed: 1, range: 1, size: 1,
    extraProj: 0, pierce: 0, bounce: 0,
    crit: 0.05, critMult: 1.5,
    maxHp: 100, regen: 0, speed: 220, magnet: 150, armor: 0,
    lifesteal: 0, burn: 0, slow: 0, chain: 0, explosive: 0,
    back: 0, orbit: 0, aura: 0, drone: 0,
    xpMult: 1, dashCd: 2.0, adrenaline: 0, revive: 0,
    combustion: false, fracture: false, overload: false, shards: false,
    harvest: false, momentum: false, shockDash: false, chargedBlades: false,
    swarm: false, bouncyBombs: false, execute: false,
    magMult: 1, reloadMult: 1, lastShot: 0, freshMag: 0, ammoSave: 0, reloadNova: 0,
    staticReload: false, scavenger: false, coupDeGrace: false,
  };
}

const magSize = () => Math.max(1, Math.ceil(weapon.mag * S.magMult - 1e-9));
const reloadTime = () => weapon.reload * S.reloadMult;

const xpFor = l => Math.floor(6 + (l - 1) * 5 + Math.pow(l - 1, 1.6));

/* =====================================================================
 *  Entrées
 * ===================================================================== */
window.addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  onKey(e.code);
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
canvas.addEventListener('mousedown', e => { if (e.button === 0) mouse.down = true; });
window.addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
  mouse.down = false;
  if (state === 'playing') setPause(true);
});

function onKey(code) {
  if (state === 'playing') {
    if (code === 'Escape' || code === 'KeyP') setPause(true);
    else if (code === 'Space') tryDash();
    else if (code === 'KeyR') { if (player.reloadT <= 0 && player.ammo < magSize()) startReload(); }
    else if (code === 'KeyF') {
      autoAim = !autoAim;
      ui.aim.textContent = 'Visée : ' + (autoAim ? 'auto' : 'souris') + ' (F)';
    }
  } else if (state === 'dialogue') {
    if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') advanceDialogue();
    else if (code === 'Escape') endDialogue();
  } else if (['codex', 'weaponselect', 'shop', 'character', 'controls', 'howto'].includes(state)) {
    if (code === 'Escape') openScreen('menu');
  } else if (state === 'paused') {
    if (code === 'Escape' || code === 'KeyP') setPause(false);
  } else if (state === 'levelup') {
    const idx = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[code];
    if (idx !== undefined && currentChoices[idx]) chooseUpgrade(currentChoices[idx]);
    else if (code === 'KeyR') doReroll();
  }
}

/* =====================================================================
 *  Menus
 * ===================================================================== */
/* Barres de stats d'une arme (menu de choix + boutique) */
function weaponBarsHtml(w) {
  const bars = [
    ['Dégâts', Math.min(1, (w.damage * w.pellets) / 60)],
    ['Cadence', Math.min(1, w.fireRate / 11)],
    ['Chargeur', Math.min(1, w.mag / 35)],
    ['Recharge', Math.max(0.05, 1 - (w.reload - 0.8) / 2)],
    ['Portée', Math.min(1, w.range / 1100)],
    ['Précision', Math.max(0.05, 1 - Math.min(1, w.spread / 0.55))],
  ];
  return bars.map(([l, v]) =>
    `<div class="stat"><span>${l}</span><div class="sbar"><div style="width:${Math.round(v * 100)}%"></div></div></div>`).join('');
}

function buildWeaponMenu() {
  ui.weapons.innerHTML = '';
  for (const w of WEAPONS) {
    const card = document.createElement('div');
    if (!isWeaponUnlocked(w)) {
      card.className = 'card weapon locked';
      card.innerHTML = `
        <div class="icon">🔒</div>
        <div class="name">${w.name}</div>
        <div class="desc">Arme verrouillée.</div>
        <div class="special">🛒 Boutique : ${w.price} pièces</div>`;
      ui.weapons.appendChild(card);
      continue;
    }
    card.className = 'card weapon';
    card.innerHTML = `
      <div class="icon">${w.icon}</div>
      <div class="name">${w.name}</div>
      <div class="desc">${w.desc}</div>
      <div class="stats">${weaponBarsHtml(w)}</div>
      <div class="special">${w.special}</div>`;
    card.onclick = () => startGame(w);
    ui.weapons.appendChild(card);
  }
}

function showOnly(el) {
  for (const o of document.querySelectorAll('.overlay')) o.classList.toggle('hidden', o !== el);
}

function setPause(on) {
  if (on) {
    state = 'paused';
    renderStatGrid(ui.pauseStats, statLines());
    showOnly(ui.pause);
  } else {
    state = 'playing';
    showOnly(null);
  }
}

function statLines() {
  return [
    ['Arme', weapon.name],
    ['PV', `${Math.ceil(player.hp)} / ${S.maxHp}`],
    ['Dégâts', `x${S.dmg.toFixed(2)}`],
    ['Cadence', `x${S.rate.toFixed(2)}`],
    ['Chargeur', `${magSize()} balles`],
    ['Rechargement', `${reloadTime().toFixed(2)} s`],
    ['Critique', `${Math.round((S.crit + weapon.crit) * 100)}% · x${S.critMult.toFixed(1)}`],
    ['Projectiles', `${(1 + S.extraProj) * weapon.pellets}`],
    ['Perforation', weapon.pierce + S.pierce],
    ['Rebonds', S.bounce],
    ['Vitesse', Math.round(S.speed)],
    ['Armure', S.armor],
    ['Régénération', `${S.regen.toFixed(1)} PV/s`],
    ['Rayon de collecte', Math.round(S.magnet)],
  ];
}

function renderStatGrid(el, lines) {
  el.innerHTML = lines.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
}

function showBanner(text) {
  ui.banner.textContent = text;
  ui.banner.classList.remove('show');
  void ui.banner.offsetWidth; // relance l'animation
  ui.banner.classList.add('show');
}

/* =====================================================================
 *  Démarrage / fin de partie
 * ===================================================================== */
function startGame(w) {
  weapon = { ...w };
  S = baseStats();
  applyPassives(S); // passifs permanents achetés en boutique
  player = {
    x: 0, y: 0, r: 14, hp: S.maxHp, iframes: 0, aim: 0, fireTimer: 0,
    level: 1, xp: 0, xpNext: xpFor(1),
    dashT: 0, dashCd: 0, dashDx: 1, dashDy: 0, lastDx: 1, lastDy: 0, moving: false,
    ammo: weapon.mag, reloadT: 0, reloadDur: 1, idleT: 0, frenzyT: 0,
  };
  mouse.down = false;
  G = {
    time: 0, wave: 1, waveTime: 0, waveDuration: 30, spawnTimer: 1, kills: 0, bossKills: 0,
    enemies: [], bullets: [], ebullets: [], orbs: [], pickups: [],
    particles: [], texts: [], rings: [], bolts: [], drones: [],
    upgrades: {}, rerolls: passiveLvl('reroll'), pendingLevels: 0,
    orbitAng: 0, auraTimer: 0, shake: 0, boss: null,
    finalWave: SAVE.finalWave || FINAL_WAVE_START, // vague du boss final
    finalStarted: false, won: false, victoryT: 0,
    cam: { x: 0, y: 0 },
  };
  refreshUpgList();
  ui.hud.classList.remove('hidden');
  // Dialogue entre Tatoune et Valentin (le méchant), puis la partie commence
  startDialogue(pickDialogue(), () => {
    mouse.down = false;
    showOnly(null);
    state = 'playing';
    showBanner('Vague 1');
  });
}

function gameOver(abandoned = false) {
  if (state === 'gameover') return;
  state = 'gameover';
  if (!abandoned && !G.won) player.hp = 0;
  const coins = computeCoins(G);
  recordRun(G, coins, player.level, weapon.id);
  $('gotitle').textContent = G.won ? 'Victoire !' : abandoned ? 'Partie abandonnée' : 'Game Over';
  ui.gameover.classList.toggle('victory', G.won);
  $('gocoins').textContent = `+${coins} 🪙  (total : ${SAVE.coins})` +
    (G.won ? `  ·  dont ${VICTORY_BONUS} de victoire` : '');
  renderStatGrid(ui.goStats, [
    ...(G.won ? [['Prochain combat final', 'Vague ' + SAVE.finalWave]] : []),
    ['Temps survécu', formatTime(G.time)],
    ['Vague atteinte', G.wave],
    ['Niveau', player.level],
    ['Ennemis tués', G.kills],
    ['Boss vaincus', G.bossKills],
    ['Arme', weapon.name],
    ['Améliorations', Object.values(G.upgrades).reduce((a, b) => a + b, 0)],
  ]);
  showOnly(ui.gameover);
}

function endRunView() {
  G = null;
  ui.hud.classList.add('hidden');
}

function backToMenu() {
  endRunView();
  openScreen('menu');
}

/* Plein écran */
const fsBtn = $('fullscreen');
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen().catch(() => {});
}
fsBtn.onclick = () => { toggleFullscreen(); fsBtn.blur(); }; // blur : Espace ne doit pas re-cliquer le bouton
document.addEventListener('fullscreenchange', () => {
  const on = !!document.fullscreenElement;
  fsBtn.textContent = on ? '🗗' : '⛶';
  fsBtn.title = on ? 'Quitter le plein écran' : 'Plein écran';
  // En plein écran, Échap est intercepté par le navigateur : on met quand même le jeu en pause
  if (!on && state === 'playing') setPause(true);
});
if (!document.fullscreenEnabled) fsBtn.classList.add('hidden');

$('pausebtn').onclick = e => {
  e.currentTarget.blur(); // Espace ne doit pas re-cliquer le bouton
  if (state === 'playing') setPause(true);
};
$('resume').onclick = () => setPause(false);
$('quit').onclick = () => gameOver(true);
$('restart').onclick = () => { endRunView(); openScreen('weaponselect'); };
$('tomenu').onclick = backToMenu;
ui.reroll.onclick = doReroll;

/* =====================================================================
 *  Montée de niveau
 * ===================================================================== */
function openLevelUp() {
  state = 'levelup';
  renderChoices(getChoices(3));
  showOnly(ui.levelup);
}

function renderChoices(list) {
  currentChoices = list;
  ui.choices.innerHTML = '';
  list.forEach((u, i) => {
    const r = RARITIES[u.rarity];
    const cur = lvl(u.id);
    const card = document.createElement('div');
    card.className = 'card';
    card.style.setProperty('--rc', r.color);
    let extra = '';
    if (u.reqText) extra = `<div class="syn req">Combinaison : ${u.reqText}</div>`;
    else if (u.syn) extra = `<div class="syn">Synergie avec : ${u.syn}</div>`;
    const lvlLine = u.hidden ? '' :
      `<div class="lvl">${u.max === 1 ? 'Unique' : `Niv. ${cur} → ${cur + 1} / ${u.max}`}</div>`;
    card.innerHTML = `
      <div class="key">${i + 1}</div>
      <div class="rar">${r.label}</div>
      <div class="icon">${u.icon}</div>
      <div class="name">${u.name}</div>
      ${lvlLine}
      <div class="desc">${upgradeDesc(u)}</div>
      ${extra}`;
    card.onclick = () => chooseUpgrade(u);
    ui.choices.appendChild(card);
  });
  ui.reroll.textContent = `🎲 Relancer (${G.rerolls}) [R]`;
  ui.reroll.disabled = G.rerolls <= 0;
}

function chooseUpgrade(u) {
  if (state !== 'levelup') return;
  G.upgrades[u.id] = (G.upgrades[u.id] || 0) + 1;
  u.apply();
  G.pendingLevels--;
  refreshUpgList();
  if (G.pendingLevels > 0) {
    renderChoices(getChoices(3));
  } else {
    state = 'playing';
    showOnly(null);
  }
}

function doReroll() {
  if (state !== 'levelup' || G.rerolls <= 0) return;
  G.rerolls--;
  renderChoices(getChoices(3));
}

function refreshUpgList() {
  ui.upgList.innerHTML = Object.entries(G.upgrades)
    .filter(([id]) => !UPGRADE_BY_ID[id].hidden)
    .map(([id, n]) => {
      const u = UPGRADE_BY_ID[id];
      return `<div class="upg" title="${u.name}" style="--rc:${RARITIES[u.rarity].color}">${u.icon}${u.max > 1 ? `<b>${n}</b>` : ''}</div>`;
    }).join('');
}

/* =====================================================================
 *  Joueur
 * ===================================================================== */
function heal(amount) {
  player.hp = Math.min(S.maxHp, player.hp + amount);
}

function damagePlayer(amount) {
  if (player.iframes > 0 || player.dashT > 0 || state !== 'playing') return false;
  const dmg = Math.max(1, amount - S.armor);
  player.hp -= dmg;
  player.iframes = 0.6;
  G.shake = Math.min(14, G.shake + 7);
  addText(player.x, player.y - 22, '-' + Math.round(dmg), '#ff5252', 18);
  burst(player.x, player.y, '#ff5252', 10, 200);
  if (player.hp <= 0) {
    if (S.revive > 0) {
      S.revive = 0;
      player.hp = S.maxHp * 0.5;
      player.iframes = 2.5;
      showBanner('Seconde chance !');
      explode(player.x, player.y, 280, 150 * S.dmg, { knock: 700, color: '#fff59d' });
    } else {
      gameOver();
    }
  }
  return true;
}

function tryDash() {
  if (player.dashCd > 0 || player.dashT > 0) return;
  let dx = player.lastDx, dy = player.lastDy;
  if (!player.moving) { dx = Math.cos(player.aim); dy = Math.sin(player.aim); }
  player.dashDx = dx;
  player.dashDy = dy;
  player.dashT = 0.18;
  player.dashCd = S.dashCd;
}

function updatePlayer(dt) {
  let mx = 0, my = 0;
  if (keys.KeyW || keys.ArrowUp) my -= 1;     // Z sur AZERTY
  if (keys.KeyS || keys.ArrowDown) my += 1;
  if (keys.KeyA || keys.ArrowLeft) mx -= 1;   // Q sur AZERTY
  if (keys.KeyD || keys.ArrowRight) mx += 1;
  const len = Math.hypot(mx, my);
  if (len) { mx /= len; my /= len; player.lastDx = mx; player.lastDy = my; }
  player.moving = len > 0;

  if (player.dashT > 0) {
    player.dashT -= dt;
    player.x += player.dashDx * S.speed * 3.6 * dt;
    player.y += player.dashDy * S.speed * 3.6 * dt;
    G.particles.push({ x: player.x, y: player.y, vx: 0, vy: 0, life: 0.25, max: 0.25, color: '#4dd0e1', size: 10 });
    if (player.dashT <= 0) {
      player.iframes = Math.max(player.iframes, 0.15);
      if (S.shockDash) {
        explode(player.x, player.y, 140, (15 + weapon.damage * 0.6) * S.dmg, { knock: 500, color: '#4fc3f7' });
      }
    }
  } else {
    player.x += mx * S.speed * dt;
    player.y += my * S.speed * dt;
  }
  player.dashCd -= dt;
  player.iframes -= dt;
  if (S.regen > 0) heal(S.regen * dt);

  // Visée
  let target = null;
  if (autoAim) {
    target = nearestEnemy(player.x, player.y, 750);
    if (target) player.aim = Math.atan2(target.y - player.y, target.x - player.x);
  } else {
    player.aim = Math.atan2(mouse.y - VH / 2, mouse.x - VW / 2);
  }

  // Rechargement en cours
  player.idleT += dt;
  player.frenzyT -= dt;
  if (player.reloadT > 0) {
    player.reloadT -= dt;
    if (player.reloadT <= 0) finishReload();
  }

  // Tir au clic gauche
  const wantFire = mouse.down;
  // Tirer pendant un rechargement automatique alors qu'il reste des balles l'annule
  if (wantFire && player.reloadT > 0 && player.ammo > 0) player.reloadT = 0;

  player.fireTimer -= dt;
  if (player.fireTimer <= 0) {
    if (wantFire && player.reloadT <= 0 && player.ammo > 0) {
      const lowHp = 1 - player.hp / S.maxHp;
      const rate = weapon.fireRate * S.rate
        * (1 + S.adrenaline * 0.8 * lowHp)
        * (player.frenzyT > 0 ? 1.4 : 1);
      const isLast = player.ammo === 1;
      fire(isLast);
      if (!(S.ammoSave && Math.random() < 0.12 * S.ammoSave)) player.ammo--;
      player.idleT = 0;
      player.fireTimer += 1 / rate;
      if (player.fireTimer < 0) player.fireTimer = 0;
      if (player.ammo <= 0) startReload();
    } else {
      player.fireTimer = 0;
    }
  }

  // Rechargement automatique après 1 s sans tirer
  if (!wantFire && player.reloadT <= 0 && player.ammo < magSize() && player.idleT >= RELOAD_IDLE_DELAY) {
    startReload();
  }
}

function startReload() {
  player.reloadDur = reloadTime();
  player.reloadT = player.reloadDur;
}

function finishReload() {
  const mag = magSize();
  player.reloadT = 0;
  player.ammo = mag;
  player.idleT = 0;
  if (S.freshMag) player.frenzyT = 2 + S.freshMag;
  if (S.reloadNova) {
    explode(player.x, player.y, 90 + 25 * S.reloadNova,
      (8 + mag * 1.2) * S.reloadNova * S.dmg, { knock: 300, color: '#80deea' });
  }
  if (S.staticReload) {
    const hit = new Set();
    for (let k = 0; k < 6; k++) {
      const t = nearestEnemy(player.x, player.y, 380, hit);
      if (!t) break;
      hit.add(t);
      G.bolts.push({ x1: player.x, y1: player.y, x2: t.x, y2: t.y, t: 0.2 });
      dealDamage(t, (10 + weapon.damage) * S.dmg, { isChain: true, proc: S.overload, color: '#b3e5fc' });
    }
  }
}

function fire(isLast) {
  const a = player.aim;
  const dirs = [];
  const n = 1 + S.extraProj;
  for (let i = 0; i < n; i++) dirs.push(a + (i - (n - 1) / 2) * 0.13);
  if (S.back >= 1) dirs.push(a + Math.PI);
  if (S.back >= 2) dirs.push(a + Math.PI / 2, a - Math.PI / 2);

  let expl = null;
  if (weapon.explosion) {
    expl = { r: weapon.explosion * (1 + 0.15 * S.explosive) * (S.bouncyBombs ? 1.4 : 1), mult: 0.8 + 0.1 * S.explosive };
  } else if (S.explosive) {
    expl = { r: (35 + 12 * S.explosive) * (S.bouncyBombs ? 1.4 : 1), mult: 0.3 + 0.1 * S.explosive };
  }

  const lastBoost = isLast && S.lastShot > 0;
  const dmgMul = lastBoost ? 1 + 0.75 * S.lastShot : 1;
  const sizeMul = lastBoost ? 1.6 : 1;

  const gx = player.x + Math.cos(a) * 20, gy = player.y + Math.sin(a) * 20;
  for (const d of dirs) {
    for (let p = 0; p < weapon.pellets; p++) {
      const ang = d + rand(-weapon.spread / 2, weapon.spread / 2);
      const sp = weapon.speed * S.projSpeed * (weapon.pellets > 1 ? rand(0.85, 1.1) : 1);
      spawnBullet({
        x: gx, y: gy, ang, speed: sp,
        dmg: weapon.damage * S.dmg * dmgMul,
        r: weapon.size * S.size * sizeMul,
        bigBoom: lastBoost && S.coupDeGrace,
        pierce: weapon.pierce + S.pierce,
        bounce: S.bounce,
        life: (weapon.range * S.range) / sp,
        knock: weapon.knock, critBonus: weapon.crit,
        expl, explodeOnEnd: !!weapon.explosion,
        proc: true, color: lastBoost ? '#ff6e40' : weapon.color,
      });
    }
  }
  burst(gx, gy, weapon.color, lastBoost ? 8 : 2, 80, 2, 0.15);
}

function spawnBullet(o) {
  if (G.bullets.length > 2000) return;
  G.bullets.push({
    x: o.x, y: o.y, vx: Math.cos(o.ang) * o.speed, vy: Math.sin(o.ang) * o.speed,
    r: o.r, dmg: o.dmg, pierce: o.pierce || 0, bounce: o.bounce || 0, life: o.life,
    knock: o.knock || 0, critBonus: o.critBonus || 0,
    expl: o.expl || null, explodeOnEnd: !!o.explodeOnEnd,
    proc: !!o.proc, color: o.color || '#fff', bigBoom: !!o.bigBoom,
    hit: o.hit || new Set(), dead: false,
  });
}

/* =====================================================================
 *  Ennemis
 * ===================================================================== */
function hpScale() {
  const w = G.wave - 1;
  return 1 + w * 0.18 + w * w * 0.012;
}

function spawnEnemy(key, x, y) {
  const T = ENEMY_TYPES[key];
  let hp = T.hp * hpScale();
  // Les boss gagnent +60% de PV à chaque apparition (en plus de la progression normale)
  if (T.boss && !T.final) hp *= 1 + (G.wave / 5 - 1) * 0.6;
  const e = {
    id: nextId++, type: T, key, x, y, r: T.r,
    hp, maxHp: hp,
    speed: T.speed * rand(0.9, 1.1) * (1 + Math.min(0.3, (G.wave - 1) * 0.015)),
    dmg: T.dmg * (1 + (G.wave - 1) * 0.06),
    xp: T.xp, kx: 0, ky: 0, flash: 0,
    burnT: 0, burnDps: 0, burnTick: 0, slowT: 0, slowF: 0, orbCd: 0,
    shootT: rand(1, 2.5), summonT: T.summonEvery || 0,
    chargeCd: T.chargeEvery || 0, chargeState: null, chargeT: 0, cdx: 0, cdy: 0,
    strafe: Math.random() < 0.5 ? 1 : -1, dead: false,
    // Boss final : enchaînement d'attaques
    atk: null, atkT: 2, spiralAng: 0, spiralTick: 0, tpT: T.teleportEvery || 0, overload: false,
  };
  G.enemies.push(e);
  if (T.boss) {
    G.boss = e;
    ui.bossName.textContent = T.name + ' — Vague ' + G.wave;
  }
  return e;
}

function spawnAtEdge(key) {
  const a = rand(0, TAU);
  const d = Math.hypot(WW, WH) / 2 + 60;
  return spawnEnemy(key, player.x + Math.cos(a) * d, player.y + Math.sin(a) * d);
}

function pickEnemyType() {
  const pool = SPAWN_TABLE.filter(s => G.wave >= s.from);
  return weightedPick(pool, s => s.w).key;
}

function startWave() {
  if (G.wave === G.finalWave) {
    // Combat final : Valentin vient en personne
    G.finalStarted = true;
    spawnAtEdge('valentin');
    G.shake = 16;
    showBanner(`Vague ${G.wave} — ${ENEMY_TYPES.valentin.name} entre en scène !`);
  } else if (G.wave % 5 === 0) {
    const key = bossForWave(G.wave);
    spawnAtEdge(key);
    showBanner(`Vague ${G.wave} — ${ENEMY_TYPES[key].name} arrive !`);
  } else {
    showBanner('Vague ' + G.wave);
  }
  // Horde : un cercle d'ennemis qui se referme
  if (G.wave >= 3) {
    const key = pick(['walker', 'runner']);
    const n = 6 + G.wave * 2;
    const R = Math.hypot(WW, WH) / 2 + 40;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      spawnEnemy(key, player.x + Math.cos(a) * R, player.y + Math.sin(a) * R);
    }
  }
}

function updateWaves(dt) {
  // Victoire : courte célébration avant l'écran de fin
  if (G.won) {
    G.victoryT -= dt;
    player.iframes = Math.max(player.iframes, 0.5);
    if (G.victoryT <= 0) gameOver();
    return;
  }
  // Pendant le combat final, les vagues n'avancent plus
  if (!G.finalStarted) {
    G.waveTime += dt;
    if (G.waveTime >= G.waveDuration) {
      G.waveTime -= G.waveDuration;
      G.wave++;
      startWave();
    }
  }
  G.spawnTimer -= dt;
  if (G.spawnTimer <= 0) {
    // Renforts plus espacés pendant le combat final (Valentin invoque déjà ses clones)
    G.spawnTimer += Math.max(0.15, 0.9 * Math.pow(0.9, G.wave - 1)) * (G.finalStarted ? 2 : 1);
    if (G.enemies.length < MAX_ENEMIES) {
      const count = 1 + Math.floor((G.wave - 1) / 3);
      for (let i = 0; i < count; i++) spawnAtEdge(pickEnemyType());
    }
  }
}

function shootEnemyBullet(x, y, ang, speed, dmg) {
  G.ebullets.push({ x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r: 6, dmg, life: 5 });
}

/*
 * Boss final : Valentin enchaîne spirale, éventail, renforts et téléportation.
 * Sous 50% de PV il passe en « surcharge » : tout va plus vite et il ajoute des cercles.
 */
function updateFinalBoss(e, dt, nx, ny, d, dmgScale) {
  const T = e.type;
  const dmg = T.bulletDmg * dmgScale;
  if (!e.overload && e.hp < e.maxHp * 0.5) {
    e.overload = true;
    e.speed *= 1.3;
    G.shake = 16;
    showBanner('Valentin passe en surcharge !');
    burst(e.x, e.y, '#22e4ff', 40, 380, 4, 0.6);
  }
  const fast = e.overload ? 0.65 : 1;

  // Téléportation près du joueur
  e.tpT -= dt;
  if (e.tpT <= 0 && e.atk !== 'spiral') {
    e.tpT = T.teleportEvery * fast;
    burst(e.x, e.y, '#b388ff', 24, 300, 4, 0.5);
    const a = rand(0, TAU), R = rand(260, 360);
    e.x = player.x + Math.cos(a) * R;
    e.y = player.y + Math.sin(a) * R;
    burst(e.x, e.y, '#22e4ff', 24, 300, 4, 0.5);
    G.rings.push({ x: e.x, y: e.y, maxR: 160, t: 0, dur: 0.4, color: '#22e4ff' });
  }

  // Renforts : clones mélangés
  e.summonT -= dt;
  if (e.summonT <= 0) {
    e.summonT = T.summonEvery * fast;
    const keys = ['walker', 'walker', 'runner', 'runner', 'shooter'];
    if (e.overload) keys.push('walker', 'runner');
    for (const k of keys) spawnEnemy(k, e.x + rand(-70, 70), e.y + rand(-70, 70));
  }

  // Attaques principales
  if (e.atk === 'spiral') {
    e.atkT -= dt;
    e.spiralTick -= dt;
    while (e.spiralTick <= 0) {
      e.spiralTick += T.spiralEvery * fast;
      const arms = e.overload ? 4 : 3;
      for (let k = 0; k < arms; k++) {
        shootEnemyBullet(e.x, e.y, e.spiralAng + (k / arms) * TAU, T.bulletSpeed * 0.85, dmg);
      }
      e.spiralAng += 0.23;
    }
    if (e.atkT <= 0) { e.atk = null; e.atkT = 1.6 * fast; }
    return;
  }
  e.atkT -= dt;
  if (e.atkT > 0) return;
  const roll = Math.random();
  if (roll < 0.4) {
    e.atk = 'spiral';
    e.atkT = T.spiralTime;
    e.spiralTick = 0;
    e.spiralAng = rand(0, TAU);
    return;
  }
  // Éventail visé (+ cercle en surcharge)
  const base = Math.atan2(ny, nx);
  const n = T.fanCount + (e.overload ? 4 : 0);
  for (let k = 0; k < n; k++) {
    shootEnemyBullet(e.x, e.y, base + (k - (n - 1) / 2) * 0.13, T.bulletSpeed * 1.25, dmg);
  }
  if (e.overload) {
    const m = 18, off = rand(0, TAU);
    for (let k = 0; k < m; k++) shootEnemyBullet(e.x, e.y, off + (k / m) * TAU, T.bulletSpeed * 0.8, dmg);
  }
  e.atkT = 1.3 * fast;
}

function updateEnemies(dt) {
  const dmgScale = 1 + (G.wave - 1) * 0.06;
  for (let i = 0; i < G.enemies.length; i++) {
    const e = G.enemies[i];
    if (e.dead) continue;
    const T = e.type;

    e.flash -= dt;
    e.orbCd -= dt;
    if (e.slowT > 0) e.slowT -= dt;

    // Brûlure
    if (e.burnT > 0) {
      e.burnT -= dt;
      e.burnTick -= dt;
      if (e.burnTick <= 0) {
        e.burnTick = 0.5;
        dealDamage(e, e.burnDps * 0.5, { canCrit: false, color: '#ff9800' });
        if (e.dead) continue;
      }
      if (e.burnT <= 0) e.burnDps = 0;
    }

    const dx = player.x - e.x, dy = player.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = dx / d, ny = dy / d;
    const sp = e.speed * (e.slowT > 0 ? 1 - e.slowF : 1);
    let vx = nx * sp, vy = ny * sp;

    if (T.ranged) {
      if (d < T.range * 0.7) { vx = -nx * sp * 0.6; vy = -ny * sp * 0.6; }
      else if (d < T.range) { vx = -ny * sp * 0.5 * e.strafe; vy = nx * sp * 0.5 * e.strafe; }
      e.shootT -= dt;
      if (e.shootT <= 0 && d < T.range + 100) {
        e.shootT = T.shootEvery * rand(0.85, 1.15);
        shootEnemyBullet(e.x, e.y, Math.atan2(dy, dx), T.bulletSpeed, T.bulletDmg * dmgScale);
      }
    }

    if (T.pattern === 'ring') {
      // Thérèse : cercles de projectiles + renforts
      e.shootT -= dt;
      if (e.shootT <= 0) {
        e.shootT = T.shootEvery;
        const n = 14 + Math.floor(G.wave / 5) * 2;
        const off = rand(0, TAU);
        for (let k = 0; k < n; k++) {
          shootEnemyBullet(e.x, e.y, off + (k / n) * TAU, T.bulletSpeed, T.bulletDmg * dmgScale);
        }
      }
      e.summonT -= dt;
      if (e.summonT <= 0) {
        e.summonT = T.summonEvery;
        for (let k = 0; k < T.summonCount; k++) spawnEnemy(T.summonKey, e.x + rand(-40, 40), e.y + rand(-40, 40));
      }
    } else if (T.pattern === 'charge') {
      // Jéjé : se fige, vise, puis charge ; salves en éventail entre deux charges
      if (e.chargeState === 'wind') {
        vx = 0; vy = 0;
        e.cdx = nx; e.cdy = ny;
        e.chargeT -= dt;
        if (e.chargeT <= 0) { e.chargeState = 'dash'; e.chargeT = T.chargeTime; G.shake = Math.min(14, G.shake + 5); }
      } else if (e.chargeState === 'dash') {
        vx = e.cdx * T.chargeSpeed; vy = e.cdy * T.chargeSpeed;
        e.chargeT -= dt;
        G.particles.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.3, max: 0.3, color: '#90a4ae', size: 14 });
        if (e.chargeT <= 0) { e.chargeState = null; e.chargeCd = T.chargeEvery; }
      } else {
        e.chargeCd -= dt;
        if (e.chargeCd <= 0) { e.chargeState = 'wind'; e.chargeT = T.chargeWindup; }
        e.shootT -= dt;
        if (e.shootT <= 0) {
          e.shootT = T.shootEvery;
          const base = Math.atan2(dy, dx);
          const n = T.burst + Math.floor(G.wave / 10) * 2;
          for (let k = 0; k < n; k++) {
            shootEnemyBullet(e.x, e.y, base + (k - (n - 1) / 2) * 0.16, T.bulletSpeed, T.bulletDmg * dmgScale);
          }
        }
      }
    } else if (T.pattern === 'final') {
      updateFinalBoss(e, dt, nx, ny, d, dmgScale);
      if (e.atk === 'spiral') { vx *= 0.3; vy *= 0.3; } // ralentit pendant qu'il incante
    }

    e.x += (vx + e.kx) * dt;
    e.y += (vy + e.ky) * dt;
    const decay = Math.max(0, 1 - dt * 10);
    e.kx *= decay;
    e.ky *= decay;

    // Séparation douce entre ennemis
    if (!T.boss) {
      const near = grid.query(e.x, e.y, e.r);
      let c = 0;
      for (let j = 0; j < near.length; j++) {
        const o = near[j];
        if (o === e || o.dead) continue;
        const sx = e.x - o.x, sy = e.y - o.y;
        const rr = e.r + o.r;
        const dd = sx * sx + sy * sy;
        if (dd < rr * rr && dd > 0.01) {
          const d0 = Math.sqrt(dd);
          const push = (rr - d0) * 0.5;
          e.x += (sx / d0) * push;
          e.y += (sy / d0) * push;
          if (++c > 6) break;
        }
      }
    }

    // Contact avec le joueur
    if (d < e.r + player.r) damagePlayer(e.dmg);

    // Trop loin : on le replace près du joueur
    if (d > 1900 && !T.boss) {
      const a = rand(0, TAU), R = Math.hypot(WW, WH) / 2 + 60;
      e.x = player.x + Math.cos(a) * R;
      e.y = player.y + Math.sin(a) * R;
    }
  }
}

function nearestEnemy(x, y, maxR, exclude) {
  let best = null, bd = maxR * maxR;
  const list = maxR <= 300 ? grid.query(x, y, maxR) : G.enemies;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (e.dead || (exclude && exclude.has(e))) continue;
    const d = dist2(x, y, e.x, e.y);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

/* =====================================================================
 *  Dégâts & effets
 * ===================================================================== */
function dealDamage(e, amount, o) {
  if (e.dead) return;
  o = o || {};
  let crit = false;
  if (o.canCrit !== false) {
    let cc = S.crit + (o.critBonus || 0), cm = S.critMult;
    if (S.fracture && e.slowT > 0) { cc += 0.3; cm += 0.3; }
    if (Math.random() < cc) { crit = true; amount *= cm; }
  }
  if (S.momentum && player.moving) amount *= 1.3;

  e.hp -= amount;
  e.flash = 0.07;
  if (crit) addText(e.x, e.y - e.r, Math.round(amount) + '!', '#ffeb3b', 17);
  else addText(e.x, e.y - e.r, Math.round(amount), o.color || '#ffffff', 12);

  if (o.knock && !e.type.boss) {
    const kx = o.kx || 0, ky = o.ky || 0;
    const l = Math.hypot(kx, ky) || 1;
    const k = o.knock * (e.type.kbRes ?? 1);
    e.kx = clamp(e.kx + (kx / l) * k, -700, 700);
    e.ky = clamp(e.ky + (ky / l) * k, -700, 700);
  }

  if (o.proc || o.procLite) {
    if (S.burn) applyBurn(e, amount);
    if (S.slow) applySlow(e);
  }
  if (o.proc) {
    if (S.lifesteal && Math.random() < 0.04 * S.lifesteal) heal(1);
    if (S.chain && !o.isChain && Math.random() < 0.10 + 0.05 * S.chain) {
      chainLightning(e, amount * 0.6, 2 + S.chain + (S.overload ? 2 : 0));
    }
  }

  if (S.execute && !e.type.boss && e.hp > 0 && e.hp < e.maxHp * 0.15) {
    e.hp = 0;
    addText(e.x, e.y - e.r - 14, 'EXÉCUTÉ', '#ff5252', 13);
  }
  if (e.hp <= 0) killEnemy(e);
}

function applyBurn(e, amount) {
  e.burnT = 3;
  const dps = 2 + 2.5 * S.burn + amount * 0.06 * Math.max(1, S.burn);
  if (dps > e.burnDps) e.burnDps = dps;
  if (e.burnTick <= 0) e.burnTick = 0.5;
}

function applySlow(e) {
  e.slowT = 1.5 + 0.3 * S.slow;
  e.slowF = Math.min(0.6, 0.2 + 0.08 * S.slow);
}

function chainLightning(src, dmg, jumps) {
  const hit = new Set([src]);
  let cx = src.x, cy = src.y;
  for (let j = 0; j < jumps; j++) {
    const n = nearestEnemy(cx, cy, 200, hit);
    if (!n) break;
    hit.add(n);
    G.bolts.push({ x1: cx, y1: cy, x2: n.x, y2: n.y, t: 0.15 });
    cx = n.x; cy = n.y;
    dealDamage(n, dmg, { isChain: true, proc: S.overload, color: '#b3e5fc' });
  }
}

function explode(x, y, r, dmg, o) {
  o = o || {};
  G.rings.push({ x, y, maxR: r, t: 0, dur: 0.3, color: o.color || '#ffb74d' });
  burst(x, y, o.color || '#ffb74d', Math.min(18, 6 + r / 10), r * 2.5, 3, 0.4);
  G.shake = Math.min(14, G.shake + r / 40);
  const near = grid.query(x, y, r);
  for (let i = 0; i < near.length; i++) {
    const e = near[i];
    if (e.dead) continue;
    if (dist2(x, y, e.x, e.y) <= (r + e.r) * (r + e.r)) {
      dealDamage(e, dmg, { canCrit: false, knock: o.knock ?? 120, kx: e.x - x, ky: e.y - y, color: '#ffcc80' });
      if (o.burn && !e.dead) applyBurn(e, dmg);
    }
  }
}

function killEnemy(e) {
  if (e.dead) return;
  e.dead = true;
  G.kills++;
  const T = e.type;
  dropXp(e.x, e.y, e.xp);
  burst(e.x, e.y, T.color, T.boss ? 40 : 8, T.boss ? 400 : 170, 3, 0.5);

  if (Math.random() < (T.boss ? 1 : 0.012)) G.pickups.push({ x: e.x + rand(-20, 20), y: e.y, kind: 'heart', t: 0 });
  if (Math.random() < (T.boss ? 1 : 0.004)) G.pickups.push({ x: e.x + rand(-20, 20), y: e.y, kind: 'magnet', t: 0 });

  if (S.scavenger && player.reloadT <= 0 && Math.random() < 0.35) {
    player.ammo = Math.min(magSize(), player.ammo + 1);
  }
  if (S.combustion && e.burnT > 0) explode(e.x, e.y, 75, 8 + e.burnDps * 1.5, { burn: true, color: '#ff7043' });
  if (S.shards) {
    for (let k = 0; k < 3; k++) {
      spawnBullet({
        x: e.x, y: e.y, ang: rand(0, TAU), speed: 520, dmg: SHARD_DAMAGE * S.dmg,
        r: 3.5, pierce: 1, life: 0.45, color: '#fff59d', hit: new Set([e]),
      });
    }
  }
  if (e === G.boss) {
    G.boss = null;
    G.bossKills++;
    showBanner(T.defeat || `${T.name} est vaincu !`);
  }
  if (T.final && !G.won) {
    // Victoire ! Les clones s'éteignent et leurs projectiles disparaissent
    G.won = true;
    G.victoryT = 3;
    G.shake = 20;
    for (const o of G.enemies) {
      if (o.dead || o === e) continue;
      o.dead = true;
      burst(o.x, o.y, o.type.color, 6, 160, 3, 0.5);
    }
    G.ebullets.length = 0;
    for (let k = 0; k < 4; k++) burst(e.x, e.y, pick(['#ff2e88', '#22e4ff', '#ffe23f']), 30, 500, 4, 0.9);
    showBanner('Victoire ! Ta famille est libérée !');
  }
}

/* =====================================================================
 *  Projectiles
 * ===================================================================== */
function updateBullets(dt) {
  for (let i = 0; i < G.bullets.length; i++) {
    const b = G.bullets[i];
    if (b.dead) continue;
    b.life -= dt;
    // Sous-pas pour éviter que les balles rapides traversent les ennemis
    const stepLen = Math.hypot(b.vx, b.vy) * dt;
    const steps = Math.max(1, Math.ceil(stepLen / 12));
    const sdt = dt / steps;
    for (let s = 0; s < steps && !b.dead; s++) {
      b.x += b.vx * sdt;
      b.y += b.vy * sdt;
      const near = grid.query(b.x, b.y, b.r);
      for (let j = 0; j < near.length; j++) {
        const e = near[j];
        if (e.dead || b.hit.has(e)) continue;
        if (dist2(b.x, b.y, e.x, e.y) < (b.r + e.r) * (b.r + e.r)) {
          onBulletHit(b, e);
          if (b.dead) break;
        }
      }
    }
    if (!b.dead && b.life <= 0) {
      if (b.explodeOnEnd && b.expl) explode(b.x, b.y, b.expl.r, b.dmg * b.expl.mult, { burn: S.combustion && S.burn > 0 });
      b.dead = true;
    }
  }
  compact(G.bullets);
}

function onBulletHit(b, e) {
  b.hit.add(e);
  dealDamage(e, b.dmg, { proc: b.proc, knock: b.knock, kx: b.vx, ky: b.vy, critBonus: b.critBonus });
  if (b.expl) explode(b.x, b.y, b.expl.r, b.dmg * b.expl.mult, { burn: S.combustion && S.burn > 0 });
  if (b.bigBoom) {
    b.bigBoom = false; // une seule grosse explosion par balle
    explode(b.x, b.y, 120, b.dmg * 1.2, { burn: true, knock: 350, color: '#ff6e40' });
  }
  burst(b.x, b.y, b.color, 2, 120, 2, 0.2);

  if (b.pierce > 0) { b.pierce--; return; }
  if (b.bounce > 0) {
    const t = nearestEnemy(b.x, b.y, 350, b.hit);
    if (t) {
      b.bounce--;
      const a = Math.atan2(t.y - b.y, t.x - b.x);
      const sp = Math.hypot(b.vx, b.vy);
      b.vx = Math.cos(a) * sp;
      b.vy = Math.sin(a) * sp;
      b.life = Math.max(b.life, 0.6);
      if (S.bouncyBombs) b.dmg *= 1.15;
      return;
    }
  }
  b.dead = true;
}

function updateEnemyBullets(dt) {
  for (let i = 0; i < G.ebullets.length; i++) {
    const b = G.ebullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0) { b.dead = true; continue; }
    if (dist2(b.x, b.y, player.x, player.y) < (b.r + player.r) ** 2) {
      if (damagePlayer(b.dmg)) b.dead = true;
    }
  }
  compact(G.ebullets);
}

/* =====================================================================
 *  Armes secondaires : lames, aura, drones
 * ===================================================================== */
function updateOrbitals(dt) {
  if (!S.orbit) return;
  G.orbitAng += dt * (2.5 + 0.2 * S.orbit);
  const R = 75 + S.orbit * 4;
  for (let i = 0; i < S.orbit; i++) {
    const a = G.orbitAng + (i * TAU) / S.orbit;
    const ox = player.x + Math.cos(a) * R, oy = player.y + Math.sin(a) * R;
    const near = grid.query(ox, oy, 14);
    for (const e of near) {
      if (e.dead || e.orbCd > 0) continue;
      if (dist2(ox, oy, e.x, e.y) < (14 + e.r) ** 2) {
        e.orbCd = 0.35;
        const dmg = ORBIT_DAMAGE * S.dmg;
        dealDamage(e, dmg, { knock: 160, kx: e.x - player.x, ky: e.y - player.y });
        if (S.chargedBlades && Math.random() < 0.3) chainLightning(e, dmg, 3 + (S.overload ? 2 : 0));
      }
    }
  }
}

function auraRadius() { return 60 + 20 * S.aura; }

function updateAura(dt) {
  if (!S.aura) return;
  G.auraTimer -= dt;
  if (G.auraTimer > 0) return;
  G.auraTimer = 0.5;
  const R = auraRadius();
  const near = grid.query(player.x, player.y, R);
  for (const e of near) {
    if (e.dead) continue;
    if (dist2(player.x, player.y, e.x, e.y) <= (R + e.r) ** 2) {
      dealDamage(e, (3 + 3 * S.aura) * S.dmg, { canCrit: false, procLite: true, color: '#fff9c4' });
    }
  }
}

function updateDrones(dt) {
  while (G.drones.length < S.drone) G.drones.push({ x: player.x, y: player.y, t: 0 });
  const n = G.drones.length;
  for (let i = 0; i < n; i++) {
    const d = G.drones[i];
    const a = G.time * 1.3 + (i * TAU) / n;
    const tx = player.x + Math.cos(a) * 55, ty = player.y + Math.sin(a) * 55;
    const f = Math.min(1, dt * 8);
    d.x += (tx - d.x) * f;
    d.y += (ty - d.y) * f;
    d.t -= dt;
    if (d.t <= 0) {
      const tg = nearestEnemy(d.x, d.y, 550);
      if (!tg) { d.t = 0.2; continue; }
      d.t = S.swarm ? 0.3 : 0.6;
      const base = Math.atan2(tg.y - d.y, tg.x - d.x);
      const shots = S.swarm ? 1 + S.extraProj : 1;
      for (let k = 0; k < shots; k++) {
        spawnBullet({
          x: d.x, y: d.y, ang: base + (k - (shots - 1) / 2) * 0.13, speed: 900,
          dmg: DRONE_DAMAGE * S.dmg, r: 4,
          pierce: S.swarm ? S.pierce : 0, life: 0.9, knock: 30, proc: true, color: '#80deea',
        });
      }
    }
  }
}

/* =====================================================================
 *  XP & bonus au sol
 * ===================================================================== */
function dropXp(x, y, value) {
  let v = value;
  while (v > 0) {
    const chunk = v >= 10 ? 10 : v >= 5 ? 5 : 1;
    v -= chunk;
    if (G.orbs.length > 350) { G.orbs[0].v += chunk; continue; } // fusion si trop d'orbes
    const a = rand(0, TAU), s = rand(30, 90);
    G.orbs.push({ x, y, v: chunk, vx: Math.cos(a) * s, vy: Math.sin(a) * s, attract: false, sp: 0 });
  }
}

function gainXp(v) {
  player.xp += v * S.xpMult;
  while (player.xp >= player.xpNext) {
    player.xp -= player.xpNext;
    player.level++;
    player.xpNext = xpFor(player.level);
    G.pendingLevels++;
  }
}

function updateOrbs(dt) {
  const mag2 = S.magnet * S.magnet;
  const pickR2 = (player.r + 8) ** 2;
  for (let i = 0; i < G.orbs.length; i++) {
    const o = G.orbs[i];
    const d2 = dist2(o.x, o.y, player.x, player.y);
    if (!o.attract && d2 < mag2) o.attract = true;
    if (o.attract) {
      o.sp += 1100 * dt;
      const d = Math.sqrt(d2) || 1;
      o.x += ((player.x - o.x) / d) * o.sp * dt;
      o.y += ((player.y - o.y) / d) * o.sp * dt;
    } else {
      o.x += o.vx * dt; o.y += o.vy * dt;
      o.vx *= 0.9; o.vy *= 0.9;
    }
    if (d2 < pickR2) {
      o.dead = true;
      gainXp(o.v);
      if (S.harvest) heal(0.5);
    }
  }
  compact(G.orbs);
}

function updatePickups(dt) {
  for (const p of G.pickups) {
    p.t += dt;
    if (dist2(p.x, p.y, player.x, player.y) < (player.r + 14) ** 2) {
      p.dead = true;
      if (p.kind === 'heart') {
        heal(30);
        addText(player.x, player.y - 24, '+30', '#69f0ae', 18);
      } else {
        for (const o of G.orbs) o.attract = true;
        showBanner('Aimant !');
      }
    }
  }
  compact(G.pickups);
}

/* =====================================================================
 *  Effets visuels
 * ===================================================================== */
function burst(x, y, color, n, speed = 160, size = 3, life = 0.5) {
  for (let i = 0; i < n; i++) {
    if (G.particles.length > 700) return;
    const a = rand(0, TAU), s = rand(0.3, 1) * speed;
    const l = rand(0.5, 1) * life;
    G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: l, max: l, color, size: rand(0.6, 1.2) * size });
  }
}

function addText(x, y, txt, color = '#fff', size = 13) {
  if (G.texts.length > 140) return;
  G.texts.push({ x: x + rand(-6, 6), y, txt, color, size, t: 0, life: 0.7 });
}

function updateFx(dt) {
  for (const p of G.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.92; p.vy *= 0.92;
    p.life -= dt;
    if (p.life <= 0) p.dead = true;
  }
  compact(G.particles);
  for (const t of G.texts) {
    t.t += dt; t.y -= 35 * dt;
    if (t.t >= t.life) t.dead = true;
  }
  compact(G.texts);
  for (const r of G.rings) { r.t += dt; if (r.t >= r.dur) r.dead = true; }
  compact(G.rings);
  for (const b of G.bolts) { b.t -= dt; if (b.t <= 0) b.dead = true; }
  compact(G.bolts);
  G.shake = Math.max(0, G.shake - dt * 30);
}

/* Supprime sur place les éléments marqués `dead` */
function compact(arr) {
  let j = 0;
  for (let i = 0; i < arr.length; i++) if (!arr[i].dead) arr[j++] = arr[i];
  arr.length = j;
}

/* =====================================================================
 *  Boucle principale
 * ===================================================================== */
function update(dt) {
  G.time += dt;
  updateWaves(dt);
  updatePlayer(dt);
  if (state !== 'playing') return;

  grid.clear();
  for (const e of G.enemies) if (!e.dead) grid.insert(e);

  updateEnemies(dt);
  updateBullets(dt);
  updateEnemyBullets(dt);
  updateOrbitals(dt);
  updateAura(dt);
  updateDrones(dt);
  updateOrbs(dt);
  updatePickups(dt);
  updateFx(dt);
  compact(G.enemies);
  if (G.boss && G.boss.dead) G.boss = null;

  G.cam.x = player.x;
  G.cam.y = player.y;

  if (state === 'playing' && G.pendingLevels > 0) openLevelUp();
}

function updateHud() {
  ui.xpFill.style.width = (100 * player.xp / player.xpNext).toFixed(1) + '%';
  ui.lvlText.textContent = 'Niv. ' + player.level;
  ui.hpFill.style.width = (100 * Math.max(0, player.hp) / S.maxHp).toFixed(1) + '%';
  ui.hpText.textContent = `${Math.ceil(Math.max(0, player.hp))} / ${S.maxHp}`;
  ui.dashFill.style.width = (100 * (1 - Math.max(0, player.dashCd) / S.dashCd)).toFixed(0) + '%';
  ui.timer.textContent = formatTime(G.time);
  // Progression jusqu'au boss final
  const fp = $('finalprog');
  if (G.finalStarted) {
    ui.wave.textContent = `Vague ${G.wave} · Combat final`;
    $('fpfill').style.width = '100%';
    $('fptext').textContent = G.won ? 'Valentin est vaincu !' : 'Valentin est là !';
  } else {
    ui.wave.textContent = `Vague ${G.wave} · ${Math.ceil(G.waveDuration - G.waveTime)}s`;
    const total = (G.finalWave - 1) * G.waveDuration;
    const done = (G.wave - 1) * G.waveDuration + G.waveTime;
    $('fpfill').style.width = (100 * Math.min(1, done / total)).toFixed(1) + '%';
    const left = G.finalWave - G.wave;
    $('fptext').textContent = left === 1
      ? 'Valentin : vague suivante !'
      : `Valentin dans ${left} vagues`;
  }
  fp.classList.toggle('near', !G.finalStarted && G.finalWave - G.wave <= 1);
  fp.classList.toggle('fight', G.finalStarted);
  ui.kills.textContent = '💀 ' + G.kills;
  if (G.boss) {
    ui.bossBar.classList.remove('hidden');
    ui.bossFill.style.width = (100 * Math.max(0, G.boss.hp) / G.boss.maxHp).toFixed(1) + '%';
  } else {
    ui.bossBar.classList.add('hidden');
  }
}

/* =====================================================================
 *  Rendu
 * ===================================================================== */
function onScreen(x, y, m) {
  return Math.abs(x - G.cam.x) < WW / 2 + m && Math.abs(y - G.cam.y) < WH / 2 + m;
}

function circle(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

function drawGrid(cx, cy) {
  const s = 64;
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const x0 = Math.floor((cx - WW / 2) / s) * s, x1 = cx + WW / 2;
  const y0 = Math.floor((cy - WH / 2) / s) * s, y1 = cy + WH / 2;
  for (let x = x0; x <= x1; x += s) { ctx.moveTo(x, cy - WH / 2); ctx.lineTo(x, y1); }
  for (let y = y0; y <= y1; y += s) { ctx.moveTo(cx - WW / 2, y); ctx.lineTo(x1, y); }
  ctx.stroke();
}

function hpColor(ratio) {
  if (ratio > 0.6) return '#66bb6a';
  if (ratio > 0.3) return '#ffca28';
  return '#ef5350';
}

/* ---------- Apparence des personnages (corps + tête ronde) ---------- */
const LOOKS = {
  player:   { skin: '#ffe0bd', hair: '#4e342e', bodyW: 0.8 },
  walker:   { skin: '#ffd7b5', hair: '#6d4c41', bodyW: 0.8 },   // Loanne
  runner:   { skin: '#ffe0bd', hair: '#e65100', bodyW: 0.7 },   // Capucine
  shooter:  { skin: '#f1c27d', hair: '#212121', bodyW: 0.8 },   // Adélaïde
  therese:  { skin: '#f5cba7', hair: '#e0e0e0', bodyW: 0.95 },  // Thérèse
  jeje:     { skin: '#e0ac69', hair: '#37474f', bodyW: 1.0 },   // Jéjé
  valentin: { skin: '#e8d5c4', hair: '#1a1a1a', bodyW: 0.9 },   // Valentin le Techno-Sorcier
};

function roundRectPath(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function ellipse(x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
}

/*
 * Dessine un personnage centré sur (x, y) qui tient dans un cercle de rayon r.
 * o : { body, look, outline, lineW, flash, lookX, lookY, phase, moving, eyes }
 * Renvoie la géométrie utile (tête, corps) pour les accessoires.
 */
function drawCharacter(x, y, r, o) {
  const L = o.look;
  const white = o.flash ? '#ffffff' : null;
  const bw = r * L.bodyW;                       // demi-largeur du corps
  const bodyTop = y - r * 0.15, bodyBot = y + r * 0.72;
  const hr = r * 0.55, hy = y - r * 0.48;       // tête
  const step = o.moving ? Math.sin(ANIM_T * 12 + (o.phase || 0)) * r * 0.14 : 0;

  // Ombre
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(x, y + r * 0.92, r * 0.85, r * 0.2);
  ctx.fill();

  // Pieds (alternent quand le personnage marche)
  ctx.fillStyle = white || '#263238';
  ellipse(x - bw * 0.5, bodyBot + step, r * 0.24, r * 0.17); ctx.fill();
  ellipse(x + bw * 0.5, bodyBot - step, r * 0.24, r * 0.17); ctx.fill();

  // Corps
  ctx.lineWidth = o.lineW || 2;
  ctx.strokeStyle = o.outline || 'rgba(0,0,0,0.45)';
  roundRectPath(x - bw, bodyTop, bw * 2, bodyBot - bodyTop, r * 0.38);
  ctx.fillStyle = white || o.body;
  ctx.fill();
  ctx.stroke();

  // Tête
  circle(x, hy, hr);
  ctx.fillStyle = white || L.skin;
  ctx.fill();
  ctx.stroke();

  // Cheveux (calotte sur le haut de la tête)
  ctx.beginPath();
  ctx.arc(x, hy, hr * 1.04, Math.PI * 0.97, Math.PI * 2.03);
  ctx.closePath();
  ctx.fillStyle = white || L.hair;
  ctx.fill();

  // Yeux qui regardent vers la cible
  const lx = o.lookX || 0, ly = o.lookY || 0;
  const ex = lx * hr * 0.22, ey = ly * hr * 0.12;
  const er = Math.max(1.2, hr * 0.14);
  ctx.fillStyle = o.eyes || '#1a1a1a';
  circle(x - hr * 0.34 + ex, hy + hr * 0.25 + ey, er); ctx.fill();
  circle(x + hr * 0.34 + ex, hy + hr * 0.25 + ey, er); ctx.fill();

  return { hy, hr, bodyTop, bodyBot, bw };
}

function drawEnemy(e) {
  const T = e.type;
  const L = LOOKS[e.key] || LOOKS.walker;
  const tgt = e.lookAt || player; // cible du regard (le joueur, ou un point pour les aperçus)
  const dx = tgt.x - e.x, dy = tgt.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const lx = dx / d, ly = dy / d;
  const flash = e.flash > 0;

  // Jéjé : zone de charge annoncée (dessinée sous le personnage)
  if (T.pattern === 'charge' && e.chargeState === 'wind') {
    ctx.strokeStyle = `rgba(255,82,82,${0.35 + 0.35 * Math.sin(ANIM_T * 30)})`;
    ctx.lineWidth = e.r * 1.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x + e.cdx * T.chargeSpeed * T.chargeTime, e.y + e.cdy * T.chargeSpeed * T.chargeTime);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  // Valentin : aura néon + cape (dessinées derrière le personnage)
  if (T.final) {
    const pulse = 0.5 + 0.5 * Math.sin(ANIM_T * 4);
    const aura = ctx.createRadialGradient(e.x, e.y, e.r * 0.3, e.x, e.y, e.r * 1.5);
    aura.addColorStop(0, e.overload ? `rgba(255,46,136,${0.35 + 0.2 * pulse})` : `rgba(34,228,255,${0.22 + 0.15 * pulse})`);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    circle(e.x, e.y, e.r * 1.5); ctx.fill();
    const wave = Math.sin(ANIM_T * 3) * e.r * 0.08;
    ctx.fillStyle = flash ? '#fff' : '#12002b';
    ctx.beginPath();
    ctx.moveTo(e.x - e.r * 0.75, e.y - e.r * 0.2);
    ctx.lineTo(e.x + e.r * 0.75, e.y - e.r * 0.2);
    ctx.lineTo(e.x + e.r * 1.05 + wave, e.y + e.r * 0.85);
    ctx.lineTo(e.x - e.r * 1.05 + wave, e.y + e.r * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d500f9'; ctx.lineWidth = 2; ctx.stroke();
  }

  const g = drawCharacter(e.x, e.y, e.r, {
    body: T.color, look: L, flash,
    lookX: lx, lookY: ly, phase: e.id,
    moving: !(T.pattern === 'charge' && e.chargeState === 'wind'),
    eyes: (T.pattern === 'charge' && e.chargeState) || e.overload ? '#ff1744' : T.final ? '#22e4ff' : null,
    lineW: T.boss ? 3 : 2,
  });

  // Accessoires par type
  if (T.ranged) {
    // Adélaïde : arme pointée vers le joueur
    const sx = e.x + lx * e.r * 0.5, sy = e.y + e.r * 0.25;
    ctx.strokeStyle = flash ? '#fff' : '#0d47a1';
    ctx.lineWidth = Math.max(3, e.r * 0.3);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + lx * e.r * 0.9, sy + ly * e.r * 0.9); ctx.stroke();
    ctx.lineCap = 'butt';
  } else if (T.pattern === 'ring') {
    // Thérèse : couronne
    const top = g.hy - g.hr * 0.9, w = g.hr * 1.1;
    ctx.fillStyle = flash ? '#fff' : '#ffca28';
    ctx.beginPath();
    ctx.moveTo(e.x - w, top + g.hr * 0.35);
    ctx.lineTo(e.x - w, top - g.hr * 0.25);
    ctx.lineTo(e.x - w * 0.5, top + g.hr * 0.05);
    ctx.lineTo(e.x, top - g.hr * 0.45);
    ctx.lineTo(e.x + w * 0.5, top + g.hr * 0.05);
    ctx.lineTo(e.x + w, top - g.hr * 0.25);
    ctx.lineTo(e.x + w, top + g.hr * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ff8f00'; ctx.lineWidth = 2; ctx.stroke();
  } else if (T.final) {
    // Valentin : visière néon, haut-de-forme et cubes de données en orbite
    const glow = e.overload ? '#ff1744' : '#22e4ff';
    ctx.fillStyle = flash ? '#fff' : 'rgba(10,10,30,0.85)';
    roundRectPath(e.x - g.hr * 0.75, g.hy + g.hr * 0.08, g.hr * 1.5, g.hr * 0.36, g.hr * 0.15);
    ctx.fill();
    ctx.strokeStyle = glow; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = glow;
    const scan = Math.sin(ANIM_T * 3) * g.hr * 0.5;
    ctx.fillRect(e.x + scan - g.hr * 0.12, g.hy + g.hr * 0.16, g.hr * 0.24, g.hr * 0.2);
    // Haut-de-forme
    const brimY = g.hy - g.hr * 0.65;
    ctx.fillStyle = flash ? '#fff' : '#111';
    ellipse(e.x, brimY, g.hr * 1.15, g.hr * 0.22); ctx.fill();
    ctx.fillRect(e.x - g.hr * 0.7, brimY - g.hr * 1.15, g.hr * 1.4, g.hr * 1.15);
    ellipse(e.x, brimY - g.hr * 1.15, g.hr * 0.7, g.hr * 0.14); ctx.fill();
    ctx.fillStyle = glow;
    ctx.fillRect(e.x - g.hr * 0.7, brimY - g.hr * 0.38, g.hr * 1.4, g.hr * 0.2);
    // Cubes en orbite
    for (let k = 0; k < 3; k++) {
      const a = ANIM_T * (e.overload ? 3 : 1.6) + (k / 3) * TAU;
      const ox = e.x + Math.cos(a) * e.r * 1.25, oy = e.y + Math.sin(a) * e.r * 0.55;
      const s = e.r * 0.16;
      ctx.save();
      ctx.translate(ox, oy); ctx.rotate(a * 2);
      ctx.fillStyle = flash ? '#fff' : glow;
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.strokeStyle = '#0a0a1e'; ctx.lineWidth = 2; ctx.strokeRect(-s / 2, -s / 2, s, s);
      ctx.restore();
    }
  } else if (T.pattern === 'charge') {
    // Jéjé : cornes
    ctx.fillStyle = flash ? '#fff' : '#eceff1';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(e.x + s * g.hr * 0.55, g.hy - g.hr * 0.6);
      ctx.lineTo(e.x + s * g.hr * 1.15, g.hy - g.hr * 1.35);
      ctx.lineTo(e.x + s * g.hr * 0.9, g.hy - g.hr * 0.35);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Statuts
  if (e.burnT > 0) {
    circle(e.x, e.y, e.r * 1.15 + 2);
    ctx.strokeStyle = `rgba(255,120,0,${0.5 + 0.4 * Math.sin(ANIM_T * 20)})`; ctx.lineWidth = 2; ctx.stroke();
  }
  if (e.slowT > 0) {
    circle(e.x, e.y, e.r * 1.15 + 5);
    ctx.strokeStyle = 'rgba(128,216,255,0.8)'; ctx.lineWidth = 2; ctx.stroke();
  }

  // Barre de vie au-dessus de la tête (cachée tant que l'ennemi a tous ses PV)
  if (e.hp >= e.maxHp) return;
  const w = Math.max(24, e.r * 2), h = T.boss ? 6 : 4;
  const bx = e.x - w / 2, by = e.y - e.r * 1.15 - 10 - (T.boss ? e.r * 0.3 : 0);
  const ratio = Math.max(0, e.hp / e.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);
  ctx.fillStyle = hpColor(ratio);
  ctx.fillRect(bx, by, w * ratio, h);
}

/*
 * Aperçu animé d'un ennemi, tel qu'il apparaît en jeu (utilisé par l'encyclopédie).
 * c2d : contexte 2D cible · w, h : taille du dessin · t : temps (s) pour l'animation
 */
function drawEnemyPreview(c2d, key, w, h, t) {
  const T = ENEMY_TYPES[key];
  const savedCtx = ctx, savedT = ANIM_T;
  ctx = c2d;
  ANIM_T = t;
  try {
    c2d.clearRect(0, 0, w, h);
    // Tous les ennemis sont mis à la même taille d'affichage pour bien les voir
    const scale = (h * 0.78) / (T.r * 2.9);
    c2d.save();
    c2d.translate(w / 2, h / 2 + T.r * scale * 0.25);
    c2d.scale(scale, scale);
    const e = {
      type: T, key, x: 0, y: 0, r: T.r, hp: 1, maxHp: 1,
      flash: 0, burnT: 0, slowT: 0, chargeState: null, cdx: 1, cdy: 0,
      id: key.length * 13,
      lookAt: { x: Math.cos(t * 0.9) * 100, y: 40 + Math.sin(t * 0.6) * 60 }, // regarde autour de lui
    };
    drawEnemy(e);
    c2d.restore();
  } finally {
    ctx = savedCtx;
    ANIM_T = savedT;
  }
}

function drawPlayer() {
  const blink = player.iframes > 0 && Math.floor(G.time * 20) % 2 === 0;
  ctx.globalAlpha = blink ? 0.4 : 1;
  const a = player.aim;
  const ax = Math.cos(a), ay = Math.sin(a);
  const r = player.r * 1.15;

  // L'arme passe derrière le corps quand on vise vers le haut
  const drawGun = () => {
    const sx = player.x + ax * r * 0.4, sy = player.y + r * 0.2;
    ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + ax * 20, sy + ay * 20);
    ctx.stroke();
    ctx.lineCap = 'butt';
  };
  if (ay < -0.3) drawGun();
  drawCharacter(player.x, player.y, r, {
    body: '#4dd0e1', look: LOOKS.player,
    outline: '#ffffff', lineW: 2.5,
    lookX: ax, lookY: ay, phase: 0,
    moving: player.moving || player.dashT > 0,
  });
  if (ay >= -0.3) drawGun();
  ctx.globalAlpha = 1;

  // Barre de rechargement au-dessus de la tête
  const top = player.y - r * 1.1 - 12;
  if (player.reloadT > 0) {
    const w = 46, h = 6;
    const x = player.x - w / 2;
    const k = 1 - player.reloadT / player.reloadDur;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(x - 1, top - 1, w + 2, h + 2);
    ctx.fillStyle = '#ffca28';
    ctx.fillRect(x, top, w * k, h);
  }

  drawAmmo(player.y + r * 1.2 + 6);
}

/* Chargeur représenté par des balles sous le personnage */
function drawAmmo(top) {
  const mag = magSize();
  const reloading = player.reloadT > 0;
  // Plus le chargeur est grand, plus les balles sont petites et nombreuses par ligne
  const perRow = mag <= 15 ? mag : mag <= 40 ? 20 : 30;
  const bw = mag <= 15 ? 4 : mag <= 40 ? 3 : 2.2;   // largeur d'une balle
  const bh = bw * 2.4;                              // hauteur d'une balle
  const gap = bw * 0.6;
  const rows = Math.ceil(mag / perRow);
  const low = player.ammo <= Math.max(1, Math.floor(mag * 0.25));
  const full = reloading ? 'rgba(255,202,40,0.35)' : low ? '#ef5350' : '#ffca28';

  for (let i = 0; i < mag; i++) {
    const row = Math.floor(i / perRow);
    const inRow = row === rows - 1 ? mag - row * perRow : perRow;
    const col = i % perRow;
    const rowW = inRow * bw + (inRow - 1) * gap;
    const x = player.x - rowW / 2 + col * (bw + gap);
    const y = top + row * (bh + 3);
    const loaded = !reloading && i < player.ammo;
    // Douille
    ctx.fillStyle = loaded ? full : 'rgba(0,0,0,0.45)';
    ctx.fillRect(x, y + bw * 0.6, bw, bh - bw * 0.6);
    // Pointe
    ctx.beginPath();
    ctx.ellipse(x + bw / 2, y + bw * 0.6, bw / 2, bw * 0.6, 0, Math.PI, 0);
    ctx.fill();
    if (!loaded) {
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + bw * 0.6, bw - 1, bh - bw * 0.6 - 0.5);
    }
  }
}

function drawBolt(b) {
  ctx.strokeStyle = `rgba(179,229,252,${b.t / 0.15})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(b.x1, b.y1);
  const segs = 5;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    ctx.lineTo(b.x1 + (b.x2 - b.x1) * t + rand(-8, 8), b.y1 + (b.y2 - b.y1) * t + rand(-8, 8));
  }
  ctx.lineTo(b.x2, b.y2);
  ctx.stroke();
}

function render() {
  ctx.fillStyle = '#14161c';
  ctx.fillRect(0, 0, VW, VH);
  if (!G) {
    ctx.save();
    ctx.translate(VW / 2, VH / 2);
    drawGrid(0, 0);
    ctx.restore();
    return;
  }

  ANIM_T = G.time;
  const shx = (Math.random() - 0.5) * G.shake, shy = (Math.random() - 0.5) * G.shake;
  ctx.save();
  ctx.translate(VW / 2, VH / 2);
  ctx.scale(VIEW_SCALE, VIEW_SCALE);
  ctx.translate(-G.cam.x + shx, -G.cam.y + shy);

  drawGrid(G.cam.x, G.cam.y);

  // Aura
  if (S.aura) {
    const R = auraRadius();
    circle(player.x, player.y, R);
    ctx.fillStyle = 'rgba(255,235,59,0.06)'; ctx.fill();
    ctx.strokeStyle = `rgba(255,235,59,${0.25 + 0.15 * Math.sin(G.time * 6)})`; ctx.lineWidth = 2; ctx.stroke();
  }

  // Orbes d'XP
  for (const o of G.orbs) {
    if (!onScreen(o.x, o.y, 10)) continue;
    const r = o.v >= 10 ? 6 : o.v >= 5 ? 5 : 3.5;
    ctx.fillStyle = o.v >= 10 ? '#e040fb' : o.v >= 5 ? '#69f0ae' : '#40c4ff';
    ctx.beginPath();
    ctx.moveTo(o.x, o.y - r * 1.3); ctx.lineTo(o.x + r, o.y); ctx.lineTo(o.x, o.y + r * 1.3); ctx.lineTo(o.x - r, o.y);
    ctx.closePath(); ctx.fill();
  }

  // Bonus
  ctx.font = '22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of G.pickups) {
    ctx.fillText(p.kind === 'heart' ? '❤️' : '🧲', p.x, p.y + Math.sin(p.t * 4) * 4);
  }

  // Ennemis
  for (const e of G.enemies) if (!e.dead && onScreen(e.x, e.y, e.r + 20)) drawEnemy(e);

  // Projectiles ennemis
  ctx.fillStyle = '#ff5252';
  for (const b of G.ebullets) {
    circle(b.x, b.y, b.r); ctx.fill();
  }
  ctx.fillStyle = '#ffcdd2';
  for (const b of G.ebullets) {
    circle(b.x, b.y, b.r * 0.45); ctx.fill();
  }

  // Projectiles du joueur
  for (const b of G.bullets) {
    if (!onScreen(b.x, b.y, 20)) continue;
    ctx.fillStyle = b.color;
    circle(b.x, b.y, b.r); ctx.fill();
  }

  drawPlayer();

  // Lames orbitales
  if (S.orbit) {
    const R = 75 + S.orbit * 4;
    for (let i = 0; i < S.orbit; i++) {
      const a = G.orbitAng + (i * TAU) / S.orbit;
      const ox = player.x + Math.cos(a) * R, oy = player.y + Math.sin(a) * R;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(a + G.time * 10);
      ctx.fillStyle = S.chargedBlades ? '#b3e5fc' : '#e0f7fa';
      ctx.fillRect(-12, -3, 24, 6);
      ctx.fillRect(-3, -12, 6, 24);
      ctx.restore();
    }
  }

  // Drones
  for (const d of G.drones) {
    circle(d.x, d.y, 7);
    ctx.fillStyle = '#80deea'; ctx.fill();
    ctx.strokeStyle = '#006064'; ctx.lineWidth = 2; ctx.stroke();
  }

  // Éclairs, explosions, particules
  for (const b of G.bolts) drawBolt(b);
  for (const r of G.rings) {
    const k = r.t / r.dur;
    circle(r.x, r.y, r.maxR * (0.3 + 0.7 * k));
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = r.color; ctx.globalAlpha = (1 - k) * 0.25; ctx.fill();
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = r.color; ctx.lineWidth = 3; ctx.stroke();
    ctx.globalAlpha = 1;
  }
  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  // Nombres de dégâts
  for (const t of G.texts) {
    ctx.globalAlpha = 1 - t.t / t.life;
    ctx.font = `italic 900 ${t.size}px 'Exo 2', 'Segoe UI', sans-serif`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#000';
    ctx.strokeText(t.txt, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.txt, t.x, t.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // Flèche vers le boss hors écran
  if (G.boss && !onScreen(G.boss.x, G.boss.y, 0)) {
    const a = Math.atan2(G.boss.y - player.y, G.boss.x - player.x);
    const ex = clamp(VW / 2 + Math.cos(a) * VW, 30, VW - 30);
    const ey = clamp(VH / 2 + Math.sin(a) * VH, 40, VH - 30);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(a);
    ctx.fillStyle = '#ff5252';
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-10, -11); ctx.lineTo(-10, 11); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Vignette rouge quand les PV sont bas
  const low = 1 - player.hp / S.maxHp;
  if (low > 0.6 && state === 'playing') {
    const g = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.3, VW / 2, VH / 2, Math.max(VW, VH) * 0.7);
    g.addColorStop(0, 'rgba(255,0,0,0)');
    g.addColorStop(1, `rgba(255,0,0,${(low - 0.6) * 0.8 * (0.7 + 0.3 * Math.sin(G.time * 6))})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);
  }
}

let last = performance.now();
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.05) dt = 0.05;
  if (state === 'playing') update(dt);
  if (G) updateHud();
  render();
  requestAnimationFrame(frame);
}

buildWeaponMenu();
requestAnimationFrame(frame);
