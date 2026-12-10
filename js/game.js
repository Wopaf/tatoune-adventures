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
  xpFill: $('xpfill'), lvlText: $('lvltext'), hpFill: $('hpfill'), hpTrail: $('hptrail'), hpText: $('hptext'),
  gadgetGem: $('gadget-gem'), gadgetRing: $('gadget-ring'), wave: $('wave'), timer: $('timer'), kills: $('killcount'), aim: $('aimmode'),
  bossBar: $('bossbar'), bossFill: $('bossfill'), bossName: $('bossname'),
  upgList: $('upglist'), banner: $('banner'),
};

/* =====================================================================
 *  État global
 * ===================================================================== */
let state = 'menu';            // menu | weaponselect | shop | codex | help | dialogue | playing | levelup | paused | gameover
let G = null;                  // données de la partie
let S = null;                  // statistiques du joueur (modifiées par les atouts)
let player = null;
let weapon = null;
let autoAim = false;
let nextId = 1;
let currentChoices = [];

// Taille des personnages en jeu (joueur et ennemis). Pour les ennemis, la zone de collision suit.
const CHAR_SCALE = 1.6;
const grid = new SpatialGrid(64, 125); // marge >= plus grand rayon d'ennemi (74 × CHAR_SCALE)
const keys = {};
const mouse = { x: 0, y: 0, down: false };
const RELOAD_IDLE_DELAY = 1; // secondes sans tirer avant le rechargement automatique

/* ---------- Réglages de rythme ---------- */
const PLAYER_SPEED = 300;        // vitesse de base de Tatoune (avant : 270)
const ENEMY_SPEED_MULT = 1.32;   // vitesse de tous les ennemis (avant : ×1,2)
const HURT_VIGNETTE_DUR = 0.55;  // durée (s) de la vignette rouge après un coup
const HP_TRAIL_HOLD = 0.45;      // temps (s) pendant lequel la partie perdue de la barre de PV reste blanche
const BULLET_SPEED_MULT = 1.35;  // vitesse des balles de Tatoune (×1,35, la portée ne change pas)
const PICKUP_RANGE = 55;         // portée de ramassage des bonus (cœur, aimant, coffre) en plus du rayon du joueur (avant : 14)
const HEART_HEAL = 15;           // PV rendus par un cœur (avant : 30)
const XP_PULL_ACCEL = 2600;      // accélération des orbes d'XP aspirées (avant : 1100)
const XP_PULL_START = 250;       // vitesse de départ d'une orbe quand elle commence à venir vers toi
const SPAWN_MAX_PER_TICK = 3;    // ennemis maximum par apparition (avant : sans limite)
const SPAWN_MIN_INTERVAL = 0.45; // délai minimum entre deux apparitions, en s (avant : 0,35)
const HORDE_MAX = 18;            // taille maximum des cercles d'ennemis (avant : 22)

// Dégâts fixes (indépendants de l'arme) des sources secondaires, multipliés par S.dmg
const DRONE_DAMAGE = 10;   // par tir de drone
const SHARD_DAMAGE = 10;   // par éclat (synergie Éclats)
const ORBIT_DAMAGE = 14;   // par coup de lame orbitale

function baseStats() {
  return {
    dmg: 1, bulletDmg: 1, rate: 1, projSpeed: 1, range: 1, size: 1,
    extraProj: 0, pierce: 0, bounce: 0,
    crit: 0.05, critMult: 1.5,
    maxHp: 100, regen: 0, speed: PLAYER_SPEED, magnet: 150, armor: 0,
    lifesteal: 0, burn: 0, slow: 0, chain: 0, explosive: 0,
    back: 0, orbit: 0, aura: 0, drone: 0,
    xpMult: 1, gadgetCd: 1, adrenaline: 0, // gadgetCd : multiplicateur du temps de recharge du gadget
    combustion: false, fracture: false, overload: false, shards: false,
    harvest: false, momentum: false, shockDash: false, chargedBlades: false,
    swarm: false, bouncyBombs: false, execute: false,
    magMult: 1, magCut: 1, reloadMult: 1, lastShot: 0, freshMag: 0, ammoSave: 0, reloadNova: 0,
    staticReload: false, scavenger: false, coupDeGrace: false,
    firstBlood: 0, bossSlayer: 0, steady: 0, berserk: 0, spreadMult: 1,
    shatter: 0, pyre: 0, highVoltage: 0, shapedCharge: 0, quickDraw: 0, autoLoader: 0,
    pulse: 0, storm: 0, auxDmg: 1, shield: 0, trophy: 0, thorns: 0, secondWind: 0, sprint: 0,
    gadgetPower: 1, gadgetRecharge: 0,
  };
}

// magCut : réductions de chargeur (atouts à contrepartie), multiplicatives pour ne jamais tomber à zéro
const magSize = () => Math.max(1, Math.ceil(weapon.mag * S.magMult * S.magCut - 1e-9));
const reloadTime = () => weapon.reload * S.reloadMult;

const xpFor = l => Math.floor((6 + (l - 1) * 5 + Math.pow(l - 1, 1.6)) * 0.7); // ×0,7 : on monte de niveau plus vite
const BULLET_HITBOX = 7; // marge (px) ajoutée au rayon des balles du joueur pour toucher les ennemis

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
  if (state === 'clues') { // repère : panneau des énigmes
    if (code === 'KeyF' || code === 'Escape') toggleCluePanel(false);
    return;
  }
  if (state === 'playing' && G && G.lair) { // repère de Valentin : interactions, pas de tir ni de gadget
    if (code === 'Escape' || code === 'KeyP') setPause(true);
    else if (code === 'KeyF') toggleCluePanel(true);
    else if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter' || code === 'KeyE') lairInteract();
    return;
  }
  if (state === 'playing') {
    if (code === 'Escape' || code === 'KeyP') setPause(true);
    else if (code === 'KeyM') debugEndRun(); // test : lance directement la fin de partie
    else if (code === 'Space') useGadget();
    else if (code === 'KeyR') { if (player.reloadT <= 0 && player.ammo < magSize()) startReload(); }
    else if (code === 'KeyF') {
      autoAim = !autoAim;
      ui.aim.textContent = 'Visée : ' + (autoAim ? 'auto' : (typeof padInUse !== 'undefined' && padInUse ? 'stick' : 'souris')) + (typeof padInUse !== 'undefined' && padInUse ? ' (Y)' : ' (F)');
    }
  } else if (state === 'computer') {
    // les touches sont gérées par l'ordinateur (computer.js)
  } else if (state === 'dialogue') {
    if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') advanceDialogue();
    else if (code === 'Escape') endDialogue();
  } else if (state === 'menu') {
    if (code === 'Escape') closeModals(); // fenêtre d'ouverture de coffre
  } else if (['codex', 'weaponselect', 'shop', 'character', 'help', 'achievements'].includes(state)) {
    if (code === 'Escape' && !closeTopModal()) openScreen('menu');
    else if (state === 'weaponselect' && (code === 'ArrowLeft' || code === 'ArrowRight')) scrollWeapons(code === 'ArrowLeft' ? -1 : 1);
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
/* Barres de stats d'une arme, avec picto (menu de choix, boutique, encyclopédie).
 * withValues : affiche la valeur exacte au bout de la barre (encyclopédie) */
function weaponBarsHtml(w, withValues = false) {
  const num = v => String(+v.toFixed(2)).replace('.', ','); // 0,85 · 11 · 1,5
  const bars = [
    ['sword', 'Dégâts', Math.min(1, (w.damage * w.pellets) / 60), w.pellets > 1 ? `${w.damage}×${w.pellets}` : w.damage],
    ['cog', 'Cadence', Math.min(1, w.fireRate / 11), `${num(w.fireRate)}/s`],
    ['package', 'Chargeur', Math.min(1, w.mag / 35), w.mag],
    ['refresh-cw', 'Recharge', Math.max(0.05, 1 - (w.reload - 0.8) / 2), `${num(w.reload)} s`],
    ['target', 'Portée', Math.min(1, w.range / 1100), w.range],
    ['crosshair', 'Précision', Math.max(0.05, 1 - Math.min(1, w.spread / 0.55)), `${Math.round(w.spread * 180 / Math.PI)}°`],
  ];
  return bars.map(([icon, l, v, val]) =>
    `<div class="stat"><span>${ico(icon)}${l}</span><div class="sbar"><div style="width:${Math.round(v * 100)}%"></div></div>` +
    (withValues ? `<b class="sval">${val}</b>` : '') + `</div>`).join('');
}

function buildWeaponMenu() {
  ui.weapons.innerHTML = '';
  for (const w of WEAPONS) {
    const card = document.createElement('div');
    card.style.setProperty('--wc', w.color); // couleur propre à l'arme (bordure, fond, barres…)
    if (!isWeaponUnlocked(w)) {
      card.className = 'card weapon locked';
      card.innerHTML = `
        <div class="icon"><svg class="ico i-lock"><use href="#i-lock"/></svg></div>
        <div class="name">${w.name}</div>
        <div class="desc">Arme verrouillée.</div>
        <div class="special"><svg class="ico i-shopping-cart"><use href="#i-shopping-cart"/></svg> Boutique : ${w.price} pièces</div>`;
      ui.weapons.appendChild(card);
      continue;
    }
    card.className = 'card weapon';
    card.innerHTML = `
      <div class="icon">${weaponIcon(w)}</div>
      <div class="name">${w.name}</div>
      <div class="desc">${w.desc}</div>
      <div class="stats">${weaponBarsHtml(w, true)}</div>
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
    renderPauseUpgrades();
    $('pu-float').classList.remove('on');
    showOnly(ui.pause);
  } else {
    state = 'playing';
    showOnly(null);
  }
}

/* DPS théorique de l'arme, avec les améliorations actuelles.
 * Compte tous les projectiles tirés vers l'avant et la moyenne des critiques ;
 * ne compte pas les tirs arrière, explosions, brûlures, rebonds/perforation
 * ni les bonus temporaires (Rage, Frénésie, adrénaline...). */
function weaponDps() {
  const perProj = weapon.damage * S.dmg * S.bulletDmg;
  const shotDmg = perProj * (1 + S.extraProj) * weapon.pellets;
  const critChance = Math.min(1, S.crit + (weapon.crit || 0));
  const avgShot = shotDmg * (1 + critChance * (S.critMult - 1));
  const rate = weapon.fireRate * S.rate;          // tirs par seconde
  const mag = magSize();
  // Un chargeur : (mag - 1) intervalles entre les tirs, puis le rechargement démarre juste après le dernier tir
  const cycle = (mag - 1) / rate + Math.max(reloadTime(), 1 / rate);
  return { perProj, burst: avgShot * rate, sustained: (avgShot * mag) / cycle };
}

/* Score de puissance : combine l'attaque (DPS total), la survie (PV effectifs) et la mobilité.
 * Ce n'est pas une mesure exacte : c'est une estimation pour voir sa progression d'un coup d'œil.
 * Les hypothèses sur le nombre d'ennemis touchés sont dans les constantes POWER_*. */
const POWER_CROWD = 2;        // ennemis touchés en moyenne par une explosion / une zone
const POWER_ENEMY_HIT = 15;   // dégâts moyens d'un coup ennemi (pour estimer l'effet de l'armure)
const POWER_SCALE = 6;        // échelle du score (Tatoune au départ avec le pistolet ≈ 100)

function powerBreakdown() {
  const dps = weaponDps();
  const aux = S.dmg * S.auxDmg;

  // Attaque de l'arme : bonus pour ce qui touche plusieurs ennemis ou ajoute des dégâts
  let weaponEff = dps.sustained;
  const backDirs = S.back >= 2 ? 3 : S.back >= 1 ? 1 : 0;
  weaponEff *= 1 + (0.5 * backDirs) / (1 + S.extraProj);      // tirs arrière : moitié de valeur (cibles moins sûres)
  // perforation : plafonnée à 4 ennemis traversés (il y en a rarement plus alignés ; le disque a 99)
  weaponEff *= 1 + 0.25 * Math.min(4, weapon.pierce + S.pierce);
  if (weapon.boomerang) weaponEff *= 1.6;                      // repasse sur les ennemis au retour
  if (weapon.arc) weaponEff *= 1 + 0.5 * (weapon.jumps || 0);  // l'arc Tesla saute d'ennemi en ennemi
  weaponEff *= 1 + 0.25 * (S.bounce + (weapon.bounce || 0));   // rebonds
  if (weapon.explosion) weaponEff *= 1 + (0.8 + 0.1 * S.explosive) * POWER_CROWD;
  else if (S.explosive) weaponEff *= 1 + (0.3 + 0.1 * S.explosive) * POWER_CROWD;
  if (S.chain) weaponEff *= 1 + (0.10 + 0.05 * S.chain) * 0.6 * (2 + S.chain); // éclair en chaîne
  if (S.burn) weaponEff *= 1 + 0.12 * S.burn;                  // brûlure

  // Sources secondaires (DPS approximatifs)
  let auxDps = 0;
  if (S.orbit) auxDps += (ORBIT_DAMAGE * aux * S.orbit) / 0.35 * 0.5;                // une lame touche environ 1 coup sur 2 possibles
  if (S.aura) auxDps += ((3 + 3 * S.aura) * aux / 0.5) * POWER_CROWD;
  if (S.drone) auxDps += (S.drone * DRONE_DAMAGE * aux * (S.swarm ? 1 + S.extraProj : 1)) / (S.swarm ? 0.3 : 0.6);
  if (S.pulse) auxDps += ((12 + 10 * S.pulse) * aux / 5) * POWER_CROWD * 1.5;
  if (S.storm) auxDps += (20 + 12 * S.storm) * aux / (3 - 0.4 * S.storm);

  const attack = weaponEff + auxDps;

  // Survie : PV effectifs sur un combat de ~30 s
  //   PV max + soins (régénération, vol de vie, second souffle) + coups bloqués par le bouclier,
  //   le tout multiplié par l'effet de l'armure sur un coup moyen
  const FIGHT = 30;
  const armorMult = POWER_ENEMY_HIT / Math.max(1, POWER_ENEMY_HIT - S.armor);
  const heals = S.regen * FIGHT + (S.lifesteal ? 0.04 * S.lifesteal * FIGHT : 0) + 20 * S.secondWind;
  const blocked = S.shield ? (FIGHT / (14 - 3 * S.shield)) * POWER_ENEMY_HIT : 0;
  const survival = (S.maxHp + heals + blocked) * armorMult;

  // Mobilité : vitesse (fuir, se placer) et un peu le rayon de collecte
  const mobility = Math.sqrt(S.speed / PLAYER_SPEED) * (1 + 0.1 * Math.log2(Math.max(1, S.magnet) / 150));

  // Attaque à 75 %, survie à 50 % : doubler son DPS compte plus que doubler ses PV
  const score = POWER_SCALE * Math.pow(attack, 0.75) * Math.sqrt(survival / 100) * mobility;
  return { score, attack, survival, mobility };
}

function statLines() {
  const dps = weaponDps();
  const pw = powerBreakdown();
  return [
    ['Puissance', `<span class="power-score">${Math.round(pw.score)}</span>`],
    ['· Attaque (DPS total estimé)', frNum(pw.attack, 0)],
    ['· Survie (PV effectifs)', frNum(pw.survival, 0)],
    ['· Mobilité', `×${frNum(pw.mobility, 2)}`],
    ['Arme', weapon.name],
    ['DPS (en rafale)', frNum(dps.burst, 1)],
    ['DPS (rechargement compris)', frNum(dps.sustained, 1)],
    ['Dégâts par projectile', frNum(dps.perProj, 1)],
    ['PV', `${Math.ceil(player.hp)} / ${S.maxHp}`],
    ['Dégâts', `×${frNum(S.dmg, 2)}`],
    ["Dégâts de l'arme", `×${frNum(S.dmg * S.bulletDmg, 2)}`],
    ['Cadence', `×${frNum(S.rate, 2)}`],
    ['Chargeur', `${magSize()} balles`],
    ['Rechargement', `${frNum(reloadTime(), 2)} s`],
    ['Critique', `${Math.round((S.crit + weapon.crit) * 100)}% · ×${frNum(S.critMult, 1)}`],
    ['Projectiles', `${(1 + S.extraProj) * weapon.pellets}`],
    ['Perforation', weapon.pierce + S.pierce],
    ['Rebonds', S.bounce],
    ['Vitesse', Math.round(S.speed)],
    ['Armure', S.armor],
    ['Régénération', `${frNum(S.regen, 1)} PV/s`],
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
  resetWorld(); // nouvelle carte (nouvelle graine) à chaque partie
  playMusic('game'); // musique de la partie (remplace celle du menu en fondu)
  weapon = { ...w };
  gadget = equippedGadget();
  S = baseStats();
  applyPassives(S); // passifs permanents achetés en boutique
  player = {
    x: 0, y: 0, r: 14, hp: S.maxHp, iframes: 0, aim: 0, fireTimer: 0,
    level: 1, xp: 0, xpNext: xpFor(1),
    dashT: 0, gadgetCd: 0, gadgetMax: 1, dashDx: 1, dashDy: 0, lastDx: 1, lastDy: 0, moving: false,
    ammo: weapon.mag, reloadT: 0, reloadDur: 1, idleT: 0, frenzyT: 0,
    quickShots: 0, loaderT: 0, shieldReady: false, shieldT: 0, sprintT: 0,
  };
  mouse.down = false;
  G = {
    time: 0, wave: 1, waveTime: 0, waveDuration: 30, spawnTimer: 1, kills: 0, bossKills: 0,
    enemies: [], bullets: [], ebullets: [], orbs: [], pickups: [],
    particles: [], texts: [], rings: [], bolts: [], drones: [], collects: [],
    upgrades: {}, rerolls: BASE_REROLLS + passiveLvl('reroll'), pendingLevels: 0, boxes: 0,
    orbitAng: 0, auraTimer: 0, shake: 0, boss: null, pulseT: 5, stormT: 3, plunder: 0,
    fleeT: 0, rageT: 0, freezeT: 0, plasmaT: 0, skateT: 0, // effets de gadget en cours (secondes restantes)
    finalWave: SAVE.finalWave || FINAL_WAVE_START, // vague du boss final
    finalStarted: false, won: false, victoryT: 0,
    cam: { x: 0, y: 0 },
  };
  refreshUpgList();
  catReset();
  allyReset();
  $('gadget-icon').innerHTML = ico(gadget.icon);
  ui.gadgetGem.title = `${gadget.name} (Espace)`;
  ui.gadgetGem.style.setProperty('--gc', gadget.color);
  ui.hud.classList.remove('hidden');
  // Dialogue entre Tatoune et Valentin (le méchant), puis la partie commence.
  const begin = () => {
    mouse.down = false;
    showOnly(null);
    state = 'playing';
    showBanner('Vague 1');
  };
  startDialogue(pickDialogue(), begin);
}

function gameOver(abandoned = false) {
  if (state === 'gameover') return;
  state = 'gameover';
  catHideBubble();
  if (!abandoned && !G.won) player.hp = 0;
  ui.hud.classList.remove('lair');
  $('lair-action').classList.add('hidden');
  const test = !!G.testEnd; // fin lancée avec M : la partie n'est pas comptée
  const coins = test ? 0 : computeCoins(G);
  const gems = test ? 0 : computeGems(G);
  if (test) {
    $('goscore').innerHTML = '<em>Fin de test (touche M) : partie non comptée</em>';
  } else {
    recordRun(G, coins, gems, player.level, weapon.id);
    const { entry, rank } = recordScore(G, weapon.id);
    $('goscore').innerHTML = `Score : <b>${fmtScore(entry.score)}</b>` + (
      rank === 1 && SAVE.scores.length > 1 ? '<em class="rec"><svg class="ico i-trophy"><use href="#i-trophy"/></svg> Nouveau record personnel !</em>'
      : rank > 1 ? `<em>${rank}e meilleur score personnel</em>` : '');
    syncGlobalScore().catch(() => { /* hors ligne : renvoyé à la prochaine ouverture du menu */ });
  }
  $('gotitle').textContent = G.won ? 'Victoire !' : abandoned ? 'Partie abandonnée' : 'Game Over';
  ui.gameover.classList.toggle('victory', G.won);
  $('gocoins').innerHTML = `+${coins} ${ico('coins')}  +${gems} ${ico('gem')}   (total : ${SAVE.coins} ${ico('coins')} · ${SAVE.gems} ${ico('gem')})` +
    (G.won && !test ? `  ·  dont ${VICTORY_BONUS} de victoire` : '');
  renderStatGrid(ui.goStats, [
    ...(G.won && !test ? [['Prochain combat final', 'Vague ' + SAVE.finalWave]] : []),
    ['Temps survécu', formatTime(G.time)],
    ['Vague atteinte', G.wave],
    ['Niveau', player.level],
    ['Ennemis tués', G.kills],
    ['Boss vaincus', G.bossKills],
    ...(G.boxes ? [['Coffres récupérés', `<svg class="ico i-gift"><use href="#i-gift"/></svg> ${G.boxes} (à ouvrir dans Personnage)`]] : []),
    ['Arme', weapon.name],
    ['Atouts', Object.values(G.upgrades).reduce((a, b) => a + b, 0)],
  ]);
  showOnly(ui.gameover);
}

function endRunView() {
  G = null;
  ui.hud.classList.remove('lair');
  $('lair-action').classList.add('hidden');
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
  fsBtn.innerHTML = ico(on ? 'minimize' : 'maximize') + '<span class="fs-label">Plein écran</span>';
  if (on) showFullscreenHint(false);
  fsBtn.title = on ? 'Quitter le plein écran' : 'Plein écran';
  // En plein écran, Échap est intercepté par le navigateur : on met quand même le jeu en pause
  if (!on && state === 'playing') setPause(true);
});
if (!document.fullscreenEnabled) fsBtn.classList.add('hidden');

/* Au premier affichage du menu, le bouton se déplie une seconde après pour montrer « Plein écran »,
 * puis se replie au bout de quelques secondes (il se redéplie aussi au survol). */
let fsHintShown = false, fsHintTimer = 0;
function showFullscreenHint(open) {
  fsBtn.classList.toggle('open', open);
  document.body.classList.toggle('fs-open', open);
}
function fullscreenHintOnce() {
  if (fsHintShown || document.fullscreenElement || !document.fullscreenEnabled) return;
  fsHintShown = true;
  setTimeout(() => {
    if (document.fullscreenElement) return;
    showFullscreenHint(true);
    clearTimeout(fsHintTimer);
    fsHintTimer = setTimeout(() => showFullscreenHint(false), 4500);
  }, 1000);
}
fsBtn.addEventListener('mouseenter', () => { if (!document.fullscreenElement) { clearTimeout(fsHintTimer); showFullscreenHint(true); } });
fsBtn.addEventListener('mouseleave', () => { fsHintTimer = setTimeout(() => showFullscreenHint(false), 400); });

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
const CHOICE_COUNT = 3; // nombre d'atouts proposés à chaque niveau

function openLevelUp() {
  catEvent('levelup'); // avant le changement d'état (le chat ne parle qu'en jeu)
  playSfx('levelup');
  duckMusic(true); // la musique baisse pendant le choix du bonus
  state = 'levelup';
  renderChoices(getChoices(CHOICE_COUNT));
  showOnly(ui.levelup);
}

/* Niveau d'un atout sur sa carte : une jauge de segments.
 * Segments pleins (couleur du type d'atout) = niveaux déjà obtenus, segment blanc qui pulse = celui gagné en le prenant. */
function levelGaugeHtml(cur, max) {
  if (max === 1) return `<div class="lvlgauge"><span class="lv-tag unique">Unique</span></div>`;
  const pips = Array.from({ length: max }, (_, i) =>
    `<i class="${i < cur ? 'on' : i === cur ? 'next' : ''}"></i>`).join('');
  const tag = cur === 0 ? 'Nouveau' : cur + 1 === max ? 'Niveau max' : `Niv. ${cur + 1}`;
  return `<div class="lvlgauge"><div class="lv-pips">${pips}</div><span class="lv-tag${cur + 1 === max ? ' max' : ''}">${tag}</span></div>`;
}

const LEVELUP_LOCK = 500; // ms : délai de sécurité avant de pouvoir choisir un atout (évite les clics par erreur)
let levelUpLockUntil = 0;
function renderChoices(list) {
  currentChoices = list;
  ui.choices.innerHTML = '';
  // Délai de sécurité : les cartes ne réagissent qu'après LEVELUP_LOCK
  levelUpLockUntil = performance.now() + LEVELUP_LOCK;
  ui.choices.classList.add('locked');
  setTimeout(() => ui.choices.classList.remove('locked'), LEVELUP_LOCK);
  list.forEach((u, i) => {
    const T = upgradeType(u);
    const cur = lvl(u.id);
    const card = document.createElement('div');
    card.className = 'card';
    card.style.setProperty('--rc', T.color);
    const lvlLine = u.hidden ? '' : levelGaugeHtml(cur, u.max);
    card.innerHTML = `
      <div class="key">${i + 1}</div>
      <div class="rar">${T.label}</div>
      <div class="icon">${upgradeIcon(u)}</div>
      <div class="name">${u.name}</div>
      ${lvlLine}
      <div class="desc">${upgradeDesc(u)}</div>`;
    card.onclick = () => chooseUpgrade(u);
    ui.choices.appendChild(card);
  });
  ui.reroll.innerHTML = `${ico('dices')} Relancer (${G.rerolls}) [R]`;
  ui.reroll.disabled = G.rerolls <= 0;
}

function chooseUpgrade(u) {
  if (state !== 'levelup') return;
  if (performance.now() < levelUpLockUntil) return; // délai de sécurité pas encore écoulé
  G.upgrades[u.id] = (G.upgrades[u.id] || 0) + 1;
  u.apply();
  G.pendingLevels--;
  refreshUpgList();
  if (G.pendingLevels > 0) {
    renderChoices(getChoices(CHOICE_COUNT));
  } else {
    duckMusic(false); // bonus choisi : la musique revient à la normale
    state = 'playing';
    showOnly(null);
  }
}

function doReroll() {
  if (state !== 'levelup' || G.rerolls <= 0) return;
  G.rerolls--;
  renderChoices(getChoices(CHOICE_COUNT));
}

/* Pause : tous les bonus choisis pendant la partie (ordre d'obtention), avec leur niveau */
function renderPauseUpgrades() {
  const list = Object.entries(G.upgrades).filter(([id]) => !UPGRADE_BY_ID[id].hidden);
  $('pause-upg-count').textContent = list.length ? '(' + list.length + ')' : '';
  $('pause-upgs').innerHTML = list.length
    ? list.map(([id, n]) => {
      const u = UPGRADE_BY_ID[id], T = upgradeType(u);
      // Petite carte : icône + niveau ; le détail s'affiche au survol (ou au focus clavier)
      return `<div class="pu-card" tabindex="0" style="--rc:${T.color}">
        ${upgradeIcon(u)}
        ${u.max > 1 ? `<b class="pu-lvl">${n}</b>` : ''}
        <div class="pu-tip">
          <span class="pu-rar">${T.label}${u.max > 1 ? ` · niveau ${n} / ${u.max}` : ''}</span>
          <b>${u.name}</b>
          <small>${upgradeDesc(u)}</small>
        </div>
      </div>`;
    }).join('')
    : '<p class="pu-empty">Aucun bonus pour l\'instant : monte de niveau en ramassant de l\'XP.</p>';
}

// Bulle de détail : un seul élément flottant (le panneau découpe ce qui dépasse de ses bords)
{
  const box = $('pause-upgs'), tip = $('pu-float');
  const show = card => {
    tip.innerHTML = card.querySelector('.pu-tip').innerHTML;
    tip.style.setProperty('--rc', card.style.getPropertyValue('--rc'));
    tip.classList.add('on');
    const r = card.getBoundingClientRect(), t = tip.getBoundingClientRect();
    const x = Math.min(innerWidth - t.width - 8, Math.max(8, r.left + r.width / 2 - t.width / 2));
    const below = r.bottom + 12; // en dessous : ne cache pas le titre du panneau
    tip.style.left = x + 'px';
    tip.style.top = (below + t.height < innerHeight - 8 ? below : r.top - t.height - 12) + 'px';
  };
  const hide = () => tip.classList.remove('on');
  box.addEventListener('mouseover', e => { const c = e.target.closest('.pu-card'); if (c) show(c); });
  box.addEventListener('mouseout', e => { if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('.pu-card')) hide(); });
  box.addEventListener('focusin', e => { const c = e.target.closest('.pu-card'); if (c) show(c); });
  box.addEventListener('focusout', hide);
}

function refreshUpgList() {
  ui.upgList.innerHTML = Object.entries(G.upgrades)
    .filter(([id]) => !UPGRADE_BY_ID[id].hidden)
    .map(([id, n]) => {
      const u = UPGRADE_BY_ID[id];
      return `<div class="upg" title="${u.name}" style="--rc:${upgradeType(u).color}">${upgradeIcon(u)}${u.max > 1 ? `<b>${n}</b>` : ''}</div>`;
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
  if (G.plasmaT > 0) return true; // Bouclier plasma : aucun dégât (les projectiles sont absorbés)
  if (S.shield && player.shieldReady) { // Bouclier d'énergie : le coup est bloqué
    player.shieldReady = false;
    player.shieldT = 14 - 3 * S.shield;
    player.iframes = 0.6;
    addText(player.x, player.y - 22, 'Bloqué !', '#40c4ff', 20);
    burst(player.x, player.y, '#40c4ff', 14, 220);
    return true;
  }
  const dmg = Math.max(1, amount - S.armor);
  player.hp -= dmg;
  player.iframes = 0.6;
  if (S.thorns) explode(player.x, player.y, 120, 20 * S.thorns * S.dmg, { knock: 450, color: '#9ccc65' }); // Épines
  G.shake = Math.min(26, G.shake + 15);
  G.hurtT = 1;              // vignette rouge (s'estompe dans updateFx)
  G.hpTrailHold = HP_TRAIL_HOLD; // la partie perdue de la barre reste blanche un instant
  addText(player.x, player.y - 22, '-' + Math.round(dmg), '#ff5252', 24);
  burst(player.x, player.y, '#ff5252', 10, 200);
  if (player.hp > 0) catEvent(player.hp < S.maxHp * 0.3 ? 'lowhp' : 'hit');
  if (player.hp <= 0) {
    gameOver();
  }
  return true;
}

/* =====================================================================
 *  Gadget (touche Espace) : voir gadgets.js pour la liste et les temps de recharge
 * ===================================================================== */
let gadget = GADGETS[0];

function useGadget() {
  if (player.gadgetCd > 0 || player.dashT > 0) return;
  player.gadgetMax = gadget.cd * S.gadgetCd;
  player.gadgetCd = player.gadgetMax;
  allyGadgetLine(gadget); // Loanne annonce le gadget dans une bulle
  const c = gadget.color, pw = S.gadgetPower; // Surcharge de gadget : effets plus longs / plus forts
  G.gadgetDur = gadget.dur * pw;
  switch (gadget.id) {
    case 'dash': {
      let dx = player.lastDx, dy = player.lastDy;
      if (!player.moving) { dx = Math.cos(player.aim); dy = Math.sin(player.aim); }
      player.dashDx = dx;
      player.dashDy = dy;
      player.dashT = 0.18 * Math.min(1.5, pw);
      return; // Sprint et Onde de choc se déclenchent à la fin du dash
    }
    case 'sock': G.fleeT = G.gadgetDur; addText(player.x, player.y - 40, 'Pouah !', c, 22); break;
    case 'rage': G.rageT = G.gadgetDur; addText(player.x, player.y - 40, 'RAGE !', c, 26); break;
    case 'timeStop': G.freezeT = G.gadgetDur; addText(player.x, player.y - 40, 'Temps figé', c, 22); break;
    case 'ion':
      explode(player.x, player.y, 360 * Math.sqrt(pw), (60 + 8 * (G.wave - 1)) * S.dmg * pw, { knock: 650, color: c });
      G.shake = Math.min(14, G.shake + 8);
      break;
    case 'medkit': {
      const amount = Math.round(S.maxHp * 0.1 * pw);
      heal(amount);
      addText(player.x, player.y - 40, '+' + amount + ' PV', c, 24);
      break;
    }
    case 'plasma': G.plasmaT = G.gadgetDur; break;
    case 'skates': G.skateT = G.gadgetDur; addText(player.x, player.y - 40, 'Roulez !', c, 22); break;
  }
  burst(player.x, player.y, c, 16, 260, 4, 0.5);
  afterGadget();
}

/* Atouts liés au gadget : Sprint et Onde de choc */
function afterGadget() {
  if (S.sprint) player.sprintT = 0.8 + 0.6 * S.sprint;
  if (S.shockDash) {
    explode(player.x, player.y, 140, (15 + weapon.damage * 0.6) * S.dmg, { knock: 500, color: '#4fc3f7' });
  }
}

/* Effets de gadget en cours */
function updateGadgetEffects(dt) {
  G.fleeT -= dt; G.rageT -= dt; G.freezeT -= dt; G.plasmaT -= dt; G.skateT -= dt;
  if (G.skateT > 0 && player.moving && Math.random() < dt * 40) { // étincelles sous les roulettes
    G.particles.push({ x: player.x + rand(-14, 14), y: player.y + player.r * 1.5, vx: -player.lastDx * rand(60, 140), vy: -player.lastDy * rand(60, 140),
      life: 0.3, max: 0.3, color: pick(['#ffb02e', '#ffe23f', '#ffffff']), size: rand(3, 5) });
  }
  if (G.fleeT > 0 && Math.random() < dt * 30) { // nuage vert autour de la chaussette
    G.particles.push({ x: player.x + rand(-30, 30), y: player.y + rand(-30, 20), vx: rand(-20, 20), vy: rand(-60, -20),
      life: 0.8, max: 0.8, color: 'rgba(156,204,101,.7)', size: rand(10, 18) });
  }
}

/* Durée restante de l'effet en cours (0 si aucun), pour la barre du HUD */
function gadgetActiveRatio() {
  const left = { sock: G.fleeT, rage: G.rageT, timeStop: G.freezeT, plasma: G.plasmaT, skates: G.skateT }[gadget.id] || 0;
  return left > 0 ? left / (G.gadgetDur || gadget.dur) : 0;
}

function updatePlayer(dt) {
  let mx = 0, my = 0;
  if (keys.KeyW || keys.ArrowUp) my -= 1;     // Z sur AZERTY
  if (keys.KeyS || keys.ArrowDown) my += 1;
  if (keys.KeyA || keys.ArrowLeft) mx -= 1;   // Q sur AZERTY
  if (keys.KeyD || keys.ArrowRight) mx += 1;
  if (!mx && !my && typeof padMove !== 'undefined') { mx = padMove.x; my = padMove.y; } // manette (analogique)
  const len = Math.hypot(mx, my);
  if (len) {
    player.lastDx = mx / len; player.lastDy = my / len;
    if (len > 1) { mx /= len; my /= len; } // diagonale clavier ; le stick garde sa vitesse partielle
  }
  player.moving = len > 0;

  if (player.dashT > 0) {
    player.dashT -= dt;
    player.x += player.dashDx * S.speed * 3.6 * dt;
    player.y += player.dashDy * S.speed * 3.6 * dt;
    G.particles.push({ x: player.x, y: player.y, vx: 0, vy: 0, life: 0.25, max: 0.25, color: '#4dd0e1', size: 10 });
    if (player.dashT <= 0) {
      player.iframes = Math.max(player.iframes, 0.15);
      afterGadget();
    }
  } else {
    const sp = S.speed * (player.sprintT > 0 ? 1.35 : 1) * (G.skateT > 0 ? 1.25 : 1); // Sprint après un dash, Chaussures à roulettes
    player.x += mx * sp * dt;
    player.y += my * sp * dt;
  }
  player.sprintT -= dt;
  collideCircle(player, player.r); // caisses, murs et ravins bloquent le passage
  player.gadgetCd -= dt;
  updateGadgetEffects(dt);
  player.iframes -= dt;
  if (S.regen > 0) heal(S.regen * dt);
  if (S.secondWind && player.hp < S.maxHp * 0.4) heal(1.5 * S.secondWind * dt);
  if (S.shield && !player.shieldReady) {
    player.shieldT -= dt;
    if (player.shieldT <= 0) player.shieldReady = true;
  }

  // Visée
  let target = null;
  G.aimTarget = null;
  if (autoAim) {
    target = nearestEnemy(player.x, player.y, 750);
    G.aimTarget = target; // le réticule se verrouille dessus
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

  // Chargeur automatique : une balle revient seule de temps en temps
  if (S.autoLoader && player.reloadT <= 0 && player.ammo < magSize()) {
    player.loaderT += dt;
    if (player.loaderT >= 3 / S.autoLoader) { player.loaderT = 0; player.ammo++; }
  } else player.loaderT = 0;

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
        * (player.frenzyT > 0 ? 1.4 : 1)
        * (G.rageT > 0 ? 2 : 1); // gadget Rage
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
  playSfx('reload');
  player.reloadDur = reloadTime();
  player.reloadT = player.reloadDur;
}

function finishReload() {
  const mag = magSize();
  player.reloadT = 0;
  player.ammo = mag;
  player.idleT = 0;
  if (S.freshMag) player.frenzyT = 2 + S.freshMag;
  if (S.quickDraw) player.quickShots = 3;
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
      dealDamage(t, (8 + mag * 1.5) * S.dmg, { isChain: true, electric: true, proc: S.overload, color: '#b3e5fc' });
    }
  }
}

function fire(isLast) {
  playSfx('shoot');
  G.reticleKick = 1; // le réticule s'écarte à chaque tir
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
  let dmgMul = lastBoost ? 1 + (magSize() > 1 ? 0.75 : 0.25) * S.lastShot : 1; // +25 % seulement avec une arme à 1 munition
  if (player.quickShots > 0) { player.quickShots--; dmgMul *= 1 + 0.25 * S.quickDraw; } // Dégainage
  if (G.rageT > 0) dmgMul *= 2; // gadget Rage
  const sizeMul = lastBoost ? 1.6 : 1;

  const gx = player.x + Math.cos(a) * 20, gy = player.y + Math.sin(a) * 20;
  if (weapon.arc) {
    fireArc(dirs, gx, gy, weapon.damage * S.dmg * S.bulletDmg * dmgMul, expl, lastBoost && S.coupDeGrace);
    burst(gx, gy, weapon.color, lastBoost ? 8 : 3, 90, 2, 0.15);
    return;
  }
  for (const d of dirs) {
    for (let p = 0; p < weapon.pellets; p++) {
      const spread = weapon.spread * S.spreadMult;
      const ang = d + rand(-spread / 2, spread / 2);
      const sp = weapon.speed * BULLET_SPEED_MULT * S.projSpeed * (weapon.pellets > 1 ? rand(0.85, 1.1) : 1);
      spawnBullet({
        x: gx, y: gy, ang, speed: sp,
        dmg: weapon.damage * S.dmg * S.bulletDmg * dmgMul,
        r: weapon.size * S.size * sizeMul,
        bigBoom: lastBoost && S.coupDeGrace,
        pierce: weapon.pierce + S.pierce,
        bounce: S.bounce + (weapon.bounce || 0),
        slow: weapon.slow || 0, homing: weapon.homing || 0, arc: !!weapon.bounce,
        life: (weapon.range * S.range) / sp * (weapon.boomerang ? 2 : 1), // boomerang : aller + retour
        boomerang: !!weapon.boomerang,
        knock: weapon.knock, critBonus: weapon.crit,
        expl, explodeOnEnd: !!weapon.explosion,
        proc: true, color: lastBoost ? '#ff6e40' : weapon.color,
        own: true, // balle de l'arme du joueur : fait passer le réticule au rouge en touchant
      });
    }
  }
  burst(gx, gy, weapon.color, lastBoost ? 8 : 2, 80, 2, 0.15);
}

/* Arc Tesla : pas de projectile. Pour chaque direction de tir, l'arc frappe tout de suite
 * l'ennemi le plus proche dans un cône devant l'arme, puis saute vers les ennemis voisins
 * (Ricochet et Perforation ajoutent des sauts, chaque saut fait 15 % de dégâts en moins). */
const ARC_CONE = 0.6; // demi-angle du cône de visée (radians)
function fireArc(dirs, gx, gy, dmg, expl, bigBoom, ally = false) {
  const range = weapon.range * S.range;
  const jumps = weapon.jumps + S.bounce + S.pierce;
  const firstHits = new Set(); // deux directions ne visent pas le même premier ennemi
  for (const d of dirs) {
    let target = null, best = Infinity;
    for (const e of G.enemies) {
      if (e.dead || firstHits.has(e)) continue;
      const dx = e.x - gx, dy = e.y - gy, dd = Math.hypot(dx, dy);
      if (dd - e.r > range) continue;
      let da = Math.abs(Math.atan2(dy, dx) - d) % TAU;
      if (da > Math.PI) da = TAU - da;
      if (da > ARC_CONE) continue;
      const score = dd * (1 + da * 1.5);
      if (score < best) { best = score; target = e; }
    }
    if (!target) { // rien à portée : petit arc dans le vide
      G.bolts.push({ x1: gx, y1: gy, x2: gx + Math.cos(d) * range * 0.4, y2: gy + Math.sin(d) * range * 0.4,
        t: 0.1, dur: 0.1, color: weapon.color, w: 2.5 });
      continue;
    }
    firstHits.add(target);
    const hit = new Set();
    let x = gx, y = gy, cur = target, k = dmg;
    for (let j = 0; j <= jumps && cur; j++) {
      hit.add(cur);
      G.bolts.push({ x1: x, y1: y, x2: cur.x, y2: cur.y, t: 0.14, dur: 0.14, color: weapon.color, w: j ? 3 : 4 });
      if (j === 0) { playSfx('hit'); if (!ally) G.reticleHit = 1; } // l'arc de Tatoune touche : réticule rouge un instant
      const cx = cur.x, cy = cur.y;
      dealDamage(cur, k, { proc: true, electric: true, knock: weapon.knock, kx: cx - x, ky: cy - y, critBonus: weapon.crit, color: weapon.color });
      if (expl) explode(cx, cy, expl.r, k * expl.mult, { burn: S.combustion && S.burn > 0 });
      if (bigBoom && j === 0) explode(cx, cy, 120, k * 1.2, { burn: true, knock: 350, color: '#ff6e40' });
      burst(cx, cy, weapon.color, 3, 120, 2, 0.2);
      x = cx; y = cy;
      k *= 0.85;
      cur = nearestEnemy(x, y, weapon.chainRange, hit);
    }
  }
}

function spawnBullet(o) {
  if (G.bullets.length > 2000) return;
  G.bullets.push({
    x: o.x, y: o.y, vx: Math.cos(o.ang) * o.speed, vy: Math.sin(o.ang) * o.speed,
    r: o.r, dmg: o.dmg, pierce: o.pierce || 0, bounce: o.bounce || 0, life: o.life,
    knock: o.knock || 0, critBonus: o.critBonus || 0,
    expl: o.expl || null, explodeOnEnd: !!o.explodeOnEnd,
    proc: !!o.proc, color: o.color || '#fff', bigBoom: !!o.bigBoom,
    slow: o.slow || 0, homing: o.homing || 0, arc: !!o.arc,
    boomerang: !!o.boomerang, back: false, half: o.life / 2,
    hit: o.hit || new Set(), dead: false, own: !!o.own,
  });
}

/* =====================================================================
 *  Ennemis
 * ===================================================================== */
function hpScale() {
  const w = G.wave - 1;
  return 1 + w * 0.04; // progression très douce des PV (+4 % par vague)
}

function spawnEnemy(key, x, y) {
  const T = ENEMY_TYPES[key];
  let hp = T.hp * hpScale();
  // Les boss gagnent +15% de PV à chaque apparition (en plus de la progression normale)
  if (T.boss && !T.final) hp *= 1 + (G.wave / 5 - 1) * 0.15;
  const e = {
    id: nextId++, type: T, key, x, y, r: T.r * CHAR_SCALE,
    hp, maxHp: hp,
    speed: T.speed * ENEMY_SPEED_MULT * rand(0.9, 1.1) * (1 + Math.min(0.3, (G.wave - 1) * 0.015)),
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
    ui.bossName.textContent = T.name;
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
    playSfx('boss');
    showBanner(`Vague ${G.wave} — ${ENEMY_TYPES.valentin.name} entre en scène !`);
    catEvent('final');
  } else if (G.wave % 5 === 0) {
    const key = bossForWave(G.wave);
    spawnAtEdge(key);
    playSfx('boss');
    showBanner(`Vague ${G.wave} — ${ENEMY_TYPES[key].name} arrive !`);
    catEvent('boss');
  } else {
    showBanner('Vague ' + G.wave);
    catEvent('wave');
  }
  // Horde : un cercle d'ennemis qui se referme
  if (G.wave >= 3) {
    const key = pick(['minival', 'runner']);
    const n = Math.min(HORDE_MAX, 4 + G.wave);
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
    updateOutro(dt); // aimant sur l'XP, fondu au noir puis repère de Valentin (lair.js)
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
    G.spawnTimer += Math.max(SPAWN_MIN_INTERVAL, 1.1 * Math.pow(0.92, G.wave - 1)) * (G.finalStarted ? 2 : 1);
    if (G.enemies.length < MAX_ENEMIES) {
      const count = Math.min(SPAWN_MAX_PER_TICK, 1 + Math.floor((G.wave - 1) / 4));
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
    const keys = ['minival', 'minival', 'runner', 'runner', 'shooter'];
    if (e.overload) keys.push('minival', 'runner');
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

    if (G.freezeT > 0) continue; // Activateur temporel : figé (ni mouvement, ni attaque, ni contact)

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
    if (G.fleeT > 0) { vx = -nx * sp; vy = -ny * sp; } // Chaussette puante : tout le monde fuit

    e.x += (vx + e.kx) * dt;
    e.y += (vy + e.ky) * dt;
    const wallHit = collideCircle(e, e.r);
    if (wallHit) {
      // Contourne l'obstacle en glissant le long de son bord
      e.x += -wallHit.y * e.strafe * sp * 0.7 * dt;
      e.y += wallHit.x * e.strafe * sp * 0.7 * dt;
    }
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
  if (S.momentum && player.moving) amount *= 1.2;
  if (S.steady && !player.moving) amount *= 1 + 0.15 * S.steady;
  if (S.berserk) amount *= 1 + 0.3 * S.berserk * Math.max(0, 1 - player.hp / S.maxHp);
  if (S.firstBlood && e.hp >= e.maxHp) amount *= 1 + 0.3 * S.firstBlood;
  if (S.bossSlayer && e.type.boss) amount *= 1 + 0.2 * S.bossSlayer;
  if (S.shatter && e.slowT > 0) amount *= 1 + 0.15 * S.shatter;
  if (S.pyre && e.burnT > 0) amount *= 1 + 0.15 * S.pyre;
  if (S.highVoltage && o.electric) amount *= 1 + 0.3 * S.highVoltage;

  e.hp -= amount;
  e.flash = 0.07;
  if (crit) addText(e.x, e.y - e.r, Math.round(amount), '#ffeb3b', 26);
  else addText(e.x, e.y - e.r, Math.round(amount), o.color || '#ffffff', 19);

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
    dealDamage(n, dmg, { isChain: true, electric: true, proc: S.overload, color: '#b3e5fc' });
  }
}

function explode(x, y, r, dmg, o) {
  o = o || {};
  if (S.shapedCharge) { r *= 1 + 0.2 * S.shapedCharge; dmg *= 1 + 0.15 * S.shapedCharge; } // Charge creuse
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
  if (T.key) (G.typeKills ||= {})[T.key] = (G.typeKills[T.key] || 0) + 1; // succès : vaincus par type
  dropXp(e.x, e.y, e.xp);
  if (G.kills % 150 === 0) catEvent('kills');
  burst(e.x, e.y, T.accent || T.color, T.boss ? 40 : 8, T.boss ? 400 : 170, 3, 0.5);

  if (Math.random() < (T.boss ? 1 : 0.012)) pushPickup({ x: e.x + rand(-20, 20), y: e.y, kind: 'heart', t: 0 });
  if (Math.random() < (T.boss ? 1 : 0.004)) pushPickup({ x: e.x + rand(-20, 20), y: e.y, kind: 'magnet', t: 0 });

  if (S.scavenger && player.reloadT <= 0 && Math.random() < 0.35) {
    player.ammo = Math.min(magSize(), player.ammo + 1);
  }
  if (S.trophy && Math.random() < 0.08 * S.trophy) heal(3);
  if (S.gadgetRecharge) player.gadgetCd -= 0.15 * S.gadgetRecharge; // Batterie de combat
  if (S.combustion && e.burnT > 0) explode(e.x, e.y, 75, 8 + e.burnDps * 1.5, { burn: true, color: '#ff7043' });
  if (S.shards) {
    for (let k = 0; k < 3; k++) {
      spawnBullet({
        x: e.x, y: e.y, ang: rand(0, TAU), speed: 520, dmg: SHARD_DAMAGE * S.dmg,
        r: 3.5, pierce: 1, life: 0.45, color: '#fff59d', hit: new Set([e]),
      });
    }
  }
  if (T.boss && !T.final) pushPickup({ x: e.x, y: e.y + 30, kind: 'box', t: 0 });
  if (T.final) {
    G.boxes++;
    addText(e.x, e.y - e.r - 20, '+1 coffre', '#ff5fd2', 20);
  }
  if (e === G.boss) {
    G.boss = null;
    G.bossKills++;
    showBanner(T.defeat || `${T.name} est vaincu !`);
    catEvent('bossdown');
  }
  if (T.final && !G.won) {
    // Victoire ! Les clones s'éteignent et leurs projectiles disparaissent
    G.won = true;
    G.victoryT = 3; // célébration + aimant, puis le repère (lair.js)
    G.shake = 20;
    for (const o of G.enemies) {
      if (o.dead || o === e) continue;
      o.dead = true;
      burst(o.x, o.y, o.type.accent || o.type.color, 6, 160, 3, 0.5);
    }
    G.ebullets.length = 0;
    for (let k = 0; k < 4; k++) burst(e.x, e.y, pick(['#ff2e88', '#22e4ff', '#ffe23f']), 30, 500, 4, 0.9);
    showBanner('Victoire ! Valentin est vaincu !');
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
    if (b.homing) steerHoming(b, dt);
    if (b.boomerang) {
      if (!b.back && b.life <= b.half) boomerangTurn(b);
      if (b.back) { // retour : fonce droit sur le joueur, disparaît en le rejoignant
        const dx = player.x - b.x, dy = player.y - b.y, l = Math.hypot(dx, dy) || 1;
        if (l < 26) { b.dead = true; continue; }
        const sp = Math.hypot(b.vx, b.vy);
        b.vx = (dx / l) * sp; b.vy = (dy / l) * sp;
      }
    }
    // Sous-pas pour éviter que les balles rapides traversent les ennemis
    const stepLen = Math.hypot(b.vx, b.vy) * dt;
    const steps = Math.max(1, Math.ceil(stepLen / 12));
    const sdt = dt / steps;
    for (let s = 0; s < steps && !b.dead; s++) {
      b.x += b.vx * sdt;
      b.y += b.vy * sdt;
      const ob = b.back ? null : blocksBullet(b.x, b.y); // au retour, le disque passe au-dessus des obstacles
      if (ob) {
        if (ob.kind === 'crate' && hitCrate(ob, b.x, b.y)) {
          // Caisse cassée : éclats de bois
          const cx = ob.x + ob.w / 2, cy = ob.y + ob.h / 2;
          burst(cx, cy, '#8d6e63', 18, 300, 6, 0.7);
          burst(cx, cy, '#5d4037', 12, 220, 4, 0.6);
          burst(cx, cy, '#d7ccc8', 6, 160, 3, 0.4);
          G.shake = Math.min(14, G.shake + 4);
          playSfx('hit');
        } else {
          burst(b.x, b.y, ob.kind === 'crate' ? '#a1887f' : '#bcaaa4', ob.kind === 'crate' ? 4 : 2, 110, 2.5, 0.25);
        }
        if (b.boomerang) boomerangTurn(b); // le disque rebondit sur l'obstacle et revient
        else b.life = 0; // fin de course (les grenades explosent contre l'obstacle)
        break;
      }
      const near = grid.query(b.x, b.y, b.r);
      for (let j = 0; j < near.length; j++) {
        const e = near[j];
        if (e.dead || b.hit.has(e)) continue;
        if (dist2(b.x, b.y, e.x, e.y) < (b.r + BULLET_HITBOX + e.r) * (b.r + BULLET_HITBOX + e.r)) {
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

/* Disque Boomerang : demi-tour, il peut à nouveau toucher les ennemis déjà touchés à l'aller */
function boomerangTurn(b) {
  b.back = true;
  b.hit.clear();
  b.life = 4; // sécurité : il finit toujours par disparaître
}

/* Missile à tête chercheuse : tourne peu à peu vers l'ennemi le plus proche */
function steerHoming(b, dt) {
  const t = nearestEnemy(b.x, b.y, 300, b.hit);
  if (!t) return;
  const cur = Math.atan2(b.vy, b.vx), want = Math.atan2(t.y - b.y, t.x - b.x);
  let d = want - cur;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  const a = cur + clamp(d, -b.homing * dt, b.homing * dt), sp = Math.hypot(b.vx, b.vy);
  b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
}

function onBulletHit(b, e) {
  playSfx('hit');
  if (b.own) G.reticleHit = 1; // réticule rouge un instant (balles de l'arme seulement, pas des drones)
  b.hit.add(e);
  dealDamage(e, b.dmg, { proc: b.proc, knock: b.knock, kx: b.vx, ky: b.vy, critBonus: b.critBonus });
  if (b.expl) explode(b.x, b.y, b.expl.r, b.dmg * b.expl.mult, { burn: S.combustion && S.burn > 0 });
  if (b.bigBoom) {
    b.bigBoom = false; // une seule grosse explosion par balle
    explode(b.x, b.y, 120, b.dmg * 1.2, { burn: true, knock: 350, color: '#ff6e40' });
  }
  burst(b.x, b.y, b.color, 2, 120, 2, 0.2);
  if (b.slow && !e.dead) { // arme qui ralentit (propriété « slow »)
    e.slowT = Math.max(e.slowT, 2);
    e.slowF = Math.max(e.slowF || 0, b.slow);
  }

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
    if (G.freezeT <= 0) { // Activateur temporel : les projectiles restent figés (mais blessent toujours si on fonce dedans)
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
    }
    if (b.life <= 0 || blocksBullet(b.x, b.y)) { b.dead = true; continue; }
    if (dist2(b.x, b.y, player.x, player.y) < (b.r + player.r) ** 2) {
      if (damagePlayer(b.dmg)) b.dead = true;
    }
  }
  compact(G.ebullets);
}

/* Drone de combat : petit quadricoptère avec 4 hélices, LED et canon tourné vers sa cible */
function drawDrone(d, i) {
  const bob = Math.sin(G.time * 6 + i * 2) * 2.5;
  const x = d.x, y = d.y + bob;
  // Ombre au sol
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(d.x, d.y + 16, 11, 4, 0, 0, TAU); ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  // Bras en X
  ctx.strokeStyle = '#263238'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -10); ctx.lineTo(10, 10);
  ctx.moveTo(10, -10); ctx.lineTo(-10, 10);
  ctx.stroke();
  // Hélices (disques flous qui tournent)
  for (const [px, py] of [[-10, -10], [10, -10], [-10, 10], [10, 10]]) {
    ctx.fillStyle = 'rgba(178,235,242,0.28)';
    ctx.beginPath(); ctx.arc(px, py, 7, 0, TAU); ctx.fill();
    const r = G.time * 40 + px + py;
    ctx.strokeStyle = 'rgba(236,239,241,0.9)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px + Math.cos(r) * 7, py + Math.sin(r) * 7);
    ctx.lineTo(px - Math.cos(r) * 7, py - Math.sin(r) * 7);
    ctx.stroke();
    ctx.fillStyle = '#37474f'; ctx.beginPath(); ctx.arc(px, py, 2, 0, TAU); ctx.fill();
  }
  // Canon orienté vers la cible + éclair de tir
  ctx.save();
  ctx.rotate(d.aim ?? -Math.PI / 2);
  ctx.fillStyle = '#37474f'; ctx.fillRect(2, -2.2, 11, 4.4);
  ctx.fillStyle = '#263238'; ctx.fillRect(11, -2.8, 3, 5.6);
  if (d.flash > 0) {
    ctx.fillStyle = '#fff59d';
    ctx.beginPath(); ctx.moveTo(14, -4); ctx.lineTo(21, 0); ctx.lineTo(14, 4); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Corps
  ctx.fillStyle = '#00838f'; ctx.strokeStyle = '#002f33'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -8); ctx.lineTo(7, -3); ctx.lineTo(7, 4); ctx.lineTo(0, 8); ctx.lineTo(-7, 4); ctx.lineTo(-7, -3); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4dd0e1'; ctx.fillRect(-4, -5, 8, 3); // reflet
  // LED clignotante
  const on = Math.sin(G.time * 8 + i) > 0;
  ctx.fillStyle = on ? '#ff1744' : '#5d0f1a';
  ctx.beginPath(); ctx.arc(0, 1.5, 2.3, 0, TAU); ctx.fill();
  if (on) { ctx.fillStyle = 'rgba(255,23,68,0.3)'; ctx.beginPath(); ctx.arc(0, 1.5, 5, 0, TAU); ctx.fill(); }
  ctx.restore();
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
        const dmg = ORBIT_DAMAGE * S.dmg * S.auxDmg;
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
      dealDamage(e, (3 + 3 * S.aura) * S.dmg * S.auxDmg, { canCrit: false, procLite: true, color: '#fff9c4' });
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
    if (d.flash > 0) d.flash -= dt;
    if (d.t <= 0) {
      const tg = nearestEnemy(d.x, d.y, 550);
      if (!tg) { d.t = 0.2; continue; }
      d.t = S.swarm ? 0.3 : 0.6;
      const base = Math.atan2(tg.y - d.y, tg.x - d.x);
      d.aim = base; d.flash = 0.08;
      const shots = S.swarm ? 1 + S.extraProj : 1;
      for (let k = 0; k < shots; k++) {
        spawnBullet({
          x: d.x, y: d.y, ang: base + (k - (shots - 1) / 2) * 0.13, speed: 900,
          dmg: DRONE_DAMAGE * S.dmg * S.auxDmg, r: 4,
          pierce: S.swarm ? S.pierce : 0, life: 0.9, knock: 30, proc: true, color: '#80deea',
        });
      }
    }
  }
}

/* Pulsation : onde régulière autour du joueur · Orage : la foudre frappe un ennemi proche */
function updatePulseStorm(dt) {
  if (S.pulse) {
    G.pulseT -= dt;
    if (G.pulseT <= 0) {
      G.pulseT = 5;
      explode(player.x, player.y, 130 + 15 * S.pulse, (12 + 10 * S.pulse) * S.dmg * S.auxDmg, { knock: 300, color: '#ea80fc' });
    }
  }
  if (S.storm) {
    G.stormT -= dt;
    if (G.stormT <= 0) {
      G.stormT = 3 - 0.4 * S.storm;
      const near = grid.query(player.x, player.y, 600).filter(e => !e.dead && onScreen(e.x, e.y, 0));
      if (near.length) {
        const t = pick(near);
        G.bolts.push({ x1: t.x + rand(-60, 60), y1: t.y - 420, x2: t.x, y2: t.y, t: 0.22, dur: 0.22, color: '#82b1ff', w: 4 });
        burst(t.x, t.y, '#82b1ff', 10, 200, 3, 0.35);
        dealDamage(t, (20 + 12 * S.storm) * S.dmg * S.auxDmg, { electric: true, knock: 120, kx: 0, ky: 1, color: '#82b1ff' });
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
    if (!G.won) G.pendingLevels++; // après la victoire : plus d'atouts
  }
}

function updateOrbs(dt) {
  const mag2 = S.magnet * S.magnet;
  const pickR2 = (player.r + 8) ** 2;
  for (let i = 0; i < G.orbs.length; i++) {
    const o = G.orbs[i];
    const d2 = dist2(o.x, o.y, player.x, player.y);
    if (!o.attract && d2 < mag2) { o.attract = true; o.sp = Math.max(o.sp, XP_PULL_START); }
    if (o.attract) {
      o.sp += XP_PULL_ACCEL * dt;
      const d = Math.sqrt(d2) || 1;
      const step = Math.min(o.sp * dt, d); // ne dépasse jamais le joueur
      o.x += ((player.x - o.x) / d) * step;
      o.y += ((player.y - o.y) / d) * step;
    } else {
      o.x += o.vx * dt; o.y += o.vy * dt;
      o.vx *= 0.9; o.vy *= 0.9;
    }
    if (d2 < pickR2) {
      o.dead = true;
      playSfx('xp');
      gainXp(o.v);
      if (S.harvest) heal(0.5);
    }
  }
  compact(G.orbs);
}

/* Ajoute un bonus au sol, en le sortant d'un éventuel obstacle */
function pushPickup(p) {
  collideCircle(p, 24);
  G.pickups.push(p);
}

function updatePickups(dt) {
  for (const p of G.pickups) {
    p.t += dt;
    if (dist2(p.x, p.y, player.x, player.y) < (player.r + PICKUP_RANGE) ** 2) {
      p.dead = true;
      collectFx(p.kind);
      if (p.kind === 'heart') {
        heal(HEART_HEAL);
        addText(player.x, player.y - 24, '+' + HEART_HEAL, '#69f0ae', 18);
        catEvent('heal');
      } else if (p.kind === 'box') {
        G.boxes++;
        playSfx('xp');
        addText(player.x, player.y - 30, '+1 coffre', '#ff5fd2', 20);
        showBanner('Coffre récupéré !');
        catEvent('box');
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

/* Effet de ramassage d'un bonus : onde de choc, étincelles et icône
 * qui grossit en s'élevant au-dessus du joueur avant de disparaître */
const COLLECT_LOOK = {
  heart: { icon: 'heart', color: '#ff4f7b', fill: 'rgba(255,79,123,.4)', size: 32 },
  box: { icon: 'gift', chest: true, color: '#ff5fd2', size: 38 },
  magnet: { icon: 'magnet', color: '#22e4ff', size: 32 },
};
function collectFx(kind) {
  const look = COLLECT_LOOK[kind] || COLLECT_LOOK.magnet;
  G.collects.push({ look, t: 0, dur: 0.6 });
  G.rings.push({ x: player.x, y: player.y, maxR: 70, t: 0, dur: 0.35, color: look.color });
  G.rings.push({ x: player.x, y: player.y, maxR: 40, t: 0, dur: 0.25, color: '#ffffff' });
  burst(player.x, player.y, look.color, 22, 260, 4, 0.55);
  burst(player.x, player.y, '#ffffff', 8, 180, 3, 0.35);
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
  for (const c of G.collects) { c.t += dt; if (c.t >= c.dur) c.dead = true; }
  compact(G.collects);
  G.hurtT = Math.max(0, (G.hurtT || 0) - dt / HURT_VIGNETTE_DUR);
  G.reticleKick = Math.max(0, (G.reticleKick || 0) - dt * 7);
  G.reticleHit = Math.max(0, (G.reticleHit || 0) - dt * 6); // rouge pendant ~0,17 s après une touche
  // Traînée blanche de la barre de PV : attend, puis rejoint les PV actuels
  const hp = Math.max(0, player.hp);
  if (G.hpTrail == null || G.hpTrail < hp) G.hpTrail = hp; // soin : pas de traînée
  else if (G.hpTrailHold > 0) G.hpTrailHold -= dt;
  else G.hpTrail = Math.max(hp, G.hpTrail - Math.max(S.maxHp * 0.6, (G.hpTrail - hp) * 6) * dt);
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
  if (G.lair) { updateLair(dt); return; } // repère de Valentin (fin de partie)
  catsUpdate(dt);
  updateWaves(dt);
  updatePlayer(dt);
  if (state !== 'playing') return;
  updateAlly(dt);

  grid.clear();
  for (const e of G.enemies) if (!e.dead) grid.insert(e);

  updateEnemies(dt);
  updateBullets(dt);
  updateEnemyBullets(dt);
  updateOrbitals(dt);
  updateAura(dt);
  updateDrones(dt);
  updatePulseStorm(dt);
  updateOrbs(dt);
  updatePickups(dt);
  updateFx(dt);
  compact(G.enemies);
  if (G.boss && G.boss.dead) G.boss = null;

  G.cam.x = player.x;
  G.cam.y = player.y;
  updateWorld(player.x, player.y);

  if (state === 'playing' && G.pendingLevels > 0 && !G.won) openLevelUp();
}

function updateHud() {
  ui.xpFill.style.width = (100 * player.xp / player.xpNext).toFixed(1) + '%';
  ui.lvlText.textContent = 'Niv. ' + player.level;
  ui.hpFill.style.width = (100 * Math.max(0, player.hp) / S.maxHp).toFixed(1) + '%';
  ui.hpTrail.style.width = (100 * Math.max(0, G.hpTrail ?? player.hp) / S.maxHp).toFixed(1) + '%';
  ui.hpText.textContent = `${Math.ceil(Math.max(0, player.hp))} / ${S.maxHp}`;
  const active = gadgetActiveRatio();
  // Contour du losange = progression de la recharge (ou temps d'effet restant)
  const gp = 100 * (active || 1 - Math.max(0, player.gadgetCd) / player.gadgetMax);
  ui.gadgetRing.setAttribute('stroke-dasharray', `${gp.toFixed(1)} 100`);
  ui.gadgetGem.classList.toggle('active', active > 0);
  ui.gadgetGem.classList.toggle('ready', player.gadgetCd <= 0);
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
  ui.kills.textContent = G.kills;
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

// Barre de PV au-dessus des ennemis et des boss : toujours rouge, quel que soit le niveau de vie
function hpColor() {
  return '#ef5350';
}

/* ---------- Apparence des personnages (corps + tête) ---------- */
// head : portrait PNG (fond transparent) du dossier assets. skin/hair servent
// de secours tant que l'image n'est pas chargée.
const LOOKS = {
  player:   { skin: '#ffe0bd', hair: '#4e342e', head: 'assets/Tatoune.PNG', back: 'assets/TatouneDos.png' }, // back : dos de la tête (visée vers le haut)
  walker:   { skin: '#ffd7b5', hair: '#6d4c41', head: 'assets/loanne.PNG' },   // Loanne (équipière)
  minival:  { skin: '#e8d5c4', hair: '#1a1a1a', head: 'assets/Valentin.PNG', hands: '#1b1b1b' }, // Mini Valentin
  runner:   { skin: '#ffe0bd', hair: '#e65100', head: 'assets/Capucine.PNG' }, // Capucine
  shooter:  { skin: '#f1c27d', hair: '#212121', head: 'assets/Adelaide.PNG' }, // Adélaïde
  therese:  { skin: '#f5cba7', hair: '#e0e0e0', head: 'assets/Therese.PNG' },  // Thérèse
  jeje:     { skin: '#e0ac69', hair: '#37474f', head: 'assets/Jeje.PNG' },     // Jéjé
  valentin: { skin: '#e8d5c4', hair: '#1a1a1a', head: 'assets/Valentin.PNG', hands: '#1b1b1b' }, // Valentin le Techno-Sorcier (gants de cuir noirs)
};

/* Chargement des têtes : l'image normale + une silhouette blanche pour le flash de dégâts */
const HEAD_SIZE = 1.75; // hauteur de la tête, en multiple du rayon du personnage
const BODY_W = 0.46;    // demi-largeur du corps, en multiple du rayon (identique pour tous)
function loadHead(src, done) {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, c.width, c.height);
    done(img, c);
  };
  img.src = src;
}
for (const L of Object.values(LOOKS)) {
  loadHead(L.head, (img, flash) => { L.headImg = img; L.headFlash = flash; });
  if (L.back) loadHead(L.back, (img, flash) => { L.backImg = img; L.backFlash = flash; });
}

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
/* Rythme de marche : plus un personnage va vite, plus ses pieds s'agitent vite.
 * La phase est cumulée sur l'entité (pas de saut quand sa vitesse change : glace, charge, dash…).
 * speed : vitesse imposée (aperçus) ; sinon mesurée d'après le déplacement réel depuis l'image précédente. */
const WALK_FREQ = 12;           // pulsation des pas (rad/s) à la vitesse de référence
const WALK_REF = PLAYER_SPEED;  // vitesse de référence : Tatoune sans bonus
const walkRate = sp => WALK_FREQ * clamp(Math.sqrt(sp / WALK_REF), 0.35, 2.2);
function walkPhase(ent, speed) {
  const dt = ent._wt === undefined ? 0 : clamp(ANIM_T - ent._wt, 0, 0.1);
  let sp = speed;
  if (sp === undefined) sp = dt > 0 ? Math.hypot(ent.x - ent._wx, ent.y - ent._wy) / dt : (ent._ws || 0);
  ent._wt = ANIM_T; ent._wx = ent.x; ent._wy = ent.y;
  ent._ws = (ent._ws || 0) + (sp - (ent._ws || 0)) * Math.min(1, dt * 10); // lissé : un recul ne fait pas s'emballer les pieds
  ent._wp = (ent._wp || 0) + dt * walkRate(ent._ws);
  return ent._wp;
}

/* Mains façon Rayman : deux ronds flottants sans bras.
 * Beige pour tout le monde, gants de cuir noirs pour Valentin (LOOKS.valentin.hands). */
const HAND_SKIN = '#f3d2ad';
const ENEMY_OUTLINE = '#05060d'; // contour de tous les ennemis : noir opaque et net
const ENEMY_LINE_W = 1.6;        // épaisseur de ce contour en jeu, identique pour tous (boss compris)
const ENEMY_LINE_PREVIEW = 1.6;  // épaisseur à l'écran dans les aperçus (encyclopédie), quelle que soit la taille de l'ennemi
const HOP_HEIGHT = 0.28;        // hauteur du sautillement de Tatoune en marche, en multiple de son rayon
const HAND_R = 0.15;            // rayon d'une main, en multiple du rayon du personnage
function drawHand(x, y, r, color, flash, outline, lineW) {
  circle(x, y, r * HAND_R);
  ctx.fillStyle = flash ? '#ffffff' : color;
  ctx.fill();
  ctx.lineWidth = lineW || 2;
  ctx.strokeStyle = outline || 'rgba(0,0,0,0.45)';
  ctx.stroke();
  if (!flash) { // petit reflet : volume (et brillance du cuir pour les gants)
    circle(x - r * HAND_R * 0.35, y - r * HAND_R * 0.35, r * HAND_R * 0.32);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fill();
  }
}

function drawCharacter(x, y, r, o) {
  const L = o.look;
  const white = o.flash ? '#ffffff' : null;
  const bw = r * BODY_W;                       // demi-largeur du corps
  const bodyTop = y - r * 0.15, bodyBot = y + r * 0.72;
  const hr = r * 0.55, hy = y - r * 0.48;       // tête
  const walk = o.walk ?? ANIM_T * WALK_FREQ + (o.phase || 0); // phase de marche (voir walkPhase)
  const step = o.moving ? Math.sin(walk) * r * 0.14 : 0;

  // Ombre (o.groundY : le personnage sautille, l'ombre reste au sol et rétrécit pendant le saut)
  if (!o.bodyOnly) {
    const lift = o.groundY != null ? Math.min(1, (o.groundY - y) / (r * HOP_HEIGHT)) : 0;
    const sy = o.groundY ?? y;
    ctx.fillStyle = `rgba(0,0,0,${0.25 - 0.08 * lift})`;
    ellipse(x, sy + r * 0.92, r * 0.72 * (1 - 0.25 * lift), r * 0.2 * (1 - 0.25 * lift));
    ctx.fill();
  }

  // Pieds ronds (alternent quand le personnage marche)
  // Avec un contour clair (Tatoune), les pieds sont cernés pour rester visibles sur le sol sombre
  ctx.fillStyle = white || o.feet || '#263238';
  ctx.lineWidth = o.lineW || 2;
  ctx.strokeStyle = o.outline || 'rgba(0,0,0,0)';
  for (const [fx, fy] of [[x - bw * 0.64, bodyBot + step], [x + bw * 0.64, bodyBot - step]]) {
    circle(fx, fy, r * 0.2); ctx.fill();
    if (o.outline) ctx.stroke();
  }

  // Corps
  ctx.lineWidth = o.lineW || 2;
  ctx.strokeStyle = o.outline || 'rgba(0,0,0,0.45)';
  roundRectPath(x - bw, bodyTop, bw * 2, bodyBot - bodyTop, r * 0.38);
  if (o.outfit && !white) {
    // Tenue : fond + motifs découpés à la forme du corps, puis on retrace le contour
    paintOutfit(o.outfit, { x, t: bodyTop, b: bodyBot, h: bodyBot - bodyTop, w: bw, r });
    roundRectPath(x - bw, bodyTop, bw * 2, bodyBot - bodyTop, r * 0.38);
  } else {
    ctx.fillStyle = white || o.body;
    ctx.fill();
  }
  // Ombre de la tête sur le corps (o.headShadow : Tatoune, ennemis et boss) : ovale sombre fixé au corps
  // (il ne suit pas le balancement de la tête), découpé à la forme du corps
  if (o.headShadow && !white) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    // Collée sous le menton : le bas de la tête (image) tombe vers y + 0,24 r ;
    // l'ombre part de derrière le menton et dépasse d'une petite bande dessous
    ellipse(x, y + r * 0.16, bw * 0.85, r * 0.24);
    ctx.fill();
    ctx.restore();
    roundRectPath(x - bw, bodyTop, bw * 2, bodyBot - bodyTop, r * 0.38); // le contour se retrace par-dessus
  }
  ctx.stroke();
  if (o.bodyOnly) return null;

  // Mains flottantes de chaque côté du corps, balancées à l'opposé des pieds.
  // Dessinées après la tête, qui descend assez bas pour les cacher.
  // o.gripSide (-1 / 1) : cette main tient l'arme et est dessinée par drawPlayer, on ne dessine que l'autre
  const drawHands = () => {
    const handColor = L.hands || HAND_SKIN;
    for (const side of [-1, 1]) {
      if (side === o.gripSide) continue;
      const swing = (side < 0 ? -step : step) * 0.6;
      drawHand(x + side * (bw + r * 0.2), y + r * 0.22 + swing, r, handColor, o.flash, o.outline, o.lineW);
    }
  };

  // Tête en image (portrait PNG), légèrement penchée au rythme de la marche
  if (L.headImg) {
    const ih = r * HEAD_SIZE;
    const iw = ih * L.headImg.naturalWidth / L.headImg.naturalHeight;
    const iy = y - r * 0.55;
    const tilt = o.moving ? Math.sin(walk) * 0.07 : 0;
    ctx.save();
    ctx.translate(x, iy);
    if (tilt) ctx.rotate(tilt);
    // o.back : on voit le dos de la tête (le personnage regarde vers le haut)
    const useBack = o.back && L.backImg;
    const himg = useBack ? (o.flash ? L.backFlash : L.backImg) : (o.flash ? L.headFlash : L.headImg);
    ctx.drawImage(himg, -iw / 2, -ih / 2, iw, ih);
    if (o.glasses && !useBack) drawGlasses(o.glasses, ih / 2, o.flash); // lunettes : sur les yeux (pas vues de dos)
    if (o.hat) drawHat(o.hat, ih / 2, o.flash); // chapeau : suit l'inclinaison de la tête
    ctx.restore();
    drawHands();
    return { hy: iy, hr: ih / 2, bodyTop, bodyBot, bw };
  }

  // Tête dessinée (secours si l'image n'est pas encore chargée)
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

  if (o.hat) { ctx.save(); ctx.translate(x, hy); drawHat(o.hat, hr * 1.1, o.flash); ctx.restore(); }
  drawHands();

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
  // Épaisseur du contour : fixe en jeu ; dans un aperçu agrandi/réduit, compensée pour rester la même à l'écran
  const lineW = e.previewScale ? ENEMY_LINE_PREVIEW / e.previewScale : ENEMY_LINE_W;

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

  // Valentin : anneau néon (aplat, sans dégradé) + cape (dessinés derrière le personnage)
  if (T.final) {
    const pulse = 0.5 + 0.5 * Math.sin(ANIM_T * 4);
    ctx.strokeStyle = e.overload ? `rgba(255,46,136,${0.45 + 0.35 * pulse})` : `rgba(34,228,255,${0.3 + 0.3 * pulse})`;
    ctx.lineWidth = e.r * 0.08;
    circle(e.x, e.y, e.r * (1.3 + 0.06 * pulse)); ctx.stroke();
    const wave = Math.sin(ANIM_T * 3) * e.r * 0.08;
    ctx.fillStyle = flash ? '#fff' : '#12002b';
    ctx.beginPath();
    ctx.moveTo(e.x - e.r * 0.55, e.y - e.r * 0.2);
    ctx.lineTo(e.x + e.r * 0.55, e.y - e.r * 0.2);
    ctx.lineTo(e.x + e.r * 0.8 + wave, e.y + e.r * 0.85);
    ctx.lineTo(e.x - e.r * 0.8 + wave, e.y + e.r * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ENEMY_OUTLINE; ctx.lineWidth = lineW; ctx.lineJoin = 'round'; ctx.stroke();
  }

  // Tous les ennemis : corps en aplat + contour noir net, de la même épaisseur (corps, pieds, mains, chapeau)
  hatLineOverride = lineW;
  drawCharacter(e.x, e.y, e.r, {
    body: T.color, look: L, flash, outline: ENEMY_OUTLINE, headShadow: true,
    lookX: lx, lookY: ly, phase: e.id,
    moving: !(T.pattern === 'charge' && e.chargeState === 'wind'),
    eyes: (T.pattern === 'charge' && e.chargeState) || e.overload ? '#ff1744' : T.final ? '#22e4ff' : null,
    lineW,
    walk: e.preview ? ANIM_T * walkRate(T.speed) + e.id : walkPhase(e) + e.id,
    hat: ENEMY_GEAR[e.key]?.hat ? hatById(ENEMY_GEAR[e.key].hat) : null,
    glasses: ENEMY_GEAR[e.key]?.glasses || null,
    outfit: ENEMY_GEAR[e.key]?.outfit || null, feet: ENEMY_GEAR[e.key]?.outfit?.feet,
  });
  hatLineOverride = 0;

  // Valentin : cubes de données en orbite
  if (T.final) {
    const glow = e.overload ? '#ff1744' : '#22e4ff';
    for (let k = 0; k < 3; k++) {
      const a = ANIM_T * (e.overload ? 3 : 1.6) + (k / 3) * TAU;
      const ox = e.x + Math.cos(a) * e.r * 1.25, oy = e.y + Math.sin(a) * e.r * 0.55;
      const s = e.r * 0.16;
      ctx.save();
      ctx.translate(ox, oy); ctx.rotate(a * 2);
      ctx.fillStyle = flash ? '#fff' : glow;
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.strokeStyle = ENEMY_OUTLINE; ctx.lineWidth = lineW; ctx.strokeRect(-s / 2, -s / 2, s, s);
      ctx.restore();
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
  const w = Math.max(20, e.r * 1.5), h = T.boss ? 8 : 6; // plus haute et plus courte qu'avant (2 × rayon, 4 px)
  // Valentin : barre plus haute pour passer au-dessus de son haut-de-forme
  const bx = e.x - w / 2, by = e.y - e.r * 1.45 - 6 - (T.final ? e.r * 0.6 : T.boss ? e.r * 0.25 : 0);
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
function drawEnemyPreview(c2d, key, w, h, t, look = null) { // look : point regardé (sinon il regarde autour de lui)
  const T = ENEMY_TYPES[key];
  const savedCtx = ctx, savedT = ANIM_T;
  ctx = c2d;
  ANIM_T = t;
  try {
    c2d.clearRect(0, 0, w, h);
    // Tous les ennemis sont mis à la même taille d'affichage pour bien les voir
    const scale = (h * 0.78) / (T.r * 2.9);
    c2d.save();
    c2d.translate(w / 2, h / 2 + T.r * scale * 0.3);
    c2d.scale(scale, scale);
    const e = {
      type: T, key, x: 0, y: 0, r: T.r, hp: 1, maxHp: 1,
      flash: 0, burnT: 0, slowT: 0, chargeState: null, cdx: 1, cdy: 0,
      id: key.length * 13, preview: true, // aperçu : rythme de marche d'après la vitesse de base
      previewScale: scale,                // le contour garde la même épaisseur à l'écran pour tous les ennemis
      lookAt: look || { x: Math.cos(t * 0.9) * 100, y: 40 + Math.sin(t * 0.6) * 60 }, // regarde autour de lui
    };
    drawEnemy(e);
    c2d.restore();
  } finally {
    ctx = savedCtx;
    ANIM_T = savedT;
  }
}

/*
 * Tatoune qui marche sur place, dessiné comme en jeu (page Personnages).
 * c2d : contexte 2D cible · w, h : taille du dessin · t : temps (s) pour l'animation
 */
function drawPlayerPreview(c2d, w, h, t, hat = equippedHat(), outfit = equippedOutfit(), glasses = equippedGlasses(), who = 'tatoune') {
  const isL = who === 'loanne';
  const savedCtx = ctx, savedT = ANIM_T;
  ctx = c2d;
  ANIM_T = t;
  try {
    c2d.clearRect(0, 0, w, h);
    const r = 20;
    // Le dessin va du haut du plus grand chapeau (-2,2 r) à l'ombre (+1,12 r) : on le centre et on le fait tenir dans le cadre
    const scale = (h * 0.94) / (r * 3.35);
    c2d.save();
    c2d.translate(w / 2, h / 2 + r * scale * 0.54);
    c2d.scale(scale, scale);
    drawCharacter(0, 0, r, {
      body: isL ? ALLY_BODY : '#4dd0e1', look: isL ? LOOKS.walker : LOOKS.player, hat, outfit, glasses, feet: outfit?.feet,
      lineW: 2.5 / scale * 1.6, // contour aussi fin qu'en jeu malgré l'agrandissement
      phase: 0, moving: true, headShadow: true,
    });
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
  const r = player.r * 1.15 * CHAR_SCALE; // taille dessinée (la zone de collision reste player.r)

  // L'arme passe derrière le corps quand on vise vers le haut ; la main du côté visé tient la poignée
  // Sautillement : un petit bond par pas tant que Tatoune se déplace (tout le personnage monte, l'ombre reste au sol)
  const moving = player.moving || player.dashT > 0;
  const walk = walkPhase(player);
  const hop = moving ? Math.abs(Math.sin(walk)) * r * HOP_HEIGHT : 0;
  const py = player.y - hop;
  const gx = player.x + ax * r * 0.4, gy = py + r * 0.2;
  const drawGun = () => {
    drawHeldGun(weapon, gx, gy, a, r);
    drawHand(gx, gy, r, HAND_SKIN, false, null, 2.5);
  };
  if (ay < -0.3) drawGun();
  drawCharacter(player.x, py, r, {
    body: '#4dd0e1', look: LOOKS.player, hat: equippedHat(), outfit: equippedOutfit(), glasses: equippedGlasses(), feet: equippedOutfit().feet,
    lineW: 2.5, headShadow: true,
    lookX: ax, lookY: ay, walk, groundY: player.y,
    gripSide: ax < 0 ? -1 : 1, // main qui tient l'arme
    back: ay < 0, // vise plus haut que le personnage : on voit l'arrière de sa tête
    moving,
  });
  if (ay >= -0.3) drawGun();
  ctx.globalAlpha = 1;

  // Barre de rechargement au-dessus de la tête
  const top = player.y - r * (equippedHat() ? 2.2 : 1.45) - 8; // au-dessus du chapeau s'il y en a un
  if (player.reloadT > 0) {
    const w = 46, h = 6;
    const x = player.x - w / 2;
    const k = 1 - player.reloadT / player.reloadDur;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(x - 1, top - 1, w + 2, h + 2);
    ctx.fillStyle = weapon.color; // couleur de l'arme
    ctx.fillRect(x, top, w * k, h);
  }
}

/* Disque Boomerang : disque tranchant qui tourne sur lui-même */
function drawDisc(b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(G.time * 22);
  ctx.shadowColor = b.color; ctx.shadowBlur = 12;
  ctx.fillStyle = b.color;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) { // bord en dents de scie
    const a = (i / 12) * TAU, r = i % 2 ? b.r * 0.78 : b.r * 1.15;
    i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  circle(0, 0, b.r * 0.4); ctx.fill();
  ctx.restore();
}

function drawBolt(b) {
  const len = Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
  const segs = Math.max(5, Math.round(len / 28)), jit = Math.min(12, 6 + len / 40);
  const pts = [[b.x1, b.y1]];
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    pts.push([b.x1 + (b.x2 - b.x1) * t + rand(-jit, jit), b.y1 + (b.y2 - b.y1) * t + rand(-jit, jit)]);
  }
  pts.push([b.x2, b.y2]);
  const path = () => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); };
  ctx.save();
  ctx.globalAlpha = clamp(b.t / (b.dur || 0.15), 0, 1);
  ctx.lineJoin = 'round';
  if (b.color) { // arc d'arme : halo coloré + cœur blanc
    ctx.strokeStyle = b.color; ctx.lineWidth = (b.w || 3) * 2.4;
    ctx.shadowColor = b.color; ctx.shadowBlur = 14;
    path();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = (b.w || 3) * 0.7;
    path();
  } else {
    ctx.strokeStyle = '#b3e5fc'; ctx.lineWidth = 2.5;
    path();
  }
  ctx.restore();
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

  if (G.lair) { renderLair(); return; } // repère de Valentin (fin de partie)
  ANIM_T = G.time;
  const shx = (Math.random() - 0.5) * G.shake, shy = (Math.random() - 0.5) * G.shake;
  ctx.save();
  ctx.translate(VW / 2, VH / 2);
  ctx.scale(VIEW_SCALE, VIEW_SCALE);
  ctx.translate(-G.cam.x + shx, -G.cam.y + shy);

  drawGrid(G.cam.x, G.cam.y);
  drawWorld(G.cam.x, G.cam.y); // sol, ravins, caisses et murs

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
    const r = o.v >= 10 ? 9.5 : o.v >= 5 ? 8 : 6.5; // orbes plus grosses
    // Rose vif pour toute l'XP (la taille indique la valeur), halo + reflet clair
    ctx.fillStyle = 'rgba(255,46,136,0.24)';
    circle(o.x, o.y, r * 2); ctx.fill();
    ctx.fillStyle = '#ff2e88';
    ctx.beginPath();
    ctx.moveTo(o.x, o.y - r * 1.3); ctx.lineTo(o.x + r, o.y); ctx.lineTo(o.x, o.y + r * 1.3); ctx.lineTo(o.x - r, o.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd0e6';
    ctx.beginPath();
    ctx.moveTo(o.x, o.y - r * 0.9); ctx.lineTo(o.x + r * 0.4, o.y - r * 0.2); ctx.lineTo(o.x - r * 0.3, o.y - r * 0.1);
    ctx.closePath(); ctx.fill();
  }

  // Bonus
  ctx.font = '22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of G.pickups) {
    const size = p.kind === 'box' ? 38 : 32;
    // Lévitation « respiration » : 0 = au plus bas, 1 = au plus haut
    const breath = 0.5 + 0.5 * Math.sin(p.t * 2.6);
    const py = p.y - 10 - breath * 7;          // l'objet flotte au-dessus du sol
    const s = size * (0.97 + 0.06 * breath);   // léger gonflement en montant
    // Ombre ovale au sol : plus petite et plus pâle quand l'objet monte
    const sw = size * (0.48 - 0.1 * breath), sh = sw * 0.34;
    ctx.fillStyle = `rgba(0,0,0,${0.68 - 0.2 * breath})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + size * 0.28, sw, sh, 0, 0, TAU);
    ctx.fill();
    if (p.kind === 'box') {
      const glow = ctx.createRadialGradient(p.x, py, 4, p.x, py, 46);
      glow.addColorStop(0, `rgba(255,226,63,${0.45 + 0.25 * Math.sin(p.t * 5)})`);
      glow.addColorStop(1, 'rgba(255,226,63,0)');
      ctx.fillStyle = glow;
      circle(p.x, py, 46); ctx.fill();
      drawChestPickup(ctx, p.x, py + s * 0.42, s / 150, p.t); // même coffre que la fenêtre d'ouverture, en petit
    } else if (p.kind === 'heart') {
      drawIcon('heart', p.x, py, s, '#ff4f7b', 'rgba(255,79,123,.4)');
    } else {
      drawIcon('magnet', p.x, py, s, '#22e4ff');
    }
  }

  // Ennemis
  for (const e of G.enemies) if (!e.dead && onScreen(e.x, e.y, e.r * 1.8 + 20)) drawEnemy(e);

  // Projectiles ennemis
  // Étoile à 7 branches qui tourne sur elle-même, rouge uni
  const STAR_POINTS = 7;
  ctx.fillStyle = '#ff1a1a';
  for (const b of G.ebullets) {
    if (!onScreen(b.x, b.y, 20)) continue;
    const ro = b.r * 2, ri = b.r * 0.9, rot = G.time * 6 + b.x * 0.01;
    ctx.beginPath();
    for (let k = 0; k < STAR_POINTS * 2; k++) {
      const a = rot + (k * Math.PI) / STAR_POINTS, rr = k % 2 ? ri : ro;
      const px = b.x + Math.cos(a) * rr, py = b.y + Math.sin(a) * rr;
      k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Projectiles du joueur
  // Style futuriste : traînée lumineuse + halo + cœur blanc
  ctx.lineCap = 'round';
  for (const b of G.bullets) {
    if (!onScreen(b.x, b.y, 30)) continue;
    if (b.boomerang) { drawDisc(b); continue; }
    const sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp;
    const tail = Math.min(34, 8 + sp * 0.018) * (b.r / 5 + 0.4);
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = b.color; ctx.lineWidth = b.r * 2.6;
    ctx.beginPath(); ctx.moveTo(b.x - ux * tail, b.y - uy * tail); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = b.r * 1.5;
    ctx.beginPath(); ctx.moveTo(b.x - ux * tail * 0.55, b.y - uy * tail * 0.55); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    circle(b.x, b.y, b.r * 0.6); ctx.fill();
  }

  drawAlly();
  drawPlayer();
  drawAllyOverlay(); // bulle de Loanne par-dessus les personnages
  if (G.plasmaT > 0) { // Bouclier plasma
    ctx.save();
    const R = player.r * CHAR_SCALE * 2.6 + Math.sin(G.time * 8) * 3;
    ctx.globalAlpha = G.plasmaT < 1 && Math.floor(G.time * 10) % 2 ? 0.35 : 0.85; // clignote juste avant la fin
    ctx.fillStyle = 'rgba(179,136,255,.18)'; ctx.strokeStyle = '#b388ff'; ctx.lineWidth = 4;
    ctx.shadowColor = '#b388ff'; ctx.shadowBlur = 16;
    circle(player.x, player.y, R); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (S.shield && player.shieldReady) { // Bouclier d'énergie prêt
    ctx.save();
    ctx.strokeStyle = 'rgba(64,196,255,.75)'; ctx.lineWidth = 3;
    ctx.shadowColor = '#40c4ff'; ctx.shadowBlur = 10;
    circle(player.x, player.y, player.r * CHAR_SCALE * 2.1 + Math.sin(G.time * 4) * 2); ctx.stroke();
    ctx.restore();
  }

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
  G.drones.forEach((d, i) => drawDrone(d, i));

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

  // Bonus ramassés : l'icône « pop » puis s'élève au-dessus du joueur en s'effaçant
  for (const c of G.collects) {
    const k = c.t / c.dur;
    const pop = k < 0.2 ? 1 + 0.6 * (k / 0.2) : 1.6 - 0.3 * ((k - 0.2) / 0.8);
    const cy = player.y - player.r - 18 - 40 * (1 - (1 - k) * (1 - k));
    const halo = ctx.createRadialGradient(player.x, cy, 2, player.x, cy, c.look.size);
    halo.addColorStop(0, '#ffffff');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = (1 - k) * 0.7;
    ctx.fillStyle = halo;
    circle(player.x, cy, c.look.size); ctx.fill();
    ctx.globalAlpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
    if (c.look.chest) drawChestPickup(ctx, player.x, cy + c.look.size * pop * 0.42, (c.look.size * pop) / 150, G.time);
    else drawIcon(c.look.icon, player.x, cy, c.look.size * pop, c.look.color, c.look.fill);
  }
  ctx.globalAlpha = 1;

  // Nombres de dégâts
  for (const t of G.texts) {
    ctx.globalAlpha = 1 - t.t / t.life;
    ctx.font = `italic 900 ${t.size}px 'Exo 2', 'Segoe UI', sans-serif`;
    ctx.lineWidth = Math.max(3, t.size / 5);
    ctx.lineJoin = 'round';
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

  // Effets de gadget sur tout l'écran : temps figé (bleu) et rage (bord rouge)
  if (G.freezeT > 0) {
    ctx.fillStyle = `rgba(110,160,255,${0.16 * Math.min(1, G.freezeT)})`;
    ctx.fillRect(0, 0, VW, VH);
  }
  if (G.rageT > 0) {
    const g = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.35, VW / 2, VH / 2, Math.max(VW, VH) * 0.7);
    g.addColorStop(0, 'rgba(255,40,40,0)');
    g.addColorStop(1, `rgba(255,40,40,${0.3 * Math.min(1, G.rageT) * (0.75 + 0.25 * Math.sin(G.time * 10))})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);
  }

  // Vignette rouge quand on prend un coup : flash vif puis s'estompe
  if (G.hurtT > 0) {
    const g = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.28, VW / 2, VH / 2, Math.max(VW, VH) * 0.68);
    g.addColorStop(0, 'rgba(255,0,0,0)');
    g.addColorStop(0.6, `rgba(255,0,0,${0.18 * G.hurtT})`);
    g.addColorStop(1, `rgba(200,0,0,${0.6 * G.hurtT})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);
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

  drawCats(); // les deux chats, en bas à gauche
  drawReticle(); // en dernier : au-dessus de tout
  // Fin de partie : fondu au noir avant le repère de Valentin
  if (G.outroFade) {
    ctx.fillStyle = `rgba(0,0,0,${Math.min(1, G.outroFade / LAIR_FADE)})`;
    ctx.fillRect(0, 0, VW, VH);
  }
}

/* =====================================================================
 *  Réticule de visée (remplace le curseur de la souris en jeu)
 *  - forme du réticule équipé (reticles.js), blanc, contour noir pour rester lisible ;
 *  - à peine écarté selon la dispersion de l'arme (taille contenue), il sursaute à chaque tir ;
 *  - anneau jaune de rechargement ; rouge un court instant quand un tir touche un ennemi ;
 *  - visée auto : verrouillé sur l'ennemi ciblé, tourné de 45°.
 * ===================================================================== */
function drawReticle() {
  if (state !== 'playing') return;
  let x = mouse.x, y = mouse.y, locked = false;
  if (autoAim) {
    const t = G.aimTarget;
    if (!t || t.dead) return; // pas de cible : pas de réticule
    x = (t.x - G.cam.x) * VIEW_SCALE + VW / 2;
    y = (t.y - G.cam.y) * VIEW_SCALE + VH / 2;
    locked = true;
  }
  const kick = G.reticleKick || 0;
  const spread = weapon.spread * S.spreadMult;
  // Taille contenue : la dispersion de l'arme n'écarte le réticule que de quelques pixels
  const gap = 5 + Math.min(4, spread * 10) + kick * 4 + (locked ? Math.min(6, (G.aimTarget.r || 12) * VIEW_SCALE * 0.25) : 0);
  const arm = 6; // réticule plus petit
  const reloading = player.reloadT > 0;
  const hit = G.reticleHit || 0;
  const color = hit > 0 ? '#ff1744' : '#ffffff'; // blanc ; rouge juste après avoir touché un ennemi

  ctx.save();
  ctx.translate(x, y);
  if (locked) ctx.rotate(Math.PI / 4 + G.time * 1.5);
  ctx.lineCap = 'round';
  ctx.globalAlpha = reloading ? 0.55 : 1;

  // Forme du réticule équipé (voir reticles.js) : Croix, Anneau, Lunette...
  equippedReticle().draw(ctx, { gap, arm, color, t: G.time });
  ctx.globalAlpha = 1;

  if (locked) ctx.rotate(-(Math.PI / 4 + G.time * 1.5)); // l'anneau du chargeur ne tourne pas
  drawAmmoRing(5 + Math.min(4, spread * 10) + arm + 8, reloading);
  ctx.restore();
}

/* Chargeur : barre circulaire autour du réticule, divisée en autant de segments que de balles.
 * Une balle tirée = un segment qui s'éteint (depuis le haut, sens horaire).
 * Pendant le rechargement, l'anneau se remplit en bleu. R : rayon fixe (ne bouge pas avec le recul). */
function drawAmmoRing(R, reloading) {
  const mag = magSize();
  const start = -Math.PI / 2;
  // Fond de l'anneau
  ctx.lineCap = 'butt';
  ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(5, 6, 13, .75)';
  ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
  if (reloading) {
    const k = 1 - player.reloadT / player.reloadDur;
    ctx.lineWidth = 3; ctx.strokeStyle = weapon.color; // couleur de l'arme
    ctx.beginPath(); ctx.arc(0, 0, R, start, start + TAU * k); ctx.stroke();
    return;
  }
  const low = player.ammo <= Math.max(1, Math.floor(mag * 0.25));
  ctx.globalAlpha = 0.55; // segments du chargeur discrets (opacité réduite)
  const seg = TAU / mag;
  const gapA = mag > 1 ? Math.min(0.16, seg * 0.3) : 0; // espace entre deux segments (plus fin si beaucoup de balles)
  ctx.lineWidth = 3.5;
  for (let i = 0; i < mag; i++) {
    const a0 = start + i * seg + gapA / 2, a1 = start + (i + 1) * seg - gapA / 2;
    ctx.strokeStyle = i < player.ammo ? (low ? '#ff5252' : '#ffffff') : 'rgba(255, 255, 255, .16)';
    ctx.beginPath(); ctx.arc(0, 0, R, a0, a1); ctx.stroke();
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
