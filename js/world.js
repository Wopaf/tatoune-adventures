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
 * ===================================================================== */
const CHUNK = 640;          // taille d'une zone (pixels du monde)
const SAFE_RADIUS = 320;    // aucun obstacle autour du point de départ
const OBST_GAP = 90;        // espace minimum entre deux obstacles (passage)
const CHUNK_KEEP = 3200;    // au-delà de cette distance au joueur, une zone est oubliée

const CRATE_HP = 5;         // balles nécessaires pour casser une caisse
const CRATE_R = 8, WALL_R = 8; // arrondi des coins (dessin seulement, les collisions restent rectangulaires)

/* crates : état des caisses abîmées et des murs détruits (clé = position), gardé à part car les zones
   sont régénérées à l'identique quand on y revient : { hits, cracks } */
const WORLD = { seed: 1, chunks: new Map(), frame: 0, crates: new Map() };

function resetWorld() {
  WORLD.seed = (Math.random() * 2147483647) | 0;
  WORLD.chunks.clear();
  WORLD.crates.clear();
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
        const rav = { kind: 'ravine', x: bx, y: by, w, h };
        // Bord irrégulier (dessin seulement), toujours à l'intérieur du rectangle
        rav.edge = [];
        const nx = Math.max(3, Math.round(w / 40)), ny = Math.max(3, Math.round(h / 40));
        for (let k = 0; k < nx; k++) rav.edge.push([bx + (k / nx) * w, by + R(0, 10)]);
        for (let k = 0; k < ny; k++) rav.edge.push([bx + w - R(0, 10), by + (k / ny) * h]);
        for (let k = 0; k < nx; k++) rav.edge.push([bx + w - (k / nx) * w, by + h - R(0, 10)]);
        for (let k = 0; k < ny; k++) rav.edge.push([bx + R(0, 10), by + h - (k / ny) * h]);
        parts = [rav];
      }
      if (parts.every(fits)) { obstacles.push(...parts); break; }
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

  // Décor au sol : pistes de circuit imprimé (purement décoratives).
  // Chaque piste part d'un point de la grille, avance par segments horizontaux / verticaux
  // avec des coudes à 45°, et se termine par une pastille ou un via. Quelques puces aussi.
  const decor = [];
  const G8 = 20; // pas de la grille du circuit
  const snap = v => Math.round(v / G8) * G8;
  const nt = 4 + Math.floor(rng() * 4);
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  for (let i = 0; i < nt; i++) {
    let x = snap(R(ox, ox + CHUNK)), y = snap(R(oy, oy + CHUNK));
    let d = Math.floor(rng() * 4);
    const pts = [[x, y]];
    const segs = 2 + Math.floor(rng() * 3);
    for (let k = 0; k < segs; k++) {
      const len = G8 * (2 + Math.floor(rng() * 6));
      x += DIRS[d][0] * len; y += DIRS[d][1] * len;
      pts.push([x, y]);
      if (k < segs - 1) { // coude à 45° puis nouvelle direction à 90°
        const turn = rng() < 0.5 ? 1 : 3;
        const nd = (d + turn) % 4;
        const c = G8;
        x += (DIRS[d][0] + DIRS[nd][0]) * c; y += (DIRS[d][1] + DIRS[nd][1]) * c;
        pts.push([x, y]);
        d = nd;
      }
    }
    decor.push({ type: 'trace', pts, end: rng() < 0.5 ? 'pad' : 'via', pink: rng() < 0.25, w: rng() < 0.3 ? 4 : 2.5 });
  }
  if (rng() < 0.45) { // une puce électronique
    const w = G8 * (2 + Math.floor(rng() * 2)), h = G8 * (1 + Math.floor(rng() * 2));
    decor.push({ type: 'chip', x: snap(R(ox, ox + CHUNK - w)), y: snap(R(oy, oy + CHUNK - h)), w, h });
  }

  return { cx, cy, obstacles, decor };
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
        const nx = clamp(o.x, b.x, b.x + b.w), ny = clamp(o.y, b.y, b.y + b.h);
        const dx = o.x - nx, dy = o.y - ny;
        const d2 = dx * dx + dy * dy;
        if (d2 >= r * r) continue;
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2);
          o.x += (dx / d) * (r - d);
          o.y += (dy / d) * (r - d);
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
  return hit;
}

/* Obstacle qui arrête les balles (caisse, mur) au point (x, y), ou null */
function blocksBullet(x, y) {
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
        if (!b.solid) continue; // les ravins restent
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

/* ---------- Dessin ---------- */
function drawWorld(camX, camY) {
  const x0 = Math.floor((camX - WW / 2) / CHUNK), x1 = Math.floor((camX + WW / 2) / CHUNK);
  const y0 = Math.floor((camY - WH / 2) / CHUNK), y1 = Math.floor((camY + WH / 2) / CHUNK);
  const visible = [];
  for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) visible.push(getChunk(cx, cy));

  // 1. Circuit imprimé au sol (pistes, pastilles, vias, puces)
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const c of visible) {
    for (const d of c.decor) {
      if (d.type === 'trace') {
        const col = d.pink ? 'rgba(255,46,136,0.13)' : 'rgba(34,228,255,0.11)';
        ctx.strokeStyle = col; ctx.lineWidth = d.w;
        ctx.beginPath();
        ctx.moveTo(d.pts[0][0], d.pts[0][1]);
        for (let k = 1; k < d.pts.length; k++) ctx.lineTo(d.pts[k][0], d.pts[k][1]);
        ctx.stroke();
        // Départ : petite pastille ; arrivée : pastille pleine ou via (anneau)
        const [sx, sy] = d.pts[0], [ex, ey] = d.pts[d.pts.length - 1];
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(sx, sy, d.w + 1.5, 0, TAU); ctx.fill();
        if (d.end === 'pad') { ctx.beginPath(); ctx.arc(ex, ey, d.w + 3.5, 0, TAU); ctx.fill(); }
        else { ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ex, ey, d.w + 3, 0, TAU); ctx.stroke(); }
      } else if (d.type === 'chip') {
        ctx.fillStyle = 'rgba(10,14,30,0.45)';
        ctx.fillRect(d.x, d.y, d.w, d.h);
        ctx.strokeStyle = 'rgba(34,228,255,0.14)'; ctx.lineWidth = 1.5;
        ctx.strokeRect(d.x + 0.5, d.y + 0.5, d.w - 1, d.h - 1);
        // Pattes de la puce
        ctx.beginPath();
        for (let px = d.x + 6; px < d.x + d.w - 3; px += 8) {
          ctx.moveTo(px, d.y); ctx.lineTo(px, d.y - 6);
          ctx.moveTo(px, d.y + d.h); ctx.lineTo(px, d.y + d.h + 6);
        }
        ctx.stroke();
      }
    }
  }
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';

  // 2. Ravins (au ras du sol)
  for (const c of visible) for (const o of c.obstacles) if (o.kind === 'ravine') drawRavine(o);

  // 3. Ombres puis caisses et murs
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (const c of visible) for (const o of c.obstacles) if (o.solid) { boxPath(o, o.x + 6, o.y + 8); ctx.fill(); }
  for (const c of visible) {
    for (const o of c.obstacles) {
      if (o.kind === 'crate') drawCrate(o);
      else if (o.kind === 'wall') drawWall(o);
    }
  }
}

function drawRavine(o) {
  // Bord rocheux
  ctx.beginPath();
  for (let i = 0; i < o.edge.length; i++) {
    const [px, py] = o.edge[i];
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#05060a';
  ctx.fill();
  ctx.strokeStyle = '#3d4352';
  ctx.lineWidth = 5;
  ctx.stroke();
  // Profondeur : dégradé vers le centre
  const g = ctx.createLinearGradient(o.x, o.y, o.x, o.y + o.h);
  g.addColorStop(0, 'rgba(70,80,110,0.35)');
  g.addColorStop(0.35, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fill();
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
  ctx.fillStyle = '#8d6e63';
  boxPath(o, x, y); ctx.fill();
  ctx.strokeStyle = '#3e2723';
  ctx.lineWidth = 3;
  boxPath(o, x, y, 1.5); ctx.stroke();
  // Planches en croix
  ctx.strokeStyle = '#5d4037';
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
  ctx.fillStyle = `rgba(30, 15, 5, ${0.1 + k * 0.25})`;
  ctx.fillRect(x, y, w, h);
  if (o.hits >= 3) { // coin arraché
    ctx.fillStyle = '#2b1a12';
    ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w - w * 0.3, y); ctx.lineTo(x + w - w * 0.12, y + h * 0.14); ctx.lineTo(x + w, y + h * 0.3); ctx.closePath(); ctx.fill();
  }
  if (o.hits >= 4) {
    ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + h - h * 0.26); ctx.lineTo(x + w * 0.12, y + h - h * 0.1); ctx.lineTo(x + w * 0.24, y + h); ctx.closePath(); ctx.fill();
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const pts of o.cracks || []) {
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.strokeStyle = 'rgba(255, 220, 180, .22)'; ctx.lineWidth = 3.4; ctx.stroke(); // bord clair du bois fendu
    ctx.strokeStyle = '#21130b'; ctx.lineWidth = 1.8; ctx.stroke();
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
