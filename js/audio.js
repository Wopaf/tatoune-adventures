'use strict';

/* =====================================================================
 *  Musique
 *  - menu : tourne en boucle sur tous les écrans de menu
 *    (menu, choix d'arme, boutique, personnage, encyclopédie…)
 *  - game : tourne en boucle pendant la partie (dialogue, jeu, pause, fin de partie)
 *  - lair : bureau secret de Valentin (« Shadow Arpeggio »), jusqu'à l'écran de fin
 *  On passe de l'une à l'autre avec un fondu.
 * ===================================================================== */
const MUTE_KEY = 'tatoune.musicMuted';
const MUSIC_DUCK = 0.2;   // pendant le choix des atouts et la pause, la musique passe à 20 % de son volume
const MUSIC_FADE = 0.6;   // durée des fondus entre deux musiques (secondes)
const DUCK_FADE_IN = 1.5; // durée de la baisse progressive à l'ouverture du choix des atouts (secondes)
const DUCK_FADE_OUT = 1;  // durée de la remontée une fois l'atout choisi (secondes)
const DUCK_DELAY = 2;     // la musique reste basse encore 2 s après le choix de l'atout, puis remonte

// volume : volume normal de chaque musique (0 à 1)
const MUSIC_TRACKS = {
  menu: { audio: new Audio('assets/Soundesign/Musiques/MusiqueMenu.wav'),     volume: 0.2 },
  game: { audio: new Audio('assets/Soundesign/Musiques/Tatoune%20Loop.mp3'), volume: 0.0375 },
  lair: { audio: new Audio('assets/Soundesign/Musiques/Shadow%20Arpeggio.mp3'), volume: 0.02 }, // bureau secret de Valentin (lair.js)
  intro1: { audio: new Audio('assets/Soundesign/Musiques/Intro1.wav'), volume: 0.2 }, // cinématique : du début jusqu'au rire de Valentin (cinematic.js)
  intro2: { audio: new Audio('assets/Soundesign/Musiques/Intro2.wav'), volume: 0.2 }, // cinématique : du rire de Valentin jusqu'à l'arrivée de Loane
};
for (const t of Object.values(MUSIC_TRACKS)) {
  t.audio.loop = true;
  t.audio.volume = 0;
  t.target = 0; // volume vers lequel on glisse en douceur
}

let musicMuted = localStorage.getItem(MUTE_KEY) === '1';
let musicCurrent = null; // morceau qui devrait jouer en ce moment ('menu', 'game' ou null)
let musicDucked = false; // musique baissée (choix des atouts, pause, mort)
let musicDuckLevel = MUSIC_DUCK; // jusqu'où elle est baissée (part de son volume normal)
let musicArmed = false;  // aucune musique avant le clic sur « Jouer » (écran de démarrage, voir armMusic)

/* Toutes les 50 ms, chaque musique se rapproche de son volume cible.
   Une musique qui arrive à 0 alors qu'elle n'est plus voulue s'arrête et revient au début. */
setInterval(() => {
  for (const [key, t] of Object.entries(MUSIC_TRACKS)) {
    const a = t.audio;
    if (a.paused) continue;
    const step = (t.volume / (t.fade || MUSIC_FADE)) * 0.05;
    const v = a.volume;
    a.volume = v < t.target ? Math.min(t.target, v + step) : Math.max(t.target, v - step);
    if (a.volume <= 0 && key !== musicCurrent) { a.pause(); a.currentTime = 0; }
  }
}, 50);

function musicTarget(t) {
  return t.volume * (musicDucked ? musicDuckLevel : 1);
}

/* Lance un morceau (une clé de MUSIC_TRACKS) et coupe les autres en fondu ; null : plus aucune musique */
function playMusic(name) {
  if (name !== musicCurrent) { musicDucked = false; clearTimeout(unduckTimer); } // nouvelle musique : volume normal
  musicCurrent = name;
  for (const [key, t] of Object.entries(MUSIC_TRACKS)) { t.fade = MUSIC_FADE; if (key !== name) t.target = 0; }
  if (musicMuted || !name) return;
  const t = MUSIC_TRACKS[name];
  t.target = musicTarget(t);
  if (!musicArmed) return; // pas encore cliqué sur « Jouer » : le morceau est retenu, il démarrera à ce moment-là
  // Les navigateurs bloquent le son avant le premier clic / la première touche :
  // dans ce cas, la musique démarre à la première interaction (voir plus bas).
  if (t.audio.paused) t.audio.play().catch(() => {});
}

/* Clic sur « Jouer » (menu.js) : la musique a le droit de démarrer, à partir de maintenant */
function armMusic() {
  if (musicArmed) return;
  musicArmed = true;
  if (musicCurrent) playMusic(musicCurrent);
}

/* Vitesse de la musique de la partie (1 = normale) : elle ralentit et devient grave à la mort (death.js) */
function musicSpeed(v) {
  const a = MUSIC_TRACKS.game.audio;
  a.preservesPitch = v === 1;
  a.playbackRate = v;
}

/* Baisse (true) ou remet (false) le volume de la musique en cours, en douceur */
let unduckTimer = 0;
function duckMusic(on, delayed = false) {
  clearTimeout(unduckTimer);
  if (!on && delayed) { unduckTimer = setTimeout(() => duckMusic(false), DUCK_DELAY * 1000); return; }
  musicDucked = on;
  musicDuckLevel = MUSIC_DUCK;
  const t = musicCurrent && MUSIC_TRACKS[musicCurrent];
  if (!t) return;
  t.target = musicTarget(t);
  t.fade = on ? DUCK_FADE_IN : DUCK_FADE_OUT; // fondu plus lent qu'un changement de musique : on l'entend descendre
}

/* Mort de Tatoune (death.js) : la musique s'éloigne progressivement jusqu'à level (part de son volume) en seconds */
function fadeMusicOut(level, seconds) {
  clearTimeout(unduckTimer);
  musicDucked = true;
  musicDuckLevel = level;
  const t = musicCurrent && MUSIC_TRACKS[musicCurrent];
  if (!t) return;
  t.target = musicTarget(t);
  t.fade = seconds / (1 - level); // le fondu va du volume normal à level en « seconds »
}

function setMusicMuted(on) {
  musicMuted = on;
  try { localStorage.setItem(MUTE_KEY, on ? '1' : '0'); } catch { /* stockage indisponible */ }
  if (on) {
    for (const t of Object.values(MUSIC_TRACKS)) { t.audio.pause(); t.audio.volume = 0; t.target = 0; }
  } else if (musicCurrent) playMusic(musicCurrent);
  refreshMuteButton();
}

/* =====================================================================
 *  Bruitages
 *  Chaque son a plusieurs lecteurs utilisés à tour de rôle, pour que les
 *  sons rapprochés (tirs en rafale) se superposent au lieu de se couper.
 *  minGap : délai minimum entre deux lectures (évite la bouillie sonore à cadence élevée)
 *  pitch  : (facultatif) hauteur un peu différente à chaque lecture, au hasard (0.08 = ±8 %)
 * ===================================================================== */
const SFX = {
  click: { src: 'assets/Soundesign/Clic.wav',     volume: 0.35, voices: 3, minGap: 0.03 },
  tick:  { src: 'assets/Soundesign/Clic.wav',     volume: 0.3,  voices: 3, minGap: 0.035 }, // « tic tic tic » du décompte des gains en fin de partie (showGains, game.js)
  clickTab: { src: 'assets/Soundesign/ClicOnglet.wav', volume: 0.35, voices: 2, minGap: 0.03 }, // clic sur un onglet (.tab)
  // Tirs des armes (dossier Weapons) : quel son pour quelle arme, voir WEAPON_SFX
  pistol:  { src: 'assets/Soundesign/Weapons/Pistol.wav',  volume: 0.088, voices: 6, minGap: 0.06 }, // Pistolet Blaster, Mitrailleur à Photons
  gunshot: { src: 'assets/Soundesign/Weapons/GunShot.wav', volume: 0.067, voices: 3, minGap: 0.06 }, // Disperseur Ionique
  sniper:  { src: 'assets/Soundesign/Weapons/Sniper.wav',  volume: 0.033, voices: 2, minGap: 0.06 }, // Sniper à Plasma
  lancePlasma: { src: 'assets/Soundesign/Weapons/LancePlasma.wav', volume: 0.033, voices: 2, minGap: 0.06 }, // Lance-Plasma : tir
  plasmaBoom:  { src: 'assets/Soundesign/Weapons/ExplosionPlasma.wav', volume: 0.1, voices: 3, minGap: 0.08 }, // Lance-Plasma : explosion
  hole:        { src: 'assets/Soundesign/Weapons/Hole.wav', volume: 0.2, voices: 3, minGap: 0.08 }, // Canon à Singularité : un trou noir s'ouvre
  explosion:   { src: 'assets/Soundesign/Weapons/Explosion.wav', volume: 0.04, voices: 3, minGap: 0.08 }, // toutes les explosions (missiles, gadgets, atouts…) sauf le Lance-Plasma
  lanceMissile: { src: 'assets/Soundesign/Weapons/LanceMissile.wav', volume: 0.035, voices: 3, minGap: 0.06 }, // Lance Missile Téléguidé : tir
  coinCoin:    { src: 'assets/Soundesign/Weapons/CoinCoin.wav', volume: 0.04, voices: 3, minGap: 0.06 }, // Lance Canard Robotisé : tir
  teslaArc:    { src: 'assets/Soundesign/Weapons/EletricShot.wav', volume: 0.174, voices: 2, minGap: 0.06 }, // Arc Tesla (même fichier que les bobines, lecteurs à part)
  levelUpInGame: { src: 'assets/Soundesign/LevelUpInGame.wav', volume: 0.1, voices: 1, minGap: 0.5 }, // passage de niveau en partie (openLevelUp, game.js)
  levelup: { src: 'assets/Soundesign/Levelup.wav', volume: 0.35, voices: 1, minGap: 0.5 }, // écran « Niveau supérieur »
  boss:  { src: 'assets/Soundesign/Menace.wav',   volume: 0.21,  voices: 1, minGap: 1 },    // annonce d'un boss
  reload: { src: 'assets/Soundesign/reload.wav',  volume: 0.05, voices: 1, minGap: 0.3 },  // début du rechargement
  hit:   { src: 'assets/Soundesign/hit.wav',      volume: 0.5,  voices: 4, minGap: 0.05 }, // une balle touche un ennemi
  xp:    { src: 'assets/Soundesign/xp.wav',       volume: 0.5,  voices: 4, minGap: 0.04 }, // ramassage d'un orbe d'XP
  page:  { src: 'assets/Soundesign/page.wav',     volume: 0.4,  voices: 5, minGap: 0.03 }, // survol d'un bouton
  miniHit:   { src: 'assets/Soundesign/MiniHit.wav', volume: 0.11, voices: 4, minGap: 0.05, pitch: 0.08 }, // un tir de Tatoune ou de Loane touche un ennemi
  punch:     { src: 'assets/Soundesign/Punch.wav', volume: 0.15, voices: 2, minGap: 0.1, pitch: 0.08 }, // Tatoune prend un coup (damagePlayer, game.js)
  hitCrate:  { src: 'assets/Soundesign/HitCrate.wav',  volume: 0.9, voices: 2, minGap: 0.08 }, // caisse cassée
  hitWall:   { src: 'assets/Soundesign/HitWall.wav',   volume: 0.4, voices: 2, minGap: 0.08 }, // mur cassé par un boss
  heartbeat: { src: 'assets/Soundesign/HeartBeat.wav', volume: 0.19, voices: 1, minGap: 0.3 },  // un battement (répété quand les PV sont bas)
  buy:       { src: 'assets/Soundesign/Buy.wav',       volume: 0.53, voices: 1, minGap: 0.2 },  // achat dans la boutique (playBuyFx, menu.js)
  blop:      { src: 'assets/Soundesign/Blop.wav',      volume: 1, voices: 3, minGap: 0.04 }, // pastille « Nouveau » retirée au survol (encyclopédie, codex.js)
  upgrade:   { src: 'assets/Soundesign/Amelioration.wav', volume: 0.16, voices: 1, minGap: 0.2 }, // amélioration permanente achetée (playUpgradeFx, menu.js) et atout choisi en partie (chooseUpgrade, game.js)
  card:      { src: 'assets/Soundesign/Card.wav', volume: 0.3, voices: 1, minGap: 0.1 }, // catégorie d'atouts choisie (pickChoice, game.js)
  health:    { src: 'assets/Soundesign/Health.wav', volume: 0.17, voices: 2, minGap: 0.1 }, // potion de vie ramassée (updatePickups, game.js)
  magnet:    { src: 'assets/Soundesign/Magnet.wav', volume: 1, voices: 1, minGap: 0.2 }, // aimant ramassé
  chestOpen: { src: 'assets/Soundesign/ChestOpen.wav', volume: 0.24, voices: 1, minGap: 0.3 },  // ouverture d'un coffre
  electric:  { src: 'assets/Soundesign/Weapons/EletricShot.wav', volume: 0.22, voices: 2, minGap: 0.2 }, // décharge d'une bobine Tesla (plus faible de loin, world.js)
};
// Son de tir de chaque arme (id de weapons.js). Une arme absente de la liste utilise le Pistolet, en attendant son propre son.
const WEAPON_SFX = { pistol: 'pistol', smg: 'pistol', shotgun: 'gunshot', sniper: 'sniper', grenade: 'lancePlasma', disc: 'lancePlasma', tesla: 'teslaArc', seeker: 'lanceMissile', duck: 'coinCoin' };
const weaponSfx = w => WEAPON_SFX[w && w.id] || 'pistol';
// Tir : son de l'arme, avec une hauteur (pitch) un peu différente à chaque fois, pour qu'aucun tir ne sonne pareil
const SHOT_PITCH = 0.15; // ±15 % de vitesse de lecture (environ ±2,5 demi-tons)
let lastShotPitch = 0;    // écart du tir précédent (de -1 à 1)
function playShot(w) {
  // Écart au hasard, mais jamais trop proche du tir précédent : deux tirs de suite sonnent toujours différemment
  let k = Math.random() * 2 - 1;
  if (Math.abs(k - lastShotPitch) < 0.5) k = k > lastShotPitch ? Math.min(1, lastShotPitch + 0.5 + Math.random() * 0.5) : Math.max(-1, lastShotPitch - 0.5 - Math.random() * 0.5);
  if (Math.abs(k - lastShotPitch) < 0.5) k = -lastShotPitch; // coincé contre un bord : on passe de l'autre côté
  lastShotPitch = k;
  playSfx(weaponSfx(w), 1, 1 + k * SHOT_PITCH);
}

// Sons produits par Loane (ses balles qui touchent, ses explosions, ses trous noirs) : mêmes fichiers, bien plus faibles,
// avec leurs propres lecteurs (un son de Loane n'empêche jamais celui de Tatoune). Utilisés via allySfx(nom).
const ALLY_SFX_VOL = 0.3; // part du volume normal
for (const name of ['miniHit', 'explosion', 'plasmaBoom', 'hole']) {
  SFX[name + 'Ally'] = { ...SFX[name], volume: SFX[name].volume * ALLY_SFX_VOL, voices: 2 };
}
const allySfx = (name, ally) => (ally ? name + 'Ally' : name);

for (const s of Object.values(SFX)) {
  s.pool = Array.from({ length: s.voices }, () => {
    const a = new Audio(s.src);
    a.preload = 'auto';
    a.volume = s.volume;
    a.preservesPitch = a.mozPreservesPitch = a.webkitPreservesPitch = false; // changer la vitesse change aussi la hauteur
    return a;
  });
  s.next = 0;
  s.last = -Infinity;
}

// vol : de 0 à 1, multiplie le volume du son (ex. : son plus faible quand sa source est loin)
// rate : vitesse de lecture (1 = normale ; plus haut = plus aigu et plus court)
function playSfx(name, vol = 1, rate = 1) {
  const s = SFX[name];
  const now = performance.now() / 1000;
  if (now - s.last < s.minGap) return;
  s.last = now;
  const a = s.pool[s.next];
  s.next = (s.next + 1) % s.pool.length;
  a.volume = s.volume * Math.min(1, Math.max(0, vol));
  a.defaultPlaybackRate = a.playbackRate = rate * (s.pitch ? 1 + (Math.random() * 2 - 1) * s.pitch : 1); // les deux : certains navigateurs reprennent la valeur par défaut au rechargement du son
  a.currentTime = 0;
  a.play().catch(() => {});
}

/* Clic sur les boutons et éléments cliquables des interfaces */
const CLICKABLE = 'button, #weapons .card.weapon, #modes .card.mode, #choices .card, .shop-item, .tab, [data-shoptab], .opt-toggle';
document.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  const el = e.target.closest(CLICKABLE);
  if (!el || el.disabled) return;
  if (el.matches('#choices .card')) return; // cartes d'atout et de catégorie : leur son (Amelioration, Card) est joué par game.js
  playSfx(el.matches('.tab') ? 'clickTab' : 'click'); // les onglets ont leur propre clic
});

/* Survol d'un bouton (souris uniquement) : « page.wav » une fois à l'entrée,
 * pas à chaque passage sur l'icône ou le texte à l'intérieur du bouton. */
const HOVER_SFX_VOL = 0.3; // part du volume de « page.wav » au survol (le son reste plus fort ailleurs, ex. transitions de la cinématique)
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return;
  const el = e.target.closest(CLICKABLE);
  if (!el || el.disabled || el.contains(e.relatedTarget)) return;
  playSfx('page', HOVER_SFX_VOL);
});

/* Bouton son (en bas à droite, à côté du plein écran) : coupe seulement les musiques (menu et partie), les bruitages restent */
const muteBtn = document.getElementById('mutebtn');
function refreshMuteButton() {
  muteBtn.innerHTML = ico(musicMuted ? 'volume-x' : 'volume-2');
  muteBtn.title = musicMuted ? 'Activer la musique' : 'Couper la musique';
}
muteBtn.onclick = () => { setMusicMuted(!musicMuted); muteBtn.blur(); }; // blur : Espace ne doit pas re-cliquer le bouton
refreshMuteButton();

/* Démarrage à la première interaction si le navigateur a bloqué la lecture automatique */
function unlockMusic() {
  const t = musicCurrent && MUSIC_TRACKS[musicCurrent];
  if (t && musicArmed && !musicMuted && t.audio.paused) t.audio.play().catch(() => {});
}
window.addEventListener('pointerdown', unlockMusic);
window.addEventListener('keydown', unlockMusic);
