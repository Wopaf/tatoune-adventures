/* =====================================================================
 *  Manette (API Gamepad, disposition « standard » : Xbox / PlayStation / Switch Pro)
 *
 *  En jeu
 *    Stick gauche / croix   se déplacer (analogique)
 *    Stick droit            viser (le réticule se place devant Tatoune)
 *    RT / R2 (ou RB / R1)   tirer
 *    A / Croix              gadget (comme Espace)
 *    X / Carré              recharger
 *    Y / Triangle           Mode Automatique on / off
 *    Start / Options        pause
 *
 *  Dans les menus
 *    Croix / stick gauche   passer d'un bouton ou d'une carte à l'autre
 *    A / Croix              valider (clic)
 *    B / Rond               retour (comme Échap)
 *    LB / RB                onglet précédent / suivant
 *    Stick droit            faire défiler la page
 *    Y / Triangle           relancer les atouts (montée de niveau)
 *
 *  Le module écrit dans les entrées déjà lues par game.js :
 *  padMove (déplacement), mouse.x / mouse.y (réticule) et mouse.down (tir).
 * ===================================================================== */
const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const PAD_DEAD = 0.22;        // zone morte des sticks
const PAD_AIM_DIST = 170;     // distance du réticule devant Tatoune (px du monde)
const PAD_REPEAT_DELAY = 0.38, PAD_REPEAT_RATE = 0.11; // navigation : maintien d'une direction

let padIndex = null;          // manette utilisée
let padInUse = false;         // dernière entrée = manette (sinon souris / clavier)
const padMove = { x: 0, y: 0 };
const padPrev = [];           // état des boutons à l'image précédente
let padFireHeld = false;
let padAimAngle = null;
let padNav = { dir: null, t: 0 };
let padLayer = null, padLayerT = 0; // écran actif (pour ignorer A juste après son ouverture)

window.addEventListener('gamepadconnected', e => {
  padIndex = e.gamepad.index;
  toast(`${ico('gamepad-2')} Manette connectée`, 'ok');
});
window.addEventListener('gamepaddisconnected', e => {
  if (e.gamepad.index !== padIndex) return;
  padIndex = null;
  padMove.x = padMove.y = 0;
  if (padFireHeld) { mouse.down = false; padFireHeld = false; }
  if (state === 'playing') setPause(true);
  toast(`${ico('gamepad-2')} Manette déconnectée`);
});
// La souris reprend la main dès qu'elle bouge vraiment
window.addEventListener('mousemove', e => {
  if (padInUse && (Math.abs(e.movementX) + Math.abs(e.movementY) > 3)) setPadInUse(false);
});

function setPadInUse(on) {
  if (padInUse === on) return;
  padInUse = on;
  document.getElementById('aim-key').textContent = on ? 'Y' : 'T'; // touche affichée sur le bouton du Mode Automatique
  document.body.classList.toggle('pad-mode', on);
  if (!on) document.querySelector('.pad-focus')?.classList.remove('pad-focus');
}

function getPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  if (padIndex !== null && pads[padIndex]) return pads[padIndex];
  for (const p of pads) if (p && p.connected) { padIndex = p.index; return p; }
  return null;
}

// Stick avec zone morte radiale, renvoie {x, y, len}
function padStick(p, ax, ay) {
  const x = p.axes[ax] || 0, y = p.axes[ay] || 0, len = Math.hypot(x, y);
  if (len < PAD_DEAD) return { x: 0, y: 0, len: 0 };
  const k = Math.min(1, (len - PAD_DEAD) / (1 - PAD_DEAD)) / len;
  return { x: x * k, y: y * k, len: Math.min(1, (len - PAD_DEAD) / (1 - PAD_DEAD)) };
}
const padBtn = (p, i) => !!p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.5);

/* ---------- Boucle de lecture (à chaque image) ---------- */
let padLast = performance.now();
function padPoll(now) {
  requestAnimationFrame(padPoll);
  const dt = Math.min(0.1, (now - padLast) / 1000);
  padLast = now;
  const p = getPad();
  if (!p) return;

  const down = i => padBtn(p, i);
  const pressed = i => down(i) && !padPrev[i];
  const anyInput = p.buttons.some((b, i) => down(i)) || p.axes.some(a => Math.abs(a) > 0.5);
  if (anyInput) setPadInUse(true);

  const L = padStick(p, 0, 1), R = padStick(p, 2, 3);
  // Croix directionnelle = stick gauche « tout ou rien »
  const dx = (down(PAD.RIGHT) ? 1 : 0) - (down(PAD.LEFT) ? 1 : 0);
  const dy = (down(PAD.DOWN) ? 1 : 0) - (down(PAD.UP) ? 1 : 0);

  if (state === 'playing') padGame(p, L, R, dx, dy, pressed, down);
  else if (state === 'dying') { if (pressed(PAD.START)) onKey('Escape'); } // passe la scène de mort
  else if (state === 'cinematic') { if (pressed(PAD.START)) onKey('Escape'); else if (pressed(PAD.A)) onKey('Space'); } // cinématique : passer / plan suivant
  else padMenu(dt, L, R, dx, dy, pressed);

  for (let i = 0; i < p.buttons.length; i++) padPrev[i] = down(i);
}
requestAnimationFrame(padPoll);

/* ---------- En jeu ---------- */
function padGame(p, L, R, dx, dy, pressed, down) {
  // Déplacement : stick gauche (analogique) ou croix
  if (dx || dy) { const n = Math.hypot(dx, dy); padMove.x = dx / n; padMove.y = dy / n; }
  else { padMove.x = L.x; padMove.y = L.y; }

  // Visée : stick droit ; le réticule reste dans la dernière direction quand on le relâche
  if (R.len > 0) padAimAngle = Math.atan2(R.y, R.x);
  else if (padAimAngle === null && (padMove.x || padMove.y)) padAimAngle = Math.atan2(padMove.y, padMove.x);
  if (padInUse && padAimAngle !== null && !autoAim) {
    const d = PAD_AIM_DIST * VIEW_SCALE;
    mouse.x = VW / 2 + Math.cos(padAimAngle) * d;
    mouse.y = VH / 2 + Math.sin(padAimAngle) * d;
  }

  // Tir : gâchette droite (ou bouton RB)
  const fire = down(PAD.RT) || down(PAD.RB);
  if (fire !== padFireHeld) { mouse.down = fire; padFireHeld = fire; }

  if (pressed(PAD.A)) onKey('Space');
  if (pressed(PAD.X)) onKey('KeyR');
  if (pressed(PAD.Y)) onKey(state === 'clues' || (G && G.lair) ? 'KeyF' : 'KeyT'); // repère : clés USB, sinon Mode Automatique
  if (pressed(PAD.START) || pressed(PAD.BACK)) onKey('Escape');
}

/* ---------- Menus : navigation au focus ---------- */
// Écran actif = fenêtre ouverte la plus haute, sinon dernier écran visible
function padActiveLayer() {
  const modals = [...document.querySelectorAll('.modal:not(.hidden)')];
  if (modals.length) return modals[modals.length - 1];
  const overlays = [...document.querySelectorAll('.overlay:not(.hidden)')];
  return overlays[overlays.length - 1] || document.body;
}

const PAD_FOCUSABLE = 'button:not(:disabled), a[href], .shop-item, .card, input:not([type=hidden])';
function padCandidates(layer) {
  return [...layer.querySelectorAll(PAD_FOCUSABLE)].filter(el => {
    if (el.closest('.hidden')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
  });
}

function padFocus(el) {
  document.querySelector('.pad-focus')?.classList.remove('pad-focus');
  if (!el) return;
  if (!el.matches('button, a, input')) el.tabIndex = -1;
  el.classList.add('pad-focus');
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
}

function padCurrent(layer) {
  const el = document.activeElement;
  return el && el !== document.body && layer.contains(el) && el.matches(PAD_FOCUSABLE) ? el : null;
}

// Élément le plus proche dans la direction (dx, dy)
function padMoveFocus(layer, dx, dy) {
  const list = padCandidates(layer);
  if (!list.length) return false;
  const cur = padCurrent(layer);
  if (!cur) {
    padFocus(list.find(e => e.matches('.sel, .on')) || list[0]); // de préférence l'élément déjà choisi
    return true;
  }
  const a = cur.getBoundingClientRect();
  const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null, bestScore = Infinity;
  for (const el of list) {
    if (el === cur) continue;
    const b = el.getBoundingClientRect();
    const bx = b.left + b.width / 2, by = b.top + b.height / 2;
    const main = dx ? (bx - ax) * dx : (by - ay) * dy;      // distance dans la direction voulue
    if (main <= 4) continue;
    const side = dx ? Math.abs(by - ay) : Math.abs(bx - ax); // écart sur le côté
    const score = main + side * 2.2;
    if (score < bestScore) { bestScore = score; best = el; }
  }
  if (best) padFocus(best);
  return !!best;
}

// Onglet précédent / suivant de l'écran actif
function padSwitchTab(layer, step) {
  const tabs = [...layer.querySelectorAll('.tabs .tab, .tab')].filter(t => !t.closest('.hidden') && t.offsetParent);
  if (!tabs.length) return;
  const i = Math.max(0, tabs.findIndex(t => t.classList.contains('active')));
  const t = tabs[(i + step + tabs.length) % tabs.length];
  t.click();
}

// Zone qui défile : ancêtre défilant de l'élément actif, sinon l'écran lui-même
function padScrollTarget(layer) {
  let el = padCurrent(layer) || layer;
  while (el && el !== document.body) {
    const s = getComputedStyle(el);
    if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 2) return el;
    el = el.parentElement;
  }
  return layer.scrollHeight > layer.clientHeight + 2 ? layer : null;
}

function padMenu(dt, L, R, dx, dy, pressed) {
  padMove.x = padMove.y = 0;
  if (padFireHeld) { mouse.down = false; padFireHeld = false; }
  if (!padInUse) return;

  const layer = padActiveLayer();
  if (layer !== padLayer) { padLayer = layer; padLayerT = 0.3; padNav.dir = null; }
  padLayerT -= dt;

  // Direction : croix, sinon stick gauche (au-delà de la moitié)
  let nx = dx, ny = dy;
  if (!nx && !ny && Math.max(Math.abs(L.x), Math.abs(L.y)) > 0.5) {
    if (Math.abs(L.x) > Math.abs(L.y)) nx = Math.sign(L.x); else ny = Math.sign(L.y);
  }
  const dir = nx || ny ? `${nx},${ny}` : null;
  if (dir) {
    if (dir !== padNav.dir) { padNav = { dir, t: PAD_REPEAT_DELAY }; padNavStep(layer, nx, ny); }
    else if ((padNav.t -= dt) <= 0) { padNav.t = PAD_REPEAT_RATE; padNavStep(layer, nx, ny); }
  } else padNav.dir = null;

  // Défilement au stick droit
  if (R.len > 0) {
    const s = padScrollTarget(layer);
    if (s) s.scrollBy(0, R.y * 900 * dt);
  }

  if (pressed(PAD.A) && padLayerT <= 0) padConfirm(layer);
  if (pressed(PAD.B)) padBack();
  if (pressed(PAD.START) && state === 'paused') onKey('Escape');
  if (pressed(PAD.LB)) padSwitchTab(layer, -1);
  if (pressed(PAD.RB)) padSwitchTab(layer, 1);
  if (pressed(PAD.Y) && state === 'levelup') onKey('KeyR');
}

function padNavStep(layer, nx, ny) {
  padMoveFocus(layer, nx, ny); // la carte choisie défile toute seule dans la vue (choix de l'arme, boutique…)
}

function padConfirm(layer) {
  if (state === 'dialogue') { onKey('Space'); return; }
  // Coffre en cours de charge : A tape sur le coffre
  if (layer.id === 'chest-modal' && typeof chest !== 'undefined' && (chest.phase === 'charge' || chest.phase === 'drop')) {
    chestTap();
    return;
  }
  const el = padCurrent(layer);
  if (el) { el.click(); return; }
  padMoveFocus(layer, 0, 1); // rien de sélectionné : on sélectionne le premier élément
}

function padBack() {
  if (state === 'dialogue') { onKey('Escape'); return; }
  if (state === 'levelup' || state === 'gameover') return; // pas de retour possible ici
  if (chestOpen()) return; // un coffre se ferme seulement avec « Merci ! »
  if (state === 'menu' || state === 'start') { closeModals(); return; }
  onKey('Escape');
}
