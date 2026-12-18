'use strict';

/* =====================================================================
 *  Carte procédurale infinie : caisses, murs et ravins
 *
 *  Le monde est découpé en zones carrées (CHUNK). Chaque zone génère ses
 *  obstacles à partir d'une graine (graine de la partie + coordonnées de
 *  la zone) : une zone recréée est donc toujours identique.
 *  Seules les zones proches du joueur sont gardées en mémoire, les autres
 *  sont oubliées puis régénérées à l'identique si on y revient.
 *
 *  Tous les obstacles sont des rectangles pour les collisions (rapide) :
 *  - crate  : caisse en bois, bloque les déplacements et les balles ;
 *             se fissure à chaque balle et casse au bout de CRATE_HP balles
 *  - wall   : mur de pierre, bloque les déplacements et les balles
 *  Les boss cassent d'un coup les caisses et les murs qu'ils touchent (smashObstacles).
 *  - ravine : ravin, bloque les déplacements (on ne peut pas tomber)
 *             mais on peut tirer par-dessus
 *  - coil   : bobine Tesla, bloque les déplacements et les balles, indestructible.
 *             Toutes les COIL_EVERY s, elle lâche des éclairs autour d'elle pendant COIL_ON s :
 *             ils blessent seulement le joueur, et seulement s'il est dans le cercle à ce moment-là.
 * ===================================================================== */
const CHUNK = 640;          // taille d'une zone (pixels du monde)
const SAFE_RADIUS = 320;    // aucun obstacle autour du point de départ
const OBST_GAP = 90;        // espace minimum entre deux obstacles (passage)
const CHUNK_KEEP = 3200;    // au-delà de cette distance au joueur, une zone est oubliée

const CRATE_HP = 5;         // balles nécessaires pour casser une caisse
const CRATE_R = 8, WALL_R = 8; // arrondi des coins (dessin seulement, les collisions restent rectangulaires)
const RAVINE_R = 30;          // arrondi des coins des ravins (dessin et collisions)
const RAVINE_DEEP_GRID = 40;  // grille du sol vue au fond des ravins (plus serrée que celle du sol : plus loin)

const COIL_CHANCE = 0.16;   // part des zones qui ont une bobine Tesla
const COIL_RANGE = 120;     // rayon de ses éclairs (cercle discret au sol)
const COIL_EVERY = 1;       // une décharge par seconde
const COIL_ON = 0.25;       // durée pendant laquelle les éclairs sont visibles (et blessent), en secondes
const COIL_DMG = 14;        // dégâts d'une décharge (× la difficulté du moment, comme les ennemis)
const COIL_BASE = 34;       // côté du socle (collisions)
const COIL_H = 54;          // hauteur de la bobine (dessin)
const COIL_BALL = 17;       // rayon de la grosse boule au sommet (les éclairs en partent)
const coilBallY = o => o.cy - COIL_H - COIL_BALL + 6; // centre de la boule
const COIL_HEAR = 900;      // distance (pixels du monde) à laquelle on n'entend plus une décharge ; plein volume dans son cercle

/* crates : état des caisses abîmées et des murs détruits (clé = position), gardé à part car les zones
   sont régénérées à l'identique quand on y revient : { hits, cracks } */
const WORLD = { seed: 1, chunks: new Map(), frame: 0, crates: new Map(), arena: 0 };

/* Arène carrée (modes Histoire et Survivor) : la carte s'arrête à ARENA_HALF du centre, dans chaque direction,
 * derrière un mur de pierre infranchissable (ni Tatoune, ni les ennemis, ni les balles).
 * WORLD.arena : demi-côté de l'arène en cours, ou 0 si la carte est infinie (didacticiel). */
const ARENA_HALF = 2800;    // côté de l'arène : 5600 pixels du monde (≈ 3 écrans de large)
const ARENA_WALL = 44;      // épaisseur du mur d'enceinte (dessin)
const ARENA_MARGIN = 260;   // aucun obstacle à moins de cette distance du mur : même le plus gros boss (Valentin, 236 px) passe le long du bord
const ARENA_BORDER = { kind: 'border', solid: true, x: 0, y: 0, w: 0, h: 0 }; // « obstacle » renvoyé quand une balle touche le mur
const inArena = (x, y) => !WORLD.arena || (Math.abs(x) <= WORLD.arena && Math.abs(y) <= WORLD.arena);

function resetWorld() {
  WORLD.seed = (Math.random() * 2147483647) | 0;
  WORLD.chunks.clear();
  WORLD.crates.clear();
  resetFloorCache(); // images du sol (floor.js)
}

/* Générateur pseudo-aléatoire déterministe (mulberry32) */
function seededRng(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const chunkKey = (cx, cy) => (cx + 32768) * 65536 + (cy + 32768);

const EMPTY_CHUNK = { cx: 0, cy: 0, obstacles: [], decor: [] };
function getChunk(cx, cy) {
  if (WORLD.empty) return EMPTY_CHUNK; // bac à sable : pas de carte procédurale (salle d'entraînement)
  const k = chunkKey(cx, cy);
  let c = WORLD.chunks.get(k);
  if (!c) { c = generateChunk(cx, cy); WORLD.chunks.set(k, c); }
  return c;
}

/* ---------- Génération d'une zone ---------- */
function generateChunk(cx, cy) {
  const rng = seededRng(Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663) ^ WORLD.seed);
  const R = (a, b) => a + rng() * (b - a);
  const ox = cx * CHUNK, oy = cy * CHUNK;
  const obstacles = [];

  // Un obstacle doit tenir dans la zone, laisser un passage avec les autres
  // et rester loin du point de départ
  const fits = p => {
    if (p.x < ox + 30 || p.y < oy + 30 || p.x + p.w > ox + CHUNK - 30 || p.y + p.h > oy + CHUNK - 30) return false;
    const A = WORLD.arena - ARENA_MARGIN; // arène : rien contre le mur d'enceinte, rien dehors
    if (WORLD.arena && (p.x < -A || p.y < -A || p.x + p.w > A || p.y + p.h > A)) return false;
    const nx = clamp(0, p.x, p.x + p.w), ny = clamp(0, p.y, p.y + p.h);
    if (nx * nx + ny * ny < SAFE_RADIUS * SAFE_RADIUS) return false;
    for (const o of obstacles) {
      if (p.x < o.x + o.w + OBST_GAP && p.x + p.w + OBST_GAP > o.x &&
          p.y < o.y + o.h + OBST_GAP && p.y + p.h + OBST_GAP > o.y) return false;
    }
    return true;
  };

  const r0 = rng();
  const count = r0 < 0.2 ? 0 : r0 < 0.55 ? 1 : r0 < 0.85 ? 2 : 3;
  for (let i = 0; i < count; i++) {
    for (let tries = 0; tries < 6; tries++) {
      const t = rng();
      const bx = R(ox + 40, ox + CHUNK - 40), by = R(oy + 40, oy + CHUNK - 40);
      let parts;
      if (t < 0.35) {
        // Groupe de 1 à 4 caisses côte à côte
        const s = Math.round(R(48, 64));
        const n = 1 + Math.floor(rng() * 4);
        const layout = [[0, 0], [1, 0], [0, 1], [1, 1]];
        parts = layout.slice(0, n).map(([i2, j2]) => ({ kind: 'crate', x: bx + i2 * s, y: by + j2 * s, w: s, h: s }));
      } else if (t < 0.68) {
        // Mur droit ou en L
        const len = R(180, 380), th = 30, horiz = rng() < 0.5;
        parts = [horiz ? { kind: 'wall', x: bx, y: by, w: len, h: th } : { kind: 'wall', x: bx, y: by, w: th, h: len }];
        if (rng() < 0.35) {
          const len2 = R(100, 200);
          parts.push(horiz
            ? { kind: 'wall', x: bx + (rng() < 0.5 ? 0 : len - th), y: by + th, w: th, h: len2 }
            : { kind: 'wall', x: bx + th, y: by + (rng() < 0.5 ? 0 : len - th), w: len2, h: th });
          // Mur en L : coins droits à la jonction des deux morceaux, arrondis partout ailleurs
          // (rayons dans l'ordre : haut gauche, haut droit, bas droit, bas gauche)
          const [a, b] = parts, c = WALL_R;
          if (horiz) { a.rad = b.x === a.x ? [c, c, c, 0] : [c, c, 0, c]; b.rad = [0, 0, c, c]; }
          else { a.rad = b.y === a.y ? [c, 0, c, c] : [c, c, 0, c]; b.rad = [0, c, c, 0]; }
          a.mate = b; b.mate = a;
        }
      } else {
        // Ravin
        let w = R(160, 320), h = R(70, 140);
        if (rng() < 0.5) [w, h] = [h, w];
        // Bords droits, coins arrondis (cr = rayon des coins, aussi pris en compte par les collisions)
        const rav = { kind: 'ravine', x: bx, y: by, w, h, cr: Math.round(Math.min(RAVINE_R, w / 3, h / 3)) };
        parts = [rav];
      }
      if (parts.every(fits)) { obstacles.push(...parts); break; }
    }
  }
  // Bobine Tesla : pas dans le didacticiel ni dans le repère, et jamais à portée du point de départ
  if (!(G && (G.tuto || G.lair)) && rng() < COIL_CHANCE) {
    for (let tries = 0; tries < 6; tries++) {
      const bx = R(ox + 90, ox + CHUNK - 90), by = R(oy + 90, oy + CHUNK - 90);
      const coil = { kind: 'coil', x: bx - COIL_BASE / 2, y: by - COIL_BASE / 2, w: COIL_BASE, h: COIL_BASE, cx: bx, cy: by, phase: rng() };
      if (Math.hypot(bx, by) > SAFE_RADIUS + COIL_RANGE + 60 && fits(coil)) { obstacles.push(coil); break; }
    }
  }
  for (const o of obstacles) o.solid = o.kind !== 'ravine'; // les balles passent au-dessus des ravins

  // Caisses et murs déjà abîmés ou cassés lors d'un passage précédent
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const o = obstacles[i];
    if (!o.solid) continue;
    o.key = Math.round(o.x) + ',' + Math.round(o.y);
    const st = WORLD.crates.get(o.key);
    if (!st) continue;
    if (st.hits >= CRATE_HP) { obstacles.splice(i, 1); freeMate(o); }
    else { o.hits = st.hits; o.cracks = st.cracks; }
  }

  // Sol : pistes de circuit, marquages et objets (floor.js)
  const { theme, decor } = generateFloorDecor(rng, ox, oy, cx, cy, obstacles);

  return { cx, cy, obstacles, decor, theme, floor: null };
}

/* Oublie les zones trop éloignées (appelé de temps en temps) */
function updateWorld(px, py) {
  if (++WORLD.frame % 60) return;
  for (const [k, c] of WORLD.chunks) {
    const dx = (c.cx + 0.5) * CHUNK - px, dy = (c.cy + 0.5) * CHUNK - py;
    if (dx * dx + dy * dy > CHUNK_KEEP * CHUNK_KEEP) WORLD.chunks.delete(k);
  }
}

/* ---------- Collisions ---------- */

/*
 * Repousse un cercle (o.x, o.y, rayon r) hors des obstacles.
 * Renvoie la normale de la dernière collision { x, y } ou null.
 */
function collideCircle(o, r) {
  let hit = null;
  const cx0 = Math.floor((o.x - r) / CHUNK), cx1 = Math.floor((o.x + r) / CHUNK);
  const cy0 = Math.floor((o.y - r) / CHUNK), cy1 = Math.floor((o.y + r) / CHUNK);
  for (let cx = cx0; cx <= cx1; cx++) {
    for (let cy = cy0; cy <= cy1; cy++) {
      const obs = getChunk(cx, cy).obstacles;
      for (let i = 0; i < obs.length; i++) {
        const b = obs[i];
        // cr : coins arrondis (ravins) : rectangle rétréci de cr, puis distance augmentée de cr
        const cr = b.cr || 0, R2 = r + cr;
        const nx = clamp(o.x, b.x + cr, b.x + b.w - cr), ny = clamp(o.y, b.y + cr, b.y + b.h - cr);
        const dx = o.x - nx, dy = o.y - ny;
        const d2 = dx * dx + dy * dy;
        if (d2 >= R2 * R2) continue;
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2);
          o.x += (dx / d) * (R2 - d);
          o.y += (dy / d) * (R2 - d);
          hit = { x: dx / d, y: dy / d };
        } else {
          // Centre à l'intérieur : on sort par le côté le plus proche
          const l = o.x - b.x, rr = b.x + b.w - o.x, t = o.y - b.y, bt = b.y + b.h - o.y;
          const m = Math.min(l, rr, t, bt);
          if (m === l) { o.x = b.x - r; hit = { x: -1, y: 0 }; }
          else if (m === rr) { o.x = b.x + b.w + r; hit = { x: 1, y: 0 }; }
          else if (m === t) { o.y = b.y - r; hit = { x: 0, y: -1 }; }
          else { o.y = b.y + b.h + r; hit = { x: 0, y: 1 }; }
        }
      }
    }
  }
  return arenaClamp(o, r) || hit;
}

/* Mur d'enceinte de l'arène : ramène le cercle à l'intérieur. Renvoie la normale (vers le centre) ou null */
function arenaClamp(o, r) {
  if (!WORLD.arena) return null;
  const L = WORLD.arena - r;
  let hit = null;
  if (o.x < -L) { o.x = -L; hit = { x: 1, y: 0 }; } else if (o.x > L) { o.x = L; hit = { x: -1, y: 0 }; }
  if (o.y < -L) { o.y = -L; hit = { x: 0, y: 1 }; } else if (o.y > L) { o.y = L; hit = { x: 0, y: -1 }; }
  return hit;
}

/* Le cercle (x, y, r) touche-t-il un obstacle (caisse, mur, ravin, bobine) ou dépasse-t-il de l'arène ? */
function overlapsObstacle(x, y, r) {
  if (WORLD.arena && (Math.abs(x) > WORLD.arena - r || Math.abs(y) > WORLD.arena - r)) return true;
  for (let cx = Math.floor((x - r) / CHUNK); cx <= Math.floor((x + r) / CHUNK); cx++) {
    for (let cy = Math.floor((y - r) / CHUNK); cy <= Math.floor((y + r) / CHUNK); cy++) {
      for (const b of getChunk(cx, cy).obstacles) {
        const cr = b.cr || 0, R2 = r + cr;
        const nx = clamp(x, b.x + cr, b.x + b.w - cr), ny = clamp(y, b.y + cr, b.y + b.h - cr);
        if ((x - nx) ** 2 + (y - ny) ** 2 < R2 * R2 - 1) return true;
      }
    }
  }
  return false;
}

/* Place libre pour un cercle de rayon r près de (x, y) : dans l'arène, hors des obstacles. null si introuvable */
function freeSpot(x, y, r) {
  const p = { x, y };
  for (let k = 0; k < 4; k++) { collideCircle(p, r); if (!overlapsObstacle(p.x, p.y, r)) return p; }
  return null;
}

/* Obstacle qui arrête les balles (caisse, mur) au point (x, y), ou null */
function blocksBullet(x, y) {
  if (!inArena(x, y)) return ARENA_BORDER; // le mur d'enceinte arrête les balles
  const obs = getChunk(Math.floor(x / CHUNK), Math.floor(y / CHUNK)).obstacles;
  for (let i = 0; i < obs.length; i++) {
    const b = obs[i];
    if (b.solid && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
}

/* Une balle touche une caisse en (x, y) : nouvelle fissure partant de l'impact.
   Renvoie true si la caisse vient de casser (elle est alors retirée de la carte). */
function hitCrate(o, x, y) {
  const st = WORLD.crates.get(o.key) || { hits: 0, cracks: [] };
  st.hits++;
  // Fissure : ligne brisée de l'impact vers le centre de la caisse, avec une petite branche
  const cx = o.x + o.w / 2, cy = o.y + o.h / 2;
  let px = clamp(x, o.x + 3, o.x + o.w - 3), py = clamp(y, o.y + 3, o.y + o.h - 3);
  const pts = [[px, py]];
  const segs = 3 + Math.floor(Math.random() * 2);
  for (let k = 0; k < segs; k++) {
    const a = Math.atan2(cy - py, cx - px) + rand(-0.9, 0.9);
    const len = o.w * rand(0.12, 0.2);
    px = clamp(px + Math.cos(a) * len, o.x + 4, o.x + o.w - 4);
    py = clamp(py + Math.sin(a) * len, o.y + 4, o.y + o.h - 4);
    pts.push([px, py]);
  }
  st.cracks.push(pts);
  const mid = pts[Math.min(2, pts.length - 1)], ba = rand(0, TAU), bl = o.w * rand(0.1, 0.18);
  st.cracks.push([mid, [clamp(mid[0] + Math.cos(ba) * bl, o.x + 4, o.x + o.w - 4), clamp(mid[1] + Math.sin(ba) * bl, o.y + 4, o.y + o.h - 4)]]);
  WORLD.crates.set(o.key, st);
  o.hits = st.hits; o.cracks = st.cracks; o.hitAt = performance.now();
  if (st.hits < CRATE_HP) return false;
  const c = getChunk(Math.floor(cx / CHUNK), Math.floor(cy / CHUNK));
  const i = c.obstacles.indexOf(o);
  if (i >= 0) c.obstacles.splice(i, 1);
  return true;
}

// Un morceau d'un mur en L a disparu : l'autre retrouve quatre coins arrondis
function freeMate(o) { if (o.mate) o.mate.rad = null; }

/* Détruit les caisses et les murs touchés par un cercle (boss). Renvoie la liste des obstacles détruits. */
function smashObstacles(x, y, r) {
  const out = [];
  if (WORLD.empty) return out;
  for (let cx = Math.floor((x - r) / CHUNK); cx <= Math.floor((x + r) / CHUNK); cx++) {
    for (let cy = Math.floor((y - r) / CHUNK); cy <= Math.floor((y + r) / CHUNK); cy++) {
      const obs = getChunk(cx, cy).obstacles;
      for (let i = obs.length - 1; i >= 0; i--) {
        const b = obs[i];
        if (!b.solid || b.kind === 'coil') continue; // les ravins et les bobines Tesla restent
        const dx = x - clamp(x, b.x, b.x + b.w), dy = y - clamp(y, b.y, b.y + b.h);
        if (dx * dx + dy * dy >= r * r) continue;
        WORLD.crates.set(b.key, { hits: CRATE_HP, cracks: [] }); // ne revient pas si on repasse par ici
        obs.splice(i, 1);
        freeMate(b);
        out.push(b);
      }
    }
  }
  return out;
}

/* ---------- Bobines Tesla ---------- */
// Où en est la bobine : n = numéro de la décharge, k = avancement de la décharge (0 → 1), ou -1 hors décharge
function coilState(o) {
  const c = (G ? G.time : 0) / COIL_EVERY + o.phase, n = Math.floor(c), f = (c - n) * COIL_EVERY;
  return { n, k: f < COIL_ON ? f / COIL_ON : -1 };
}
// Appelé à chaque image de jeu : une décharge blesse le joueur une seule fois s'il est dans le cercle,
// et fait entendre ElectricShot, d'autant plus faible que la bobine est loin (un seul son par image : la plus proche)
function updateCoils() {
  if (WORLD.empty) return;
  let vol = 0;
  const pcx = Math.floor(player.x / CHUNK), pcy = Math.floor(player.y / CHUNK);
  for (let cx = pcx - 1; cx <= pcx + 1; cx++) {
    for (let cy = pcy - 1; cy <= pcy + 1; cy++) {
      for (const o of getChunk(cx, cy).obstacles) {
        if (o.kind !== 'coil') continue;
        const { n, k } = coilState(o);
        if (k < 0) continue;
        if (o.sndN !== n) { // début de la décharge
          o.sndN = n;
          const far = (Math.sqrt(dist2(player.x, player.y, o.cx, o.cy)) - COIL_RANGE) / (COIL_HEAR - COIL_RANGE);
          vol = Math.max(vol, (1 - Math.min(1, Math.max(0, far))) ** 2); // baisse vite en s'éloignant
        }
        if (o.hitN === n) continue;
        const R = COIL_RANGE + player.r;
        if (dist2(player.x, player.y, o.cx, o.cy) < R * R) { o.hitN = n; damagePlayer(COIL_DMG * dmgScale()); }
      }
    }
  }
  if (vol > 0.03) playSfx('electric', vol);
}
// Éclairs d'une décharge : tirés au hasard une fois par décharge (lignes brisées du sommet vers le sol)
function coilBolts(o, n) {
  if (o.boltN === n) return o.bolts;
  o.boltN = n;
  const by = coilBallY(o), bolts = [];
  for (let b = 0; b < 5; b++) {
    const a = Math.random() * TAU, d = COIL_RANGE * (0.45 + Math.random() * 0.55);
    const tx = o.cx + Math.cos(a) * d, ty = o.cy + Math.sin(a) * d;
    const sa = Math.atan2(ty - by, tx - o.cx);
    const top = [o.cx + Math.cos(sa) * COIL_BALL, by + Math.sin(sa) * COIL_BALL]; // l'éclair part de la surface de la boule
    const pts = [top];
    const segs = 7, nx = -(ty - top[1]), ny = tx - top[0], nl = Math.hypot(nx, ny) || 1;
    for (let s = 1; s < segs; s++) {
      const t = s / segs, j = (Math.random() - 0.5) * 22 * (1 - t * 0.5);
      pts.push([top[0] + (tx - top[0]) * t + (nx / nl) * j, top[1] + (ty - top[1]) * t + (ny / nl) * j]);
    }
    pts.push([tx, ty]);
    bolts.push(pts);
  }
  return (o.bolts = bolts);
}
// Au sol : cercle discret de la portée (plus visible pendant une décharge)
function drawCoilRange(o) {
  const { k } = coilState(o), on = k >= 0 ? 1 - k : 0;
  ctx.beginPath(); ctx.arc(o.cx, o.cy, COIL_RANGE, 0, TAU);
  if (on) { ctx.fillStyle = `rgba(34,228,255,${0.08 * on})`; ctx.fill(); }
  ctx.strokeStyle = `rgba(34,228,255,${0.13 + 0.35 * on})`; ctx.lineWidth = 1.5; ctx.stroke();
}
// La bobine : socle, colonne à spires de cuivre, grosse boule métallique au sommet (lumineuse pendant une décharge)
function drawCoil(o) {
  const { k } = coilState(o), on = k >= 0 ? 1 - k : 0;
  const x = o.cx, y = o.cy, line = '#0b0f1e';
  ctx.lineWidth = 2; ctx.strokeStyle = line;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 4, y + 8, 22, 9, 0, 0, TAU); ctx.fill(); // ombre
  ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.ellipse(x, y + 4, 19, 9, 0, 0, TAU); ctx.fill(); ctx.stroke(); // socle
  ctx.fillStyle = '#37474f'; ctx.fillRect(x - 6, y - COIL_H + 6, 12, COIL_H - 4); ctx.strokeRect(x - 6, y - COIL_H + 6, 12, COIL_H - 4);
  ctx.fillStyle = '#c47a3a';
  for (let s = 0; s < 6; s++) { ctx.beginPath(); ctx.ellipse(x, y - 4 - s * 7, 11, 3.5, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = '#546e7a'; ctx.beginPath(); ctx.ellipse(x, y - COIL_H + 4, 9, 3.5, 0, 0, TAU); ctx.fill(); ctx.stroke(); // col sous la boule
  // Grosse boule : sphère métallique (ombre en bas, reflet en haut à gauche)
  const by = coilBallY(o), R = COIL_BALL;
  ctx.fillStyle = '#8ea3ae'; ctx.beginPath(); ctx.arc(x, by, R, 0, TAU); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = 'rgba(10,20,35,0.35)'; ctx.beginPath(); ctx.arc(x + R * 0.35, by + R * 0.45, R * 1.05, 0, TAU); ctx.fill(); // ombre
  ctx.fillStyle = 'rgba(34,228,255,0.22)'; ctx.beginPath(); ctx.arc(x - R * 0.2, by - R * 0.1, R * 0.75, 0, TAU); ctx.fill(); // reflet cyan
  if (on) { ctx.fillStyle = `rgba(210,250,255,${0.75 * on})`; ctx.fillRect(x - R, by - R, R * 2, R * 2); } // s'illumine pendant la décharge
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, by, R, 0, TAU); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(x - R * 0.38, by - R * 0.42, R * 0.26, 0, TAU); ctx.fill(); // point brillant
  if (on) { ctx.strokeStyle = `rgba(34,228,255,${0.7 * on})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, by, R + 5, 0, TAU); ctx.stroke(); }
}
// Éclairs (par-dessus le décor) : un trait large et pâle, puis un cœur blanc, qui s'effacent pendant la décharge
function drawCoilBolts(o) {
  const { n, k } = coilState(o);
  if (k < 0) return;
  const a = 1 - k;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const pts of coilBolts(o, n)) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0], pts[s][1]);
    ctx.strokeStyle = `rgba(34,228,255,${0.4 * a})`; ctx.lineWidth = 6; ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 2; ctx.stroke();
    const [tx, ty] = pts[pts.length - 1];
    ctx.fillStyle = `rgba(200,250,255,${0.8 * a})`; ctx.beginPath(); ctx.arc(tx, ty, 4, 0, TAU); ctx.fill(); // impact au sol
  }
  ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
}

/* ---------- Dessin ---------- */
function drawWorld(camX, camY) {
  const x0 = Math.floor((camX - WW / 2) / CHUNK), x1 = Math.floor((camX + WW / 2) / CHUNK);
  const y0 = Math.floor((camY - WH / 2) / CHUNK), y1 = Math.floor((camY + WH / 2) / CHUNK);
  const visible = [];
  const ac = WORLD.arena ? Math.ceil(WORLD.arena / CHUNK) : Infinity; // arène : zones dehors ni générées ni dessinées
  for (let cx = Math.max(x0, -ac); cx <= Math.min(x1, ac - 1); cx++) for (let cy = Math.max(y0, -ac); cy <= Math.min(y1, ac - 1); cy++) visible.push(getChunk(cx, cy));

  // 1. Sol : image en cache par zone (grille, pistes, marquages, objets, ravins) (floor.js)
  drawFloors(visible);

  // 2. Portée des bobines Tesla (s'éclaire pendant une décharge)
  for (const c of visible) for (const o of c.obstacles) if (o.kind === 'coil') drawCoilRange(o);

  // 3. Ombres puis caisses et murs
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (const c of visible) for (const o of c.obstacles) if (o.solid && o.kind !== 'coil') { boxPath(o, o.x + 6, o.y + 8); ctx.fill(); }
  for (const c of visible) {
    for (const o of c.obstacles) {
      if (o.kind === 'crate') drawCrate(o);
      else if (o.kind === 'wall') drawWall(o);
      else if (o.kind === 'coil') drawCoil(o);
    }
  }
  // 4. Éclairs des bobines Tesla en décharge
  for (const c of visible) for (const o of c.obstacles) if (o.kind === 'coil') drawCoilBolts(o);
  // 5. Arène : le vide au-delà, puis le mur d'enceinte
  if (WORLD.arena) drawArenaWall(camX, camY);
}

/* Mur d'enceinte de l'arène : vide sombre dehors, mur de pierre tout autour (sans flou) */
function drawArenaWall(camX, camY) {
  const A = WORLD.arena, T = ARENA_WALL;
  const vx = camX - WW / 2 - 4, vy = camY - WH / 2 - 4, vw = WW + 8, vh = WH + 8;
  if (vx > -A && vy > -A && vx + vw < A && vy + vh < A) return; // mur hors de l'écran
  // Dehors : vide sombre (l'écran moins l'intérieur de l'arène)
  ctx.fillStyle = '#05060b';
  ctx.beginPath(); ctx.rect(vx, vy, vw, vh); ctx.rect(-A - T, -A - T, (A + T) * 2, (A + T) * 2); ctx.fill('evenodd');
  // Ombre portée du mur vers l'intérieur
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.fillRect(-A, -A, A * 2, 14); ctx.fillRect(-A, -A, 14, A * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(-A, A - 8, A * 2, 8); ctx.fillRect(A - 8, -A, 8, A * 2);
  // Quatre murs (dessinés comme les murs de la carte), seulement ceux qui sont à l'écran
  const walls = [
    { x: -A - T, y: -A - T, w: (A + T) * 2, h: T },
    { x: -A - T, y: A, w: (A + T) * 2, h: T },
    { x: -A - T, y: -A, w: T, h: A * 2 },
    { x: A, y: -A, w: T, h: A * 2 },
  ];
  const sq = [0, 0, 0, 0]; // coins droits
  for (const o of walls) {
    if (o.x > vx + vw || o.x + o.w < vx || o.y > vy + vh || o.y + o.h < vy) continue;
    // Seulement le morceau à l'écran (le long du mur), calé sur les joints des pierres (tous les 40 px)
    const part = { kind: 'wall', x: o.x, y: o.y, w: o.w, h: o.h, rad: sq };
    if (o.w > o.h) {
      part.x = Math.max(o.x, o.x + Math.floor((vx - o.x) / 40) * 40 - 40);
      part.w = Math.max(T * 2, Math.min(o.x + o.w, vx + vw + 40) - part.x);
    } else {
      part.y = Math.max(o.y, o.y + Math.floor((vy - o.y) / 40) * 40 - 40);
      part.h = Math.max(T * 2, Math.min(o.y + o.h, vy + vh + 40) - part.y);
    }
    drawWall(part);
  }
}

/* Ravin : bords droits, coins arrondis. Fond noir, paroi du fond éclairée en haut,
 * corniche intérieure, rebord en pierre (sans flou) */
function drawRavine(o) {
  const { x, y, w, h, cr } = o;
  const path = (i = 0) => { ctx.beginPath(); ctx.roundRect(x + i, y + i, w - i * 2, h - i * 2, Math.max(2, cr - i)); };
  // Fond du gouffre
  path(); ctx.fillStyle = '#05060a'; ctx.fill();
  ctx.save();
  ctx.clip();
  // Sol tout au fond : la même grille que le sol, plus serrée, plus sombre et décalée vers le bas
  // (comme vue de loin) : on comprend que c'est un trou
  const s = RAVINE_DEEP_GRID, dy = 22;
  ctx.strokeStyle = 'rgba(120,150,210,0.07)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = Math.ceil(x / s) * s; gx < x + w; gx += s) { ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); }
  for (let gy = Math.ceil((y + dy) / s) * s; gy < y + h; gy += s) { ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); }
  ctx.stroke();
  // Quelques pistes de circuit, plus fines et plus pâles que celles du sol
  const r = seededRng(Math.round(x) * 7919 + Math.round(y) * 104729);
  ctx.strokeStyle = 'rgba(34,228,255,0.07)'; ctx.fillStyle = 'rgba(34,228,255,0.07)'; ctx.lineWidth = 1.6;
  for (let i = 0, n = 1 + Math.round((w * h) / 9000); i < Math.min(n, 4); i++) {
    let px = x + 14 + r() * (w - 28), py = y + dy + 8 + r() * Math.max(1, h - dy - 22);
    ctx.beginPath(); ctx.moveTo(px, py);
    for (let k = 0; k < 3; k++) {
      const horiz = (k + i) % 2 === 0, len = 14 + r() * 30, sg = r() < 0.5 ? -1 : 1;
      px = clamp(px + (horiz ? sg * len : sg * 8), x + 8, x + w - 8);
      py = clamp(py + (horiz ? sg * 8 : sg * len), y + dy + 4, y + h - 8);
      ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.beginPath(); ctx.arc(px, py, 2.6, 0, TAU); ctx.fill();
  }
  // Paroi du fond : bande éclairée en haut qui se perd dans le noir (cache le haut de la grille du fond)
  ctx.fillStyle = '#05060a'; ctx.fillRect(x, y, w, dy);
  const wallH = Math.min(h * 0.45, 46);
  const g = ctx.createLinearGradient(0, y, 0, y + wallH);
  g.addColorStop(0, 'rgba(84,94,124,0.55)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, wallH);
  // Strates de roche sur la paroi
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (const k of [0.35, 0.65]) { ctx.moveTo(x, y + wallH * k); ctx.lineTo(x + w, y + wallH * k); }
  ctx.stroke();
  ctx.restore();
  // Corniche intérieure (un palier plus bas)
  path(9); ctx.strokeStyle = 'rgba(120,132,165,0.12)'; ctx.lineWidth = 2; ctx.stroke();
  // Rebord en pierre : épais et sombre, liseré clair à l'intérieur
  path(); ctx.strokeStyle = '#2b303c'; ctx.lineWidth = 8; ctx.stroke();
  path(2); ctx.strokeStyle = '#4c5468'; ctx.lineWidth = 2.5; ctx.stroke();
}

// Contour arrondi d'une caisse ou d'un mur, dessiné en (x, y) ; inset : retrait vers l'intérieur
function boxPath(o, x, y, inset = 0) {
  const rad = o.kind === 'crate' ? CRATE_R : o.rad || WALL_R;
  const k = v => Math.max(0, v - inset);
  ctx.beginPath();
  ctx.roundRect(x + inset, y + inset, o.w - inset * 2, o.h - inset * 2, Array.isArray(rad) ? rad.map(k) : k(rad));
}

function drawCrate(o) {
  const { w, h } = o;
  let { x, y } = o;
  // Petit tremblement juste après un impact
  const since = performance.now() - (o.hitAt || -1e9);
  if (since < 130) { x += (Math.random() - 0.5) * 4; y += (Math.random() - 0.5) * 4; }
  ctx.fillStyle = '#5b6773'; // gris-bleu, presque comme les murs (#4f5b66)
  boxPath(o, x, y); ctx.fill();
  ctx.strokeStyle = '#1f252d';
  ctx.lineWidth = 3;
  boxPath(o, x, y, 1.5); ctx.stroke();
  // Planches en croix
  ctx.strokeStyle = '#3d4651';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 6); ctx.lineTo(x + w - 6, y + h - 6);
  ctx.moveTo(x + w - 6, y + 6); ctx.lineTo(x + 6, y + h - 6);
  ctx.stroke();
  ctx.beginPath(); ctx.roundRect(x + 6, y + 6, w - 12, h - 12, 4); ctx.stroke();
  // Reflet
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.roundRect(x + 5, y + 3, w - 10, 4, 2); ctx.fill();
  if (o.hits) drawCrateDamage(o, x - o.x, y - o.y);
}

/* Fissures (une de plus à chaque balle), bois qui s'assombrit, éclat arraché à partir de 3 balles */
function drawCrateDamage(o, dx, dy) {
  const { x, y, w, h } = o, k = o.hits / CRATE_HP;
  ctx.save();
  ctx.translate(dx, dy);
  boxPath(o, x, y); ctx.clip(); // les dégâts ne dépassent pas des coins arrondis
  ctx.fillStyle = `rgba(8, 10, 16, ${0.1 + k * 0.25})`;
  ctx.fillRect(x, y, w, h);
  if (o.hits >= 3) { // coin arraché
    ctx.fillStyle = '#161b22';
    ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w - w * 0.3, y); ctx.lineTo(x + w - w * 0.12, y + h * 0.14); ctx.lineTo(x + w, y + h * 0.3); ctx.closePath(); ctx.fill();
  }
  if (o.hits >= 4) {
    ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + h - h * 0.26); ctx.lineTo(x + w * 0.12, y + h - h * 0.1); ctx.lineTo(x + w * 0.24, y + h); ctx.closePath(); ctx.fill();
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const pts of o.cracks || []) {
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.strokeStyle = 'rgba(200, 215, 235, .2)'; ctx.lineWidth = 3.4; ctx.stroke(); // bord clair de la fente
    ctx.strokeStyle = '#11151b'; ctx.lineWidth = 1.8; ctx.stroke();
  }
  ctx.restore();
}

function drawWall(o) {
  const { x, y, w, h } = o;
  ctx.fillStyle = '#4f5b66';
  boxPath(o, x, y); ctx.fill();
  // Joints des pierres
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const horiz = w >= h;
  const len = horiz ? w : h, th = horiz ? h : w;
  for (let k = 40; k < len - WALL_R; k += 40) {
    if (horiz) { ctx.moveTo(x + k, y); ctx.lineTo(x + k, y + th); }
    else { ctx.moveTo(x, y + k); ctx.lineTo(x + th, y + k); }
  }
  if (horiz) { ctx.moveTo(x, y + th / 2); ctx.lineTo(x + w, y + th / 2); }
  else { ctx.moveTo(x + th / 2, y); ctx.lineTo(x + th / 2, y + h); }
  ctx.stroke();
  // Contour et dessus éclairé
  ctx.strokeStyle = '#263238';
  ctx.lineWidth = 3;
  boxPath(o, x, y, 1.5); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x + 5, y + 3, w - 10, 4, 2); ctx.fill();
}
