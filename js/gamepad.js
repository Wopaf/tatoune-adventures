'use strict';

/* =====================================================================
 *  Manette de jeu (API Gamepad, disposition « standard » : Xbox, PlayStation…)
 *  - Au lancement, le jeu est toujours en mode PC (clavier et souris).
 *  - Manette détectée ou utilisée : mode manette (body.pad-mode). Une touche du clavier,
 *    un clic ou un vrai mouvement de souris : retour au mode PC.
 *  - En mode manette, les touches affichées (<kbd>) deviennent des boutons de manette,
 *    et le Déplacement Souris est coupé (le choix enregistré revient en mode PC).
 *
 *  Menus : croix ou joystick gauche pour choisir, A pour valider, B pour revenir,
 *          L1 / R1 pour changer d'onglet, joystick droit pour faire défiler.
 *  En jeu : joystick gauche (ou croix) pour se déplacer, joystick droit pour viser
 *           (le viseur tourne autour du personnage), R1 ou R2 pour tirer, A gadget
 *           ou interaction, X recharger, Y Mode Automatique, Start pause. Select : plein écran (partout).
 *
 *  Les actions passent par de fausses touches du clavier (padKey) : le jeu les traite
 *  exactement comme le clavier (onKey, ordinateur de Valentin, bornes d'arcade…).
 * ===================================================================== */
const PB = { A: 0, B: 1, X: 2, Y: 3, L1: 4, R1: 5, L2: 6, R2: 7, SELECT: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const PAD_DEAD = 0.2;          // zone morte des joysticks
const PAD_AIM_DEAD = 0.4;      // joystick droit : il faut le pousser au-delà pour que le viseur bouge (petits gestes ignorés)
const PAD_AIM_KEEP = 0.3;      // une fois en train de viser, on continue tant qu'il reste poussé au-delà
const PAD_CURSOR_R = 150;      // distance (px du monde) entre le personnage et le viseur
const PAD_RETICLE_SCALE = 1.6;  // taille du viseur en mode manette (× celle du mode PC)
const PAD_LOCK_MARGIN = 14;    // px du monde ajoutés au rayon d'un ennemi pour que le tracé le « touche »
const PAD_LOCK_KEEP = 2.5;     // ennemi déjà accroché : gardé tant que le tracé passe à moins de 2,5 × la marge (cible « collante »)
const PAD_AIM_STEP = 5 * Math.PI / 180; // le joystick doit tourner d'au moins 5° pour changer la direction (tremblements ignorés)
const PAD_LOCK_SMOOTH = 22;    // vitesse à laquelle le viseur glisse vers l'ennemi touché (et revient)
const PAD_AIM_SMOOTH = 14;     // vitesse à laquelle le viseur rejoint la direction du joystick (plus haut = plus nerveux)
const PAD_NAV_STICK = 0.55;    // joystick gauche dans les menus : seuil pour bouger d'un cran
const PAD_REPEAT_DELAY = 0.38; // s avant que la direction maintenue se répète
const PAD_REPEAT_EVERY = 0.11; // s entre deux répétitions
const PAD_SCROLL_SPEED = 1100; // px/s de défilement au joystick droit (menus)
const PAD_MOUSE_SWITCH = 40;   // px de vrai mouvement de souris pour revenir au mode PC
// États où la manette joue (pas de navigation dans l'interface)
const PAD_GAME_STATES = new Set(['playing', 'dying', 'cinematic', 'dialogue']);

const PAD = {
  mode: 'pc',
  move: { x: 0, y: 0 }, // déplacement demandé (joystick gauche + croix), lu par updatePlayer, lair.js, sandbox.js
  aim: null,            // angle du joystick droit (null : pas encore visé)
  aimSm: null,
  aiming: false,
  lock: null,           // ennemi sur lequel le viseur s'est posé (premier touché par le tracé)
  off: null,            // position du viseur par rapport au personnage (px écran), glisse en douceur        // joystick droit poussé assez loin pour viser          // angle affiché du viseur : rejoint aim en douceur
  prev: [],             // boutons appuyés à la lecture précédente
  focus: null,          // élément choisi dans le menu
  scope: null,          // fenêtre ou page où l'on navigue
  lastPos: null,        // centre du dernier élément choisi (pour retrouver un voisin s'il disparaît)
  mem: new WeakMap(),   // dernier élément choisi de chaque page
  dir: null, dirT: 0,   // direction maintenue (répétition)
  checkT: 0,
  autoT: 0,             // > 0 : l'élément a été choisi d'office et peut encore changer (page qui apparaît)
  mouseTravel: 0,
};
const padMode = () => PAD.mode === 'pad';
// Texte selon le mode : ctl('texte PC', 'texte manette')
const ctl = (pc, pad) => (padMode() ? pad : pc);

/* ---------- Changement de mode ---------- */
function setInputMode(m) {
  if (PAD.mode === m) return;
  PAD.mode = m;
  document.body.classList.toggle('pad-mode', m === 'pad');
  PAD.move.x = PAD.move.y = 0;
  PAD.mouseTravel = 0;
  mouse.down = false;
  if (m === 'pc') padSetFocus(null);
  // Déplacement Souris : coupé avec la manette, le choix enregistré revient en mode PC
  if (G && autoAim) setMouseMove(m === 'pc' && !!SAVE.mouseMove);
  padRefreshHints();
  if (typeof tutoRefreshTexts === 'function') tutoRefreshTexts();
}

window.addEventListener('keydown', e => { if (e.isTrusted) setInputMode('pc'); }, true);
window.addEventListener('mousedown', e => { if (e.isTrusted) setInputMode('pc'); }, true);
window.addEventListener('mousemove', e => {
  if (!e.isTrusted || !padMode()) return;
  PAD.mouseTravel += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0);
  if (PAD.mouseTravel > PAD_MOUSE_SWITCH) setInputMode('pc');
});
window.addEventListener('gamepadconnected', () => setInputMode('pad'));
window.addEventListener('gamepaddisconnected', () => { if (!padRead()) setInputMode('pc'); });

/* Fausse touche du clavier (appui puis relâchement) : traitée comme une vraie par le jeu */
function padKey(code) {
  const key = { Space: ' ', Escape: 'Escape', Enter: 'Enter' }[code] || code.replace(/^(Key|Digit)/, '');
  window.dispatchEvent(new KeyboardEvent('keydown', { code, key, bubbles: true, cancelable: true }));
  window.dispatchEvent(new KeyboardEvent('keyup', { code, key, bubbles: true }));
}

function padRead() {
  const list = navigator.getGamepads ? navigator.getGamepads() : [];
  let any = null;
  for (const gp of list) {
    if (!gp || !gp.connected) continue;
    if (gp.mapping === 'standard') return gp;
    any = any || gp;
  }
  return any;
}

// Joystick avec zone morte (la vitesse repart de 0 au bord de la zone morte)
function padStick(x, y, dead) {
  const d = Math.hypot(x, y);
  if (d < dead) return { x: 0, y: 0, d: 0, raw: d, ang: 0 };
  const k = Math.min(1, (d - dead) / (1 - dead)) / d;
  return { x: x * k, y: y * k, d: Math.min(1, (d - dead) / (1 - dead)), raw: d, ang: Math.atan2(y, x) };
}

/* ---------- Lecture de la manette (appelée à chaque image par frame, game.js) ---------- */
function padPoll(dt) {
  const gp = padRead();
  if (!gp) { PAD.move.x = PAD.move.y = 0; return; }
  const now = gp.buttons.map(b => !!b && (b.pressed || b.value > 0.5));
  const L = padStick(gp.axes[0] || 0, gp.axes[1] || 0, PAD_DEAD);
  const R = padStick(gp.axes[2] || 0, gp.axes[3] || 0, PAD_DEAD);
  const wasPad = padMode();
  if (now.some(Boolean) || L.d > 0.4 || R.d > 0.4) setInputMode('pad');
  const prev = PAD.prev;
  PAD.prev = now;
  if (!padMode()) return;
  // L'appui qui fait passer en mode manette sert seulement à montrer où l'on est
  const hit = i => wasPad && now[i] && !prev[i];
  const held = i => !!now[i];
  if (hit(PB.SELECT)) padFullscreen(); // Select : plein écran, partout

  if (PAD_GAME_STATES.has(state)) {
    padSetFocus(null);
    padGame(dt, L, R, hit, held);
    return;
  }
  PAD.move.x = PAD.move.y = 0;
  if (state === 'computer' && $('sn-canvas')) { padSnake(dt, L, hit, held); return; } // borne d'arcade : le serpent
  padMenu(dt, L, R, hit, held);
}

/* Select : active / désactive le plein écran. Le navigateur peut refuser d'ouvrir le plein écran
 * depuis une manette (il demande parfois un clic ou une touche) : on l'explique alors au joueur. */
function padFullscreen() {
  if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return; }
  if (!document.fullscreenEnabled) return;
  document.documentElement.requestFullscreen().catch(() => {
    if (typeof toast === 'function') toast(`${ico('maximize')} Le navigateur refuse le plein écran depuis la manette : appuie sur F11 ou clique sur le bouton Plein écran.`);
  });
}

/* ---------- En jeu ---------- */
function padGame(dt, L, R, hit, held) {
  if (state !== 'playing') {
    PAD.move.x = PAD.move.y = 0;
    if (state === 'dying') { if (hit(PB.A) || hit(PB.B) || hit(PB.START)) padKey('Enter'); }
    else if (state === 'cinematic') {
      if (hit(PB.A)) padKey('Space');
      else if (hit(PB.B) || hit(PB.START)) padKey('Escape');
    } else if (state === 'dialogue') {
      if (hit(PB.A)) padKey('Space');
      else if (hit(PB.B)) padKey('Escape');
    }
    return;
  }
  // Déplacement : joystick gauche, ou croix. Toujours à pleine vitesse : le joystick ne donne que la direction
  let mx = L.d > 0 ? Math.cos(L.ang) : 0, my = L.d > 0 ? Math.sin(L.ang) : 0;
  const dx = held(PB.RIGHT) - held(PB.LEFT), dy = held(PB.DOWN) - held(PB.UP);
  if (dx || dy) { const d = Math.hypot(dx, dy); mx = dx / d; my = dy / d; }
  PAD.move.x = mx; PAD.move.y = my;

  // Visée : le viseur tourne autour du personnage, dans la direction du joystick droit
  PAD.aiming = R.raw > (PAD.aiming ? PAD_AIM_KEEP : PAD_AIM_DEAD);
  if (PAD.aiming && (PAD.aim == null || Math.abs(Math.atan2(Math.sin(R.ang - PAD.aim), Math.cos(R.ang - PAD.aim))) > PAD_AIM_STEP)) PAD.aim = R.ang;
  if (PAD.aim == null) PAD.aim = player ? player.aim : 0;
  if (PAD.aimSm == null) PAD.aimSm = PAD.aim;
  // Le viseur tourne vers la direction du joystick par le plus court chemin, en ralentissant à l'arrivée
  const da = Math.atan2(Math.sin(PAD.aim - PAD.aimSm), Math.cos(PAD.aim - PAD.aimSm));
  PAD.aimSm += da * (1 - Math.exp(-PAD_AIM_SMOOTH * dt));
  if (player && G) {
    const px = (player.x - G.cam.x) * VIEW_SCALE + VW / 2, py = (player.y - G.cam.y) * VIEW_SCALE + VH / 2;
    // Le tracé touche un ennemi : le viseur se pose sur le premier rencontré ; sinon, il tourne autour du personnage
    const wasLocked = !!PAD.lock;
    PAD.lock = autoAim ? null : padRayEnemy(PAD.aimSm);
    const r = PAD_CURSOR_R * VIEW_SCALE;
    const tx = PAD.lock ? (PAD.lock.x - player.x) * VIEW_SCALE : Math.cos(PAD.aimSm) * r;
    const ty = PAD.lock ? (PAD.lock.y - player.y) * VIEW_SCALE : Math.sin(PAD.aimSm) * r;
    // Le tir part vers la souris (mouse), donc :
    // - rien d'accroché : viseur invisible, collé à la direction du tracé (on tire dans l'axe du tracé) ;
    // - une cible vient d'être accrochée : le viseur apparaît directement dessus, sans glisser ;
    // - viseur visible qui passe d'un ennemi à un autre : il glisse en douceur (on tire vers le viseur).
    if (!PAD.off || !PAD.lock || !wasLocked) PAD.off = { x: tx, y: ty };
    const k = 1 - Math.exp(-PAD_LOCK_SMOOTH * dt);
    PAD.off.x += (tx - PAD.off.x) * k; PAD.off.y += (ty - PAD.off.y) * k;
    mouse.x = px + PAD.off.x;
    mouse.y = py + PAD.off.y;
  }
  mouse.down = held(PB.R1) || held(PB.R2); // tir
  // Le tracé s'estompe pendant le tir, et revient quand on relâche
  const la = mouse.down ? PAD_LINE_FIRE_ALPHA : 1;
  PAD.lineA = (PAD.lineA ?? 1) + (la - (PAD.lineA ?? 1)) * (1 - Math.exp(-PAD_LINE_FADE * dt));

  if (hit(PB.START)) padKey('Escape');
  else if (hit(PB.A)) padKey('Space');          // gadget, ou interaction (bureau, bornes, machine à sous…)
  else if (hit(PB.X)) padKey('KeyR');          // recharger
  else if (hit(PB.Y)) padKey(G && G.lair ? 'KeyF' : 'KeyT'); // Mode Automatique ; dans le repère (pas de tir) : les clés USB
  else if (hit(PB.B) && G && G.sandbox) padKey('KeyX'); // salle d'entraînement : compteur à zéro
}

/* Premier ennemi touché par le tracé : rayon depuis le personnage dans la direction ang, jusqu'à la portée de l'arme */
function padRayEnemy(ang) {
  if (!weapon || G.lair || (G.sandbox && G.sandbox.room !== 'train')) return null;
  const ux = Math.cos(ang), uy = Math.sin(ang), range = weapon.range * S.range;
  // Cible collante : l'ennemi déjà accroché reste visé tant que le tracé passe encore assez près
  const cur = PAD.lock;
  if (cur && !cur.dead) {
    const ex = cur.x - player.x, ey = cur.y - player.y, t = ex * ux + ey * uy;
    if (t > 0 && t <= range + cur.r && Math.abs(ex * uy - ey * ux) <= cur.r + PAD_LOCK_MARGIN * PAD_LOCK_KEEP) {
      // sauf si un autre ennemi se trouve franchement devant lui sur le tracé
      let front = null, ft = t;
      for (const e of G.enemies) {
        if (e.dead || e === cur) continue;
        const fx = e.x - player.x, fy = e.y - player.y, ftt = fx * ux + fy * uy;
        if (ftt > 0 && ftt < ft && Math.abs(fx * uy - fy * ux) <= e.r + PAD_LOCK_MARGIN) { ft = ftt; front = e; }
      }
      PAD.lockT = front ? ft : t;
      return front || cur;
    }
  }
  let best = null, bt = Infinity;
  for (const e of G.enemies) {
    if (e.dead) continue;
    const ex = e.x - player.x, ey = e.y - player.y;
    const t = ex * ux + ey * uy; // distance le long du tracé
    if (t <= 0 || t > range + e.r || t >= bt) continue;
    const side = Math.abs(ex * uy - ey * ux); // écart au tracé
    if (side <= e.r + PAD_LOCK_MARGIN) { bt = t; best = e; }
  }
  PAD.lockT = bt; // distance de l'ennemi le long du tracé (le tracé s'arrête là)
  return best;
}

/* Mode manette : le chargeur (balles et rechargement) n'entoure plus le viseur ; il est dessiné en tout petit
 * en haut à droite du personnage. Même dessin que celui du viseur (drawAmmoRing, game.js), réduit. */
const PAD_AMMO_X = 30, PAD_AMMO_Y = -44; // position par rapport au personnage (px du monde)
const PAD_AMMO_SCALE = 0.55;             // taille par rapport au chargeur du viseur
function drawPadAmmo() {
  if (!padMode() || state !== 'playing' || !player || !G || !weapon || G.lair || (G.sandbox && G.sandbox.room !== 'train')) return;
  const px = (player.x - G.cam.x + PAD_AMMO_X) * VIEW_SCALE + VW / 2, py = (player.y - G.cam.y + PAD_AMMO_Y) * VIEW_SCALE + VH / 2;
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(PAD_AMMO_SCALE, PAD_AMMO_SCALE);
  drawAmmoRing(12, player.reloadT > 0);
  ctx.restore();
}

// '#4dd0e1' ou '#4de' → '77,208,225' (pour rgba), gardé en mémoire par couleur
const padRgbCache = {};
function padRgb(hex) {
  if (padRgbCache[hex]) return padRgbCache[hex];
  let h = String(hex || '#22e4ff').replace('#', '');
  if (h.length === 3) h = [...h].map(c => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return (padRgbCache[hex] = Number.isNaN(n) ? '34,228,255' : `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`);
}

/* Mode manette : le tracé, que l'on dirige au joystick droit. Il part du personnage dans la direction visée,
 * jusqu'à la portée de l'arme ; s'il touche un ennemi, il s'arrête dessus (rouge) et le viseur s'y pose.
 * Pas en Mode Automatique, ni là où l'on ne tire pas (repère, salle de jeux). */
const PAD_LINE_FIRE_ALPHA = 0.12;// opacité du tracé pendant le tir (R1 / R2 maintenu)
const PAD_LINE_FADE = 10;        // vitesse du fondu entre les deux
const PAD_LINE_LEN = 200;        // px du monde : longueur affichée du tracé (la détection des ennemis va jusqu'à la portée de l'arme)
const PAD_LINE_FROM = 34; // px du monde : le tracé part un peu devant le personnage
function drawPadAimLine() {
  if (!padMode() || state !== 'playing' || autoAim || !player || !G || !weapon || G.lair || (G.sandbox && G.sandbox.room !== 'train')) return;
  if (PAD.aimSm == null) return;
  const px = (player.x - G.cam.x) * VIEW_SCALE + VW / 2, py = (player.y - G.cam.y) * VIEW_SCALE + VH / 2;
  const ux = Math.cos(PAD.aimSm), uy = Math.sin(PAD.aimSm);
  const lock = PAD.lock && !PAD.lock.dead ? PAD.lock : null;
  // Toujours court : il s'arrête plus tôt si l'ennemi accroché est plus près
  const len = Math.min(PAD_LINE_LEN, lock ? Math.max(PAD_LINE_FROM, PAD.lockT - lock.r) : PAD_LINE_LEN) * VIEW_SCALE;
  const from = PAD_LINE_FROM * VIEW_SCALE;
  if (len <= from) return;
  const x0 = px + ux * from, y0 = py + uy * from, x1 = px + ux * len, y1 = py + uy * len;
  // Couleur de l'arme équipée (pas de flou : plusieurs traits superposés)
  const col = padRgb(weapon.color);
  const fade = (a0, a1, c = col) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(${c},${a0})`);
    g.addColorStop(1, `rgba(${c},${a1})`);
    return g;
  };
  ctx.save();
  ctx.globalAlpha = PAD.lineA ?? 1; // estompé pendant le tir
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
  ctx.setLineDash([14, 9]);
  ctx.lineDashOffset = -G.time * 40; // les tirets avancent vers le bout du tracé
  ctx.lineCap = 'butt';
  // sans cible, tout s'efface vers le bout de la portée ; avec une cible, tout se renforce vers elle
  ctx.lineWidth = 10; ctx.strokeStyle = lock ? fade(0.3, 0.55, '5,6,13') : fade(0.35, 0, '5,6,13'); ctx.stroke(); // contour sombre
  ctx.lineWidth = 6; ctx.strokeStyle = lock ? fade(0.4, 0.95) : fade(0.8, 0); ctx.stroke();                      // néon
  ctx.lineWidth = 2; ctx.strokeStyle = lock ? fade(0.5, 0.9, '255,255,255') : fade(0.6, 0, '255,255,255'); ctx.stroke(); // cœur blanc
  ctx.setLineDash([]);
  // Point de départ : petit losange devant le personnage
  ctx.translate(x0, y0); ctx.rotate(PAD.aimSm + Math.PI / 4);
  ctx.fillStyle = `rgba(${col},0.9)`; ctx.strokeStyle = 'rgba(5,6,13,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.rect(-4, -4, 8, 8); ctx.fill(); ctx.stroke();
  ctx.restore();
}

/* Borne d'arcade : le serpent se dirige à la croix ou au joystick gauche */
function padSnake(dt, L, hit, held) {
  padSetFocus(null);
  const d = padDirection(L, held);
  if (d && d !== PAD.dir) padKey({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[d]);
  PAD.dir = d;
  if (hit(PB.A)) padKey('Space');
  else if (hit(PB.B) || hit(PB.START)) padKey('Escape');
}

// Direction (croix, sinon joystick gauche) : up | down | left | right | null
function padDirection(L, held) {
  if (held(PB.UP)) return 'up';
  if (held(PB.DOWN)) return 'down';
  if (held(PB.LEFT)) return 'left';
  if (held(PB.RIGHT)) return 'right';
  if (Math.max(Math.abs(L.x), Math.abs(L.y)) < PAD_NAV_STICK) return null;
  return Math.abs(L.x) > Math.abs(L.y) ? (L.x > 0 ? 'right' : 'left') : (L.y > 0 ? 'down' : 'up');
}

/* ---------- Menus ---------- */
function padScope() {
  const modals = document.querySelectorAll('.modal:not(.hidden)');
  if (modals.length) return modals[modals.length - 1];
  for (const id of ['pc', 'clue-panel']) { const el = $(id); if (!el.classList.contains('hidden')) return el; }
  const ov = document.querySelectorAll('.overlay:not(.hidden)');
  return ov.length ? ov[ov.length - 1] : null;
}

function padVisible(el) {
  if (!el || !el.isConnected) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== 'hidden' && cs.pointerEvents !== 'none'; // l'opacité ne compte pas : les pages apparaissent en fondu
}

/* Éléments que l'on peut choisir : boutons, champs, et tout ce qui a le curseur « main » de la souris
 * (cartes, tuiles…). Un élément qui en contient d'autres est laissé de côté : on choisit ses boutons. */
const PAD_NATIVE = 'button, input:not([type="hidden"]), select, textarea, a[href], [role="button"], [tabindex]:not([tabindex="-1"])';
// Choisis à la manette même s'ils ne se cliquent pas : fiches de l'encyclopédie et cartes de succès (pour les parcourir)
const PAD_EXTRA = '.cx-item, .ach-card';
// Jamais choisis à la manette : les onglets (L1 / R1) et le bouton Retour des pages (B)
const PAD_SKIP = '.tabs .tab, .page-head .back';
// Curseur « main » (ou « interdit » : élément verrouillé, que l'on peut quand même regarder), voir cursor.js
const PAD_HOT_CURSOR = /nc-p|nc-n|(pointer|not-allowed)\s*$/;
function padCandidates(scope) {
  const found = [];
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_ELEMENT, {
    acceptNode: n => (n.tagName === 'svg' || n.classList.contains('hidden') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let el = walker.nextNode(); el; el = walker.nextNode()) {
    if (el.disabled || el.matches(PAD_SKIP)) continue;
    let ok = el.matches(PAD_NATIVE) || el.matches(PAD_EXTRA);
    if (!ok) {
      const c = getComputedStyle(el).cursor;
      ok = PAD_HOT_CURSOR.test(c) && (!el.parentElement || getComputedStyle(el.parentElement).cursor !== c);
    }
    if (ok && padVisible(el)) found.push(el);
  }
  return found.filter(el => !found.some(o => o !== el && el.contains(o)));
}

function padSetFocus(el) {
  const old = PAD.focus;
  if (old === el) return;
  if (old) {
    old.classList.remove('pad-focus');
    old.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
    old.dispatchEvent(new MouseEvent('mouseleave'));
  }
  PAD.focus = el;
  if (!el) { if (old && document.activeElement === old) old.blur(); return; }
  el.classList.add('pad-focus');
  if (PAD.scope) PAD.mem.set(PAD.scope, el);
  if (el.matches(PAD_NATIVE) && !el.matches('input, textarea, select')) el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const r = el.getBoundingClientRect();
  PAD.lastPos = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  el.dispatchEvent(new MouseEvent('mouseenter'));
}

// Élément choisi en arrivant sur une page : celui que le jeu a mis en avant, le dernier choisi, ou le bouton principal
function padDefault(list, scope, auto = false) {
  const act = document.activeElement;
  if (list.includes(act) && !(auto && act === PAD.focus)) return act;
  const mem = PAD.mem.get(scope);
  if (mem && list.includes(mem) && !(auto && mem === PAD.focus)) return mem;
  return list.find(el => el.matches('.big, .card:not(.locked)'))
    || list.find(el => !el.matches('.back, .modal-close, .secondary, .tab, input'))
    || list[0] || null;
}

// L'élément choisi a disparu (liste redessinée…) : on prend le plus proche de son ancienne place
function padNearest(list) {
  if (!PAD.lastPos || !list.length) return null;
  let best = null, bd = Infinity;
  for (const el of list) {
    const r = el.getBoundingClientRect();
    const d = Math.hypot(r.left + r.width / 2 - PAD.lastPos.x, r.top + r.height / 2 - PAD.lastPos.y);
    if (d < bd) { bd = d; best = el; }
  }
  return best;
}

// Voisin dans une direction : le plus proche devant, en préférant ceux qui sont alignés.
// D'abord ceux qui sont franchement devant (bord après bord : un onglet juste au-dessus n'est pas « à droite »),
// sinon tous ceux dont le centre est devant.
// À gauche / à droite, on ne part vers les onglets et l'en-tête de page (Retour) que s'il n'y a rien d'autre :
// on y monte avec haut, ou L1 / R1.
const PAD_ROWS = '.tabs, .page-head';
function padNeighbor(list, cur, dir) {
  const find = l => padNeighborPass(l, cur, dir, true) || padNeighborPass(l, cur, dir, false);
  if ((dir === 'left' || dir === 'right') && !cur.closest(PAD_ROWS)) {
    const n = find(list.filter(el => !el.closest(PAD_ROWS)));
    if (n) return n;
  }
  return find(list);
}
function padNeighborPass(list, cur, dir, strict) {
  const a = cur.getBoundingClientRect();
  const H = dir === 'left' || dir === 'right', s = dir === 'right' || dir === 'down' ? 1 : -1;
  const tol = 0.25 * (H ? a.width : a.height); // petit chevauchement accepté
  let best = null, bs = Infinity;
  for (const el of list) {
    if (el === cur) continue;
    const b = el.getBoundingClientRect();
    const ca = H ? a.left + a.width / 2 : a.top + a.height / 2, cb = H ? b.left + b.width / 2 : b.top + b.height / 2;
    if ((cb - ca) * s <= 4) continue; // pas devant
    const edge = s > 0 ? (H ? b.left - a.right : b.top - a.bottom) : (H ? a.left - b.right : a.top - b.bottom);
    if (strict && edge < -tol) continue;
    const gap = Math.max(0, edge);
    const [a0, a1, b0, b1] = H ? [a.top, a.bottom, b.top, b.bottom] : [a.left, a.right, b.left, b.right];
    const side = Math.max(0, Math.max(a0, b0) - Math.min(a1, b1)); // 0 si alignés
    const off = Math.abs((a0 + a1) / 2 - (b0 + b1) / 2);
    const score = gap + side * 3 + off * 0.2 + Math.abs(cb - ca) * 0.05;
    if (score < bs) { bs = score; best = el; }
  }
  return best;
}

function padActivate(el) {
  if (el.matches('input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea, select')) { el.focus(); return; }
  if (el.matches('button, a[href], input')) { el.click(); return; }
  const r = el.getBoundingClientRect();
  const o = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0, pointerId: 1, isPrimary: true };
  el.dispatchEvent(new PointerEvent('pointerdown', o));
  el.dispatchEvent(new MouseEvent('mousedown', o));
  el.dispatchEvent(new PointerEvent('pointerup', o));
  el.dispatchEvent(new MouseEvent('mouseup', o));
  el.click();
}

// L1 / R1 : onglet précédent / suivant (la rangée d'onglets de l'élément choisi, sinon la première de la page)
function padTab(scope, step) {
  const row = PAD.focus?.closest('.tabs') || [...scope.querySelectorAll('.tabs')].find(padVisible);
  if (!row) return;
  const tabs = [...row.querySelectorAll('.tab')].filter(t => padVisible(t) && !t.disabled);
  if (tabs.length < 2) return;
  const i = Math.max(0, tabs.findIndex(t => t.classList.contains('active')));
  const t = tabs[(i + step + tabs.length) % tabs.length];
  t.click();
}

// Joystick droit : fait défiler la liste où se trouve l'élément choisi
function padScroll(scope, dy) {
  let el = PAD.focus || scope;
  while (el && el !== document.body) {
    const cs = getComputedStyle(el);
    if (el.scrollHeight > el.clientHeight + 2 && /(auto|scroll)/.test(cs.overflowY)) { el.scrollTop += dy; return; }
    el = el.parentElement;
  }
}

function padBack(scope) {
  if (state === 'login' && !document.querySelector('.modal:not(.hidden)')) { // « Mon compte » : bouton Retour
    const b = ['login-back', 'login-cancel'].map($).find(padVisible);
    if (b) b.click();
    return;
  }
  if (['levelup', 'gameover', 'start', 'pickacc', 'tutointro'].includes(state) && !scope?.classList.contains('modal')) return;
  padKey('Escape');
}

function padMenu(dt, L, R, hit, held) {
  const scope = padScope();
  if (!scope) { padSetFocus(null); return; }
  PAD.checkT -= dt;
  // Nouvelle page, ou élément choisi disparu : on en choisit un autre
  if (scope !== PAD.scope) {
    PAD.scope = scope;
    padSetFocus(null);
    PAD.checkT = 0;
    PAD.autoT = 0.7;
  }
  PAD.autoT -= dt;
  const auto = PAD.autoT > 0; // la page apparaît encore : le bouton principal n'est peut-être pas encore cliquable
  if (PAD.checkT <= 0 && (auto || !PAD.focus || !scope.contains(PAD.focus) || !padVisible(PAD.focus))) {
    PAD.checkT = auto ? 0.12 : 0.2;
    const list = padCandidates(scope);
    const lost = !auto && PAD.focus;
    const next = lost ? padNearest(list) : padDefault(list, scope, auto);
    if (next !== PAD.focus) { padSetFocus(null); padSetFocus(next); }
  }

  // Direction : un cran, puis répétition si on reste appuyé
  const d = padDirection(L, held);
  let step = null;
  if (d !== PAD.dir) { PAD.dir = d; PAD.dirT = PAD_REPEAT_DELAY; step = d; }
  if (d || hit(PB.A)) PAD.autoT = 0; // le joueur a choisi lui-même
  else if (d) { PAD.dirT -= dt; if (PAD.dirT <= 0) { PAD.dirT = PAD_REPEAT_EVERY; step = d; } }
  if (step && PAD.focus) {
    const n = padNeighbor(padCandidates(scope), PAD.focus, step);
    if (n) padSetFocus(n);
  }

  if (Math.abs(R.y) > 0.05) padScroll(scope, R.y * PAD_SCROLL_SPEED * dt);

  if (hit(PB.A) && PAD.focus) padActivate(PAD.focus);
  else if (hit(PB.B)) padBack(scope);
  else if (hit(PB.START)) { if (state === 'paused') padKey('Escape'); else if (PAD.focus) padActivate(PAD.focus); }
  else if (hit(PB.X)) {
    if (state === 'levelup') padKey('KeyR'); // relancer les atouts
    else if (state === 'computer' && PAD.focus) PAD.focus.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); // démineur : drapeau
  }
  else if (hit(PB.L1) || hit(PB.L2)) padTab(scope, -1);
  else if (hit(PB.R1) || hit(PB.R2)) padTab(scope, 1);
}

/* ---------- Touches affichées : clavier ou manette ---------- */
// Texte d'une touche <kbd> → bouton de la manette (data-pad sur le <kbd> pour un autre choix)
const PAD_KEYS = { 'A': 'A', 'R2': 'R2', 'R1': 'R1', 'L1': 'L1', 'Espace': 'A', 'Entrée': 'A', 'E': 'A', 'Échap': 'Start', 'T': 'Y', 'R': 'X', 'F': 'Y' };
function padKbd(k, pad) {
  if (k.dataset.pc == null) k.dataset.pc = k.textContent;
  const p = pad && (k.dataset.pad || PAD_KEYS[k.dataset.pc.trim()]);
  if (p) {
    if (k.textContent !== p) k.textContent = p;
    k.classList.add('pad-k', `pk-${p.toLowerCase()}`);
  } else if (k.classList.contains('pad-k')) {
    k.textContent = k.dataset.pc;
    k.classList.remove('pad-k', 'pk-a', 'pk-b', 'pk-x', 'pk-y', 'pk-start', 'pk-select');
  }
}
function padRefreshHints() {
  const pad = padMode();
  for (const k of document.querySelectorAll('kbd')) padKbd(k, pad);
  // Textes entiers propres à la manette (data-pad-html)
  for (const el of document.querySelectorAll('[data-pad-html]')) {
    if (el.dataset.pcHtml == null) el.dataset.pcHtml = el.innerHTML;
    el.innerHTML = pad ? el.dataset.padHtml : el.dataset.pcHtml;
  }
}
// Touches ajoutées plus tard par le jeu (HUD, didacticiel, fiches…) : converties dès leur apparition
let padHintsQueued = false;
new MutationObserver(() => {
  if (!padMode() || padHintsQueued) return;
  padHintsQueued = true;
  requestAnimationFrame(() => {
    padHintsQueued = false;
    for (const k of document.querySelectorAll('kbd:not(.pad-k)')) padKbd(k, true);
  });
}).observe(document.body, { childList: true, subtree: true });

// Rangées d'onglets : L1 avant, R1 après (affichés seulement en mode manette, style.css)
for (const row of document.querySelectorAll('.tabs')) {
  row.insertAdjacentHTML('afterbegin', '<kbd class="tabs-pad" aria-hidden="true">L1</kbd>');
  row.insertAdjacentHTML('beforeend', '<kbd class="tabs-pad" aria-hidden="true">R1</kbd>');
}
