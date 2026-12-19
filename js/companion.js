'use strict';

/* =====================================================================
 *  Loane, l'équipière de Tatoune
 *  - elle suit Tatoune pendant la partie et reste à quelques pas d'elle ;
 *  - elle tire toute seule sur l'ennemi le plus proche, avec la même arme
 *    que Tatoune mais plus lentement (ALLY_RATE) ;
 *  - elle est intouchable : les ennemis l'ignorent et leurs tirs la traversent.
 *
 *  - l'atout Clonage ajoute une Loane identique par niveau (allyClones).
 *
 *  game.js appelle : allyReset() au début d'une partie, updateAlly(dt) à chaque
 *  image de jeu et drawAlly() juste avant de dessiner Tatoune.
 * ===================================================================== */
const ALLY_SHOT_ALPHA = 0.18; // opacité de ses tirs (1 = comme ceux de Tatoune)
const ALLY_RATE = 0.225;    // cadence de tir de Loane, en part de celle de Tatoune (0,225 = un peu moins de 4,5× plus lente)
const ALLY_FOLLOW = 70;     // distance à laquelle elle se tient derrière Tatoune
const ALLY_RANGE = 420;     // portée maximale de détection des ennemis
const ALLY_BODY = LOANE_BODY; // turquoise (game.js)

const ALLY_TELEPORT = 380; // trop loin de Tatoune : elle est téléportée près d'elle

let ally = { x: 0, y: 0, aim: 0, cd: 1, side: 1 }; // la Loane dont on s'occupe (la vraie, sauf pendant asClones)

/* Clones de Loane (atout Clonage, un par niveau) : toutes les fonctions ci-dessous travaillent sur « ally »,
 * asClones les fait travailler sur chaque clone à tour de rôle. */
let allyClones = [];
const ALLY_GAP = 46; // écart minimum entre les Loane
function asClones(fn) {
  const main = ally;
  try { for (const c of allyClones) { ally = c; fn(main); } } finally { ally = main; }
}
function spawnAllyClone() {
  const a = -Math.PI / 2 + allyClones.length * TAU / 5; // chacune arrive d'un côté différent
  const c = { x: ally.x + Math.cos(a) * ALLY_GAP, y: ally.y + Math.sin(a) * ALLY_GAP, aim: ally.aim,
    cd: 0.6 + allyClones.length * 0.13, side: -1, moving: false, say: null, sayT: 0 }; // tirs décalés entre elles
  allyClones.push(c);
  burst(c.x, c.y, '#22e4ff', 26, 240, 4, 0.5);
  G.rings.push({ x: c.x, y: c.y, maxR: 110, t: 0, dur: 0.4, color: '#22e4ff' });
}

/* Équipement de Loane (choisi dans la page Personnages, parmi la garde-robe commune) */
// Histoire ou Survivor : gearOf('loane') (save.js)
const loaneHat = () => { const id = gearOf('loane').hat; return id && SAVE.hats.includes(id) ? hatById(id) : null; }; // seulement un chapeau obtenu (plus de casque offert)
const loaneOutfit = () => { const o = outfitById(gearOf('loane').outfit); return o && isOutfitOwned(o) ? o : outfitById(DEFAULT_OUTFIT); };
const loaneGlasses = () => { const id = gearOf('loane').glass, g = id && glassesById(id); return g && isGlassesOwned(g) ? g : null; };
function equipLoane(slot, id) { gearOf('loane')[slot] = id || null; persist(); }

function allyTeleport(x, y) {
  burst(ally.x, ally.y, '#22e4ff', 10, 160, 3, 0.35);
  ally.x = x; ally.y = y;
  burst(x, y, '#ff2e88', 14, 180, 3, 0.4);
}

function allyReset() {
  ally.x = player.x - ALLY_FOLLOW;
  ally.y = player.y + 10;
  ally.aim = 0;
  ally.cd = 1;
  ally.moving = false;
  ally.say = null; ally.sayT = 0;
  allyClones = [];
}

/* Suivre Tatoune (indépendamment de la souris).
 * Elle reste où elle est tant qu'elle est assez près ; si Tatoune s'éloigne, elle la rejoint
 * par le chemin le plus court et s'arrête à ALLY_FOLLOW de distance.
 * walkable(x, y, r) : facultatif, zone praticable (repère de Valentin). Renvoie le déplacement fait. */
function allyFollow(dt, speed, walkable) {
  // Si elle est déjà hors de la zone praticable (coincée), elle peut se dégager librement
  const free = !walkable || !walkable(ally.x, ally.y, 12);
  const ok = (x, y) => free || walkable(x, y, 12);
  const px = player.x - ally.x, py = player.y - ally.y, pd = Math.hypot(px, py) || 1;
  let dx = 0, dy = 0;
  if (pd > ALLY_TELEPORT) {
    // trop loin : téléportée juste derrière Tatoune (côté opposé à son dernier déplacement)
    const bx = player.x - player.lastDx * ALLY_FOLLOW, by = player.y - player.lastDy * ALLY_FOLLOW;
    ok(bx, by) ? allyTeleport(bx, by) : allyTeleport(player.x + 1, player.y + 1);
  } else if (pd > ALLY_FOLLOW + 20 || (ally.moving && pd > ALLY_FOLLOW)) {
    const want = pd - ALLY_FOLLOW;
    const sp = Math.min(want, Math.max(speed * 1.1, want * 4) * dt);
    dx = (px / pd) * sp; dy = (py / pd) * sp;
    if (ok(ally.x + dx, ally.y)) ally.x += dx; else dx = 0;
    if (ok(ally.x, ally.y + dy)) ally.y += dy; else dy = 0;
  }
  // Pas trop collée : si Tatoune lui marche dessus, elle s'écarte un peu
  if (pd < 34) {
    const nx = ally.x - (px / pd) * 90 * dt, ny = ally.y - (py / pd) * 90 * dt;
    if (ok(nx, ny)) { ally.x = nx; ally.y = ny; }
  }
  ally.moving = Math.hypot(dx, dy) > 0.5;
  return { dx, dy };
}

// Repère de Valentin : elle suit Tatoune sans tirer et la regarde
function updateAllyLair(dt) {
  if (G.lair.leaving) return;
  allyFollow(dt, PLAYER_SPEED * 0.9, lairWalkable);
  ally.aim = Math.atan2(player.y - ally.y, player.x - ally.x);
}

/* ---------- Bulle de dialogue au-dessus de Loane ---------- */
const ALLY_SAY_TIME = 2.2; // secondes d'affichage
const ALLY_GADGET_LINES = [
  g => `Activation du gadget ${g.name} !`,
  g => `Je lance le gadget ${g.name} !`,
  g => `${g.name} !`,
  g => `C'est parti pour le ${g.name} !`,
];
function allySay(text) { ally.say = text; ally.sayT = ALLY_SAY_TIME; }
function allyGadgetLine(g) { allySay(pick(ALLY_GADGET_LINES)(g)); }

function drawAllyBubble(top) {
  if (!ally.say || ally.sayT <= 0) return;
  const k = Math.min(1, ally.sayT / 0.25, (ALLY_SAY_TIME - ally.sayT) / 0.12 + 0.2); // apparition / disparition
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, k));
  ctx.font = "italic 800 13px 'Exo 2', 'Segoe UI', sans-serif";
  const w = ctx.measureText(ally.say).width + 20, h = 26;
  const x = ally.x - w / 2, y = top - h - 10;
  // Bulle : fond clair, contour noir, petite pointe vers Loane
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#05060d'; ctx.lineWidth = 2.5;
  roundRectPath(x, y, w, h, 9);
  ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ally.x - 7, y + h - 1); ctx.lineTo(ally.x, y + h + 9); ctx.lineTo(ally.x + 7, y + h - 1);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(ally.x - 7, y + h); ctx.lineTo(ally.x, y + h + 9); ctx.lineTo(ally.x + 7, y + h);
  ctx.stroke();
  ctx.fillStyle = '#05060d'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(ally.say, ally.x, y + h / 2 + 1);
  ctx.restore();
}

/* Ennemis près de Tatoune : toutes les Loane (et ses clones) deviennent transparentes pour ne pas gêner la vue.
 * L'opacité glisse en douceur vers ALLY_FADE_ALPHA, puis revient à 1 quand la voie est libre. */
const ALLY_FADE_RANGE = 230;  // distance (px) autour de Tatoune à partir de laquelle un ennemi compte
const ALLY_FADE_ALPHA = 0.4;  // opacité des Loane quand un ennemi est proche
const ALLY_FADE_SPEED = 6;    // vitesse de la transition (plus grand = plus vif)
let allyAlpha = 1;
function updateAllyFade(dt) {
  let near = false;
  for (const e of grid.query(player.x, player.y, ALLY_FADE_RANGE)) {
    if (!e.dead && dist2(player.x, player.y, e.x, e.y) <= (ALLY_FADE_RANGE + e.r) ** 2) { near = true; break; }
  }
  const target = near ? ALLY_FADE_ALPHA : 1;
  allyAlpha += (target - allyAlpha) * Math.min(1, dt * ALLY_FADE_SPEED);
}
function updateAlly(dt) {
  if (!G || G.lair) return;
  updateAllyFade(dt);
  stepAlly(dt);
  asClones(main => {
    stepAlly(dt);
    // Un clone ne se superpose pas à la vraie Loane : il s'écarte
    const dx = ally.x - main.x, dy = ally.y - main.y, d = Math.hypot(dx, dy) || 1;
    if (d < ALLY_GAP) {
      const k = Math.min(1, dt * 8) * (ALLY_GAP - d) / d;
      ally.x += dx * k; ally.y += dy * k;
    }
  });
}

/* Les clones escortent Tatoune : chacune a sa place sur un cercle autour de lui (places réparties selon leur nombre).
 * Elle ne bouge que si elle en est assez loin, pour ne pas glisser à chaque petit pas. */
const CLONE_RING = 100;
function cloneFollow(dt, speed) {
  const a = -Math.PI / 2 + allyClones.indexOf(ally) * TAU / allyClones.length;
  const tx = player.x + Math.cos(a) * CLONE_RING, ty = player.y + Math.sin(a) * CLONE_RING;
  const px = tx - ally.x, py = ty - ally.y, pd = Math.hypot(px, py) || 1;
  let dx = 0, dy = 0;
  if (pd > ALLY_TELEPORT) allyTeleport(tx, ty);
  else if (pd > 34 || (ally.moving && pd > 4)) {
    const sp = Math.min(pd, Math.max(speed * 1.1, pd * 4) * dt);
    dx = (px / pd) * sp; dy = (py / pd) * sp;
    ally.x += dx; ally.y += dy;
  }
  ally.moving = Math.hypot(dx, dy) > 0.5;
  return { dx, dy };
}

function stepAlly(dt) {
  if (ally.sayT > 0) ally.sayT -= dt;
  const { dx, dy } = allyClones.includes(ally) ? cloneFollow(dt, S.speed) : allyFollow(dt, S.speed);

  // --- Viser l'ennemi le plus proche à portée ---
  const range = Math.min(ALLY_RANGE, weapon.range * S.range);
  let target = null, best = range * range;
  for (const e of G.enemies) {
    if (e.dead) continue;
    const ex = e.x - ally.x, ey = e.y - ally.y, dd = ex * ex + ey * ey;
    if (dd < best) { best = dd; target = e; }
  }
  if (target) ally.aim = Math.atan2(target.y - ally.y, target.x - ally.x);
  else if (ally.moving) ally.aim = Math.atan2(dy, dx);

  // --- Tirer (plus lentement que Tatoune, sans chargeur ni rechargement) ---
  if (typeof tutoAllyHolds === 'function' && tutoAllyHolds()) return; // didacticiel : elle laisse faire Tatoune (tutorial.js)
  ally.cd -= dt;
  if (!target || ally.cd > 0) return;
  ally.cd = 1 / (weapon.fireRate * S.rate * ALLY_RATE);
  allyFire(ally.aim);
}

function allyFire(a) {
  const gx = ally.x + Math.cos(a) * 18, gy = ally.y + Math.sin(a) * 18;
  const dmg = weapon.damage * S.dmg * S.bulletDmg;
  if (weapon.arc) {
    fireArc([a], gx, gy, dmg, null, false, true);
    return;
  }
  for (let p = 0; p < weapon.pellets; p++) {
    const spread = weapon.spread * S.spreadMult;
    const sp = weapon.speed * BULLET_SPEED_MULT * S.projSpeed * (weapon.pellets > 1 ? rand(0.85, 1.1) : 1);
    spawnBullet({
      x: gx, y: gy, ang: a + rand(-spread / 2, spread / 2), speed: sp,
      dmg, r: weapon.size * S.size,
      pierce: weapon.pierce + S.pierce,
      bounce: S.bounce + (weapon.bounce || 0),
      slow: weapon.slow || 0, homing: weapon.homing || 0, arc: !!weapon.bounce,
      life: (weapon.range * S.range) / sp,
      sing: !!weapon.singularity, duck: !!weapon.duck, seek: weapon.seek, rocket: weapon.id === 'seeker', hitMult: weapon.hitMult,
      knock: weapon.knock, critBonus: weapon.crit,
      expl: weapon.explosion ? { r: weapon.explosion, mult: weapon.explMult ?? 0.8 } : null, explodeOnEnd: !!weapon.explosion,
      alpha: ALLY_SHOT_ALPHA, color: weapon.color, // pas « own » : ses touches ne font pas rougir le réticule de Tatoune
      ally: true, plasma: weapon.id === 'grenade', // ally : sons plus faibles (allySfx, audio.js)
    });
  }
  burst(gx, gy, weapon.color, 2, 80, 2, 0.15);
}

// inLair : sans arme (repère de Valentin, bac à sable)
function drawAlly(inLair = false) {
  if (!G || (G.lair && !inLair)) return;
  if (inLair && G.lair && G.lair.leaving > 0.7) return; // dissoute par le téléporteur avec Tatoune
  const a = ally.aim, ax = Math.cos(a), ay = Math.sin(a);
  const r = player.r * 1.15 * CHAR_SCALE; // même taille que Tatoune
  const walk = walkPhase(ally);
  const hop = ally.moving ? Math.abs(Math.sin(walk)) * r * HOP_HEIGHT : 0;
  const py = ally.y - hop;
  const gx = ally.x + ax * r * 0.4, gy = py + r * 0.2;
  const drawGun = () => {
    if (inLair) return; // pas d'arme dans le repère
    drawHeldGun(weapon, gx, gy, a, r);
    drawHand(gx, gy, r, HAND_SKIN, false, ENEMY_OUTLINE, ENEMY_LINE_W);
  };
  ctx.save();
  if (!inLair) ctx.globalAlpha = allyAlpha; // transparente quand un ennemi est près de Tatoune (updateAllyFade)
  if (ay < -0.3) drawGun();
  hatLineOverride = ENEMY_LINE_W;
  drawCharacter(ally.x, py, r, {
    body: ALLY_BODY, look: slotLook('loane'), outline: ENEMY_OUTLINE, headShadow: true, ring: !inLair,
    lookX: ax, lookY: ay, walk, groundY: ally.y, lineW: ENEMY_LINE_W,
    gripSide: ax < 0 ? -1 : 1, moving: ally.moving, sway: headSway(ally), // tête qui suit le mouvement (game.js)
    hat: loaneHat(), outfit: loaneOutfit(), glasses: loaneGlasses(), feet: loaneOutfit()?.feet,
  });
  hatLineOverride = 0;
  if (ay >= -0.3) drawGun();
  ctx.restore();
  ally.bubbleTop = ally.y - r * (loaneHat() ? 2.2 : 1.5);
}

function drawAllyClones() {
  if (G && !G.lair && !G.sandbox) asClones(() => drawAlly());
}

// Dessinée après Tatoune pour rester au premier plan
function drawAllyOverlay() {
  if (!G || G.lair || G.sandbox || ally.bubbleTop === undefined) return;
  drawAllyBubble(ally.bubbleTop);
}
