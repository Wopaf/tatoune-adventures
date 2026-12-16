'use strict';

/* =====================================================================
 *  Musique
 *  - menu : tourne en boucle sur tous les écrans de menu
 *    (menu, choix d'arme, boutique, personnage, encyclopédie…)
 *  - game : tourne en boucle pendant la partie (dialogue, jeu, pause, fin de partie)
 *  On passe de l'une à l'autre avec un fondu.
 * ===================================================================== */
const MUTE_KEY = 'tatoune.musicMuted';
const MUSIC_DUCK = 0.3;   // pendant l'écran « Niveau supérieur », la musique passe à 30 % de son volume
const MUSIC_FADE = 0.6;   // durée des fondus (secondes)

// volume : volume normal de chaque musique (0 à 1)
const MUSIC_TRACKS = {
  menu: { audio: new Audio('assets/Music-Menu.mp3'),     volume: 0.15 },
  game: { audio: new Audio('assets/Tatoune%20Loop.mp3'), volume: 0.08 },
};
for (const t of Object.values(MUSIC_TRACKS)) {
  t.audio.loop = true;
  t.audio.volume = 0;
  t.target = 0; // volume vers lequel on glisse en douceur
}

let musicMuted = localStorage.getItem(MUTE_KEY) === '1';
let musicCurrent = null; // morceau qui devrait jouer en ce moment ('menu', 'game' ou null)
let musicDucked = false; // musique baissée (écran de montée de niveau)
let musicArmed = false;  // aucune musique avant le clic sur « Jouer » (écran de démarrage, voir armMusic)

/* Toutes les 50 ms, chaque musique se rapproche de son volume cible.
   Une musique qui arrive à 0 alors qu'elle n'est plus voulue s'arrête et revient au début. */
setInterval(() => {
  for (const [key, t] of Object.entries(MUSIC_TRACKS)) {
    const a = t.audio;
    if (a.paused) continue;
    const step = (t.volume / MUSIC_FADE) * 0.05;
    const v = a.volume;
    a.volume = v < t.target ? Math.min(t.target, v + step) : Math.max(t.target, v - step);
    if (a.volume <= 0 && key !== musicCurrent) { a.pause(); a.currentTime = 0; }
  }
}, 50);

function musicTarget(t) {
  return t.volume * (musicDucked ? MUSIC_DUCK : 1);
}

/* Lance un morceau ('menu' ou 'game') et coupe les autres en fondu */
function playMusic(name) {
  if (name !== musicCurrent) musicDucked = false; // nouvelle musique : volume normal
  musicCurrent = name;
  for (const [key, t] of Object.entries(MUSIC_TRACKS)) if (key !== name) t.target = 0;
  if (musicMuted) return;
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
function duckMusic(on) {
  musicDucked = on;
  const t = musicCurrent && MUSIC_TRACKS[musicCurrent];
  if (t) t.target = musicTarget(t);
}

function setMusicMuted(on) {
  musicMuted = on;
  try { localStorage.setItem(MUTE_KEY, on ? '1' : '0'); } catch { /* stockage indisponible */ }
  if (on) {
    for (const t of Object.values(MUSIC_TRACKS)) { t.audio.pause(); t.audio.volume = 0; t.target = 0; }
    for (const s of Object.values(SFX)) for (const a of s.pool) a.pause();
  } else if (musicCurrent) playMusic(musicCurrent);
  refreshMuteButton();
}

/* =====================================================================
 *  Bruitages
 *  Chaque son a plusieurs lecteurs utilisés à tour de rôle, pour que les
 *  sons rapprochés (tirs en rafale) se superposent au lieu de se couper.
 *  minGap : délai minimum entre deux lectures (évite la bouillie sonore à cadence élevée)
 * ===================================================================== */
const SFX = {
  click: { src: 'assets/Clic.wav',     volume: 0.35, voices: 3, minGap: 0.03 },
  shoot: { src: 'assets/GunShoot.wav', volume: 0.3,  voices: 6, minGap: 0.06 },
  levelup: { src: 'assets/Levelup.wav', volume: 0.3, voices: 1, minGap: 0.5 }, // écran « Niveau supérieur »
  boss:  { src: 'assets/Menace.wav',   volume: 0.3,  voices: 1, minGap: 1 },    // annonce d'un boss
  reload: { src: 'assets/reload.wav',  volume: 0.35, voices: 1, minGap: 0.3 },  // début du rechargement
  hit:   { src: 'assets/hit.wav',      volume: 0.5,  voices: 4, minGap: 0.05 }, // une balle touche un ennemi
  xp:    { src: 'assets/xp.wav',       volume: 1,    voices: 4, minGap: 0.04 }, // ramassage d'un orbe d'XP (fichier très doux : volume max)
  page:  { src: 'assets/page.wav',     volume: 0.4,  voices: 5, minGap: 0.03 }, // survol d'un bouton
};
for (const s of Object.values(SFX)) {
  s.pool = Array.from({ length: s.voices }, () => {
    const a = new Audio(s.src);
    a.preload = 'auto';
    a.volume = s.volume;
    return a;
  });
  s.next = 0;
  s.last = -Infinity;
}

function playSfx(name) {
  if (musicMuted) return;
  const s = SFX[name];
  const now = performance.now() / 1000;
  if (now - s.last < s.minGap) return;
  s.last = now;
  const a = s.pool[s.next];
  s.next = (s.next + 1) % s.pool.length;
  a.currentTime = 0;
  a.play().catch(() => {});
}

/* Clic sur les boutons et éléments cliquables des interfaces */
const CLICKABLE = 'button, #weapons .card.weapon, #choices .card, .shop-item, .tab, [data-shoptab], .opt-toggle';
document.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  const el = e.target.closest(CLICKABLE);
  if (el && !el.disabled) playSfx('click');
});

/* Survol d'un bouton (souris uniquement) : « page.wav » une fois à l'entrée,
 * pas à chaque passage sur l'icône ou le texte à l'intérieur du bouton. */
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return;
  const el = e.target.closest(CLICKABLE);
  if (!el || el.disabled || el.contains(e.relatedTarget)) return;
  playSfx('page');
});

/* Bouton son (en bas à droite, à côté du plein écran) : coupe la musique et les bruitages */
const muteBtn = document.getElementById('mutebtn');
function refreshMuteButton() {
  muteBtn.innerHTML = ico(musicMuted ? 'volume-x' : 'volume-2');
  muteBtn.title = musicMuted ? 'Activer le son' : 'Couper le son';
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
