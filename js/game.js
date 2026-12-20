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
let drawnState = null;         // écran (state) du dernier dessin du terrain, voir frame()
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
  drawnState = null; // le canvas vient d'être vidé : à redessiner, même derrière un menu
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
let state = 'menu';            // menu | modeselect | weaponselect | shop | codex | dialogue | playing | levelup | paused | dying | gameover | computer | sbmodal
let G = null;                  // données de la partie
let S = null;                  // statistiques du joueur (modifiées par les atouts)
let player = null;
let weapon = null;
let mouseMove = false; // Déplacement Souris (seulement en Mode Automatique) : Tatoune suit la direction de la souris
let autoAim = false; // à changer avec setAutoAim (bouton en haut à droite)
let nextId = 1;
let currentChoices = [];

// Taille des personnages en jeu (joueur et ennemis). Pour les ennemis, la zone de collision suit.
const CHAR_SCALE = 1.6;
const grid = new SpatialGrid(64, 125); // marge >= plus grand rayon d'ennemi (74 × CHAR_SCALE)
const keys = {};
const mouse = { x: 0, y: 0, down: false };
const RELOAD_IDLE_DELAY = 1; // secondes sans tirer avant le rechargement automatique

/* ---------- Réglages de rythme ---------- */
const PLAYER_SPEED = 345;        // vitesse de base de Tatoune (avant : 300, puis +15 %)
const ENEMY_SPEED_MULT = 1.32;   // vitesse de tous les ennemis (avant : ×1,2)
const CLONE_SPEED_MULT = 0.94;  // clones (pas les boss) : très légèrement plus lents (-6 %)
const HURT_VIGNETTE_DUR = 0.55;  // durée (s) de la vignette rouge après un coup
const HP_TRAIL_HOLD = 0.45;      // temps (s) pendant lequel la partie perdue de la barre de PV reste blanche
const BULLET_SPEED_MULT = 1.35;  // vitesse des balles de Tatoune (×1,35, la portée ne change pas)
const PICKUP_RANGE = 80;         // portée de ramassage des bonus (potion, aimant, coffre) en plus du rayon du joueur (avant : 14, puis 55)
const HEART_HEAL = 15;           // PV rendus par un cœur (avant : 30)
const XP_PULL_ACCEL = 2600;      // accélération des orbes d'XP aspirées (avant : 1100)
const XP_MERGE_DIST = 50;        // deux orbes d'XP au sol plus proches que ça fusionnent
const XP_ORB_MAX_R = 15;         // rayon maximum d'une orbe : au-delà, elle gagne de l'XP mais ne grossit plus
const XP_PULL_START = 250;       // vitesse de départ d'une orbe quand elle commence à venir vers toi
const SPAWN_MAX_PER_TICK = 3;    // ennemis maximum par apparition (avant : sans limite)
const SPAWN_MIN_INTERVAL = 0.6;  // délai minimum entre deux apparitions, en s (avant : 0,35 puis 0,45)
const SPAWN_DECAY = 0.95;        // les apparitions s'accélèrent de 5 % par vague (avant : 8 %)
const SPAWN_GROUP_EVERY = 6;     // un ennemi de plus par apparition toutes les 6 vagues (avant : 4)
const HORDE_MAX = 12;            // taille maximum des cercles d'ennemis (avant : 22 puis 18)
const HORDE_BASE = 2;            // cercle d'ennemis : HORDE_BASE + numéro de vague (avant : 4)
/* Mode Histoire : un peu plus dur après chaque partie gagnée (victoire contre Valentin, SAVE.stats.wins ; G.ramp) */
const STORY_RAMP_ENEMIES = 0.06;   // +6 % d'ennemis par victoire (renforts plus fréquents, cercles plus grands)
const STORY_RAMP_BOSS_HP = 0.08;   // +8 % de PV pour les boss (Thérèse, Jéjé… et Valentin) par victoire
const STORY_RAMP_MAX_WINS = 5;     // 5 paliers au plus (jauge de difficulté de la carte Histoire, modes.js) : +30 % d'ennemis, +40 % de PV des boss
const rampEnemies = () => 1 + STORY_RAMP_ENEMIES * (G.ramp || 0);

// Dégâts fixes (indépendants de l'arme) des sources secondaires, multipliés par S.dmg
const DRONE_DAMAGE = 10;   // par tir de drone
const TAC_DAMAGE = 14;     // par coup de drone tactique (au contact)
const SHARD_DAMAGE = 10;   // par éclat (synergie Éclats)
const ORBIT_DAMAGE = 14;   // par coup de lame orbitale

/* Tir multiple : +1 balle par tir (sa baisse de dégâts est dans S.bulletDmg, upgrades.js).
 * - arme à une balle : +1 direction en éventail ;
 * - arme à plusieurs balles (Disperseur, missiles) : +1 balle dans la même salve (3 missiles → 4, pas 6). */
const shotPellets = () => (weapon.pellets > 1 ? weapon.pellets + S.extraProj : 1);  // balles par direction
const shotDirs = () => (weapon.pellets > 1 ? 1 : 1 + S.extraProj);                  // directions vers l'avant
function baseStats() {
  return {
    dmg: 1, heavy: 1, bulletDmg: 1, rate: 1, projSpeed: 1, range: 1, size: 1, // heavy : Calibre lourd (dealDamage)
    extraProj: 0, pierce: 0, bounce: 0,
    crit: 0.05, critMult: 1.5,
    maxHp: 100, regen: 0, speed: PLAYER_SPEED, magnet: 150, armor: 0,
    lifesteal: 0, burn: 0, slow: 0, chain: 0, explosive: 0,
    back: 0, orbit: 0, aura: 0, drone: 0, tacDrone: 0, clone: 0,
    droneFire: 0, droneIce: 0, droneElec: 0, guardDrone: 0,
    xpMult: 1, gadgetCd: 1, // gadgetCd : multiplicateur du temps de recharge du gadget
    combustion: false, fireTrail: 0, fracture: 0, overload: false, shards: false,
    harvest: false, chargedBlades: false,
    swarm: false, bouncyBombs: false, execute: false,
    magAdd: 0, reloadMult: 1, lastShot: 0, freshMag: 0, ammoSave: 0, reloadNova: 0,
    scavenger: false, coupDeGrace: false,
    bossSlayer: 0, spreadMult: 1,
    shatter: 0, frostbite: 0, frostDot: 0, iceBreaker: 0, avalanche: false, absoluteZero: false, pyre: 0, highVoltage: 0, shapedCharge: 0,
    pulse: 0, storm: 0, auxDmg: 1, shield: 0, trophy: 0, thorns: 0, secondWind: 0, dodge: 0,
    gadgetPower: 1, gadgetRecharge: 0,
  };
}

// magAdd : balles ajoutées ou retirées par les atouts ; il reste toujours au moins 1 balle
const magSize = () => Math.max(1, weapon.mag + S.magAdd);
const reloadTime = () => weapon.reload * S.reloadMult;

// Coût de chaque niveau. XP_COST : plus il est haut, plus on monte lentement (0,7 au départ, puis 0,9 et 1,2, jugés trop rapides)
const XP_COST = 1.45;
const xpFor = l => Math.floor((6 + (l - 1) * 5 + Math.pow(l - 1, 1.6)) * XP_COST);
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
let joy = null; // Déplacement Souris : centre du joystick virtuel (point du clic), en px écran
canvas.addEventListener('mousedown', e => {
  if (e.button !== 0) return;
  mouse.down = true;
  if (mouseMove && autoAim) joy = { x: e.clientX, y: e.clientY };
});
window.addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
  mouse.down = false;
  if (state === 'playing') setPause(true);
});

// Mode Automatique (visée + tir continu) : change l'état et le bouton indicateur (en haut à droite)
function setAutoAim(on) {
  autoAim = on;
  ui.aim.classList.toggle('on', on);
  ui.aim.setAttribute('aria-pressed', on);
  $('aim-state').textContent = on ? 'ON' : 'OFF';
  $('movemode').classList.toggle('hidden', !on); // le bouton n'existe qu'en Mode Automatique
  if (!on) setMouseMove(false);
}

// Changements faits par le joueur : enregistrés pour les prochaines parties
function toggleAutoAim() {
  setAutoAim(!autoAim);
  SAVE.autoAim = autoAim; SAVE.mouseMove = mouseMove; // couper le Mode Automatique coupe aussi le Déplacement Souris
  persist();
}
function toggleMouseMove() {
  if (!autoAim || padMode()) return; // pas de Déplacement Souris à la manette (gamepad.js)
  setMouseMove(!mouseMove);
  SAVE.mouseMove = mouseMove;
  persist();
}

// Déplacement Souris : bouton à gauche du Mode Automatique, touche Y
function setMouseMove(on) {
  mouseMove = on && autoAim && !padMode(); // coupé en mode manette (gamepad.js)
  const b = $('movemode');
  b.classList.toggle('on', mouseMove);
  b.setAttribute('aria-pressed', mouseMove);
  $('move-state').textContent = mouseMove ? 'ON' : 'OFF';
}

function onKey(code) {
  if (state === 'dying') { // scène de mort : Échap ou Entrée pour la passer (death.js)
    if (code === 'Escape' || code === 'Enter' || code === 'NumpadEnter') endDeath();
    return;
  }
  if (state === 'cinematic') { // cinématique d'introduction : Échap / Entrée pour la passer, Espace pour le plan suivant (cinematic.js)
    if (code === 'Escape' || code === 'Enter' || code === 'NumpadEnter') { if (cineCanSkip()) endCinematic(); }
    else if (code === 'Space') cineSkipShot();
    return;
  }
  if (state === 'clues') { // repère : panneau des énigmes
    if (code === 'KeyF' || code === 'Escape') toggleCluePanel(false);
    return;
  }
  if (state === 'tutooffer') { // proposition du didacticiel après la cinématique : Échap = non (tutorial.js)
    if (code === 'Escape') $('to-no').click();
    return;
  }
  if (state === 'tutointro') { // didacticiel : fiche d'explication de l'étape (tutorial.js)
    if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') tutoIntroGo();
    return;
  }
  if (state === 'sbmodal') { // bac à sable : machine à sous, râtelier d'armes (sandbox.js)
    if (code === 'Escape') closeSbModal();
    else if (code === 'Space' && slotOpen()) slotSpin();
    return;
  }
  if (state === 'playing' && G && G.sandbox) { // bac à sable : interactions, et tir dans la salle d'entraînement
    sandboxKey(code);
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
    else if (code === 'Space') useGadget();
    else if (code === 'KeyR') { if (player.reloadT <= 0 && player.ammo < magSize()) startReload(); }
    else if (code === 'KeyT') toggleAutoAim();
    else if (code === 'KeyY') toggleMouseMove();
  } else if (state === 'computer') {
    // les touches sont gérées par l'ordinateur (computer.js)
  } else if (state === 'dialogue') {
    if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') advanceDialogue();
    else if (code === 'Escape') endDialogue();
  } else if (state === 'menu') {
    if (code === 'Escape' && !chestOpen()) closeModals(); // un coffre se ferme seulement avec « Merci ! »
  } else if (['codex', 'modeselect', 'weaponselect', 'shop', 'character', 'achievements'].includes(state)) {
    if (code === 'Escape' && !closeTopModal()) openScreen(state === 'weaponselect' ? 'modeselect' : 'menu');
    else if (state === 'weaponselect' && (code === 'ArrowLeft' || code === 'ArrowRight')) scrollWeapons(code === 'ArrowLeft' ? -1 : 1);
  } else if (state === 'login') {
    if (code === 'Escape') closeTopModal(); // fenêtre « Mon image de profil »
  } else if (state === 'paused') {
    if (code === 'Escape' || code === 'KeyP') setPause(false);
  } else if (state === 'levelup') {
    const idx = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[code];
    if (idx !== undefined && currentChoices[idx]) pickChoice(currentChoices[idx]);
    else if (code === 'KeyR') doReroll();
  }
}

/* =====================================================================
 *  Menus
 * ===================================================================== */
/* Barres de stats d'une arme, avec picto (menu de choix, boutique, encyclopédie).
 * withValues : affiche la valeur exacte au bout de la barre (encyclopédie) */
/* DPS de base d'une arme sur une cible, sans atout : dégâts d'un tir × tirs d'un chargeur,
 * divisés par le temps pour vider le chargeur puis recharger (comme weaponDps en partie).
 * Un tir compte tous ses plombs ; une explosion touche aussi la cible ; le trou noir compte
 * ses dégâts continus et son implosion ; l'arc Tesla ne compte que le premier ennemi frappé. */
function baseWeaponDps(w) {
  let shot = w.damage * w.pellets;
  if (w.singularity) shot = w.damage * WELL_SHOT_MULT;
  else if (w.explosion) shot *= (w.hitMult ?? 1) + (w.explMult ?? 0.8);
  const cycle = (w.mag - 1) / w.fireRate + Math.max(w.reload, 1 / w.fireRate);
  return (shot * w.mag) / cycle;
}
let maxBaseDps = 0; // plus fort DPS de base parmi les armes : la barre DPS est pleine pour celle-là
function weaponBarsHtml(w, withValues = false, withDps = false) {
  const num = v => String(+v.toFixed(2)).replace('.', ','); // 0,85 · 11 · 1,5
  if (withDps && !maxBaseDps) maxBaseDps = Math.max(...WEAPONS.map(baseWeaponDps));
  const bars = [
    ...(withDps ? [['activity', 'DPS', baseWeaponDps(w) / maxBaseDps, num(Math.round(baseWeaponDps(w) * 10) / 10)]] : []),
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
        <div class="special">${weaponUnlockHint(w)}</div>
        <div class="mode-go">${ico('lock')} Verrouillée</div>`;
      ui.weapons.appendChild(card);
      continue;
    }
    card.className = 'card weapon';
    card.innerHTML = `
      <div class="icon">${weaponIcon(w)}</div>
      <div class="name">${w.name}</div>
      <div class="desc">${w.desc}</div>
      <div class="stats">${weaponBarsHtml(w, true, true)}</div>
      <div class="special">${w.special}</div>
      <div class="mode-go">Choisir ${ico('chevron-right')}</div>`;
    card.onclick = () => launchRun(w, card); // transition, puis la partie (startGame)
    ui.weapons.appendChild(card);
  }
}

function showOnly(el) {
  for (const o of document.querySelectorAll('.overlay')) o.classList.toggle('hidden', o !== el);
}

function setPause(on) {
  if (on) {
    state = 'paused';
    renderStatGrid(ui.pauseStats, G.sandbox ? sandboxStatLines() : statLines());
    renderPauseUpgrades();
    $('pu-float').classList.remove('on');
    showOnly(ui.pause);
    duckMusic(true); // la musique baisse pendant la pause (comme pendant le choix des atouts)
  } else {
    state = 'playing';
    showOnly(null);
    duckMusic(false); // reprise : la musique remonte tout de suite (en fondu)
  }
}

/* DPS théorique de l'arme, avec les améliorations actuelles.
 * Compte tous les projectiles tirés vers l'avant et la moyenne des critiques ;
 * ne compte pas les tirs arrière, explosions, brûlures, rebonds/perforation
 * ni les bonus temporaires (Rage, Chargeur neuf...). */
function weaponDps() {
  const perProj = weapon.damage * S.dmg * S.heavy * S.bulletDmg;
  const shotDmg = perProj * shotDirs() * shotPellets();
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
  const aux = S.dmg * S.heavy * S.auxDmg;

  // Attaque de l'arme : bonus pour ce qui touche plusieurs ennemis ou ajoute des dégâts
  let weaponEff = dps.sustained;
  const backDirs = S.back >= 2 ? 3 : S.back >= 1 ? 1 : 0;
  weaponEff *= 1 + (0.5 * backDirs) / shotDirs();      // tirs arrière : moitié de valeur (cibles moins sûres)
  // perforation : plafonnée à 4 ennemis traversés (il y en a rarement plus alignés)
  if (!weapon.singularity) weaponEff *= 1 + 0.25 * Math.min(4, weapon.pierce + S.pierce);
  if (weapon.singularity) weaponEff *= WELL_SHOT_MULT * (1 + 0.5 * POWER_CROWD); // trou noir : plusieurs fois les dégâts, sur un groupe
  if (weapon.arc) weaponEff *= 1 + 0.5 * (weapon.jumps || 0);  // l'arc Tesla saute d'ennemi en ennemi
  weaponEff *= 1 + 0.25 * (S.bounce + (weapon.bounce || 0));   // rebonds
  if (weapon.explosion) weaponEff *= 1 + ((weapon.explMult ?? 0.8) + 0.1 * S.explosive) * POWER_CROWD;
  else if (S.explosive) weaponEff *= 1 + (0.3 + 0.1 * S.explosive) * POWER_CROWD;
  if (S.chain) weaponEff *= 1 + (0.10 + 0.05 * S.chain) * 0.6 * (2 + S.chain); // éclair en chaîne
  if (S.burn) weaponEff *= 1 + 0.12 * S.burn;                  // brûlure
  if (S.frostDot) weaponEff *= 1 + 0.08 * S.frostDot;          // engelures

  // Sources secondaires (DPS approximatifs)
  let auxDps = 0;
  if (S.orbit) auxDps += (ORBIT_DAMAGE * aux * S.orbit) / 0.35 * 0.5;                // une lame touche environ 1 coup sur 2 possibles
  if (S.aura) auxDps += ((3 + 3 * S.aura) * aux / 0.5) * POWER_CROWD;
  if (S.fireTrail) auxDps += fireTrailDps() * POWER_CROWD * 0.5;
  if (S.drone) auxDps += (S.drone * DRONE_DAMAGE * aux * (S.swarm ? 1 + S.extraProj : 1)) / (S.swarm ? 0.3 : 0.6);
  if (S.tacDrone) auxDps += (S.tacDrone * TAC_DAMAGE * aux) / 0.6;
  if (S.drone || S.tacDrone) auxDps += (droneBurnDps() + S.droneElec * 2 * aux) * POWER_CROWD;
  if (S.clone) auxDps += dps.sustained * ALLY_RATE * S.clone; // clones de Loane
  if (S.pulse) auxDps += ((12 + 10 * S.pulse) * aux / 5) * POWER_CROWD * 1.5;
  if (S.storm) auxDps += (20 + 12 * S.storm) * aux / (3 - 0.4 * S.storm);

  const attack = weaponEff + auxDps;

  // Survie : PV effectifs sur un combat de ~30 s
  //   PV max + soins (régénération, vol de vie, second souffle) + coups bloqués par le bouclier,
  //   le tout multiplié par l'effet de l'armure sur un coup moyen
  const FIGHT = 30;
  const armorMult = POWER_ENEMY_HIT / Math.max(1, POWER_ENEMY_HIT - S.armor);
  const heals = S.regen * FIGHT + (S.lifesteal ? 0.04 * S.lifesteal * FIGHT : 0) + 4 * S.secondWind;
  const blocked = S.shield ? (FIGHT / (14 - 3 * S.shield)) * POWER_ENEMY_HIT : 0;
  const survival = (S.maxHp + heals + blocked) * armorMult / (1 - S.dodge);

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
    ['Dégâts', `×${frNum(S.dmg * S.heavy, 2)}`],
    ["Dégâts de l'arme", `×${frNum(S.dmg * S.heavy * S.bulletDmg, 2)}`],
    ['Cadence', `×${frNum(S.rate, 2)}`],
    ['Chargeur', `${magSize()} balles`],
    ['Rechargement', `${frNum(reloadTime(), 2)} s`],
    ['Critique', `${Math.round((S.crit + weapon.crit) * 100)}% · ×${frNum(S.critMult, 1)}`],
    ['Projectiles', `${shotDirs() * shotPellets()}`],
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

// danger : cadre rouge (arrivée d'un boss, surcharge de Valentin)
function showBanner(text, danger = false) {
  ui.banner.textContent = text;
  ui.banner.classList.toggle('danger', danger);
  ui.banner.classList.remove('show');
  void ui.banner.offsetWidth; // relance l'animation
  ui.banner.classList.add('show');
}

/* =====================================================================
 *  Démarrage / fin de partie
 * ===================================================================== */
/* Prépare une partie (commun à tous les modes, voir modes.js). w : arme, ou null (bac à sable : mains vides) */
function newRun(w) {
  resetWorld(); // nouvelle carte (nouvelle graine) à chaque partie
  WORLD.empty = false;
  WORLD.arena = gameMode === 'story' || gameMode === 'survivor' ? ARENA_HALF : 0; // carte carrée fermée par un mur (world.js)
  setAutoAim(!!SAVE.autoAim); setMouseMove(!!SAVE.mouseMove); // modes choisis lors des parties précédentes
  playMusic('game'); // musique de la partie (remplace celle du menu en fondu)
  weapon = w ? { ...w } : null;
  gadget = equippedGadget();
  S = baseStats();
  applyPassives(S); // passifs permanents achetés en boutique
  player = {
    x: 0, y: 0, r: 14, hp: S.maxHp, iframes: 0, aim: 0, fireTimer: 0,
    level: 1, xp: 0, xpNext: xpFor(1),
    dashT: 0, gadgetCd: 0, gadgetMax: 1, dashDx: 1, dashDy: 0, lastDx: 1, lastDy: 0, moving: false,
    ammo: weapon ? weapon.mag : 0, reloadT: 0, reloadDur: 1, idleT: 0, frenzyT: 0,
    shieldReady: false, shieldT: 0,
  };
  mouse.down = false;
  G = {
    time: 0, wave: 1, waveTime: 0, waveDuration: 20, spawnTimer: 1, kills: 0, bossKills: 0,
    enemies: [], bullets: [], ebullets: [], orbs: [], pickups: [],
    particles: [], texts: [], rings: [], bolts: [], wells: [], drones: [], tacs: [], guards: [], collects: [], flames: [],
    upgrades: {}, rerolls: BASE_REROLLS + passiveLvl('reroll'), pendingLevels: 0, boxes: 0,
    orbitAng: 0, auraTimer: 0, shake: 0, boss: null, pulseT: 5, stormT: 3, plunder: 0,
    fleeT: 0, rageT: 0, freezeT: 0, plasmaT: 0, skateT: 0, // effets de gadget en cours (secondes restantes)
    gadgetPopT: 0, // losange du gadget au-dessus de Tatoune (secondes restantes)
    finalWave: SAVE.finalWave || FINAL_WAVE_START, // vague du boss final
    finalStarted: false, won: false, victoryT: 0,
    cam: { x: 0, y: 0 },
    mode: gameMode, // story | survivor | sandbox (modes.js) | tutorial (tutorial.js)
    ramp: gameMode === 'story' ? Math.min(SAVE.stats.wins || 0, STORY_RAMP_MAX_WINS) : 0, // victoires déjà remportées (difficulté, voir STORY_RAMP_*)
  };
  refreshUpgList();
  catReset();
  allyReset(); allyAlpha = 1;
  $('gadget-icon').innerHTML = ico(gadget.icon);
  iconImage(gadget.icon, gadget.color); // picto chargé d'avance pour l'animation de lancement
  ui.gadgetGem.title = `${gadget.name} (Espace)`;
  ui.gadgetGem.style.setProperty('--gc', gadget.color);
  ui.hud.classList.remove('hidden', 'lair', 'survivor', 'sandbox', 'sb-train', 'tutorial', 'dying');
  ui.hud.classList.add(gameMode);
}

/* Transition au choix de l'arme : un volet noir glisse sur l'écran, la partie démarre dessous,
 * puis le noir s'efface en fondu vers le jeu. */
const RUN_WIPE_IN = 420, RUN_WIPE_OUT = 500; // durées (ms) : volet qui couvre l'écran, puis fondu vers le jeu
let runWipeBusy = false;
function launchRun(w, card, noIntro = false) {
  if (runWipeBusy) return; // double clic, Entrée maintenue…
  runWipeBusy = true;
  card?.classList.add('picked');
  const el = $('run-wipe');
  el.className = 'run-wipe on in';
  setTimeout(() => {
    startGame(w, noIntro);
    el.className = 'run-wipe on out';
    setTimeout(() => { el.className = 'run-wipe'; card?.classList.remove('picked'); runWipeBusy = false; }, RUN_WIPE_OUT);
  }, RUN_WIPE_IN);
}

// noIntro : sans la cinématique (partie lancée à la fin du didacticiel, juste après l'avoir vue)
function startGame(w, noIntro = false) {
  newRun(w);
  if (G.mode === 'survivor') { startSurvivor(); return; } // modes.js : pas de dialogue, pas de vagues
  // Dialogue entre Tatoune et Valentin (le méchant), puis la partie commence.
  const begin = () => {
    mouse.down = false;
    showOnly(null);
    state = 'playing';
    showBanner('Vague 1');
  };
  const talk = () => { playMusic('game'); startDialogue(pickDialogue(), begin); };
  // Après la cinématique, tant que le didacticiel n'a jamais été fait : on le propose (tutorial.js)
  const afterIntro = () => (SAVE.tutorialDone ? talk() : offerTutorial(w, talk));
  if (G.mode === 'story' && !noIntro && shouldPlayIntro()) playCinematic(afterIntro); // cinematic.js : une seule fois
  else talk();
}

function gameOver(abandoned = false) {
  if (musicCurrent === 'lair') playMusic('game'); // en sortant du bureau de Valentin : retour à la musique de la partie
  if (state === 'gameover') return;
  if (G.sandbox) { leaveSandbox(); return; } // bac à sable : retour direct au menu (sandbox.js)
  if (G.tuto) { if (abandoned) leaveTutorial(); else tutoRevive(); return; } // didacticiel : Tatoune ne meurt pas (tutorial.js)
  state = 'gameover';
  catHideBubble();
  if (!abandoned && !G.won) player.hp = 0;
  ui.hud.classList.remove('lair');
  $('lair-action').classList.add('hidden');
  if (G.mode === 'survivor') { survivorGameOver(abandoned); showOnly(ui.gameover); return; } // modes.js
  const test = !!G.testEnd; // fin lancée avec le code 0159 : la partie n'est pas comptée
  const coins = test ? 0 : computeCoins(G);
  const gems = test ? 0 : computeGems(G);
  if (test) {
    $('goscore').innerHTML = '<em>Fin de test (code 0159) : partie non comptée</em>';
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
  showGains(coins, gems, test ? 0 : G.boxes, G.won && !test ? `dont ${VICTORY_BONUS} pièces de victoire` : '');
  renderStatGrid(ui.goStats, [
    ...(G.won && !test ? [['Prochain combat final', 'Vague ' + SAVE.finalWave]] : []),
    ['Temps survécu', formatTime(G.time)],
    ['Vague atteinte', G.wave],
    ['Niveau', player.level],
    ['Ennemis tués', G.kills],
    ['Boss vaincus', G.bossKills],
    ['Arme', weapon.name],
    ['Atouts', Object.values(G.upgrades).reduce((a, b) => a + b, 0)],
  ]);
  showOnly(ui.gameover);
}

// Fin de partie : pièces, points (et coffres) gagnés, en grand, qui se comptent depuis zéro
const GAIN_MS = 900, GAIN_DELAY = 450; // durée du compte, et départ (les losanges arrivent d'abord)
const GAIN_TICKS = 18; // nombre de « tic » pendant le compte (showGains)
function showGains(coins, gems, boxes = 0, note = '') {
  const box = $('gocoins');
  const part = (kind, icon, n, label) => `
    <div class="gain ${kind}"><span class="gain-gem">${ico(icon)}</span>
      <div><b data-n="${n}">+0</b><small>${label}</small></div></div>`;
  box.innerHTML = part('coins', 'coins', coins, coins > 1 ? 'Pièces gagnées' : 'Pièce gagnée') +
    part('gems', 'gem', gems, gems > 1 ? 'Points gagnés' : 'Point gagné') +
    (boxes ? part('boxes', 'gift', boxes, boxes > 1 ? 'Coffres récupérés' : 'Coffre récupéré') : '') + (note ? `<p class="gain-note">${note}</p>` : '');
  const nums = [...box.querySelectorAll('b')];
  const put = k => { for (const b of nums) b.textContent = '+' + Math.round(b.dataset.n * k).toLocaleString('fr-FR'); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { put(1); return; }
  const start = performance.now() + GAIN_DELAY;
  // « Tic tic tic » pendant le décompte : GAIN_TICKS tics répartis sur la courbe du compteur
  // (serrés au début, de plus en plus espacés quand les nombres ralentissent), un peu plus aigus vers la fin
  const ticking = coins > 0 || gems > 0 || boxes > 0;
  let lastTick = 0;
  const step = now => {
    if (!nums[0].isConnected) return; // une autre partie s'est terminée entre-temps
    const t = Math.max(0, Math.min(1, (now - start) / GAIN_MS));
    const k = 1 - Math.pow(1 - t, 3);
    put(k);
    const tick = Math.floor(k * GAIN_TICKS);
    if (ticking && tick > lastTick) { lastTick = tick; playSfx('tick', 1, 1.1 + 0.35 * k); }
    if (t < 1) requestAnimationFrame(step); else box.classList.add('done');
  };
  box.classList.remove('done');
  requestAnimationFrame(step);
}

function endRunView() {
  G = null;
  WORLD.empty = false;
  canvas.style.cursor = '';
  ui.hud.classList.remove('lair', 'survivor', 'sandbox', 'sb-train', 'tutorial', 'dying');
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
  // Keyboard Lock (Chrome/Edge) : un appui court sur Échap est transmis au jeu au lieu de quitter
  // le plein écran ; il faut alors MAINTENIR Échap pour sortir. Sans support, comportement normal.
  if (navigator.keyboard && navigator.keyboard.lock) {
    if (on) navigator.keyboard.lock(['Escape']).catch(() => {});
    else navigator.keyboard.unlock();
  }
  // Sans Keyboard Lock, Échap est intercepté par le navigateur : on met quand même le jeu en pause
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
ui.aim.onclick = e => {
  e.currentTarget.blur(); // Espace ne doit pas re-cliquer le bouton
  if (state === 'playing') toggleAutoAim();
};
$('movemode').onclick = e => {
  e.currentTarget.blur();
  if (state === 'playing') toggleMouseMove();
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
const CATEGORY_EVERY = 1; // à chaque niveau : on choisit d'abord une catégorie, puis un atout de cette catégorie

/* Étape en cours de l'écran : null = atouts au hasard, 'pick' = choix de la catégorie, sinon la catégorie choisie */
let levelUpCat = null;

// Prépare le choix du prochain niveau en attente (il peut y en avoir plusieurs d'un coup)
function nextLevelChoice() {
  const level = player.level - G.pendingLevels + 1;
  const cats = level % CATEGORY_EVERY === 0 ? getCategoryChoices(CHOICE_COUNT) : [];
  levelUpCat = cats.length > 1 ? 'pick' : null; // presque plus d'atouts : tirage normal
  $('lu-title').textContent = levelUpCat ? `Niveau ${level} !` : 'Niveau supérieur !';
  if (levelUpCat) renderCategories(cats); else renderChoices(getChoices(CHOICE_COUNT));
}

function openLevelUp() {
  catEvent('levelup'); // avant le changement d'état (le chat ne parle qu'en jeu)
  playSfx('levelUpInGame');
  duckMusic(true); // la musique baisse pendant le choix du bonus
  state = 'levelup';
  nextLevelChoice();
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
function startChoices(list, sub) {
  currentChoices = list;
  $('lu-sub').innerHTML = padMode() ? sub.replace(/\s*\(touches 1, 2, 3\)/, '') : sub; // manette : pas de touches 1, 2, 3
  ui.choices.innerHTML = '';
  ui.choices.classList.toggle('cats', levelUpCat === 'pick');
  // Délai de sécurité : les cartes ne réagissent qu'après LEVELUP_LOCK
  levelUpLockUntil = performance.now() + LEVELUP_LOCK;
  ui.choices.classList.add('locked');
  setTimeout(() => ui.choices.classList.remove('locked'), LEVELUP_LOCK);
  // Relance : inutile si la catégorie choisie n'a pas d'autres atouts à proposer
  const stuck = levelUpCat && levelUpCat !== 'pick' && availableUpgrades(levelUpCat).length <= list.length;
  ui.reroll.innerHTML = `${ico('dices')} Relancer (${G.rerolls}) <kbd class="pad-only">R</kbd>`; // X, seulement en mode manette
  ui.reroll.disabled = G.rerolls <= 0 || stuck;
}

// Tous les CATEGORY_EVERY niveaux (à chaque niveau) : 3 catégories au hasard
function renderCategories(types) {
  startChoices(types.map(type => ({ cat: type })), 'Choisis une catégorie : tu auras ensuite 3 de ses atouts (touches 1, 2, 3)'
    + elementWarning(types.map(t => ELEMENTS.includes(t))));
  currentChoices.forEach((c, i) => {
    const T = UPGRADE_TYPES[c.cat], n = availableUpgrades(c.cat).length;
    const card = document.createElement('div');
    card.className = 'card';
    card.style.setProperty('--rc', T.color);
    card.innerHTML = `
      <div class="key">${i + 1}</div>
      <div class="rar">Catégorie</div>
      <div class="icon">${ico(T.icon)}</div>
      <div class="name">${T.label}</div>
      <div class="desc">${T.desc}</div>
      <div class="cat-count">${n} atout${n > 1 ? 's' : ''} disponible${n > 1 ? 's' : ''}</div>
      <div class="mode-go">Choisir ${ico('chevron-right')}</div>`;
    card.onclick = () => pickChoice(c);
    // Pile de 3 cartes : deux cartes derrière, qui s'ouvrent en éventail au survol
    const deck = document.createElement('div');
    deck.className = 'cat-deck';
    deck.style.setProperty('--rc', T.color);
    deck.style.animationDelay = `${0.05 + i * 0.07}s`;
    deck.innerHTML = '<span class="cat-sheet s2"></span><span class="cat-sheet s1"></span>';
    deck.appendChild(card);
    ui.choices.appendChild(deck);
  });
}

function renderChoices(list) {
  const T = levelUpCat && UPGRADE_TYPES[levelUpCat];
  startChoices(list, (T ? `Catégorie <b style="color:${T.color}">${T.label}</b> : choisis un atout (touches 1, 2, 3)` : 'Choisis un atout (touches 1, 2, 3)')
    + elementWarning(list.map(upgradeElement)));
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
      <div class="desc">${upgradeDesc(u)}</div>
      <div class="mode-go">Choisir ${ico('chevron-right')}</div>`;
    card.onclick = () => pickChoice(u);
    ui.choices.appendChild(card);
  });
}

// Carte choisie : une catégorie (on montre ses atouts) ou un atout
function pickChoice(c) {
  if (!c.cat) { chooseUpgrade(c); return; }
  if (state !== 'levelup' || performance.now() < levelUpLockUntil) return;
  playSfx('card', UPGRADE_PICK_VOL); // les cartes d'atouts de la catégorie apparaissent : son plus discret
  levelUpCat = c.cat;
  renderChoices(getChoices(CHOICE_COUNT, c.cat));
}

const UPGRADE_PICK_VOL = 0.5; // atout choisi : son « Amelioration » à moitié moins fort (le même son reste plein dans la page Personnages)
function chooseUpgrade(u) {
  if (state !== 'levelup') return;
  if (performance.now() < levelUpLockUntil) return; // délai de sécurité pas encore écoulé
  playSfx('upgrade', UPGRADE_PICK_VOL);
  G.upgrades[u.id] = (G.upgrades[u.id] || 0) + 1;
  u.apply();
  G.pendingLevels--;
  refreshUpgList();
  if (G.pendingLevels > 0) {
    nextLevelChoice();
  } else {
    duckMusic(false, true); // bonus choisi : la musique revient à la normale, après DUCK_DELAY (audio.js)
    state = 'playing';
    showOnly(null);
  }
}

function doReroll() {
  if (state !== 'levelup' || G.rerolls <= 0 || ui.reroll.disabled) return;
  G.rerolls--;
  if (levelUpCat === 'pick') renderCategories(getCategoryChoices(CHOICE_COUNT)); // relance les catégories
  else renderChoices(getChoices(CHOICE_COUNT, levelUpCat)); // reste dans la catégorie choisie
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
  if (S.dodge && Math.random() < S.dodge) { // Esquive : le projectile passe à côté, court répit comme après un coup
    player.iframes = 0.6;
    addText(player.x, player.y - 22, 'Esquivé !', '#a7ffeb', 20);
    return false;
  }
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
  playSfx('punch');
  if (S.thorns) explode(player.x, player.y, 120, 20 * S.thorns * S.dmg, { knock: 450, color: '#9ccc65' }); // Épines
  G.shake = Math.min(26, G.shake + 15);
  G.hurtT = 1;              // vignette rouge (s'estompe dans updateFx)
  G.hpTrailHold = HP_TRAIL_HOLD; // la partie perdue de la barre reste blanche un instant
  addText(player.x, player.y - 22, '-' + Math.round(dmg), '#ff5252', 24);
  burst(player.x, player.y, '#ff5252', 10, 200);
  if (player.hp > 0) catEvent(player.hp < S.maxHp * 0.3 ? 'lowhp' : 'hit');
  if (player.hp <= 0) startDeath(); // petite scène, puis gameOver (death.js)
  return true;
}

/* =====================================================================
 *  Gadget (touche Espace) : voir gadgets.js pour la liste et les temps de recharge
 * ===================================================================== */
let gadget = GADGETS[0];
const GADGET_POP = 1; // durée (s) du losange affiché au-dessus de Tatoune au lancement

function useGadget() {
  if (player.gadgetCd > 0 || player.dashT > 0) return;
  player.gadgetMax = gadget.cd * S.gadgetCd;
  player.gadgetCd = player.gadgetMax;
  G.gadgetPopT = GADGET_POP;
  allyGadgetLine(gadget); // Loane annonce le gadget dans une bulle
  const c = gadget.color, pw = S.gadgetPower; // Surcharge de gadget : effets plus longs / plus forts
  G.gadgetDur = gadget.dur * pw;
  switch (gadget.id) {
    case 'dash': {
      let dx = player.lastDx, dy = player.lastDy;
      if (!player.moving) { dx = Math.cos(player.aim); dy = Math.sin(player.aim); }
      player.dashDx = dx;
      player.dashDy = dy;
      player.dashT = 0.18 * Math.min(1.5, pw);
      return;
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
}

/* Effets de gadget en cours */
function updateGadgetEffects(dt) {
  G.gadgetPopT -= dt;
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

const AUTO_AIM_RANGE = 520;  // Mode Automatique : portée de visée autour de Tatoune (non affichée)
const JOY_R = 50;    // Déplacement Souris : rayon du joystick virtuel (px écran)
const JOY_KNOB = 16; // rayon du bouton du joystick
const JOY_ALPHA = 0.5; // opacité de tout le joystick (discret, ne cache pas le jeu)
const JOY_DEAD = 8;  // petite zone morte au centre du joystick
const MOUSE_MOVE_ACCEL = 12;  // vitesse de mise en mouvement (plus haut = plus nerveux)
const MOUSE_MOVE_BRAKE = 9;   // vitesse de freinage au relâchement du clic
const MOUSE_MOVE_TURN = 18;   // vitesse de rotation de la flèche

function updatePlayer(dt) {
  let mx = 0, my = 0;
  if (keys.KeyW || keys.ArrowUp) my -= 1;     // Z sur AZERTY
  if (keys.KeyS || keys.ArrowDown) my += 1;
  if (keys.KeyA || keys.ArrowLeft) mx -= 1;   // Q sur AZERTY
  if (keys.KeyD || keys.ArrowRight) mx += 1;
  if (!mx && !my) { mx = PAD.move.x; my = PAD.move.y; } // manette : joystick gauche (gamepad.js)
  // Déplacement Souris : joystick virtuel. Le clic pose le centre du joystick là où est le curseur ;
  // glisser (clic maintenu) donne la direction et la vitesse, où que l'on soit à l'écran.
  const mm = G.mm || (G.mm = { vx: 0, vy: 0, ang: null, spd: 0 });
  G.moveDir = null;
  if (!mouse.down) joy = null;
  if (mouseMove && autoAim) {
    let tx = 0, ty = 0;
    if (joy && !mx && !my) {
      let dx = mouse.x - joy.x, dy = mouse.y - joy.y, d = Math.hypot(dx, dy);
      if (d > JOY_R) { // trop loin : le centre suit le curseur, pas besoin de revenir en arrière
        joy.x = mouse.x - dx / d * JOY_R; joy.y = mouse.y - dy / d * JOY_R;
        dx = mouse.x - joy.x; dy = mouse.y - joy.y; d = JOY_R;
      }
      if (d > JOY_DEAD) {
        const f = Math.min(1, (d - JOY_DEAD) / (JOY_R * 0.6 - JOY_DEAD)); // pleine vitesse avant le bord
        tx = dx / d * f; ty = dy / d * f;
        const want = Math.atan2(dy, dx);
        if (mm.ang == null) mm.ang = want;
        let da = want - mm.ang; da = Math.atan2(Math.sin(da), Math.cos(da));
        mm.ang += da * (1 - Math.exp(-MOUSE_MOVE_TURN * dt)); // la flèche tourne en douceur
      }
    }
    const k = 1 - Math.exp(-(tx || ty ? MOUSE_MOVE_ACCEL : MOUSE_MOVE_BRAKE) * dt);
    mm.vx += (tx - mm.vx) * k; mm.vy += (ty - mm.vy) * k;
    if (Math.hypot(mm.vx, mm.vy) < 0.02 && !tx && !ty) { mm.vx = 0; mm.vy = 0; }
    mm.spd = Math.hypot(mm.vx, mm.vy);
    if (mm.ang != null && (joy || mm.spd > 0)) G.moveDir = mm.ang; // flèche visible pendant le déplacement
    if (!mx && !my) { mx = mm.vx; my = mm.vy; } // le clavier reste prioritaire
  } else { mm.vx = mm.vy = mm.spd = 0; mm.ang = null; joy = null; }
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
    }
  } else {
    const sp = S.speed * (G.skateT > 0 ? 1.25 : 1); // Chaussures à roulettes
    player.x += mx * sp * dt;
    player.y += my * sp * dt;
  }
  collideCircle(player, player.r); // caisses, murs et ravins bloquent le passage
  player.gadgetCd -= dt;
  updateGadgetEffects(dt);
  player.iframes -= dt;
  if (S.regen > 0) heal(S.regen * dt);
  if (S.secondWind && player.hp < S.maxHp * 0.2) heal(0.5 * S.secondWind * dt);
  if (S.shield && !player.shieldReady) {
    player.shieldT -= dt;
    if (player.shieldT <= 0) player.shieldReady = true;
  }

  // Visée
  let target = null;
  G.aimTarget = null;
  if (autoAim) {
    target = nearestEnemy(player.x, player.y, AUTO_AIM_RANGE);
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

  // Tir au clic gauche ; en Mode Automatique, tir continu dès qu'un ennemi est à portée
  const wantFire = (mouse.down && !mouseMove) || (autoAim && !!target); // en Déplacement Souris, le clic sert à avancer
  // Tirer pendant un rechargement automatique alors qu'il reste des balles l'annule
  if (wantFire && player.reloadT > 0 && player.ammo > 0) player.reloadT = 0;

  player.fireTimer -= dt;
  if (player.fireTimer <= 0) {
    if (wantFire && player.reloadT <= 0 && player.ammo > 0) {
      const rate = weapon.fireRate * S.rate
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
  if (S.reloadNova) {
    explode(player.x, player.y, 260 + 50 * S.reloadNova,
      (8 + mag * 1.2) * S.reloadNova * S.dmg, { knock: 300, color: '#80deea' });
  }
}

const FIRE_SHAKE = 3; // léger tremblement de caméra à chaque tir (px) : remis à ce niveau, jamais cumulé (armes rapides)
function fire(isLast) {
  playShot(weapon);
  if (!calmMotion()) G.shake = Math.max(G.shake, FIRE_SHAKE);
  G.reticleKick = 1; // le réticule s'écarte à chaque tir
  const a = player.aim;
  const dirs = [];
  const n = shotDirs(), pellets = shotPellets();
  for (let i = 0; i < n; i++) dirs.push(a + (i - (n - 1) / 2) * 0.13);
  if (S.back >= 1) dirs.push(a + Math.PI);
  if (S.back >= 2) dirs.push(a + Math.PI / 2, a - Math.PI / 2);

  let expl = null;
  if (weapon.explosion) {
    expl = { r: weapon.explosion * (1 + 0.15 * S.explosive) * (S.bouncyBombs ? 1.4 : 1), mult: (weapon.explMult ?? 0.8) + 0.1 * S.explosive }; // explMult : part des dégâts du tir infligée par l'explosion
  } else if (S.explosive) {
    expl = { r: (35 + 12 * S.explosive) * (S.bouncyBombs ? 1.4 : 1), mult: 0.3 + 0.1 * S.explosive };
  }

  const bigBoom = isLast && (S.coupDeGrace || S.absoluteZero);
  const lastBoost = isLast && S.lastShot > 0;
  // Dernière balle : bonus réduit avec un chargeur d'une seule balle (chaque tir en profite)
  let dmgMul = lastBoost ? 1 + (magSize() > 1 ? 0.75 : 0.25) * S.lastShot : 1;
  if (G.rageT > 0) dmgMul *= 2; // gadget Rage
  const sizeMul = lastBoost ? 1.6 : 1;

  const gx = player.x + Math.cos(a) * 20, gy = player.y + Math.sin(a) * 20;
  if (weapon.arc) {
    fireArc(dirs, gx, gy, weapon.damage * S.dmg * S.bulletDmg * dmgMul, expl, bigBoom);
    burst(gx, gy, weapon.color, lastBoost ? 8 : 3, 90, 2, 0.15);
    return;
  }
  for (const d of dirs) {
    for (let p = 0; p < pellets; p++) {
      const spread = weapon.spread * S.spreadMult;
      const ang = d + rand(-spread / 2, spread / 2);
      const sp = weapon.speed * BULLET_SPEED_MULT * S.projSpeed * (weapon.pellets > 1 ? rand(0.85, 1.1) : 1);
      spawnBullet({
        x: gx, y: gy, ang, speed: sp,
        dmg: weapon.damage * S.dmg * S.bulletDmg * dmgMul,
        r: weapon.size * S.size * sizeMul,
        bigBoom,
        pierce: weapon.pierce + S.pierce,
        bounce: S.bounce + (weapon.bounce || 0),
        slow: weapon.slow || 0, homing: weapon.homing || 0, arc: !!weapon.bounce,
        life: (weapon.range * S.range) / sp,
        sing: !!weapon.singularity, duck: !!weapon.duck, seek: weapon.seek, rocket: weapon.id === 'seeker', hitMult: weapon.hitMult,
        knock: weapon.knock, critBonus: weapon.crit,
        expl, explodeOnEnd: !!weapon.explosion,
        plasma: weapon.id === 'grenade', // Lance-Plasma : son d'explosion plasma à l'impact
        proc: true, color: lastBoost ? '#ff6e40' : weapon.color,
        own: true, // balle de l'arme du joueur : fait passer le réticule au rouge en touchant
      });
    }
  }
  burst(gx, gy, weapon.color, lastBoost ? 8 : 2, 80, 2, 0.15);
  if (weapon.duck) duckFeathers(a); // Lance Canard : quelques plumes jaillissent du canon
}

/* Plumes du Lance Canard Robotisé : petits ovales jaunes et blancs qui jaillissent du bout du canon en éventail,
 * ralentissent, tournoient et retombent doucement en s'effaçant (particules « feather », updateFx et render) */
const FEATHER_COLORS = ['#ffd23f', '#fff3b0', '#ffffff'];
function duckFeathers(a) {
  const r = player.r * 1.15 * CHAR_SCALE, d = GUN_DRAW.duck;
  // Bout du canon : même placement que l'arme tenue (drawPlayer, drawHeldGun)
  const len = r * 0.4 + (d.box[2] + 0.15) * r * HELD_GUN_SCALE * d.scale;
  const x = player.x + Math.cos(a) * len, y = player.y + r * 0.2 + Math.sin(a) * len;
  const n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n && G.particles.length < 700; i++) {
    const ang = a + rand(-0.7, 0.7), sp = rand(110, 260), life = rand(0.7, 1.15);
    G.particles.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life, max: life,
      color: pick(FEATHER_COLORS), size: rand(4, 6.5), feather: true, rot: rand(0, TAU), spin: rand(-7, 7), ph: rand(0, TAU) });
  }
}

/* Arc Tesla : pas de projectile. Pour chaque direction de tir, l'arc frappe tout de suite
 * l'ennemi le plus proche dans un cône devant l'arme, puis saute vers les ennemis voisins
 * (Ricochet et Perforation ajoutent des sauts, chaque saut fait 15 % de dégâts en moins). */
const ARC_CONE = 0.6; // demi-angle du cône de visée (radians)
function fireArc(dirs, gx, gy, dmg, expl, bigBoom, ally = false) {
  const range = weapon.range * S.range;
  const jumps = weapon.jumps + S.bounce + S.pierce;
  const alpha = ally ? ALLY_SHOT_ALPHA : 1; // arcs de Loane plus discrets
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
        t: 0.1, dur: 0.1, color: weapon.color, w: 2.5, alpha, tesla: true });
      continue;
    }
    firstHits.add(target);
    const hit = new Set();
    let x = gx, y = gy, cur = target, k = dmg;
    for (let j = 0; j <= jumps && cur; j++) {
      hit.add(cur);
      G.bolts.push({ x1: x, y1: y, x2: cur.x, y2: cur.y, t: 0.14, dur: 0.14, color: weapon.color, w: j ? 3 : 4, alpha, tesla: true });
      if (j === 0) { playSfx(allySfx('miniHit', ally)); if (!ally) G.reticleHit = 1; } // l'arc de Tatoune touche : réticule rouge un instant
      const cx = cur.x, cy = cur.y;
      const hd = Math.hypot(cx - x, cy - y) || 1; // point d'impact : bord de l'ennemi, côté d'où vient l'arc
      dealDamage(cur, k, { proc: true, electric: true, knock: weapon.knock, kx: cx - x, ky: cy - y, critBonus: weapon.crit, color: weapon.color,
        hx: cx - (cx - x) / hd * cur.r * 0.7, hy: cy - (cy - y) / hd * cur.r * 0.7 });
      if (expl) explode(cx, cy, expl.r, k * expl.mult, { burn: S.combustion && S.burn > 0 });
      if (bigBoom && j === 0) lastBulletBoom(cx, cy, k);
      burst(cx, cy, weapon.color, 3, 120, 2, 0.2);
      x = cx; y = cy;
      k *= 0.85;
      cur = nearestEnemy(x, y, weapon.chainRange, hit);
    }
  }
}

/* Canards robots (Lance Canard Robotisé) : propulsés d'un coup, tout droit dans l'axe de visée, à grande vitesse,
 * puis ils freinent en douceur jusqu'à une marche lente et se dandinent vers l'ennemi le plus proche.
 * Vitesse = marche + (propulsion - marche) × e^(-âge / freinage). La durée de vie est allongée pour garder la portée de l'arme. */
const DUCK_LAUNCH = 3;      // vitesse de propulsion (× vitesse de l'arme)
const DUCK_WALK = 0.6;      // vitesse de marche ensuite (× vitesse de l'arme)
const DUCK_BRAKE = 0.1;     // temps de freinage (s) : plus petit = coup d'arrêt plus sec
const DUCK_STRAIGHT = 0.22; // pendant la propulsion, pas de guidage : il file droit (s)
/* Missiles (Lance Missile Téléguidé) : ils partent lentement puis accélèrent sans cesse.
 * Vitesse = vitesse de l'arme × (ROCKET_TOP - (ROCKET_TOP - ROCKET_START) × e^(-âge / ROCKET_RAMP)).
 * La durée de vie est ajustée pour garder la même portée. */
const ROCKET_START = 0.12;  // vitesse au départ (× vitesse de l'arme)
const ROCKET_TOP = 1.7;     // vitesse vers laquelle il accélère (× vitesse de l'arme)
const ROCKET_OFFSCREEN = 30; // un missile qui dépasse le bord de l'écran de plus de 30 px disparaît, sans exploser
const ROCKET_RAMP = 0.45;   // temps d'accélération (s) : plus grand = montée en vitesse plus lente
function spawnBullet(o) {
  if (G.bullets.length > 2000) return;
  if (o.rocket) { // départ lent, accélération ensuite (updateBullets)
    o = { ...o, top: o.speed * ROCKET_TOP, speed: o.speed * ROCKET_START,
      life: o.life / ROCKET_TOP + (1 - ROCKET_START / ROCKET_TOP) * ROCKET_RAMP };
  }
  if (o.duck) { // propulsion : départ à grande vitesse, marche ensuite (updateBullets)
    o = { ...o, walk: o.speed * DUCK_WALK, speed: o.speed * DUCK_LAUNCH,
      life: Math.max(0.5, (o.life - (DUCK_LAUNCH - DUCK_WALK) * DUCK_BRAKE) / DUCK_WALK) };
  }
  G.bullets.push({
    x: o.x, y: o.y, vx: Math.cos(o.ang) * o.speed, vy: Math.sin(o.ang) * o.speed,
    r: o.r, dmg: o.dmg, pierce: o.pierce || 0, bounce: o.bounce || 0, life: o.life,
    knock: o.knock || 0, critBonus: o.critBonus || 0,
    expl: o.expl || null, explodeOnEnd: !!o.explodeOnEnd, plasma: !!o.plasma, ally: !!o.ally, // ally : tir de Loane (sons plus faibles)
    proc: !!o.proc, drone: !!o.drone, color: o.color || '#fff', bigBoom: !!o.bigBoom,
    slow: o.slow || 0, homing: o.homing || 0, arc: !!o.arc,
    sing: !!o.sing, // Canon à Singularité : devient un trou noir (spawnWell)
    duck: !!o.duck, seek: o.seek || 300, ph: Math.random() * TAU, // canard robot (Lance Canard Robotisé) : repère les ennemis jusqu'à seek px
    age: 0, walk: o.walk || 0, // canard : temps depuis le tir et vitesse de marche
    rocket: !!o.rocket, top: o.top || 0, // missile : accélère jusqu'à top
    hitMult: o.hitMult ?? 1, // part des dégâts infligée par l'impact direct (Lance-Plasma : presque rien, l'explosion fait le reste)
    hit: o.hit || new Set(), dead: false, own: !!o.own, alpha: o.alpha || 1,
  });
}

/* =====================================================================
 *  Ennemis
 * ===================================================================== */
function hpScale() {
  if (G.mode === 'survivor') return survivorMult(); // Survivor : progression exponentielle (modes.js)
  const w = G.wave - 1;
  return 1 + w * 0.04; // progression très douce des PV (+4 % par vague)
}
// Vitesse et dégâts des ennemis selon l'avancée de la partie
const speedScale = () => (G.mode === 'survivor' ? survivorSpeed() : 1 + Math.min(0.3, (G.wave - 1) * 0.015));
const dmgScale = () => (G.mode === 'survivor' ? survivorDmg() : 1 + (G.wave - 1) * 0.06);

function spawnEnemy(key, x, y) {
  const T = ENEMY_TYPES[key];
  if (!T.boss && G.enemies.length >= MAX_ENEMIES) return null; // limite atteinte : seuls les boss apparaissent encore
  if (WORLD.arena) { // arène : jamais derrière le mur, ni dans un obstacle
    const r = T.r * CHAR_SCALE, L = WORLD.arena - r - 4;
    x = clamp(x, -L, L); y = clamp(y, -L, L);
    const p = freeSpot(x, y, r);
    if (p) { x = p.x; y = p.y; }
  }
  let hp = T.hp * (T.dummy ? 1 : hpScale());
  // Les boss gagnent +15% de PV à chaque apparition (en plus de la progression normale)
  if (T.boss && !T.final && G.mode === 'story') hp *= 1 + (G.wave / 5 - 1) * 0.15;
  if (T.boss && G.mode === 'story') hp *= 1 + STORY_RAMP_BOSS_HP * (G.ramp || 0); // plus résistants après chaque victoire
  const e = {
    id: nextId++, type: T, key, x, y, r: T.r * CHAR_SCALE,
    hp, maxHp: hp,
    speed: T.speed * ENEMY_SPEED_MULT * (T.boss ? 1 : CLONE_SPEED_MULT) * rand(0.9, 1.1) * speedScale(),
    dmg: T.dmg * dmgScale(),
    xp: T.xp, kx: 0, ky: 0, flash: 0,
    burnT: 0, burnDps: 0, burnTick: 0, slowT: 0, slowF: 0, iceT: 0, iceCd: 0, frostTick: 0, orbCd: 0,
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
  const d = Math.hypot(WW, WH) / 2 + 60;
  // Arène : on cherche une direction qui tombe dans l'arène (hors écran) ; sinon, contre le mur le plus proche
  let x = 0, y = 0;
  for (let k = 0; k < 12; k++) {
    const a = rand(0, TAU);
    x = player.x + Math.cos(a) * d; y = player.y + Math.sin(a) * d;
    if (inArena(x, y)) break;
  }
  return spawnEnemy(key, x, y);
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
    showBanner(`Vague ${G.wave} — ${ENEMY_TYPES.valentin.name} entre en scène !`, true);
    catEvent('final');
  } else if (G.wave % 5 === 0) {
    const key = bossForWave(G.wave);
    spawnAtEdge(key);
    playSfx('boss');
    showBanner(`Vague ${G.wave} — ${ENEMY_TYPES[key].name} arrive !`, true);
    catEvent('boss');
  } else {
    showBanner('Vague ' + G.wave);
    catEvent('wave');
  }
  // Horde : un cercle d'ennemis qui se referme
  if (G.wave >= 3) {
    const key = pick(['minival', 'runner']);
    const n = Math.round(Math.min(HORDE_MAX, HORDE_BASE + G.wave) * rampEnemies()); // plus grands après chaque victoire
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
    // Après chaque victoire en Histoire, renforts un peu plus fréquents (rampEnemies)
    G.spawnTimer += Math.max(SPAWN_MIN_INTERVAL, 1.1 * Math.pow(SPAWN_DECAY, G.wave - 1)) * (G.finalStarted ? 2 : 1) / rampEnemies();
    if (G.enemies.length < MAX_ENEMIES) {
      const count = Math.min(SPAWN_MAX_PER_TICK, 1 + Math.floor((G.wave - 1) / SPAWN_GROUP_EVERY));
      for (let i = 0; i < count; i++) spawnAtEdge(pickEnemyType());
    }
  }
}

// Lueur des projectiles ennemis : dessinée une seule fois, puis recopiée sous chacun (bien plus léger qu'un flou)
let foeHaloImg = null;
function foeShotHalo() {
  if (foeHaloImg) return foeHaloImg;
  const c = document.createElement('canvas'), R = 64;
  c.width = c.height = R * 2;
  const g = c.getContext('2d'), grad = g.createRadialGradient(R, R, 0, R, R, R);
  // Dégradé très progressif : la lueur se fond dans le décor, sans bord visible
  for (const [at, a] of [[0, .36], [.2, .27], [.4, .16], [.6, .075], [.8, .022], [1, 0]]) grad.addColorStop(at, `rgba(255, 34, 34, ${a})`);
  g.fillStyle = grad;
  g.fillRect(0, 0, R * 2, R * 2);
  return (foeHaloImg = c);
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
    showBanner('Valentin passe en surcharge !', true);
    burst(e.x, e.y, '#22e4ff', 40, 380, 4, 0.6);
  }
  const fast = e.overload ? 0.65 : 1;

  // Téléportation près du joueur
  e.tpT -= dt;
  if (e.tpT <= 0 && e.atk !== 'spiral') {
    e.tpT = T.teleportEvery * fast;
    burst(e.x, e.y, '#b388ff', 24, 300, 4, 0.5);
    const p = teleportSpot(e, 260, 360); // dans l'arène, hors des obstacles (sinon il reste où il est)
    if (p) { e.x = p.x; e.y = p.y; }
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
    if (e.atkT <= 0) { e.atk = null; e.atkT = 2.2 * fast; }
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
  const n = T.fanCount + (e.overload ? 2 : 0);
  for (let k = 0; k < n; k++) {
    shootEnemyBullet(e.x, e.y, base + (k - (n - 1) / 2) * 0.13, T.bulletSpeed * 1.25, dmg);
  }
  if (e.overload) {
    const m = 12, off = rand(0, TAU);
    for (let k = 0; k < m; k++) shootEnemyBullet(e.x, e.y, off + (k / m) * TAU, T.bulletSpeed * 0.8, dmg);
  }
  e.atkT = 1.8 * fast;
}

function updateEnemies(dt) {
  const dmgK = dmgScale();
  for (let i = 0; i < G.enemies.length; i++) {
    const e = G.enemies[i];
    if (e.dead) continue;
    const T = e.type;

    e.flash -= dt;
    e.orbCd -= dt;
    if (e.slowT > 0) e.slowT -= dt;
    if (e.iceT > 0) e.iceT -= dt;
    if (e.iceCd > 0) e.iceCd -= dt;

    // Engelures : un ennemi ralenti perd des PV
    if (S.frostDot && e.slowT > 0) {
      e.frostTick -= dt;
      if (e.frostTick <= 0) {
        e.frostTick = 0.5;
        dealDamage(e, (1.5 + 1.5 * S.frostDot) * S.dmg, { canCrit: false, color: '#9be8ff' });
        if (e.dead) continue;
      }
    }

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

    if (T.dummy) { updateDummy(e, dt); continue; } // mannequin de la salle d'entraînement (sandbox.js)
    if (G.freezeT > 0) continue; // Activateur temporel : figé (ni mouvement, ni attaque, ni contact)
    if (e.iceT > 0) { e.kx = e.ky = 0; continue; } // Cryostase : pris dans la glace, même effet sur lui seul

    const dx = player.x - e.x, dy = player.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = dx / d, ny = dy / d;
    if (T.chaseTp && chaseTeleport(e, dt, d)) continue;
    const sp = e.speed * (e.slowT > 0 ? 1 - e.slowF : 1);
    let vx = nx * sp, vy = ny * sp;

    if (T.ranged) {
      if (d < T.range * 0.7) { vx = -nx * sp * 0.6; vy = -ny * sp * 0.6; }
      else if (d < T.range) { vx = -ny * sp * 0.5 * e.strafe; vy = nx * sp * 0.5 * e.strafe; }
      e.shootT -= dt;
      if (e.shootT <= 0 && d < T.range + 100) {
        e.shootT = T.shootEvery * rand(0.85, 1.15);
        shootEnemyBullet(e.x, e.y, Math.atan2(dy, dx), T.bulletSpeed, T.bulletDmg * dmgK);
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
          shootEnemyBullet(e.x, e.y, off + (k / n) * TAU, T.bulletSpeed, T.bulletDmg * dmgK);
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
            shootEnemyBullet(e.x, e.y, base + (k - (n - 1) / 2) * 0.16, T.bulletSpeed, T.bulletDmg * dmgK);
          }
        }
      }
    } else if (T.pattern === 'final') {
      updateFinalBoss(e, dt, nx, ny, d, dmgK);
      if (e.atk === 'spiral') { vx *= 0.3; vy *= 0.3; } // ralentit pendant qu'il incante
    }
    if (G.fleeT > 0) { vx = -nx * sp; vy = -ny * sp; } // Chaussette puante : tout le monde fuit

    e.x += (vx + e.kx) * dt;
    e.y += (vy + e.ky) * dt;
    if (T.boss) bossSmash(e); // caisses et murs ne l'arrêtent pas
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
      if (c) collideCircle(e, e.r); // bousculé par la foule : jamais poussé dans une caisse, un mur ou derrière le mur d'enceinte
    }

    // Contact avec le joueur
    if (d < e.r + player.r) damagePlayer(e.dmg);

    // Trop loin : on le replace près du joueur
    if (d > 1900 && !T.boss) {
      const R = Math.hypot(WW, WH) / 2 + 60;
      const p = teleportSpot(e, R, R);
      if (p) { e.x = p.x; e.y = p.y; }
    }
    arenaClamp(e, e.r); // sécurité : jamais derrière le mur d'enceinte
  }
}

/* Un boss détruit les caisses et les murs qu'il touche (les ravins l'arrêtent toujours) */
function bossSmash(e) {
  for (const o of smashObstacles(e.x, e.y, e.r + 2)) {
    const colors = o.kind === 'crate' ? ['#5b6773', '#3d4651', '#c5cfdb'] : ['#4f5b66', '#78909c', '#263238'];
    // Débris sur toute la longueur de l'obstacle
    const n = Math.max(1, Math.round(Math.max(o.w, o.h) / 55));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const x = o.w >= o.h ? o.x + o.w * t : o.x + o.w / 2, y = o.w >= o.h ? o.y + o.h / 2 : o.y + o.h * t;
      burst(x, y, colors[0], 9, 300, 6, 0.7);
      burst(x, y, colors[1], 6, 220, 4, 0.6);
      burst(x, y, colors[2], 3, 160, 3, 0.4);
    }
    G.shake = Math.min(14, G.shake + 7);
    playSfx(o.kind === 'crate' ? 'hitCrate' : 'hitWall');
  }
}

/* Thérèse et Jéjé (chaseTp) : si le joueur les sème, ils se téléportent près de lui.
 * Il faut rester loin (bien hors de l'écran) pendant BOSS_TP_DELAY secondes ; à l'arrivée,
 * le boss laisse un court répit avant d'attaquer. Renvoie true s'il vient de se téléporter. */
const BOSS_TP_MARGIN = 150;  // distance au-delà du coin de l'écran
const BOSS_TP_DELAY = 1;     // secondes
const BOSS_TP_REST = 1.2;    // répit à l'arrivée (secondes)
function chaseTeleport(e, dt, d) {
  if (d < Math.hypot(WW, WH) / 2 + BOSS_TP_MARGIN || e.chargeState || G.fleeT > 0) { e.farT = 0; return false; }
  e.farT = (e.farT || 0) + dt;
  if (e.farT < BOSS_TP_DELAY) return false;
  e.farT = 0;
  const color = e.type.accent || '#90a4ae';
  burst(e.x, e.y, color, 24, 300, 4, 0.5);
  const p = teleportSpot(e, 420, 500); // visible à l'écran, mais jamais sur le joueur, ni dehors, ni dans un obstacle
  if (!p) { e.farT = BOSS_TP_DELAY * 0.8; return false; } // pas de place : on réessaie un peu plus tard
  e.x = p.x; e.y = p.y;
  burst(e.x, e.y, '#22e4ff', 24, 300, 4, 0.5);
  G.rings.push({ x: e.x, y: e.y, maxR: 180, t: 0, dur: 0.4, color: '#22e4ff' });
  G.shake = Math.min(14, G.shake + 5);
  e.shootT = Math.max(e.shootT, BOSS_TP_REST);
  e.summonT = Math.max(e.summonT, BOSS_TP_REST);
  e.chargeCd = Math.max(e.chargeCd, BOSS_TP_REST);
  return true;
}

/* Point d'arrivée d'une téléportation : à une distance entre rMin et rMax du joueur, dans l'arène et hors des obstacles.
 * Plusieurs directions sont essayées ; null si aucune ne convient (l'ennemi reste alors où il est). */
function teleportSpot(e, rMin, rMax) {
  for (let k = 0; k < 16; k++) {
    const a = rand(0, TAU), R = rand(rMin, rMax);
    const p = freeSpot(player.x + Math.cos(a) * R, player.y + Math.sin(a) * R, e.r);
    if (p && Math.hypot(p.x - player.x, p.y - player.y) >= rMin * 0.7) return p; // pas collé au joueur après le recadrage
  }
  return null;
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
    if (S.fracture && e.slowT > 0) { cc += 0.1 * S.fracture; cm += 0.1 * S.fracture; }
    if (Math.random() < cc) { crit = true; amount *= cm; }
  }
  amount *= S.heavy; // Calibre lourd : tous les dégâts infligés, quelle qu'en soit la source
  if (S.bossSlayer && e.type.boss) amount *= 1 + 0.2 * S.bossSlayer;
  if (S.shatter && e.slowT > 0) amount *= 1 + 0.15 * S.shatter;
  if (S.iceBreaker && e.iceT > 0) amount *= 1 + 0.25 * S.iceBreaker;
  if (S.pyre && e.burnT > 0) amount *= 1 + 0.15 * S.pyre;
  if (S.highVoltage && o.electric) amount *= 1 + 0.3 * S.highVoltage;

  e.hp -= amount;
  e.flash = 0.07;
  // Écrasement (drawEnemy) : relancé à chaque coup, sauf en plein milieu du précédent (tirs très rapides : il garde son rythme)
  if (!(G.time - (e.hitT ?? -9) < HIT_SQUASH_DUR * 0.6)) {
    e.hitT = G.time; e.hitRot = Math.random() * TAU; // hitRot : orientation de l'étoile d'impact
    e.starT = boomSlot() ? G.time : null; // étoile seulement s'il reste de la place (MAX_BOOMS) ; l'écrasement, lui, a toujours lieu
    // Point touché (balles, arcs), gardé par rapport à l'ennemi : sur un boss, l'étoile apparaît là (drawBossHitStar)
    if (o.hx != null) { e.hitDx = (o.hx - e.x) * 0.8; e.hitDy = (o.hy - e.y) * 0.8; } else e.hitDx = null;
  }
  if (e.type.dummy) trainingHit(e, amount, crit); // compteur de DPS (sandbox.js)
  if (crit) addDmgText(e.x, e.y - e.r, Math.round(amount), '#ffeb3b', 26);
  else addDmgText(e.x, e.y - e.r, Math.round(amount), o.color || '#ffffff', 19);

  if (o.knock && !e.type.boss) {
    const kx = o.kx || 0, ky = o.ky || 0;
    const l = Math.hypot(kx, ky) || 1;
    const k = o.knock * (e.type.kbRes ?? 1);
    e.kx = clamp(e.kx + (kx / l) * k, -700, 700);
    e.ky = clamp(e.ky + (ky / l) * k, -700, 700);
  }

  if (o.proc || o.procLite) {
    if (S.frostbite && e.slowT > 0 && Math.random() < 0.04 + 0.04 * S.frostbite) freeze(e); // avant applySlow : il doit déjà être ralenti
    if (S.burn) applyBurn(e, amount);
    if (S.slow) applySlow(e);
  }
  if (o.proc) {
    if (S.lifesteal && Math.random() < 0.04 * S.lifesteal) heal(1);
    if (S.chain && !o.isChain && Math.random() < 0.10 + 0.05 * S.chain) {
      chainLightning(e, amount * 0.6, 2 + S.chain + (S.overload ? 2 : 0));
    }
  }

  if (S.execute && !e.type.boss && !e.type.dummy && e.hp > 0 && e.hp < e.maxHp * 0.15) {
    e.hp = 0; // atout Exécution : achevé sans texte au-dessus de lui
  }
  if (e.type.dummy && e.hp <= 0) e.hp = e.maxHp; // un mannequin ne tombe jamais : il se répare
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

// Gel (Cryostase, Zéro absolu) : les boss y résistent, les autres aussi pendant ICE_RESIST s après avoir dégelé
const ICE_TIME = 1, ICE_RESIST = 2;
function freeze(e) {
  if (e.type.boss || e.iceCd > 0) return;
  e.iceT = ICE_TIME;
  e.iceCd = ICE_TIME + ICE_RESIST;
  burst(e.x, e.y, '#b3f0ff', 6, 140, 3, 0.35);
}

// Bloc de glace autour d'un ennemi gelé (il tremble juste avant de céder)
function drawIce(e) {
  const r = e.r * 1.35, x = e.x + (e.iceT < 0.25 ? Math.sin(ANIM_T * 70) * 1.5 : 0), y = e.y - e.r * 0.15;
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (k + 0.5) / 6 * TAU, R = r * (k % 2 ? 1.1 : 0.95);
    ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(127,220,255,0.45)'; ctx.fill();
  ctx.strokeStyle = '#d8f7ff'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.beginPath(); // reflets
  ctx.moveTo(x - r * 0.55, y - r * 0.05); ctx.lineTo(x - r * 0.1, y - r * 0.6);
  ctx.moveTo(x - r * 0.4, y + r * 0.3); ctx.lineTo(x - r * 0.15, y);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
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

// Explosion de la dernière balle : Coup de grâce (feu) et/ou Zéro absolu (glace)
function lastBulletBoom(x, y, dmg) {
  if (S.absoluteZero) explode(x, y, 140, dmg * 0.8, { slow: true, freeze: true, knock: 0, color: '#9be8ff' });
  if (S.coupDeGrace) explode(x, y, 120, dmg * 1.2, { burn: true, knock: 350, color: '#ff6e40' });
}

// o.sfx : son de l'explosion (par défaut « explosion » ; le Lance-Plasma a le sien)
/* Explosion qui grandit (Lance-Plasma) : l'onde s'étend du centre jusqu'à son rayon en PLASMA_GROW s
 * (vite au début puis plus doucement), touche chaque ennemi une fois quand elle l'atteint, puis s'efface. */
const PLASMA_GROW = 0.22; // durée de l'expansion (s)
const BLAST_FADE = 0.2;   // effacement une fois l'onde à sa taille maximale (s)
const blastRadius = r => r.maxR * (1 - (1 - Math.min(1, r.t / r.grow)) ** 3);
function updateBlast(r) {
  const { dmg, o, hit } = r.blast, R = blastRadius(r);
  const near = grid.query(r.x, r.y, R);
  for (let i = 0; i < near.length; i++) {
    const e = near[i];
    if (e.dead || hit.has(e) || dist2(r.x, r.y, e.x, e.y) > (R + e.r) * (R + e.r)) continue;
    hit.add(e);
    dealDamage(e, dmg, { canCrit: false, knock: o.knock ?? 120, kx: e.x - r.x, ky: e.y - r.y, color: '#ffcc80' });
    if (o.burn && !e.dead) applyBurn(e, dmg);
    if (o.slow && !e.dead) applySlow(e);
    if (o.freeze && !e.dead) freeze(e);
  }
}
function explode(x, y, r, dmg, o) {
  o = o || {};
  playSfx(o.sfx || 'explosion');
  if (S.shapedCharge) { r *= 1 + 0.2 * S.shapedCharge; dmg *= 1 + 0.15 * S.shapedCharge; } // Charge creuse
  burst(x, y, o.color || '#ffb74d', Math.min(18, 6 + r / 10), r * 2.5, 3, 0.4);
  G.shake = Math.min(14, G.shake + r / 40);
  if (o.grow) { // onde qui s'agrandit : les dégâts suivent son front (updateBlast)
    G.rings.push({ x, y, maxR: r, t: 0, dur: o.grow + BLAST_FADE, grow: o.grow, color: o.color || '#ffb74d',
      blast: { dmg, o, hit: new Set() } });
    return;
  }
  G.rings.push({ x, y, maxR: r, t: 0, dur: 0.3, color: o.color || '#ffb74d' });
  const near = grid.query(x, y, r);
  for (let i = 0; i < near.length; i++) {
    const e = near[i];
    if (e.dead) continue;
    if (dist2(x, y, e.x, e.y) <= (r + e.r) * (r + e.r)) {
      dealDamage(e, dmg, { canCrit: false, knock: o.knock ?? 120, kx: e.x - x, ky: e.y - y, color: '#ffcc80' });
      if (o.burn && !e.dead) applyBurn(e, dmg);
      if (o.slow && !e.dead) applySlow(e);
      if (o.freeze && !e.dead) freeze(e);
    }
  }
}

function killEnemy(e) {
  if (e.dead) return;
  e.dead = true;
  G.kills++;
  if (G.mode === 'survivor') survivorKill(e); // score (modes.js)
  const T = e.type;
  if (T.key) (G.typeKills ||= {})[T.key] = (G.typeKills[T.key] || 0) + 1; // succès : vaincus par type
  if (T.boss && G.mode === 'story' && !G.testEnd) unlockBossGadgets(T.key); // gadgets.js
  dropXp(e.x, e.y, e.xp);
  if (G.kills % 150 === 0) catEvent('kills');
  burst(e.x, e.y, T.accent || T.color, T.boss ? 40 : 8, T.boss ? 400 : 170, 3, 0.5);
  addDeathStar(e); // étoile « BOOM » à l'endroit où il est tombé

  if (Math.random() < (T.boss ? 1 : 0.012)) pushPickup({ x: e.x + rand(-20, 20), y: e.y, kind: 'heart', t: 0 });
  if (Math.random() < (T.boss ? 1 : 0.004)) pushPickup({ x: e.x + rand(-20, 20), y: e.y, kind: 'magnet', t: 0 });

  if (S.scavenger && player.reloadT <= 0 && Math.random() < 0.35) {
    player.ammo = Math.min(magSize(), player.ammo + 1);
  }
  if (S.trophy && Math.random() < 0.08 * S.trophy) heal(3);
  if (S.gadgetRecharge) player.gadgetCd -= 0.15 * S.gadgetRecharge; // Batterie de combat
  if (S.combustion && e.burnT > 0) explode(e.x, e.y, 75, 8 + e.burnDps * 1.5, { burn: true, color: '#ff7043' });
  if (S.avalanche && e.slowT > 0) explode(e.x, e.y, 75, (8 + 4 * S.slow) * S.dmg, { slow: true, color: '#9be8ff' });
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
    if (b.duck) { // canard : il freine de sa vitesse de propulsion jusqu'à sa vitesse de marche
      b.age += dt;
      const sp = b.walk * (1 + (DUCK_LAUNCH / DUCK_WALK - 1) * Math.exp(-b.age / DUCK_BRAKE)), cur = Math.hypot(b.vx, b.vy) || 1;
      b.vx *= sp / cur; b.vy *= sp / cur;
    }
    if (b.rocket) { // missile : il accélère de plus en plus
      b.age += dt;
      const sp = b.top * (1 - (1 - ROCKET_START / ROCKET_TOP) * Math.exp(-b.age / ROCKET_RAMP)), cur = Math.hypot(b.vx, b.vy) || 1;
      b.vx *= sp / cur; b.vy *= sp / cur;
    }
    if (b.homing && !(b.duck && b.age < DUCK_STRAIGHT)) steerHoming(b, dt); // canard propulsé : il file droit
    // Sous-pas pour éviter que les balles rapides traversent les ennemis
    const stepLen = Math.hypot(b.vx, b.vy) * dt;
    const steps = Math.max(1, Math.ceil(stepLen / 12));
    const sdt = dt / steps;
    for (let s = 0; s < steps && !b.dead; s++) {
      b.x += b.vx * sdt;
      b.y += b.vy * sdt;
      const ob = blocksBullet(b.x, b.y);
      if (ob) {
        if (ob.kind === 'crate' && hitCrate(ob, b.x, b.y)) {
          // Caisse cassée : éclats de bois
          const cx = ob.x + ob.w / 2, cy = ob.y + ob.h / 2;
          burst(cx, cy, '#5b6773', 18, 300, 6, 0.7);
          burst(cx, cy, '#3d4651', 12, 220, 4, 0.6);
          burst(cx, cy, '#c5cfdb', 6, 160, 3, 0.4);
          G.shake = Math.min(14, G.shake + 4);
          playSfx('hitCrate');
        } else {
          burst(b.x, b.y, ob.kind === 'crate' ? '#8794a3' : '#bcaaa4', ob.kind === 'crate' ? 4 : 2, 110, 2.5, 0.25);
        }
        if (b.sing) { b.x -= b.vx * sdt; b.y -= b.vy * sdt; } // le trou noir s'ouvre devant l'obstacle
        b.life = 0; // fin de course (les grenades explosent contre l'obstacle)
        break;
      }
      const near = grid.query(b.x, b.y, b.r);
      for (let j = 0; j < near.length; j++) {
        const e = near[j];
        if (e.dead || b.hit.has(e)) continue;
        if (dist2(b.x, b.y, e.x, e.y) < (b.r + BULLET_HITBOX + e.r) * (b.r + BULLET_HITBOX + e.r)) {
          if (b.sing) { b.life = 0; break; } // la sphère s'arrête sur le premier ennemi touché
          onBulletHit(b, e);
          if (b.dead) break;
        }
      }
      if (b.sing && b.life <= 0) break;
    }
    if (!b.dead && b.life <= 0 && b.sing) { spawnWell(b); b.dead = true; continue; }
    if (!b.dead && b.rocket && !onScreen(b.x, b.y, ROCKET_OFFSCREEN)) { b.dead = true; continue; } // missile sorti de l'écran : disparaît sans exploser
    if (!b.dead && b.life <= 0) {
      if (b.explodeOnEnd && b.expl) { explode(b.x, b.y, b.expl.r, b.dmg * b.expl.mult, { burn: S.combustion && S.burn > 0, sfx: allySfx(b.plasma ? 'plasmaBoom' : 'explosion', b.ally), color: b.plasma ? b.color : undefined, grow: b.plasma ? PLASMA_GROW : 0 }); }
      b.dead = true;
    }
  }
  compact(G.bullets);
}

/* Canon à Singularité : la sphère devient un trou noir qui aspire et blesse les ennemis, puis implose.
 * Par tir : WELL_TICK_MULT × dégâts toutes les WELL_TICK s pendant WELL_DUR s, puis WELL_BOOM_MULT × dégâts. */
const WELL_DUR = 2;          // durée du trou noir (s)
const WELL_R = 220;          // rayon d'aspiration (× Taille des projectiles)
const WELL_PULL = 140;       // vitesse d'aspiration au bord (px/s), plus forte près du centre
const WELL_TICK = 0.25;      // intervalle des dégâts continus (s)
const WELL_TICK_MULT = 0.3;  // dégâts d'un tic (× dégâts du tir)
const WELL_BOOM_MULT = 1.5;  // implosion finale (× dégâts du tir)
const WELL_MAX = 10;         // trous noirs simultanés au plus (performance)
const WELL_SHOT_MULT = (WELL_DUR / WELL_TICK) * WELL_TICK_MULT + WELL_BOOM_MULT; // pour le score de puissance

function spawnWell(b) {
  if (G.wells.length >= WELL_MAX) G.wells.shift().t = WELL_DUR; // le plus ancien implose tout de suite
  G.wells.push({
    x: b.x, y: b.y, t: 0, tick: 0, dmg: b.dmg, color: b.color, alpha: b.alpha,
    R: WELL_R * (b.r / (weapon.size || 13)), expl: b.expl, bigBoom: b.bigBoom, own: b.own, ally: b.ally, ang: rand(0, TAU),
    tilt: rand(-0.6, 0.6), // inclinaison du disque d'accrétion (drawWells)
  });
  burst(b.x, b.y, b.color, 8, 160, 2.5, 0.3);
  playSfx(allySfx('hole', b.ally));
}

function updateWells(dt) {
  for (let i = 0; i < G.wells.length; i++) {
    const w = G.wells[i];
    w.t += dt;
    w.ang += dt * 5;
    const near = grid.query(w.x, w.y, w.R);
    // Aspiration (les boss résistent)
    if (w.t < WELL_DUR && G.freezeT <= 0) {
      for (const e of near) {
        if (e.dead || e.type.boss) continue;
        const dx = w.x - e.x, dy = w.y - e.y, d = Math.hypot(dx, dy);
        if (d > w.R + e.r || d < 6) continue;
        const step = Math.min(d - 4, WELL_PULL * (1.4 - 0.8 * d / w.R) * dt);
        e.x += (dx / d) * step; e.y += (dy / d) * step;
        arenaClamp(e, e.r);
      }
    }
    // Dégâts continus
    w.tick -= dt;
    if (w.t < WELL_DUR && w.tick <= 0) {
      w.tick += WELL_TICK;
      let touched = false;
      for (const e of near) {
        if (e.dead || dist2(w.x, w.y, e.x, e.y) > (w.R + e.r) ** 2) continue;
        dealDamage(e, w.dmg * WELL_TICK_MULT, { canCrit: false, knock: 0, color: w.color });
        touched = true;
      }
      if (touched && w.own) G.reticleHit = 1;
    }
    // Implosion
    if (w.t >= WELL_DUR && !w.done) {
      w.done = true;
      explode(w.x, w.y, w.R * 0.7, w.dmg * WELL_BOOM_MULT, { color: w.color, knock: 160, sfx: allySfx('explosion', w.ally) });
      if (w.expl) explode(w.x, w.y, w.expl.r, w.dmg * w.expl.mult, { burn: S.combustion && S.burn > 0, sfx: allySfx('explosion', w.ally) });
      if (w.bigBoom) lastBulletBoom(w.x, w.y, w.dmg);
      burst(w.x, w.y, '#ffffff', 10, 260, 3, 0.35);
    }
  }
  for (let i = G.wells.length - 1; i >= 0; i--) if (G.wells[i].done) G.wells.splice(i, 1);
}

/* Trou noir, sans flou ni dégradé (léger pour un petit portable) :
 * - zone d'aspiration au bord en pointillés qui tournent ;
 * - deux ondes qui se resserrent vers le centre, puis trois spirales ;
 * - débris (WELL_DEBRIS traits courts, tous dans un seul tracé) happés en spirale ;
 * - disque d'accrétion incliné : sa moitié arrière passe derrière le cœur, sa moitié avant devant ;
 * - à la fin, le cœur se contracte et blanchit juste avant l'implosion. */
const WELL_DEBRIS = 14;
const frac = v => v - Math.floor(v);
function drawWells() {
  for (const w of G.wells) {
    if (!onScreen(w.x, w.y, w.R)) continue;
    const k = w.t / WELL_DUR, grow = Math.min(1, w.t / 0.15), fade = k > 0.85 ? 1 - (k - 0.85) / 0.15 : 1;
    const end = k > 0.8 ? (k - 0.8) / 0.2 : 0;   // 0 → 1 pendant la contraction finale
    const A = w.alpha * fade, R = w.R * grow;
    const core = 16 * grow * (1 + Math.sin(G.time * 14) * 0.08) * (1 - end * 0.6);
    const tilt = w.tilt || 0, dw = core * 2.7, dh = core * 0.85; // demi-axes du disque d'accrétion
    ctx.save();
    ctx.lineCap = 'round';
    // Zone d'aspiration : voile très léger, bord en pointillés qui tournent
    ctx.fillStyle = w.color; ctx.globalAlpha = 0.07 * A;
    circle(w.x, w.y, R); ctx.fill();
    ctx.strokeStyle = w.color; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.45 * A;
    ctx.setLineDash([10, 9]); ctx.lineDashOffset = -w.ang * 14;
    circle(w.x, w.y, R); ctx.stroke();
    ctx.setLineDash([]);
    // Ondes qui se resserrent vers le cœur (de plus en plus nettes en approchant)
    for (let q = 0; q < 2; q++) {
      const f = frac(w.t * 0.9 + q * 0.5);
      ctx.globalAlpha = 0.4 * f * A; ctx.lineWidth = 1 + f * 2;
      circle(w.x, w.y, R * (1 - f) + core * f); ctx.stroke();
    }
    // Spirales
    ctx.globalAlpha = 0.5 * A; ctx.lineWidth = 3;
    for (let sp = 0; sp < 3; sp++) {
      const a0 = w.ang + sp * TAU / 3;
      ctx.beginPath();
      for (let j = 0; j <= 8; j++) {
        const t = j / 8, r = R * 0.85 * (1 - t * 0.8), an = a0 + t * 2.4;
        const px = w.x + Math.cos(an) * r, py = w.y + Math.sin(an) * r;
        j ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.stroke();
    }
    // Débris happés : chacun descend en spirale du bord vers le cœur, puis repart du bord
    ctx.beginPath();
    for (let i = 0; i < WELL_DEBRIS; i++) {
      const f = frac(w.t * 1.2 + i * 0.618), base = i * 2.39996 + w.ang * 0.3;
      const pt = g => { const r = core + (R * 0.95 - core) * (1 - g) ** 1.5, an = base + g * 3.2;
        return [w.x + Math.cos(an) * r, w.y + Math.sin(an) * r]; };
      const [x1, y1] = pt(Math.max(0, f - 0.07)), [x2, y2] = pt(f);
      ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    }
    ctx.strokeStyle = WELL_DEBRIS_COLOR; ctx.globalAlpha = 0.85 * A; ctx.lineWidth = 2;
    ctx.stroke();
    // Disque d'accrétion : moitié arrière (derrière le cœur)
    const disk = (from, to, a) => {
      ctx.globalAlpha = a * A;
      ctx.strokeStyle = w.color; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.ellipse(w.x, w.y, dw, dh, tilt, from, to); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(w.x, w.y, dw * 0.92, dh * 0.92, tilt, from, to); ctx.stroke();
    };
    const sparks = front => { // trois éclats qui font le tour du disque
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = A;
      for (let sp = 0; sp < 3; sp++) {
        const an = w.ang * 1.6 + sp * TAU / 3;
        if ((Math.sin(an) > 0) !== front) continue;
        const ex = Math.cos(an) * dw, ey = Math.sin(an) * dh;
        circle(w.x + ex * Math.cos(tilt) - ey * Math.sin(tilt), w.y + ex * Math.sin(tilt) + ey * Math.cos(tilt), 2.6); ctx.fill();
      }
    };
    disk(Math.PI, TAU, 0.55); sparks(false);
    // Cœur : anneau de lumière puis noir absolu, qui blanchit en se contractant à la fin
    ctx.globalAlpha = A;
    ctx.strokeStyle = w.color; ctx.lineWidth = 4;
    circle(w.x, w.y, core + 4); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
    circle(w.x, w.y, core + 4); ctx.stroke();
    ctx.fillStyle = '#05030c';
    circle(w.x, w.y, core); ctx.fill();
    if (end > 0) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = end * end * A; circle(w.x, w.y, core + 4); ctx.fill(); }
    // Moitié avant du disque, par-dessus le cœur
    disk(0, Math.PI, 1); sparks(true);
    ctx.restore();
  }
}
const WELL_DEBRIS_COLOR = '#e6dcff';

/* Sphère du Canon à Singularité en vol : boule sombre cerclée de violet */
function drawSingOrb(b) {
  ctx.save();
  ctx.globalAlpha = b.alpha;
  ctx.fillStyle = b.color; ctx.globalAlpha = 0.25 * b.alpha;
  circle(b.x, b.y, b.r * 1.7); ctx.fill();
  ctx.globalAlpha = b.alpha;
  ctx.fillStyle = '#05030c'; ctx.strokeStyle = b.color; ctx.lineWidth = 3;
  circle(b.x, b.y, b.r); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.6, G.time * 9, G.time * 9 + 2); ctx.stroke();
  ctx.restore();
}

/* Missile à tête chercheuse : tourne peu à peu vers l'ennemi le plus proche */
function steerHoming(b, dt) {
  const t = nearestEnemy(b.x, b.y, b.seek || 300, b.hit);
  if (!t) return;
  const cur = Math.atan2(b.vy, b.vx), want = Math.atan2(t.y - b.y, t.x - b.x);
  let d = want - cur;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  const a = cur + clamp(d, -b.homing * dt, b.homing * dt), sp = Math.hypot(b.vx, b.vy);
  b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
}

function onBulletHit(b, e) {
  playSfx(allySfx('miniHit', b.ally));
  if (b.own) G.reticleHit = 1; // réticule rouge un instant (balles de l'arme seulement, pas des drones)
  b.hit.add(e);
  dealDamage(e, b.dmg * b.hitMult, { proc: b.proc, knock: b.knock, kx: b.vx, ky: b.vy, critBonus: b.critBonus, hx: b.x, hy: b.y }); // hx, hy : point d'impact
  if (b.drone) droneEffects(e);
  if (b.expl) { explode(b.x, b.y, b.expl.r, b.dmg * b.expl.mult, { burn: S.combustion && S.burn > 0, sfx: allySfx(b.plasma ? 'plasmaBoom' : 'explosion', b.ally), color: b.plasma ? b.color : undefined, grow: b.plasma ? PLASMA_GROW : 0 }); }
  if (b.bigBoom) {
    b.bigBoom = false; // une seule grosse explosion par balle
    lastBulletBoom(b.x, b.y, b.dmg);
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
    if (b.life <= 0 || blocksBullet(b.x, b.y) || guardBlocks(b)) { b.dead = true; continue; }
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
const orbitRadius = () => 125 + 8 * S.orbit; // rayon du cercle des lames

const ORBIT_R = 34; // taille d'une lame : ce qu'on voit est aussi ce qui touche

// Lame en étoile à 4 crocs courbés (rayon 1), tracée une fois pour toutes
const ORBIT_SHAPE = (() => {
  const p = new Path2D(), pt = (a, d) => [Math.cos(a) * d, Math.sin(a) * d];
  for (let k = 0; k < 4; k++) {
    const a = k * TAU / 4;
    if (!k) p.moveTo(...pt(a - 0.5, 0.42));
    p.quadraticCurveTo(...pt(a - 0.1, 0.62), ...pt(a + 0.45, 1));     // dos du croc
    p.quadraticCurveTo(...pt(a + 0.55, 0.62), ...pt(a + TAU / 4 - 0.5, 0.42)); // tranchant
  }
  p.closePath();
  return p;
})();

function drawOrbitals() {
  if (!S.orbit) return;
  const R = orbitRadius(), col = S.chargedBlades ? '#5ad1ff' : '#b388ff';
  for (let i = 0; i < S.orbit; i++) {
    const a = G.orbitAng + (i * TAU) / S.orbit;
    // Traînée : deux croissants effilés qui suivent le cercle derrière la lame
    ctx.fillStyle = col;
    for (const [len, w, al] of [[0.85, 0.8, 0.16], [0.6, 0.45, 0.3]]) {
      const pt = (b, r) => [player.x + Math.cos(b) * r, player.y + Math.sin(b) * r], h = ORBIT_R * w;
      ctx.globalAlpha = al;
      ctx.beginPath();
      ctx.moveTo(...pt(a, R + h));
      ctx.quadraticCurveTo(...pt(a - len / 2, (R + h * 0.6) / Math.cos(len / 2)), ...pt(a - len, R));
      ctx.quadraticCurveTo(...pt(a - len / 2, (R - h * 0.6) / Math.cos(len / 2)), ...pt(a, R - h));
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(player.x + Math.cos(a) * R, player.y + Math.sin(a) * R);
    ctx.rotate(a + G.time * 10);
    ctx.scale(ORBIT_R, ORBIT_R);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0a0c1c'; ctx.lineWidth = 0.24; ctx.stroke(ORBIT_SHAPE); // contour sombre
    ctx.fillStyle = col; ctx.fill(ORBIT_SHAPE);                                // tranchant coloré
    ctx.scale(0.74, 0.74);
    ctx.fillStyle = '#eef3ff'; ctx.fill(ORBIT_SHAPE);                          // acier
    ctx.lineWidth = 0.12;
    ctx.fillStyle = '#1a1d3a'; circle(0, 0, 0.32); ctx.fill(); ctx.stroke();   // moyeu
    ctx.fillStyle = S.chargedBlades ? '#ffee58' : col; circle(0, 0, 0.15); ctx.fill();
    ctx.restore();
  }
}

function updateOrbitals(dt) {
  if (!S.orbit) return;
  G.orbitAng += dt * (2.5 + 0.2 * S.orbit);
  const R = orbitRadius();
  for (let i = 0; i < S.orbit; i++) {
    const a = G.orbitAng + (i * TAU) / S.orbit;
    const ox = player.x + Math.cos(a) * R, oy = player.y + Math.sin(a) * R;
    const near = grid.query(ox, oy, ORBIT_R);
    for (const e of near) {
      if (e.dead || e.orbCd > 0) continue;
      if (dist2(ox, oy, e.x, e.y) < (ORBIT_R + e.r) ** 2) {
        e.orbCd = 0.35;
        const dmg = ORBIT_DAMAGE * S.dmg * S.auxDmg;
        dealDamage(e, dmg, { knock: 160, kx: e.x - player.x, ky: e.y - player.y });
        if (S.chargedBlades && Math.random() < 0.3) chainLightning(e, dmg, 3 + (S.overload ? 2 : 0));
      }
    }
  }
}

/* Traînée de feu : une flamme au sol tous les FLAME_STEP px parcourus ; un ennemi qui marche dedans prend feu
 * (même sans Balles incendiaires ; la brûlure la plus forte est gardée). */
const FLAME_STEP = 34, FLAME_R = 24;
const fireTrailDps = () => (3 + 4 * S.fireTrail) * S.dmg;
function updateFireTrail(dt) {
  if (!S.fireTrail) return;
  const last = G.flames[G.flames.length - 1];
  if (player.moving && (!last || dist2(last.x, last.y, player.x, player.y) > FLAME_STEP ** 2)) {
    const life = 1.5 + 0.5 * S.fireTrail;
    G.flames.push({ x: player.x, y: player.y + player.r * 0.8, t: 0, life, dead: false });
  }
  for (const f of G.flames) {
    f.t += dt;
    if (f.t >= f.life) { f.dead = true; continue; }
    for (const e of grid.query(f.x, f.y, FLAME_R)) {
      if (e.dead || dist2(f.x, f.y, e.x, e.y) > (FLAME_R + e.r) ** 2) continue;
      e.burnT = Math.max(e.burnT, 2);
      e.burnDps = Math.max(e.burnDps, fireTrailDps());
      if (e.burnTick <= 0) e.burnTick = 0.5;
    }
  }
  compact(G.flames);
}

// Flamme de dessin animé en deux aplats, qui danse et rétrécit en s'éteignant
function drawFlames() {
  for (const f of G.flames) {
    if (!onScreen(f.x, f.y, 50)) continue;
    const k = Math.min(1, f.t / 0.12, (f.life - f.t) / 0.5);
    const sway = Math.sin(G.time * 9 + f.x + f.y) * 5 * k;
    ctx.fillStyle = 'rgba(255,90,31,0.22)';
    ellipse(f.x, f.y, FLAME_R * k, FLAME_R * 0.5 * k); ctx.fill();
    for (const [w, h, color] of [[13, 34, '#ff5a1f'], [7, 19, '#ffd166']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(f.x - w * k, f.y);
      ctx.quadraticCurveTo(f.x - w * k, f.y - h * 0.45 * k, f.x + sway, f.y - h * k);
      ctx.quadraticCurveTo(f.x + w * k, f.y - h * 0.45 * k, f.x + w * k, f.y);
      ctx.quadraticCurveTo(f.x, f.y + w * 0.9 * k, f.x - w * k, f.y);
      ctx.fill();
    }
  }
}

function auraRadius() { return 110 + 30 * S.aura; }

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

/* Atouts Drones incendiaires / cryo / Tesla : effets ajoutés à chaque coup de drone (tir ou contact),
 * même sans les atouts de balles correspondants ; l'effet le plus fort est gardé. */
const droneBurnDps = () => (S.droneFire ? (3 + 4 * S.droneFire) * S.dmg * S.auxDmg : 0);
function droneEffects(e) {
  if (S.droneElec && Math.random() < 0.15 + 0.1 * S.droneElec) {
    chainLightning(e, DRONE_DAMAGE * 0.8 * S.dmg * S.auxDmg, 1 + S.droneElec + (S.overload ? 2 : 0));
  }
  if (e.dead) return;
  if (S.droneFire) {
    e.burnT = Math.max(e.burnT, 3);
    e.burnDps = Math.max(e.burnDps, droneBurnDps());
    if (e.burnTick <= 0) e.burnTick = 0.5;
  }
  if (S.droneIce) {
    e.slowF = Math.max(e.slowT > 0 ? e.slowF : 0, 0.15 + 0.1 * S.droneIce);
    e.slowT = Math.max(e.slowT, 2);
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
          pierce: S.swarm ? S.pierce : 0, life: 0.9, knock: 30, proc: true, drone: true, color: '#80deea',
        });
      }
    }
  }
}

/* Drones tactiques : ils foncent sur les ennemis et les frappent au contact, reculent, puis reviennent.
 * Chacun prend une cible différente quand c'est possible ; sans cible, ils tournent autour de Tatoune. */
const TAC_RANGE = 520;  // distance maximale des cibles autour de Tatoune
const TAC_SPEED = 620;  // vitesse maximale
const TAC_R = 15;       // rayon de la scie
const TAC_HIT_CD = 0.35; // délai entre deux coups d'un même drone
function updateTacDrones(dt) {
  while (G.tacs.length < S.tacDrone) G.tacs.push({ x: player.x, y: player.y, vx: 0, vy: 0, t: 0, flash: 0, target: null });
  const n = G.tacs.length;
  const taken = new Set();
  for (let i = 0; i < n; i++) {
    const d = G.tacs[i];
    d.t -= dt; d.flash -= dt;
    const free = e => e && !e.dead && !taken.has(e) && dist2(player.x, player.y, e.x, e.y) < TAC_RANGE * TAC_RANGE;
    if (!free(d.target)) {
      d.target = null;
      let best = Infinity;
      for (const e of G.enemies) {
        if (!free(e)) continue;
        const dd = dist2(d.x, d.y, e.x, e.y);
        if (dd < best) { best = dd; d.target = e; }
      }
      // Moins d'ennemis que de drones : ils partagent la même cible
      if (!d.target && i > 0) { const s = G.tacs[0].target; if (s && !s.dead) d.target = s; }
    }
    const e = d.target;
    if (e) taken.add(e);
    const a = G.time * 1.6 + (i * TAU) / n;
    const tx = e ? e.x : player.x + Math.cos(a) * 85, ty = e ? e.y : player.y + Math.sin(a) * 85;
    const dx = tx - d.x, dy = ty - d.y, dl = Math.hypot(dx, dy) || 1;
    if (dl > 1400) { d.x = player.x; d.y = player.y; d.vx = d.vy = 0; continue; } // semé (téléportation)
    // Vitesse visée : à fond vers l'ennemi, douce autour de Tatoune
    const want = e ? TAC_SPEED : Math.min(TAC_SPEED, dl * 6), f = Math.min(1, dt * 7);
    d.vx += ((dx / dl) * want - d.vx) * f;
    d.vy += ((dy / dl) * want - d.vy) * f;
    d.x += d.vx * dt; d.y += d.vy * dt;
    if (d.t > 0) continue;
    // Contact : touche l'ennemi croisé, même si ce n'est pas sa cible
    for (const o of grid.query(d.x, d.y, TAC_R)) {
      if (o.dead || dist2(d.x, d.y, o.x, o.y) >= (TAC_R + o.r) ** 2) continue;
      d.t = TAC_HIT_CD; d.flash = 0.12;
      const kx = o.x - d.x, ky = o.y - d.y, kl = Math.hypot(kx, ky) || 1;
      burst(d.x + (kx / kl) * TAC_R, d.y + (ky / kl) * TAC_R, '#ffb74d', 5, 200, 2.5, 0.25);
      dealDamage(o, TAC_DAMAGE * S.dmg * S.auxDmg, { knock: 90, kx, ky, proc: true });
      droneEffects(o);
      d.vx = -(kx / kl) * 330; d.vy = -(ky / kl) * 330; // il recule avant de revenir
      break;
    }
  }
}

/* Drones de protection : ils tournent lentement autour de Tatoune et arrêtent les projectiles ennemis
 * qui les touchent. Ils sont indestructibles et n'attaquent pas. */
const GUARD_DIST = 70;   // distance à Tatoune
const GUARD_SPEED = 0.9; // radians par seconde (un tour en 7 s environ)
const GUARD_R = 24;      // rayon d'interception
function updateGuards(dt) {
  while (G.guards.length < S.guardDrone) G.guards.push({ x: player.x, y: player.y, flash: 0 });
  const n = G.guards.length;
  for (let i = 0; i < n; i++) {
    const d = G.guards[i], a = G.time * GUARD_SPEED + (i * TAU) / n, f = Math.min(1, dt * 14);
    d.a = a;
    d.x += (player.x + Math.cos(a) * GUARD_DIST - d.x) * f;
    d.y += (player.y + Math.sin(a) * GUARD_DIST - d.y) * f;
    if (d.flash > 0) d.flash -= dt;
  }
}

// Un drone de protection arrête-t-il ce projectile ennemi ?
function guardBlocks(b) {
  for (const d of G.guards) {
    if (dist2(b.x, b.y, d.x, d.y) >= (GUARD_R + b.r) ** 2) continue;
    d.flash = 0.2;
    burst(b.x, b.y, '#40c4ff', 7, 180, 3, 0.3);
    return true;
  }
  return false;
}

/* Drone de protection : petit corps bleu derrière un bouclier d'énergie courbe, tourné vers l'extérieur */
function drawGuard(d, i) {
  const hit = Math.max(0, d.flash) / 0.2;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(d.x, d.y + 20, 12, 4, 0, 0, TAU); ctx.fill();
  ctx.save();
  ctx.translate(d.x, d.y + Math.sin(G.time * 4 + i * 2) * 2);
  ctx.rotate(d.a || 0);
  // Bouclier : halo large, puis trait net ; il s'illumine quand il arrête un tir
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-6, 0, GUARD_R, -1.15, 1.15);
  ctx.strokeStyle = `rgba(64, 196, 255, ${0.3 + 0.5 * hit})`; ctx.lineWidth = 11 + 5 * hit; ctx.stroke();
  ctx.strokeStyle = hit > 0 ? '#ffffff' : '#80d8ff'; ctx.lineWidth = 4; ctx.stroke();
  // Corps hexagonal
  ctx.beginPath();
  for (let k = 0; k < 6; k++) ctx.lineTo(Math.cos((k * TAU) / 6) * 10, Math.sin((k * TAU) / 6) * 10);
  ctx.closePath();
  ctx.fillStyle = '#1565c0'; ctx.strokeStyle = '#05060d'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#b3e5fc'; ctx.beginPath(); ctx.arc(2, 0, 3.6, 0, TAU); ctx.fill();
  ctx.restore();
}

/* Drone tactique : scie circulaire orange sous un petit corps blindé */
function drawTacDrone(d, i) {
  const y = d.y + Math.sin(G.time * 7 + i * 2) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(d.x, d.y + 18, 12, 4, 0, 0, TAU); ctx.fill();
  ctx.save();
  ctx.translate(d.x, y);
  // Scie
  ctx.save();
  ctx.rotate(G.time * 22 + i);
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = (k * TAU) / 10;
    ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
    ctx.lineTo(Math.cos(a + 0.18) * 18, Math.sin(a + 0.18) * 18);
  }
  ctx.closePath();
  ctx.fillStyle = d.flash > 0 ? '#ffffff' : '#cfd8dc'; ctx.strokeStyle = '#05060d'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
  ctx.fill(); ctx.stroke();
  ctx.restore();
  // Corps
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU);
  ctx.fillStyle = '#ff9100'; ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
  // Œil tourné dans le sens du vol
  const a = Math.atan2(d.vy, d.vx);
  ctx.fillStyle = '#05060d'; ctx.beginPath(); ctx.arc(Math.cos(a) * 3, Math.sin(a) * 3, 4.2, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff1744'; ctx.beginPath(); ctx.arc(Math.cos(a) * 3.8, Math.sin(a) * 3.8, 2.2, 0, TAU); ctx.fill();
  ctx.restore();
}

/* Pulsation : onde régulière autour du joueur · Orage : la foudre frappe un ennemi proche */
function updatePulseStorm(dt) {
  if (S.pulse) {
    G.pulseT -= dt;
    if (G.pulseT <= 0) {
      G.pulseT = 5;
      explode(player.x, player.y, 230 + 35 * S.pulse, (12 + 10 * S.pulse) * S.dmg * S.auxDmg, { knock: 300, color: '#ea80fc' });
    }
  }
  if (S.storm) {
    G.stormT -= dt;
    if (G.stormT <= 0) {
      G.stormT = 3 - 0.4 * S.storm;
      const near = grid.query(player.x, player.y, 1100).filter(e => !e.dead && onScreen(e.x, e.y, 0));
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
    const a = rand(0, TAU), s = rand(30, 90);
    addOrb({ x, y, v: chunk, vx: Math.cos(a) * s, vy: Math.sin(a) * s, attract: false, sp: 0, n: 1 }); // n : nombre d'orbes réunies
  }
}

/* Pose une orbe au sol. S'il y en a déjà une tout près, les deux fusionnent : la nouvelle se place
 * entre les deux et garde toute leur XP. Comme elle a bougé, on cherche encore une voisine, et ainsi de suite.
 * Les orbes déjà aspirées par le joueur sont laissées tranquilles. */
function addOrb(o) {
  const orbs = G.orbs, max2 = XP_MERGE_DIST * XP_MERGE_DIST;
  for (;;) {
    const i = orbs.findIndex(p => !p.attract && !p.dead && dist2(p.x, p.y, o.x, o.y) < max2);
    if (i < 0) break;
    const p = orbs[i];
    o.x = (o.x + p.x) / 2; o.y = (o.y + p.y) / 2;
    o.vx = (o.vx + p.vx) / 2; o.vy = (o.vy + p.vy) / 2;
    o.v += p.v; o.n += p.n;
    orbs[i] = orbs[orbs.length - 1]; orbs.pop(); // retire l'orbe absorbée
  }
  if (orbs.length > 350) { orbs[0].v += o.v; orbs[0].n += o.n; } // trop d'orbes : l'XP va dans une orbe existante
  else orbs.push(o);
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
      if (G.tuto) tutoOrb(o); // didacticiel : les orbes ne donnent pas d'XP (tutorial.js)
      else gainXp(o.v);
      if (S.harvest) heal(0.1 * o.n); // une orbe fusionnée soigne autant que les orbes qu'elle contient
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
        playSfx('health');
        addText(player.x, player.y - 24, '+' + HEART_HEAL, '#69f0ae', 18);
        catEvent('heal');
      } else if (p.kind === 'box') {
        if (!G.tuto) G.boxes++; // didacticiel : coffre d'entraînement, il ne compte pas
        playSfx('xp');
        addText(player.x, player.y - 30, G.tuto ? "Coffre d'entraînement" : '+1 coffre', '#ff5fd2', 20);
        showBanner('Coffre récupéré !');
        catEvent('box');
      } else {
        for (const o of G.orbs) o.attract = true;
        playSfx('magnet');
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
  heart: { draw: drawPotion, color: '#ff2fb4', size: 42 }, // dessins : pickups.js
  box: { icon: 'gift', chest: true, color: '#ff5fd2', size: 46 },
  magnet: { draw: drawMagnet, color: '#ffd21f', size: 42 },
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

// Chiffres de dégâts sur les ennemis : au plus MAX_DMG_TEXTS à l'écran en même temps (les autres ne s'affichent pas)
const MAX_DMG_TEXTS = 10;
let dmgTexts = 0; // nombre de chiffres de dégâts encore visibles (recompté à chaque image dans updateFx)
function addDmgText(x, y, txt, color, size) {
  if (dmgTexts >= MAX_DMG_TEXTS) return;
  dmgTexts++;
  G.texts.push({ x: x + rand(-6, 6), y, txt, color, size, t: 0, life: 0.7, dmg: true });
}

function updateFx(dt) {
  for (const p of G.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.feather) { // plume : freine, tombe doucement en se balançant et tournoie
      p.vx *= 0.9; p.vy = p.vy * 0.9 + 26 * dt; p.ph += dt * 5;
      p.x += Math.sin(p.ph) * 22 * dt; p.rot += p.spin * dt; p.spin *= 0.97;
    } else { p.vx *= 0.92; p.vy *= 0.92; }
    p.life -= dt;
    if (p.life <= 0) p.dead = true;
  }
  compact(G.particles);
  dmgTexts = 0;
  for (const t of G.texts) {
    t.t += dt; t.y -= 35 * dt;
    if (t.t >= t.life) t.dead = true;
    else if (t.dmg) dmgTexts++;
  }
  compact(G.texts);
  for (const r of G.rings) {
    r.t += dt;
    if (r.blast && r.t <= r.grow + dt) updateBlast(r); // pendant l'expansion (et une dernière fois à pleine taille)
    if (r.t >= r.dur) r.dead = true;
  }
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
/* Alerte PV bas : sous 30 % des PV, un battement de cœur qui s'accélère
 * quand les PV baissent (1,1 s entre deux battements à 30 %, 0,55 s presque à 0) */
const HEART_ALERT = 0.3;
function updateHeartbeat(dt) {
  const k = player.hp / S.maxHp;
  if (player.hp <= 0 || k >= HEART_ALERT) { G.heartT = 0; return; }
  G.heartT = (G.heartT || 0) - dt;
  if (G.heartT > 0) return;
  playSfx('heartbeat');
  G.heartT = 0.55 + 0.55 * (k / HEART_ALERT);
}

function update(dt) {
  G.time += dt;
  if (G.lair) { updateLair(dt); return; } // repère de Valentin (fin de partie)
  const sb = G.sandbox;
  if (sb && sb.room === 'lobby') { updateSandboxLobby(dt); return; } // bac à sable : salle de jeux (sandbox.js)
  if (!sb) catsUpdate(dt);
  if (G.mode === 'survivor') updateSurvivor(dt); // apparitions sans fin (modes.js)
  else if (G.tuto) updateTutorial(dt); // étapes guidées, pas de vagues (tutorial.js)
  else if (!sb) updateWaves(dt);
  updatePlayer(dt);
  if (state !== 'playing') return;
  if (sb) updateTraining(dt); // salle d'entraînement : murs, porte, râtelier (sandbox.js) ; pas de Loane
  else updateAlly(dt);

  grid.clear();
  for (const e of G.enemies) if (!e.dead) grid.insert(e);

  updateEnemies(dt);
  updateBullets(dt);
  updateWells(dt); // trous noirs du Canon à Singularité
  updateGuards(dt); // avant les projectiles ennemis : il les arrête
  updateEnemyBullets(dt);
  updateOrbitals(dt);
  updateAura(dt);
  updateFireTrail(dt);
  updateDrones(dt);
  updateTacDrones(dt);
  updatePulseStorm(dt);
  updateOrbs(dt);
  updatePickups(dt);
  updateFx(dt);
  updateHeartbeat(dt);
  compact(G.enemies);
  if (G.boss && G.boss.dead) G.boss = null;

  // La caméra suit le joueur (aussi dans la salle d'entraînement : la visée part du centre de l'écran)
  // Sauf si on vient de passer dans la salle de jeux (fin du fondu, dans updateTraining) : sa caméra reste au centre
  if (!sb || sb.room === 'train') { G.cam.x = player.x; G.cam.y = player.y; }
  if (!sb) { updateWorld(player.x, player.y); updateCoils(); } // bobines Tesla : décharges sur le joueur (world.js)

  if (state === 'playing' && G.pendingLevels > 0 && !G.won && !sb) {
    if (G.tuto) tutoBeforeLevelUp(); // didacticiel : la consigne passe à « Choisir un atout » (tutorial.js)
    openLevelUp();
  }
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
  ui.kills.textContent = G.kills;
  if (G.mode === 'survivor') { // pas de vagues : difficulté et score en direct (modes.js)
    ui.wave.innerHTML = survivorHudText();
  } else if (G.mode === 'story') updateStoryHud();
  if (G.boss) {
    ui.bossBar.classList.remove('hidden');
    ui.bossFill.style.width = (100 * Math.max(0, G.boss.hp) / G.boss.maxHp).toFixed(1) + '%';
  } else {
    ui.bossBar.classList.add('hidden');
  }
}

function updateStoryHud() {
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
// glassesY : décalage des lunettes vers le bas, en part de la hauteur de la tête (pour une tête aux yeux plus bas)
const LOOKS = {
  player:   { skin: '#ffe0bd', hair: '#4e342e', head: 'assets/Tatoune.PNG', back: 'assets/TatouneDos.png' }, // back : dos de la tête (visée vers le haut)
  walker:   { skin: '#ffd7b5', hair: '#6d4c41', head: 'assets/loane.PNG', back: 'assets/loaneDos.PNG' },   // Loane (équipière)
  minival:  { skin: '#e8d5c4', hair: '#1a1a1a', head: 'assets/Valentin.PNG', back: 'assets/ValentinDos.PNG', hands: '#1b1b1b' }, // Mini Valentin
  runner:   { skin: '#ffe0bd', hair: '#e65100', head: 'assets/Capucine.PNG', back: 'assets/CapucineDos.PNG' }, // Capucine
  shooter:  { skin: '#f1c27d', hair: '#212121', head: 'assets/Adelaide.PNG', back: 'assets/AdelaideDos.PNG' }, // Adélaïde
  therese:  { skin: '#f5cba7', hair: '#e0e0e0', head: 'assets/Therese.PNG', back: 'assets/ThereseDos.PNG', glassesY: 0.06 },  // Thérèse : ses yeux sont plus bas, les lunettes aussi
  jeje:     { skin: '#e0ac69', hair: '#37474f', head: 'assets/Jeje.PNG', back: 'assets/JejeDos.PNG' },     // Jéjé
  valentin: { skin: '#e8d5c4', hair: '#1a1a1a', head: 'assets/Valentin.PNG', back: 'assets/ValentinDos.PNG', hands: '#1b1b1b' }, // Valentin le Techno-Sorcier (gants de cuir noirs)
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

/* ---------- Mode Survivor : personnage choisi pour Tatoune et pour Loane (heroes.js) ----------
 * Seule la tête change : le corps, la tenue, le chapeau et les lunettes restent ceux de Tatoune ou de Loane. */
// Couleurs des deux héroïnes : Tatoune en bleu, Loane en turquoise (tenue de base, vitrines, fiches)
const TATOUNE_BODY = '#2f7bff';
const LOANE_BODY = '#1de9b6';
const HERO_RING = '#3d8bff';                    // anneau bleu sous nos personnages (drawCharacter, o.ring)
const HERO_RING_FILL = 'rgba(61,139,255,0.22)'; // son intérieur, légèrement teinté
const HEROES = [
  { id: 'tatoune',  name: 'Tatoune',  look: 'player',   color: TATOUNE_BODY },
  { id: 'loane',    name: 'Loane',    look: 'walker',   color: LOANE_BODY },
  { id: 'capucine', name: 'Capucine', look: 'runner',   color: '#ff4f8b' },
  { id: 'adelaide', name: 'Adélaïde', look: 'shooter',  color: '#ff5252' },
  { id: 'therese',  name: 'Thérèse',  look: 'therese',  color: '#bdbdbd' },
  { id: 'jeje',     name: 'Jéjé',     look: 'jeje',     color: '#90a4ae' },
  { id: 'valentin', name: 'Valentin', look: 'valentin', color: '#b388ff' },
];
const heroById = id => HEROES.find(h => h.id === id);
const heroLookCache = {};
// Apparence avec la tête du personnage choisi. Son propre personnage garde tout ;
// une autre tête ne prend que la tête (et son dos) : pas de gants (Valentin).
function heroLook(id, slot) {
  const H = heroById(id) || heroById(slot);
  if (H.id === slot) return LOOKS[H.look];
  return heroLookCache[H.id] ||= Object.assign(Object.create(LOOKS[H.look]), { hands: null });
}
// Tête utilisée pour Tatoune (slot 'tatoune') ou Loane (slot 'loane') : celle choisie pour le mode Survivor
// (en partie Survivor, ou onglet Survivor de la page Personnages : gearCtx, save.js), sinon la sienne
const slotLook = slot => (gearCtx() === 'survivor' ? heroLook(SAVE.survivorGear[slot].hero, slot) : LOOKS[slot === 'loane' ? 'walker' : 'player']);

// Barre de vie d'un boss, même style que celle de Tatoune (.bar.hp dans style.css) :
// penchée, fond noir, dégradé rouge → rose avec reflet, PV écrits au centre. (cx, bottom) = milieu du bord bas
function drawBossBar(cx, bottom, w, h, k, hp, maxHp) {
  const b = 2.5; // épaisseur du bord noir
  ctx.save();
  ctx.translate(cx, bottom - h / 2);
  ctx.transform(1, 0, -Math.tan(18 * Math.PI / 180), 1, 0, 0);
  const x = -w / 2, y = -h / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; // ombre décalée
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w, h, 5); ctx.fill();
  ctx.fillStyle = '#05060d';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1.5; ctx.stroke();
  const iw = w - b * 2, ih = h - b * 2;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + b, y + b, iw, ih, 3); ctx.clip();
  const g = ctx.createLinearGradient(x + b, 0, x + b + Math.max(1, iw * k), 0);
  g.addColorStop(0, '#ff4d5e'); g.addColorStop(1, '#ff2e88');
  ctx.fillStyle = g; ctx.fillRect(x + b, y + b, iw * k, ih);
  const shine = ctx.createLinearGradient(0, y + b, 0, y + b + ih / 2);
  shine.addColorStop(0, 'rgba(255,255,255,0.35)'); shine.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine; ctx.fillRect(x + b, y + b, iw * k, ih / 2);
  ctx.restore();
  ctx.font = "italic 800 10px 'Exo 2', sans-serif";
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const txt = `${Math.max(0, Math.ceil(hp))} / ${Math.round(maxHp)}`;
  ctx.fillStyle = '#05060d'; ctx.fillText(txt, 1.2, 1.7);
  ctx.fillStyle = '#ffffff'; ctx.fillText(txt, 0, 0.5);
  ctx.restore();
}

// Petite jauge arrondie (vie des ennemis, rechargement) : fond, puis part remplie (k de 0 à 1)
function fillBar(x, y, w, h, k, back, color) {
  ctx.fillStyle = back;
  ctx.beginPath(); ctx.roundRect(x - 1, y - 1, w + 2, h + 2, h / 2 + 1); ctx.fill();
  if (k <= 0) return;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, w * k, h, h / 2); ctx.fill();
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
const WALK_REF = 300;           // vitesse de référence des animations de marche (ancienne vitesse de base de Tatoune : ne bouge pas avec elle)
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
const ENEMY_HOP = 0.7;          // sautillement des clones : 70 % de celui de Tatoune (les boss marchent sans sauter)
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

/* Ennemi sous un effet : tout le personnage prend la couleur de l'effet (glace : bleu clair, feu : rouge).
 * Les têtes teintées sont fabriquées une seule fois, puis réutilisées (aucun calcul par image). */
const TINT_ICE = '#8fe3ff', TINT_FIRE = '#ff3b30';
function statusTint(e) {
  if (e.iceT > 0) return TINT_ICE;
  const ice = e.slowT > 0, fire = e.burnT > 0;
  if (ice && fire) return ANIM_T % 0.8 < 0.4 ? TINT_ICE : TINT_FIRE; // les deux : en alternance
  return ice ? TINT_ICE : fire ? TINT_FIRE : null;
}

const tintedHeads = new Map(); // image -> { couleur: canvas }
function tintedHead(img, color) {
  let set = tintedHeads.get(img);
  if (!set) tintedHeads.set(img, set = {});
  if (!set[color]) {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height; // image ou canvas (dos de secours)
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = 0.65; // laisse deviner le visage
    g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    set[color] = c;
  }
  return set[color];
}

function drawCharacter(x, y, r, o) {
  const L = o.look;
  const white = o.flash ? '#ffffff' : null;
  const solid = white || o.tint || null; // une seule couleur partout
  const gearFlash = o.flash || o.tint;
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
    // Anneau d'équipe (o.ring : nos personnages) : ellipse bleue au sol, pour les repérer dans la foule
    if (o.ring) {
      ellipse(x, sy + r * 0.92, r * 0.72, r * 0.42);
      ctx.fillStyle = HERO_RING_FILL; ctx.fill();
      ctx.strokeStyle = HERO_RING; ctx.lineWidth = 3; ctx.stroke();
    }
  }

  // Vu de dos (o.back : le personnage regarde vers le haut, ou vitrine retournée) : tenue et chapeau montrent leur dos.
  // Les calques de la tenue s'échangent : ce qui est porté dans le dos (back : cape, sac, ailes) passe devant le corps,
  // ce qui est porté devant (over : ventre, baguette, bottes) passe derrière. Une tenue peut choisir ses propres calques
  // de dos : rearUnder (derrière le corps) et rearOver (devant), null pour aucun ; rear(b) remplace draw(b).
  const rearView = !!(o.back && L.backImg);
  const fit = o.outfit && !(o.outfit.id === DEFAULT_OUTFIT && o.body) ? o.outfit : null;
  const layer = (fn) => {
    if (!fn) return;
    ctx.save(); // les réglages de trait de la tenue ne débordent pas sur la suite (tête, mains)
    fn.call(fit, { x, t: bodyTop, b: bodyBot, h: bodyBot - bodyTop, w: bw, r, walk, moving: !!o.moving, solid, line: o.outline || 'rgba(0,0,0,0.45)', lw: o.lineW || 2, rear: rearView });
    ctx.restore();
  };
  const under = !fit ? null : rearView ? ('rearUnder' in fit ? fit.rearUnder : fit.over) : fit.back;
  const front = !fit ? null : rearView ? ('rearOver' in fit ? fit.rearOver : fit.back) : fit.over;

  // Calque arrière de la tenue (de face : cape, sac…), dessiné derrière les pieds et le corps, sans découpe
  layer(under);

  // Tête en image (portrait PNG), légèrement penchée au rythme de la marche ; renvoie sa position
  const drawImgHead = () => {
    const ih = r * HEAD_SIZE;
    const iw = ih * L.headImg.naturalWidth / L.headImg.naturalHeight;
    const iy = y - r * 0.55;
    // o.sway : la tête suit le déplacement (décalage + inclinaison, voir headSway)
    const tilt = (o.moving ? Math.sin(walk) * 0.07 : 0) + (o.sway ? o.sway.rot : 0);
    ctx.save();
    ctx.translate(x + (o.sway ? o.sway.dx * r : 0), iy + (o.sway ? o.sway.dy * r : 0));
    if (tilt) ctx.rotate(tilt);
    // o.headSX : tête qui se retourne (face <-> dos, voir headTurn) : elle s'aplatit puis reprend sa largeur, chapeau compris
    if (o.headSX != null && o.headSX !== 1) ctx.scale(o.headSX, 1 + 0.08 * (1 - o.headSX)); // > 1 pendant le rebond : un peu plus large et plus basse
    // o.back : on voit le dos de la tête (le personnage regarde vers le haut)
    const useBack = rearView;
    const plain = useBack ? L.backImg : L.headImg;
    const himg = o.flash ? (useBack ? L.backFlash : L.headFlash) : o.tint ? tintedHead(plain, o.tint) : plain;
    ctx.drawImage(himg, -iw / 2, -ih / 2, iw, ih);
    if (o.hat) drawHat(o.hat, ih / 2, gearFlash, useBack); // chapeau : suit l'inclinaison de la tête (vu de dos : son dos)
    if (o.glasses && !useBack) { // lunettes : sur les yeux (pas vues de dos), toujours devant le chapeau ; plus bas pour certaines têtes (L.glassesY)
      if (L.glassesY) { ctx.save(); ctx.translate(0, ih * L.glassesY); }
      drawGlasses(o.glasses, ih / 2, gearFlash);
      if (L.glassesY) ctx.restore();
    }
    ctx.restore();
    return { hy: iy, hr: ih / 2, bodyTop, bodyBot, bw };
  };
  // Vu de dos : la tête (et son chapeau) passe derrière le corps, la nuque est cachée par les épaules
  const headBehind = rearView && !o.bodyOnly && L.headImg ? drawImgHead() : null;

  // Pieds ronds (alternent quand le personnage marche)
  // Avec un contour clair (Tatoune), les pieds sont cernés pour rester visibles sur le sol sombre
  ctx.fillStyle = solid || o.feet || '#263238';
  ctx.lineWidth = o.lineW || 2;
  ctx.strokeStyle = o.outline || 'rgba(0,0,0,0)';
  if (!o.outfit?.hideFeet) for (const [fx, fy] of [[x - bw * 0.64, bodyBot + step], [x + bw * 0.64, bodyBot - step]]) { // robe longue : pieds cachés
    circle(fx, fy, r * 0.2); ctx.fill();
    if (o.outline) ctx.stroke();
  }

  // Corps
  ctx.lineWidth = o.lineW || 2;
  ctx.strokeStyle = o.outline || 'rgba(0,0,0,0.45)';
  roundRectPath(x - bw, bodyTop, bw * 2, bodyBot - bodyTop, r * 0.38);
  if (o.outfit && !solid && !(o.outfit.id === DEFAULT_OUTFIT && o.body)) { // tenue de base : couleur du personnage
    // Tenue : fond + motifs découpés à la forme du corps, puis on retrace le contour
    paintOutfit(o.outfit, { x, t: bodyTop, b: bodyBot, h: bodyBot - bodyTop, w: bw, r }, rearView);
    roundRectPath(x - bw, bodyTop, bw * 2, bodyBot - bodyTop, r * 0.38);
  } else {
    ctx.fillStyle = solid || o.body;
    ctx.fill();
  }
  // Ombre de la tête sur le corps (o.headShadow : Tatoune, ennemis et boss) : ovale sombre fixé au corps
  // (il ne suit pas le balancement de la tête), découpé à la forme du corps
  if (o.headShadow && !white && !rearView) { // de dos, pas de menton au-dessus du corps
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
  // Calque avant de la tenue (de face : robe ouverte, ventre, bottes…), dessiné sur le corps, sans découpe
  layer(front);
  if (o.bodyOnly) return null;

  // Mains flottantes de chaque côté du corps, balancées à l'opposé des pieds.
  // Dessinées après la tête, qui descend assez bas pour les cacher.
  // o.gripSide (-1 / 1) : cette main tient l'arme et est dessinée par drawPlayer, on ne dessine que l'autre
  const drawHands = () => {
    const handColor = o.tint || L.hands || HAND_SKIN;
    for (const side of [-1, 1]) {
      if (side === o.gripSide) continue;
      const swing = (side < 0 ? -step : step) * 0.6;
      drawHand(x + side * (bw + r * 0.2), y + r * 0.22 + swing, r, handColor, o.flash, o.outline, o.lineW);
    }
  };

  // Tête en image : de face, elle passe devant le corps (le menton descend sur la poitrine) ;
  // de dos, elle a été dessinée avant le corps (la nuque passe derrière les épaules)
  if (L.headImg) {
    const head = headBehind || drawImgHead();
    drawHands();
    return head;
  }

  // Tête dessinée (secours si l'image n'est pas encore chargée)
  circle(x, hy, hr);
  ctx.fillStyle = solid || L.skin;
  ctx.fill();
  ctx.stroke();

  // Cheveux (calotte sur le haut de la tête)
  ctx.beginPath();
  ctx.arc(x, hy, hr * 1.04, Math.PI * 0.97, Math.PI * 2.03);
  ctx.closePath();
  ctx.fillStyle = solid || L.hair;
  ctx.fill();

  // Yeux qui regardent vers la cible
  const lx = o.lookX || 0, ly = o.lookY || 0;
  const ex = lx * hr * 0.22, ey = ly * hr * 0.12;
  const er = Math.max(1.2, hr * 0.14);
  ctx.fillStyle = o.eyes || '#1a1a1a';
  circle(x - hr * 0.34 + ex, hy + hr * 0.25 + ey, er); ctx.fill();
  circle(x + hr * 0.34 + ex, hy + hr * 0.25 + ey, er); ctx.fill();

  if (o.hat) { ctx.save(); ctx.translate(x, hy); drawHat(o.hat, hr * 1.1, gearFlash); ctx.restore(); }
  drawHands();

  return { hy, hr, bodyTop, bodyBot, bw };
}

/* Adélaïde Boostée : un Pistolet Blaster dans la main tournée vers le joueur, sans rotation.
 * Le pistolet (avec ses halos lumineux, coûteux) est dessiné une seule fois par taille dans une petite image,
 * puis simplement collé à chaque image (retourné quand elle regarde à gauche). */
const ENEMY_GUN = { shooter: 'pistol' };
const enemyGunSprites = {};
function enemyGunSprite(wid, r) {
  const key = wid + ':' + Math.round(r);
  if (enemyGunSprites[key]) return enemyGunSprites[key];
  const w = WEAPONS.find(x => x.id === wid), d = GUN_DRAW[wid];
  const k = r * 1.1 * d.scale, m = 3, S = 3; // S : résolution ×3, net aussi dans les aperçus agrandis
  const [x0, y0, x1, y1] = d.box;
  // Même placement que drawHeldGun (visée vers la droite) : la poignée dans la main, en (ox, oy)
  const ox = -(x0 + 0.15) * k + m, oy = -(y0 + 0.2) * k + m;
  const sw = (x1 - x0) * k + m * 2, sh = (y1 - y0) * k + m * 2;
  const c = document.createElement('canvas');
  c.width = Math.ceil(sw * S); c.height = Math.ceil(sh * S);
  const g = c.getContext('2d');
  g.scale(S, S); g.translate(ox, oy); g.scale(k, k); g.translate(0.15, 0.2);
  drawGunShape(g, w, Math.max(1.6, r * 0.07) / k);
  return (enemyGunSprites[key] = { img: c, ox, oy, sw, sh });
}
function drawEnemyGun(e, ey, side, lineW, flash, tint) { // ey : hauteur du dessin (sautillement)
  const r = e.r, sp = enemyGunSprite(ENEMY_GUN[e.key], r);
  const gx = e.x + side * r * 0.45, gy = ey + r * 0.2; // main tournée vers le joueur, devant le corps
  ctx.save();
  ctx.translate(gx, gy);
  if (side < 0) ctx.scale(-1, 1);
  ctx.drawImage(sp.img, -sp.ox, -sp.oy, sp.sw, sp.sh);
  ctx.restore();
  drawHand(gx, gy, r, tint || HAND_SKIN, flash, ENEMY_OUTLINE, lineW);
}

/* Écrasement quand un boss est touché : très rapide, il s'aplatit d'un coup puis reprend sa hauteur
 * avec un petit rebond (il s'étire un instant). Renvoie la part de hauteur perdue (négative pendant l'étirement). */
const HIT_SQUASH_DUR = 0.2;    // durée totale (s)
const HIT_SQUASH_BOSS = 0.14;  // écrasement maximal (part de la hauteur) : seulement les boss
function hitSquash(e) {
  if (e.hitT == null || e.preview || !e.type.boss) return 0; // seulement les boss (sur les petits clones, ça ne se voyait pas)
  const k = (G.time - e.hitT) / HIT_SQUASH_DUR;
  if (k < 0 || k >= 1 || calmMotion()) return 0;
  return HIT_SQUASH_BOSS * (1 - k) * (1 - k) * Math.cos(k * Math.PI * 1.6);
}

/* Étoile d'impact « BOOM » derrière un ennemi touché, façon bande dessinée : elle jaillit d'un coup
 * (un peu trop grande, puis se cale) et s'efface. Pointes irrégulières, différentes à chaque coup (e.hitRot).
 * Aplats de couleur (boomColor : jaune, ou couleur de l'arme) et blanc, contour sombre, sans flou. */
const HIT_STAR_DUR = 0.09;     // durée (s)
const HIT_STAR_SIZE = 1.0;     // rayon de l'étoile (× rayon de l'ennemi)
const HIT_STAR_POINTS = 9;     // nombre de pointes
const DEATH_STAR_DUR = 0.13;   // à la mort : plus longue…
const DEATH_STAR_SIZE = 1.25;  // …et plus grande
function drawHitStar(e) {
  if (e.starT == null || e.preview) return;
  if (e.type.boss && e.hitDx != null) return; // boss touché par une balle : étoile au point d'impact, devant lui (drawBossHitStar)
  const k = (G.time - e.starT) / HIT_STAR_DUR;
  if (k < 0 || k >= 1) return;
  drawBoomStar(e.x, e.y - e.r * 0.15, e.r * HIT_STAR_SIZE, k, e.hitRot, Math.max(2, e.r * 0.07));
}
// Boss : petite étoile à l'endroit précis où la balle (ou l'arc) l'a touché, dessinée par-dessus le boss
const BOSS_HIT_STAR_R = 14;    // rayon (px)
function drawBossHitStar(e) {
  if (e.starT == null || e.preview || e.hitDx == null) return;
  const k = (G.time - e.starT) / HIT_STAR_DUR;
  if (k < 0 || k >= 1) return;
  drawBoomStar(e.x + e.hitDx, e.y + e.hitDy, BOSS_HIT_STAR_R, k, e.hitRot, 2);
}
/* Nombre d'étoiles à l'écran limité (lisibilité et performance, ex. explosion dans une foule) :
 * G.booms garde l'heure de début des étoiles encore visibles ; plus de place = pas d'étoile pour ce coup */
const MAX_BOOMS = 12;
function boomSlot() {
  const now = G.time, b = (G.booms ||= []);
  let n = 0;
  for (let i = 0; i < b.length; i++) if (now - b[i] < DEATH_STAR_DUR) b[n++] = b[i]; // retire les étoiles terminées
  b.length = n;
  if (n >= MAX_BOOMS) return false;
  b.push(now);
  return true;
}
// Étoile de mort : posée dans G.rings (star: true) par killEnemy, l'ennemi n'étant plus dessiné
function addDeathStar(e) {
  if (!boomSlot()) return;
  G.rings.push({ star: true, x: e.x, y: e.y - e.r * 0.15, r: e.r, rot: Math.random() * TAU, t: 0, dur: DEATH_STAR_DUR });
}
/* Couleur des étoiles : jaune pour les 3 premières armes (Pistolet Blaster, Disperseur Ionique, Mitrailleur à Photons),
 * couleur de l'arme en main pour toutes les autres */
const BOOM_COLOR = '#ffd23f';
const BOOM_PLAIN_WEAPONS = 3;
// L'arme en main est une copie (startRun, sandbox) : on la retrouve dans la liste par son identifiant
const boomColor = () => (weapon && WEAPONS.findIndex(w => w.id === weapon.id) >= BOOM_PLAIN_WEAPONS ? weapon.color : BOOM_COLOR);
// Étoile au temps k (0 → 1) : centre (cx, cy), rayon R, orientation rot, contour lw
function drawBoomStar(cx, cy, R0, k, rot, lw) {
  const grow = k < 0.35 ? 1.15 * (1 - (1 - k / 0.35) ** 3) : 1.15 - 0.15 * (k - 0.35) / 0.65;
  const R = R0 * grow;
  const star = (ro, ri) => {
    ctx.beginPath();
    for (let i = 0; i < HIT_STAR_POINTS * 2; i++) {
      const a = rot + (i / (HIT_STAR_POINTS * 2)) * TAU;
      const j = 0.82 + 0.36 * ((Math.sin(rot * 7 + i * 2.3) + 1) / 2); // longueur irrégulière des pointes
      const rr = i % 2 ? ri : ro * j;
      i ? ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    ctx.closePath();
  };
  ctx.globalAlpha = k > 0.55 ? 1 - (k - 0.55) / 0.45 : 1;
  star(R, R * 0.55);
  ctx.fillStyle = boomColor(); ctx.fill();
  ctx.strokeStyle = ENEMY_OUTLINE; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke();
  star(R * 0.62, R * 0.36);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.globalAlpha = 1;
}

function drawEnemy(e) {
  const T = e.type;
  if (T.dummy) { drawDummy(e); return; } // mannequin d'entraînement (sandbox.js)
  const L = LOOKS[e.key] || LOOKS.walker;
  const tgt = e.lookAt || player; // cible du regard (le joueur, ou un point pour les aperçus)
  const dx = tgt.x - e.x, dy = tgt.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const lx = dx / d, ly = dy / d;
  const flash = e.flash > 0, tint = statusTint(e);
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

  drawHitStar(e); // étoile « BOOM » derrière l'ennemi touché

  // Coup reçu : le personnage s'écrase en hauteur (et s'élargit un peu) depuis ses pieds, puis rebondit
  const sq = hitSquash(e);
  if (sq) {
    const fy = e.y + e.r * 0.92; // sol, sous les pieds
    ctx.save();
    ctx.translate(e.x, fy); ctx.scale(1 + sq * 0.5, 1 - sq); ctx.translate(-e.x, -fy);
  }

  // Valentin : anneau néon (aplat, sans dégradé) + cape (dessinés derrière le personnage)
  if (T.final) {
    const pulse = 0.5 + 0.5 * Math.sin(ANIM_T * 4);
    ctx.strokeStyle = e.overload ? `rgba(255,46,136,${0.45 + 0.35 * pulse})` : `rgba(34,228,255,${0.3 + 0.3 * pulse})`;
    ctx.lineWidth = e.r * 0.08;
    circle(e.x, e.y, e.r * (1.3 + 0.06 * pulse)); ctx.stroke();
    const wave = Math.sin(ANIM_T * 3) * e.r * 0.08;
    ctx.fillStyle = flash ? '#fff' : tint || '#12002b';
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
  const gunSide = ENEMY_GUN[e.key] ? (lx < 0 ? -1 : 1) : 0; // Adélaïde : main qui tient le pistolet
  const walk = e.preview ? ANIM_T * walkRate(T.speed) + e.id : walkPhase(e) + e.id;
  // Clones : petit bond à chaque pas, comme Tatoune. Il suit la vitesse réelle : un clone arrêté, gelé ou figé se pose au sol
  const hopK = T.boss ? 0 : e.preview ? 1 : clamp((e._ws || 0) / 40, 0, 1);
  const hop = hopK && Math.abs(Math.sin(walk)) * e.r * HOP_HEIGHT * ENEMY_HOP * hopK;
  const ey = e.y - hop; // le dessin monte, l'ombre et la zone de collision restent au sol
  drawCharacter(e.x, ey, e.r, {
    body: T.color, look: L, flash, tint, outline: ENEMY_OUTLINE, headShadow: true, gripSide: gunSide || undefined,
    lookX: lx, lookY: ly, phase: e.id,
    moving: !(T.pattern === 'charge' && e.chargeState === 'wind'),
    eyes: (T.pattern === 'charge' && e.chargeState) || e.overload ? '#ff1744' : T.final ? '#22e4ff' : null,
    lineW,
    walk, groundY: hop ? e.y : undefined,
    hat: ENEMY_GEAR[e.key]?.hat ? hatById(ENEMY_GEAR[e.key].hat) : null,
    glasses: ENEMY_GEAR[e.key]?.glasses || null,
    outfit: ENEMY_GEAR[e.key]?.outfit || null, feet: ENEMY_GEAR[e.key]?.outfit?.feet,
  });
  hatLineOverride = 0;
  if (gunSide) drawEnemyGun(e, ey, gunSide, lineW, flash, tint);
  if (sq) ctx.restore();
  if (T.boss) drawBossHitStar(e);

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

  if (e.iceT > 0) drawIce(e);

  // Barre de vie au-dessus de la tête (cachée tant que l'ennemi a tous ses PV)
  if (e.hp >= e.maxHp) return;
  const w = Math.max(20, e.r * 1.5), h = T.boss ? 8 : 6; // plus haute et plus courte qu'avant (2 × rayon, 4 px)
  // Valentin : barre plus haute pour passer au-dessus de son haut-de-forme
  const bx = e.x - w / 2, by = ey - e.r * 1.45 - 6 - (T.final ? e.r * 0.6 : T.boss ? e.r * 0.25 : 0);
  const ratio = Math.max(0, e.hp / e.maxHp);
  if (T.boss) { drawBossBar(e.x, by + h, e.r * 2, 17, ratio, e.hp, e.maxHp); return; }
  fillBar(bx, by, w, h, ratio, 'rgba(0,0,0,0.7)', hpColor(ratio));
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
 * view : { back : vu de dos } (bouton de rotation de la fenêtre « Personnaliser »)
 */
function drawPlayerPreview(c2d, w, h, t, hat = equippedHat(), outfit = equippedOutfit(), glasses = equippedGlasses(), who = 'tatoune', look = null, view = null) {
  const isL = who === 'loane';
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
      body: isL ? LOANE_BODY : TATOUNE_BODY, look: look || slotLook(isL ? 'loane' : 'tatoune'), hat, outfit, glasses, feet: outfit?.feet, // tête : la sienne, ou celle choisie pour le Survivor
      lineW: 2.5 / scale * 1.6, // contour aussi fin qu'en jeu malgré l'agrandissement
      phase: 0, moving: true, headShadow: true, back: !!view?.back,
    });
    c2d.restore();
  } finally {
    ctx = savedCtx;
    ANIM_T = savedT;
  }
}

/* Déplacement Souris : flèche qui tourne autour de Tatoune vers la direction suivie */
function moveChevron(x, s) { // chevron pointu à encoche, centré sur (x, 0), taille s
  ctx.beginPath();
  ctx.moveTo(x + 12 * s, 0);
  ctx.lineTo(x - 7 * s, -11 * s);
  ctx.lineTo(x - 2 * s, 0);
  ctx.lineTo(x - 7 * s, 11 * s);
  ctx.closePath();
}
const MOVE_ARROW_ALPHA = 0.5; // opacité de la flèche de déplacement et de son rail (blancs, discrets)
function drawMoveArrow() {
  const mm = G.mm;
  if (G.moveDir == null || !mm || mm.ang == null) return;
  const a = mm.ang, spd = mm.spd, active = !!joy;
  const R = player.r * CHAR_SCALE + 30 + spd * 6 + (active ? Math.sin(G.time * 12) * 1.5 * spd : 0);
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.lineCap = 'round';
  // Arc d'orbite : rail discret sur lequel glisse la flèche
  ctx.globalAlpha = (0.25 + 0.35 * spd) * MOVE_ARROW_ALPHA;
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, R, a - 0.55, a + 0.55); ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, R, a - 0.55, a + 0.55); ctx.stroke();
  // Flèche
  ctx.rotate(a);
  ctx.translate(R, 0);
  const s = 1 + 0.18 * spd;
  ctx.lineJoin = 'round';
  if (spd > 0.05) { // traînée : chevron fantôme derrière quand on avance
    ctx.globalAlpha = 0.45 * spd * MOVE_ARROW_ALPHA;
    moveChevron(-11 * s, s * 0.8);
    ctx.fillStyle = '#ffffff'; ctx.fill();
  }
  ctx.globalAlpha = (active ? 1 : 0.55) * MOVE_ARROW_ALPHA; // pâle tant que le clic n'est pas maintenu
  moveChevron(0, s);
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 3; ctx.stroke(); // fin contour : reste lisible sur un sol clair
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.restore();
}

/* Tête qui se retourne quand la visée passe au-dessus ou en dessous du personnage (face <-> dos) :
 * l'image change aussitôt, suivie d'un petit rebond. ent garde l'état (côté affiché, début du rebond).
 * ay : sinus de l'angle de visée. Petite marge autour de l'horizontale : pas de demi-tours en rafale. */
const HEAD_TURN_BOUNCE = 0.16; // rebond quand la tête passe de face à dos (s)
const HEAD_TURN_DEAD = 0.08;   // marge autour de l'horizontale
// Tête qui se retourne : l'image passe tout de suite de face à dos (ou l'inverse), puis la tête rebondit un peu
// (plus d'aplatissement « carte qu'on retourne » avant le changement)
function headTurn(ent, ay) {
  if (ent.hbShown === undefined) { ent.hbShown = ay < 0; ent.hbB0 = -1; }
  const want = ay < -HEAD_TURN_DEAD ? true : ay > HEAD_TURN_DEAD ? false : ent.hbShown;
  if (calmMotion()) { ent.hbShown = want; ent.hbB0 = -1; return { back: want, sx: 1 }; }
  const now = performance.now() / 1000;
  if (want !== ent.hbShown) { ent.hbShown = want; ent.hbB0 = now; } // changement de côté : rebond (relancé s'il y en avait un)
  if (ent.hbB0 < 0) return { back: ent.hbShown, sx: 1 };
  const b = (now - ent.hbB0) / HEAD_TURN_BOUNCE;
  if (b >= 1) { ent.hbB0 = -1; return { back: ent.hbShown, sx: 1 }; }
  return { back: ent.hbShown, sx: 1 + 0.2 * Math.sin(b * Math.PI * 2.5) * (1 - b) * (1 - b) };
}

/* Tête qui suit le mouvement (Tatoune, Loane) : elle part un peu en avant dans le sens de la marche
 * et s'incline de ce côté, avec un léger retard (lissage) : elle se penche en douceur au départ et se redresse à l'arrêt.
 * La vitesse est mesurée d'une image à l'autre et gardée sur le personnage (ent). Résultat en part du rayon r. */
const HEAD_SWAY_X = 0.17;    // décalage horizontal max (× r, environ 4,4 px en jeu)
const HEAD_SWAY_Y = 0.085;   // décalage vertical max (× r, environ 2,2 px en jeu)
const HEAD_SWAY_ROT = 0.11;  // inclinaison max (radians, environ 6°)
const HEAD_SWAY_EASE = 9;    // vitesse du lissage (plus haut : la tête réagit plus vite)
function headSway(ent) {
  const now = performance.now() / 1000;
  const dt = ent.hsT == null ? 0 : clamp(now - ent.hsT, 0, 0.05);
  const dx = ent.x - (ent.hsX ?? ent.x), dy = ent.y - (ent.hsY ?? ent.y);
  ent.hsT = now; ent.hsX = ent.x; ent.hsY = ent.y;
  let tx = 0, ty = 0;
  if (dt > 0 && Math.abs(dx) < 80 && Math.abs(dy) < 80) { // un saut de position (téléporteur, retour au couloir) ne compte pas
    tx = clamp(dx / dt / PLAYER_SPEED, -1.4, 1.4); // 1 = marche normale, plus pendant un dash
    ty = clamp(dy / dt / PLAYER_SPEED, -1.4, 1.4);
  }
  const k = Math.min(1, dt * HEAD_SWAY_EASE);
  ent.hsVx = (ent.hsVx || 0) + (tx - (ent.hsVx || 0)) * k;
  ent.hsVy = (ent.hsVy || 0) + (ty - (ent.hsVy || 0)) * k;
  return { dx: ent.hsVx * HEAD_SWAY_X, dy: ent.hsVy * HEAD_SWAY_Y, rot: ent.hsVx * HEAD_SWAY_ROT };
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
  const head = headTurn(player, ay);
  drawCharacter(player.x, py, r, {
    body: TATOUNE_BODY, look: slotLook('tatoune'), hat: equippedHat(), outfit: equippedOutfit(), glasses: equippedGlasses(), feet: equippedOutfit().feet,
    lineW: 2.5, headShadow: true, ring: true,
    lookX: ax, lookY: ay, walk, groundY: player.y,
    gripSide: ax < 0 ? -1 : 1, // main qui tient l'arme
    back: head.back, headSX: head.sx, // vise plus haut que le personnage : on voit l'arrière de sa tête (avec un demi-tour)
    moving, sway: headSway(player),
  });
  if (ay >= -0.3) drawGun();
  ctx.globalAlpha = 1;

  // Barre de rechargement au-dessus de la tête (pas en mode manette : le petit chargeur à côté du personnage la montre, gamepad.js)
  const top = player.y - r * (equippedHat() ? 2.2 : 1.45) - 8; // au-dessus du chapeau s'il y en a un
  if (player.reloadT > 0 && !padMode()) {
    const w = 46, h = 6;
    const x = player.x - w / 2;
    const k = 1 - player.reloadT / player.reloadDur;
    fillBar(x, top, w, h, k, 'rgba(0,0,0,0.75)', weapon.color); // couleur de l'arme
  }
}

/* Lancement d'un gadget : son picto dans un losange surgit au-dessus de la tête, puis s'envole en s'effaçant */
function drawGadgetPop() {
  if (G.gadgetPopT <= 0) return;
  const t = GADGET_POP - G.gadgetPopT, c = gadget.color;
  const u = Math.min(1, t / 0.28) - 1;
  const pop = 1 + 2.7 * u * u * u + 1.7 * u * u; // grossit, dépasse un peu, puis se cale
  const out = clamp((t - (GADGET_POP - 0.3)) / 0.3, 0, 1);
  const r = player.r * 1.15 * CHAR_SCALE;
  const H = 34; // demi-diagonale du losange
  const gem = h => { const a = h * Math.SQRT1_2; ctx.beginPath(); ctx.roundRect(-a, -a, a * 2, a * 2, h * 0.2); };
  ctx.save();
  ctx.translate(player.x, player.y - r * (equippedHat() ? 2.2 : 1.45) - 42 - H - out * 22); // assez haut pour laisser lire la bulle de Loane et « RAGE ! »
  // Onde en losange au moment du lancement
  const w = t / 0.5;
  if (w < 1) {
    ctx.save();
    ctx.rotate(Math.PI / 4);
    ctx.globalAlpha = (1 - w) * 0.8; ctx.strokeStyle = c; ctx.lineWidth = 4 * (1 - w) + 1;
    gem(H * (0.8 + w * 1.1)); ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1 - out;
  ctx.scale(pop, pop);
  ctx.save();
  ctx.rotate(Math.PI / 4);
  gem(H); ctx.lineWidth = 8; ctx.strokeStyle = '#05060d'; ctx.stroke();
  ctx.fillStyle = 'rgba(11,15,36,0.94)'; ctx.fill();
  glowStroke(c, 12); // lueur sans flou
  ctx.lineWidth = 3.5; ctx.strokeStyle = c; ctx.stroke();
  ctx.restore();
  drawIcon(gadget.icon, 0, 0, 29, c);
  ctx.restore();
}


/* Arc Tesla : même dessin que les éclairs des bobines Tesla (drawCoilBolts, world.js) :
 * zigzag fixe pendant toute sa durée, halo cyan pâle, cœur blanc fin, petit point d'impact. Pas de flou. */
function teslaBoltPoints(b) {
  const dx = b.x2 - b.x1, dy = b.y2 - b.y1, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len; // perpendiculaire : le zigzag s'écarte de la ligne droite
  const segs = Math.max(5, Math.round(len / 26)), amp = Math.min(16, 6 + len / 30);
  const pts = [[b.x1, b.y1]];
  for (let s = 1; s < segs; s++) {
    const t = s / segs, j = (Math.random() - 0.5) * 2 * amp * (0.55 + 0.45 * Math.sin(Math.PI * t));
    pts.push([b.x1 + dx * t + nx * j, b.y1 + dy * t + ny * j]);
  }
  pts.push([b.x2, b.y2]);
  return pts;
}
const TESLA_CORE = '#d6deff'; // cœur de l'éclair : bleu très clair, pour garder le côté électrique
function drawTeslaBolt(b) {
  const pts = b.pts || (b.pts = teslaBoltPoints(b)); // tiré une seule fois, comme les bobines
  const a = clamp(b.t / (b.dur || 0.15), 0, 1) * (b.alpha || 1), k = (b.w || 3) / 4;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0], pts[s][1]);
  // Couleur de l'arme (bleu de l'Arc Tesla) : halo large, trait franc, puis fin cœur bleu très clair
  const col = b.color || '#6f8bff';
  ctx.strokeStyle = col;
  ctx.globalAlpha = 0.45 * a; ctx.lineWidth = 7.5 * k; ctx.stroke();
  ctx.globalAlpha = a; ctx.lineWidth = 3.6 * k; ctx.stroke();
  ctx.strokeStyle = TESLA_CORE; ctx.lineWidth = 1.3 * k; ctx.stroke();
  const [tx, ty] = pts[pts.length - 1];
  ctx.fillStyle = col; ctx.globalAlpha = 0.85 * a; ctx.beginPath(); ctx.arc(tx, ty, 6.5 * k, 0, TAU); ctx.fill(); // impact
  ctx.restore();
}

function drawBolt(b) {
  if (b.tesla) { drawTeslaBolt(b); return; }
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
  ctx.globalAlpha = clamp(b.t / (b.dur || 0.15), 0, 1) * (b.alpha || 1);
  ctx.lineJoin = 'round';
  if (b.color) { // arc d'arme : halo coloré + cœur blanc
    ctx.strokeStyle = b.color;
    const a0 = ctx.globalAlpha; // halo sans flou : même éclair, plus large et transparent
    ctx.globalAlpha = a0 * 0.3; ctx.lineWidth = (b.w || 3) * 5.5; path();
    ctx.globalAlpha = a0; ctx.lineWidth = (b.w || 3) * 2.4;
    path();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = (b.w || 3) * 0.7;
    path();
  } else {
    ctx.strokeStyle = '#b3e5fc'; ctx.lineWidth = 2.5;
    path();
  }
  ctx.restore();
}

// Losange aux coins arrondis (orbes d'XP) : chaque coin est remplacé par une courbe
function orbPath(x, y, r) {
  const h = r * 1.35, c = 0.36; // c : part de chaque côté prise par l'arrondi
  const dx = r * 1.05 * c, dy = h * c, w = r * 1.05;
  ctx.beginPath();
  ctx.moveTo(x + dx, y - h + dy);
  ctx.lineTo(x + w - dx, y - dy); ctx.quadraticCurveTo(x + w, y, x + w - dx, y + dy);
  ctx.lineTo(x + dx, y + h - dy); ctx.quadraticCurveTo(x, y + h, x - dx, y + h - dy);
  ctx.lineTo(x - w + dx, y + dy); ctx.quadraticCurveTo(x - w, y, x - w + dx, y - dy);
  ctx.lineTo(x - dx, y - h + dy); ctx.quadraticCurveTo(x, y - h, x + dx, y - h + dy);
  ctx.closePath();
}

// Efface les chats (cats.js). La première image peut être dessinée avant le chargement de cats.js :
// sans cette vérification, l'erreur arrêterait la boucle d'affichage pour de bon.
function hideCats() { if (typeof clearCats === 'function') clearCats(); }

/* =====================================================================
 *  Repères hors écran : un petit cercle au bord de l'écran, avec l'image
 *  de l'objet (potion, aimant, coffre) ou du boss, et une pointe qui montre
 *  la direction à suivre pour le retrouver. Dessinés en pixels d'écran.
 * ===================================================================== */
const MARK_R = 22;                                   // rayon du cercle (px)
const MARK_PAD = { l: 36, r: 36, t: 78, b: 36 };     // marge au bord de l'écran (en haut : place pour le HUD)
const MARK_COLOR = { heart: '#ff2fb4', magnet: '#ffd21f', box: '#ff5fd2', boss: '#ff5252' };

function drawOffscreenMarkers() {
  for (const p of G.pickups) {
    if (!p.dead && !onScreen(p.x, p.y, 0)) drawOffscreenMarker(p.x, p.y, p.kind, p);
  }
  if (G.boss && !G.boss.dead && !onScreen(G.boss.x, G.boss.y, 0)) drawOffscreenMarker(G.boss.x, G.boss.y, 'boss', G.boss);
}

function drawOffscreenMarker(x, y, kind, obj) {
  // Direction depuis le centre de l'écran, puis point où ce rayon touche le cadre intérieur
  const cx = VW / 2, cy = VH / 2;
  const dx = (x - G.cam.x) * VIEW_SCALE, dy = (y - G.cam.y) * VIEW_SCALE;
  if (!dx && !dy) return;
  let k = Infinity;
  if (dx > 0) k = Math.min(k, (VW - MARK_PAD.r - cx) / dx);
  if (dx < 0) k = Math.min(k, (MARK_PAD.l - cx) / dx);
  if (dy > 0) k = Math.min(k, (VH - MARK_PAD.b - cy) / dy);
  if (dy < 0) k = Math.min(k, (MARK_PAD.t - cy) / dy);
  if (!(k > 0) || k === Infinity) return;
  const mx = cx + dx * k, my = cy + dy * k;
  const a = Math.atan2(dy, dx);
  const color = MARK_COLOR[kind] || '#ffffff';
  const R = MARK_R * (1 + 0.05 * Math.sin(G.time * 5)); // léger battement pour attirer l'œil

  ctx.save();
  ctx.translate(mx, my);
  // Pointe vers l'objet, collée au cercle
  ctx.save();
  ctx.rotate(a);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(R + 11, 0); ctx.lineTo(R - 1, -8); ctx.lineTo(R - 1, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  // Disque sombre et anneau de couleur
  circle(0, 0, R);
  ctx.fillStyle = 'rgba(12,14,22,0.86)'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = color; ctx.stroke();
  // Image de l'objet, gardée dans le cercle
  ctx.save();
  circle(0, 0, R - 1.5); ctx.clip();
  const t = obj.t != null ? obj.t : G.time;
  if (kind === 'heart') drawPotion(ctx, 0, -1, R * 1.45, t);
  else if (kind === 'magnet') drawMagnet(ctx, 0, 1, R * 1.4, t);
  else if (kind === 'box') { const s = R * 1.35; drawChestPickup(ctx, 0, s * 0.36, s / 150, t); }
  else if (kind === 'boss') drawBossMarkerFace(obj, R, a);
  ctx.restore();
  ctx.restore();
}

// Le boss en miniature, tel qu'en jeu (même principe que drawEnemyPreview), tourné vers la pointe
function drawBossMarkerFace(boss, R, a) {
  const T = boss.type;
  const scale = (R * 2 * 0.95) / (T.r * 2.9);
  ctx.save();
  ctx.translate(0, T.r * scale * 0.3);
  ctx.scale(scale, scale);
  drawEnemy({
    type: T, key: boss.key, x: 0, y: 0, r: T.r, hp: 1, maxHp: 1,
    flash: boss.flash || 0, burnT: 0, slowT: 0, chargeState: null, cdx: 1, cdy: 0,
    id: boss.id || 0, preview: true, previewScale: scale,
    lookAt: { x: Math.cos(a) * 100, y: Math.sin(a) * 100 }, // regarde vers où il se trouve
  });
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
    hideCats();
    return;
  }

  if (G.lair) { hideCats(); renderLair(); return; } // repère de Valentin (fin de partie)
  if (G.sandbox && G.sandbox.room === 'lobby') { hideCats(); renderSandboxLobby(); return; } // salle de jeux (sandbox.js)
  ANIM_T = G.time;
  const shx = (Math.random() - 0.5) * G.shake, shy = (Math.random() - 0.5) * G.shake;
  ctx.save();
  ctx.translate(VW / 2, VH / 2);
  ctx.scale(VIEW_SCALE, VIEW_SCALE);
  if (G.death) deathCamera(); // zoom sur Tatoune (death.js)
  ctx.translate(-G.cam.x + shx, -G.cam.y + shy);

  if (G.sandbox) drawTrainingRoom(); // salle d'entraînement : sol, murs, râtelier, porte (sandbox.js)
  else {
    drawWorld(G.cam.x, G.cam.y); // sol (grille comprise, floor.js), ravins, caisses et murs
  }

  // Aura
  if (S.aura) {
    const R = auraRadius();
    circle(player.x, player.y, R);
    ctx.fillStyle = 'rgba(82,170,255,0.04)'; ctx.fill(); // bleu électrique, discret
    ctx.strokeStyle = `rgba(82,170,255,${0.16 + 0.08 * Math.sin(G.time * 6)})`; ctx.lineWidth = 2; ctx.stroke();
  }

  // Orbes d'XP
  for (const o of G.orbs) {
    if (!onScreen(o.x, o.y, 40)) continue;
    const r = Math.min(XP_ORB_MAX_R, 5.2 + 1.35 * Math.sqrt(o.v)); // grossit doucement avec la valeur (1 XP : 6,5 · 10 XP : 9,5)
    // Vert pour toute l'XP, comme la barre d'XP (la taille indique la valeur), halo + reflet clair
    ctx.fillStyle = 'rgba(70,230,90,0.24)';
    circle(o.x, o.y, r * 2); ctx.fill();
    ctx.fillStyle = '#35d45a';
    orbPath(o.x, o.y, r); ctx.fill();
    ctx.fillStyle = '#e2ffd8'; // reflet ovale, en haut à gauche
    ctx.beginPath(); ctx.ellipse(o.x - r * 0.12, o.y - r * 0.42, r * 0.2, r * 0.36, 0.35, 0, TAU); ctx.fill();
  }

  // Bonus
  ctx.font = '22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of G.pickups) {
    const size = p.kind === 'box' ? 48 : 40; // (avant : 38 et 32)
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
      const glow = ctx.createRadialGradient(p.x, py, 4, p.x, py, 58);
      glow.addColorStop(0, `rgba(255,226,63,${0.45 + 0.25 * Math.sin(p.t * 5)})`);
      glow.addColorStop(1, 'rgba(255,226,63,0)');
      ctx.fillStyle = glow;
      circle(p.x, py, 58); ctx.fill();
      drawChestPickup(ctx, p.x, py + s * 0.42, s / 150, p.t); // même coffre que la fenêtre d'ouverture, en petit
    } else if (p.kind === 'heart') {
      drawPotion(ctx, p.x, py, s * 1.2, p.t); // potion de vie (pickups.js)
    } else {
      drawMagnet(ctx, p.x, py, s * 1.15, p.t); // aimant (pickups.js)
    }
  }

  drawFlames(); // Traînée de feu (au sol, sous les personnages)

  // Ennemis
  for (const e of G.enemies) if (!e.dead && onScreen(e.x, e.y, e.r * 1.8 + 20)) drawEnemy(e);

  // Projectiles ennemis
  // Étoile à 7 branches qui tourne sur elle-même, rouge uni
  const STAR_POINTS = 7;
  // Lueur rouge d'abord, sous toutes les étoiles ; elle bat doucement
  const halo = foeShotHalo(), pulse = 1 + 0.1 * Math.sin(G.time * 9);
  for (const b of G.ebullets) {
    if (!onScreen(b.x, b.y, 70)) continue;
    const s = b.r * 10 * pulse;
    ctx.drawImage(halo, b.x - s, b.y - s, s * 2, s * 2);
  }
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

  drawWells(); // trous noirs du Canon à Singularité (sous les projectiles et les personnages)

  // Projectiles du joueur
  // Style futuriste : traînée lumineuse + halo + cœur blanc
  ctx.lineCap = 'round';
  for (const b of G.bullets) {
    if (!onScreen(b.x, b.y, 30)) continue;
    if (b.sing) { drawSingOrb(b); continue; }
    if (b.duck) { drawDuckBullet(b); continue; } // canard robot (guns.js)
    const sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp;
    const tail = Math.min(34, 8 + sp * 0.018) * (b.r / 5 + 0.4);
    ctx.globalAlpha = 0.35 * b.alpha; // tirs de Loane : plus transparents
    ctx.strokeStyle = b.color; ctx.lineWidth = b.r * 2.6;
    ctx.beginPath(); ctx.moveTo(b.x - ux * tail, b.y - uy * tail); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.globalAlpha = b.alpha;
    ctx.lineWidth = b.r * 1.5;
    ctx.beginPath(); ctx.moveTo(b.x - ux * tail * 0.55, b.y - uy * tail * 0.55); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    circle(b.x, b.y, b.r * 0.6); ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawAllyClones(); // atout Clonage
  if (!G.sandbox) drawAlly(); // pas de Loane dans le bac à sable
  if (!G.death) { drawPlayer(); drawMoveArrow(); }
  drawAllyOverlay(); // bulle de Loane par-dessus les personnages
  if (G.plasmaT > 0) { // Bouclier plasma
    ctx.save();
    const R = player.r * CHAR_SCALE * 2.6 + Math.sin(G.time * 8) * 3;
    ctx.globalAlpha = G.plasmaT < 1 && Math.floor(G.time * 10) % 2 ? 0.35 : 0.85; // clignote juste avant la fin
    ctx.fillStyle = 'rgba(179,136,255,.18)'; ctx.strokeStyle = '#b388ff'; ctx.lineWidth = 4;
    circle(player.x, player.y, R); ctx.fill();
    glowStroke('#b388ff', 14); ctx.stroke(); // lueur sans flou
    ctx.restore();
  }
  if (S.shield && player.shieldReady) { // Bouclier d'énergie prêt
    ctx.save();
    ctx.strokeStyle = 'rgba(64,196,255,.75)'; ctx.lineWidth = 3;
    circle(player.x, player.y, player.r * CHAR_SCALE * 2.1 + Math.sin(G.time * 4) * 2);
    glowStroke('#40c4ff', 10); ctx.stroke(); // lueur sans flou
    ctx.restore();
  }

  drawOrbitals();

  // Drones
  G.drones.forEach((d, i) => drawDrone(d, i));
  G.tacs.forEach((d, i) => drawTacDrone(d, i));
  G.guards.forEach((d, i) => drawGuard(d, i));

  // Éclairs, explosions, particules
  for (const b of G.bolts) drawBolt(b);
  for (const r of G.rings) {
    const k = r.t / r.dur;
    if (r.grow) { // explosion qui grandit : disque plein qui s'étend, bord épais et liseré blanc, puis s'efface
      const R = blastRadius(r), a = r.t < r.grow ? 1 : Math.max(0, 1 - (r.t - r.grow) / (r.dur - r.grow));
      circle(r.x, r.y, R);
      ctx.fillStyle = r.color; ctx.globalAlpha = 0.3 * a; ctx.fill();
      ctx.strokeStyle = r.color; ctx.globalAlpha = a; ctx.lineWidth = 6; ctx.stroke();
      circle(r.x, r.y, Math.max(0, R - 4));
      ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.8 * a; ctx.lineWidth = 2; ctx.stroke();
      ctx.globalAlpha = 1;
      continue;
    }
    if (r.star) { drawBoomStar(r.x, r.y, r.r * HIT_STAR_SIZE * DEATH_STAR_SIZE, k, r.rot, Math.max(2, r.r * 0.08)); continue; } // mort d'un ennemi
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
    if (p.feather) { ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size, p.size * 0.38, p.rot, 0, TAU); ctx.fill(); continue; } // plume : simple ovale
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
    else if (c.look.draw) c.look.draw(ctx, player.x, cy, c.look.size * pop, G.time);
    else drawIcon(c.look.icon, player.x, cy, c.look.size * pop, c.look.color, c.look.fill);
  }
  ctx.globalAlpha = 1;

  drawGadgetPop();

  // Nombres de dégâts
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#000';
  let textSize = -1; // police changée seulement quand la taille change (lire une police coûte cher)
  for (const t of G.texts) {
    ctx.globalAlpha = 1 - t.t / t.life;
    if (t.size !== textSize) {
      textSize = t.size;
      ctx.font = `italic 900 ${t.size}px 'Exo 2', 'Segoe UI', sans-serif`;
      ctx.lineWidth = Math.max(3, t.size / 5);
    }
    ctx.strokeText(t.txt, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.txt, t.x, t.y);
  }
  ctx.globalAlpha = 1;

  if (G.death) drawDeathWorld(); // voile rouge, puis Tatoune par-dessus (death.js)
  ctx.restore();
  if (G.death) { hideCats(); drawDeathOverlay(); return; }

  drawOffscreenMarkers(); // repères au bord de l'écran : bonus et boss hors de vue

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

  if (G.sandbox) { drawTrainingOverlay(); hideCats(); } // compteur de DPS, fondu de changement de salle (sandbox.js)
  else drawCats(); // les deux chats, en bas à gauche (sur leur propre canvas, au-dessus du vignetage)
  drawJoystick(); // Déplacement Souris : joystick virtuel sous le curseur
  drawPadAimLine(); // mode manette : tracé du personnage vers le viseur (gamepad.js)
  drawPadAmmo();    // mode manette : petit chargeur en haut à droite du personnage (gamepad.js)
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
 *  - Mode Automatique : verrouillé sur l'ennemi ciblé, tourné de 45°.
 * ===================================================================== */
/* Joystick virtuel du Déplacement Souris : socle au point du clic, bouton sous le curseur (px écran) */
function drawJoystick() {
  if (!joy || state !== 'playing') return;
  let dx = mouse.x - joy.x, dy = mouse.y - joy.y;
  const d = Math.hypot(dx, dy);
  if (d > JOY_R) { dx *= JOY_R / d; dy *= JOY_R / d; }
  ctx.save();
  ctx.globalAlpha = JOY_ALPHA;
  // Socle (blanc, fond sombre transparent)
  ctx.beginPath(); ctx.arc(joy.x, joy.y, JOY_R, 0, TAU);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(joy.x, joy.y, 3, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
  // Bouton (blanc, fin contour sombre pour rester lisible sur un sol clair)
  ctx.beginPath(); ctx.arc(joy.x + dx, joy.y + dy, JOY_KNOB, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.stroke();
  ctx.restore();
}

function drawReticle() {
  if (state !== 'playing') return;
  if (padMode() && !autoAim && !PAD.lock) return; // manette : viseur seulement quand le tracé a accroché un ennemi (gamepad.js)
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
  if (padMode()) ctx.scale(PAD_RETICLE_SCALE, PAD_RETICLE_SCALE); // manette : viseur plus gros (gamepad.js)
  if (locked) ctx.rotate(Math.PI / 4 + G.time * 1.5);
  ctx.lineCap = 'round';
  ctx.globalAlpha = reloading ? 0.55 : 1;

  // Forme du réticule équipé (voir reticles.js) : Croix, Anneau, Lunette...
  equippedReticle().draw(ctx, { gap, arm, color, t: G.time });
  ctx.globalAlpha = 1;

  if (locked) ctx.rotate(-(Math.PI / 4 + G.time * 1.5)); // l'anneau du chargeur ne tourne pas
  if (!padMode()) drawAmmoRing(5 + Math.min(4, spread * 10) + arm + 8, reloading); // manette : chargeur près du personnage (drawPadAmmo)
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

// Derrière ces écrans, le terrain ne bouge pas : inutile de le redessiner 60 fois par seconde.
// Menus : un seul dessin à l'ouverture. Partie figée : 4 par seconde suffisent.
const MENU_STATES = new Set(['menu', 'modeselect', 'weaponselect', 'shop', 'character', 'codex', 'achievements', 'login', 'start', 'pickacc', 'cinematic', 'tutooffer']);
const FROZEN_STATES = new Set(['paused', 'levelup', 'gameover']);
const FROZEN_REDRAW_MS = 250;
let drawnAt = 0;
function needsDraw(now) {
  if (state !== drawnState) return true;
  if (MENU_STATES.has(state)) return false;
  return !FROZEN_STATES.has(state) || now - drawnAt >= FROZEN_REDRAW_MS;
}

let last = performance.now();
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.05) dt = 0.05;
  padPoll(dt); // manette (gamepad.js)
  if (state === 'playing') update(dt);
  else if (state === 'dying') updateDeath(dt); // death.js
  if (needsDraw(now)) {
    if (G) updateHud();
    render();
    drawnState = state; drawnAt = now;
  }
  requestAnimationFrame(frame);
}

buildWeaponMenu();
requestAnimationFrame(frame);
