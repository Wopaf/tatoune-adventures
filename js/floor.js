'use strict';

/* =====================================================================
 *  Sol de la carte : style labo, marquages et objets décoratifs
 *
 *  Performance : le sol de chaque zone (CHUNK) est dessiné UNE SEULE FOIS
 *  dans une petite image en mémoire (FLOOR_RES), puis simplement collé à
 *  chaque image. Le décor peut donc être riche sans rien coûter en jeu.
 *  Seules les FLOOR_CACHE images les plus récentes sont gardées (les autres
 *  sont réutilisées) : environ 1 Mo chacune. Aucun flou.
 *  Rien n'y est animé.
 *
 *  Un seul style : le labo (bleu, pistes de circuit, dalles, flèches…).
 * ===================================================================== */
const FLOOR_RES = 0.75;      // résolution des images du sol (1 = pleine résolution)
const FLOOR_CACHE = 24;      // images du sol gardées au plus (≈ 0,9 Mo chacune)
const FLOOR_PER_FRAME = 3;   // images du sol dessinées au plus par image de jeu (évite les à-coups)
const FLOOR_GRID = 64;       // pas de la grille (le même qu'avant)

const FLOOR_THEMES = {
  lab: {
    base: '#14161c', grid: 'rgba(255,255,255,0.045)', accent: '#22e4ff',
    trace: ['rgba(34,228,255,0.11)', 'rgba(255,46,136,0.13)'],
    // poids de chaque marquage
    mix: { plate: 3, vent: 2, arrow: 2, logo: 0.6, crack: 1, scorch: 0.6, manhole: 1, screen: 1, hazard: 0.6, puddle: 0.3, barrel: 0.3, debris: 1 },
    traces: [4, 7],
  },
};
// Style du sol : le labo partout
const floorThemeKey = () => 'lab';

/* ---------- Génération (appelée par generateChunk, avec le même générateur : zone identique à chaque retour) ---------- */
function generateFloorDecor(rng, ox, oy, cx, cy, obstacles) {
  const R = (a, b) => a + rng() * (b - a);
  const theme = floorThemeKey(cx, cy), T = FLOOR_THEMES[theme];
  const decor = [];
  const M = 24; // marge : rien ne déborde de la zone (sinon coupé au bord de l'image)

  // Place libre (pas sur un obstacle) pour un objet de rayon r
  const free = (x, y, r) => {
    for (const o of obstacles) {
      const pad = r + (o.kind === 'coil' ? 40 : 12);
      if (x > o.x - pad && x < o.x + o.w + pad && y > o.y - pad && y < o.y + o.h + pad) return false;
    }
    return true;
  };
  const spot = (r, tries = 8) => {
    for (let i = 0; i < tries; i++) {
      const x = R(ox + M + r, ox + CHUNK - M - r), y = R(oy + M + r, oy + CHUNK - M - r);
      if (free(x, y, r)) return [x, y];
    }
    return null;
  };

  // 1. Pistes de circuit imprimé, gardées à l'intérieur de la zone
  const G8 = 20, snap = v => Math.round(v / G8) * G8;
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const inside = (x, y) => x >= ox + M && x <= ox + CHUNK - M && y >= oy + M && y <= oy + CHUNK - M;
  const nt = T.traces[0] + Math.floor(rng() * (T.traces[1] - T.traces[0] + 1));
  for (let i = 0; i < nt; i++) {
    let x = snap(R(ox + 60, ox + CHUNK - 60)), y = snap(R(oy + 60, oy + CHUNK - 60));
    let d = Math.floor(rng() * 4);
    const pts = [[x, y]];
    const segs = 2 + Math.floor(rng() * 3);
    for (let k = 0; k < segs; k++) {
      let len = G8 * (2 + Math.floor(rng() * 6));
      while (len > G8 && !inside(x + DIRS[d][0] * len, y + DIRS[d][1] * len)) len -= G8; // raccourcie au bord
      if (!inside(x + DIRS[d][0] * len, y + DIRS[d][1] * len)) break;
      x += DIRS[d][0] * len; y += DIRS[d][1] * len;
      pts.push([x, y]);
      if (k < segs - 1) { // coude à 45° puis nouvelle direction à 90°
        const nd = (d + (rng() < 0.5 ? 1 : 3)) % 4;
        const nx = x + (DIRS[d][0] + DIRS[nd][0]) * G8, ny = y + (DIRS[d][1] + DIRS[nd][1]) * G8;
        if (!inside(nx, ny)) break;
        x = nx; y = ny; pts.push([x, y]);
        d = nd;
      }
    }
    if (pts.length < 2) continue;
    const end = rng() < 0.5 ? 'pad' : 'via', col = rng() < 0.25 ? 1 : 0;
    decor.push({ type: 'trace', pts, end, col, w: rng() < 0.3 ? 4 : 2.5 });
  }

  // 2. Marquages et objets, tirés selon l'ambiance du quartier
  const kinds = Object.keys(T.mix), total = kinds.reduce((s, k) => s + T.mix[k], 0);
  const pickKind = () => { let v = rng() * total; for (const k of kinds) if ((v -= T.mix[k]) <= 0) return k; return kinds[0]; };
  const n = 4 + Math.floor(rng() * 4);
  for (let i = 0; i < n; i++) {
    const kind = pickKind();
    const size = { plate: 70, vent: 40, arrow: 30, logo: 50, crack: 40, scorch: 40, manhole: 26, screen: 30, hazard: 60, puddle: 40, barrel: 22, debris: 30 }[kind];
    const p = spot(size);
    if (!p) continue;
    const [x, y] = p;
    const it = { type: kind, x, y, seed: (rng() * 1e9) | 0 };
    if (kind === 'plate') { it.w = snap(R(80, 160)); it.h = snap(R(60, 120)); it.x = snap(x - it.w / 2); it.y = snap(y - it.h / 2); }
    if (kind === 'vent') { it.w = snap(R(40, 80)); it.h = snap(R(30, 50)); if (rng() < 0.5) [it.w, it.h] = [it.h, it.w]; }
    if (kind === 'hazard') { it.w = R(70, 130); it.h = R(16, 26); if (rng() < 0.5) [it.w, it.h] = [it.h, it.w]; }
    if (kind === 'arrow') { it.a = Math.floor(rng() * 4) * Math.PI / 2; it.n = 1 + Math.floor(rng() * 3); }
    if (kind === 'screen' || kind === 'barrel') it.a = R(-0.6, 0.6);
    if (kind === 'barrel') it.lying = rng() < 0.5;
    decor.push(it);
  }

  // 3. Abords des obstacles : marquage « danger » autour des bobines Tesla, éboulis au bord des ravins
  for (const o of obstacles) {
    if (o.kind === 'coil') decor.push({ type: 'coilmark', x: o.cx, y: o.cy });
    if (o.kind === 'ravine') {
      const pebbles = [];
      const k = Math.round((o.w + o.h) / 26);
      for (let i = 0; i < k; i++) {
        const side = Math.floor(rng() * 4), t = rng(), off = R(6, 18);
        const px = side === 0 ? o.x + t * o.w : side === 1 ? o.x + o.w + off : side === 2 ? o.x + t * o.w : o.x - off;
        const py = side === 0 ? o.y - off : side === 1 ? o.y + t * o.h : side === 2 ? o.y + o.h + off : o.y + t * o.h;
        if (px > ox + 6 && px < ox + CHUNK - 6 && py > oy + 6 && py < oy + CHUNK - 6) pebbles.push([px, py, R(2, 4.5)]);
      }
      decor.push({ type: 'rubble', pebbles });
    }
  }
  return { theme, decor };
}

/* ---------- Images du sol (une par zone, gardées dans un petit cache) ---------- */
const FLOOR = { used: [], pool: [], drawnThisFrame: 0 };

function floorCanvas() {
  const c = FLOOR.pool.pop() || document.createElement('canvas');
  c.width = c.height = Math.round(CHUNK * FLOOR_RES);
  return c;
}
function resetFloorCache() {
  for (const ch of FLOOR.used) { if (ch.floor) FLOOR.pool.push(ch.floor); ch.floor = null; }
  FLOOR.used.length = 0;
}
// Image du sol d'une zone : dessinée au premier passage (au plus FLOOR_PER_FRAME par image), puis réutilisée
function chunkFloor(ch, cap) {
  if (ch.floor) {
    const i = FLOOR.used.indexOf(ch);
    if (i !== FLOOR.used.length - 1) { FLOOR.used.splice(i, 1); FLOOR.used.push(ch); } // la plus récente à la fin
    return ch.floor;
  }
  if (FLOOR.drawnThisFrame >= FLOOR_PER_FRAME) return null;
  FLOOR.drawnThisFrame++;
  while (FLOOR.used.length >= cap) { const old = FLOOR.used.shift(); if (old.floor) FLOOR.pool.push(old.floor); old.floor = null; }
  const c = floorCanvas();
  const g = c.getContext('2d');
  const saved = ctx;
  ctx = g; // les fonctions de dessin utilisent le contexte global
  try {
    g.setTransform(FLOOR_RES, 0, 0, FLOOR_RES, -ch.cx * CHUNK * FLOOR_RES, -ch.cy * CHUNK * FLOOR_RES);
    paintFloor(ch);
  } finally {
    ctx = saved;
  }
  ch.floor = c;
  FLOOR.used.push(ch);
  return c;
}

// Dessin complet du sol d'une zone, en coordonnées du monde
function paintFloor(ch) {
  const ox = ch.cx * CHUNK, oy = ch.cy * CHUNK, T = FLOOR_THEMES[ch.theme || 'lab'];
  ctx.fillStyle = T.base;
  ctx.fillRect(ox, oy, CHUNK, CHUNK);
  // Grille
  ctx.strokeStyle = T.grid; ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let k = 0; k < CHUNK; k += FLOOR_GRID) { ctx.moveTo(ox + k, oy); ctx.lineTo(ox + k, oy + CHUNK); ctx.moveTo(ox, oy + k); ctx.lineTo(ox + CHUNK, oy + k); }
  ctx.stroke();
  // Marquages (les grands d'abord, les petits par-dessus)
  const order = ['plate', 'hazard', 'logo', 'vent', 'manhole', 'scorch', 'puddle', 'trace', 'arrow', 'crack', 'debris', 'coilmark', 'screen', 'barrel'];
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const type of order) for (const d of ch.decor) if (d.type === type) FLOOR_DRAW[type](d, T);
  // Ravins (immobiles : dessinés une fois avec le sol) et leurs éboulis
  for (const d of ch.decor) if (d.type === 'rubble') FLOOR_DRAW.rubble(d, T);
  for (const o of ch.obstacles) if (o.kind === 'ravine') drawRavine(o);
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
}

// Petit générateur local pour les détails d'un marquage (fissures, débris…) : toujours identiques
const floorRng = s => seededRng(s);
const rgba = (hex, a) => {
  const v = parseInt(hex.slice(1), 16);
  return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${a})`;
};

const FLOOR_DRAW = {
  trace(d, T) {
    const col = T.trace[d.col];
    ctx.strokeStyle = col; ctx.lineWidth = d.w;
    ctx.beginPath(); ctx.moveTo(d.pts[0][0], d.pts[0][1]);
    for (let k = 1; k < d.pts.length; k++) ctx.lineTo(d.pts[k][0], d.pts[k][1]);
    ctx.stroke();
    const [sx, sy] = d.pts[0], [ex, ey] = d.pts[d.pts.length - 1];
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(sx, sy, d.w + 1.5, 0, TAU); ctx.fill();
    if (d.end === 'pad') { ctx.beginPath(); ctx.arc(ex, ey, d.w + 3.5, 0, TAU); ctx.fill(); }
    else { ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ex, ey, d.w + 3, 0, TAU); ctx.stroke(); }
  },
  // Dalle métallique plus sombre, joints et boulons aux coins
  plate(d) {
    ctx.fillStyle = 'rgba(255,255,255,0.022)';
    ctx.beginPath(); ctx.roundRect(d.x, d.y, d.w, d.h, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.04)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(d.x + 3, d.y + 2); ctx.lineTo(d.x + d.w - 3, d.y + 2); ctx.stroke(); // arête éclairée
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    for (const [bx, by] of [[d.x + 7, d.y + 7], [d.x + d.w - 7, d.y + 7], [d.x + 7, d.y + d.h - 7], [d.x + d.w - 7, d.y + d.h - 7]]) {
      ctx.beginPath(); ctx.arc(bx, by, 2.2, 0, TAU); ctx.fill();
    }
  },
  // Grille d'aération : cadre et lamelles
  vent(d) {
    const x = d.x - d.w / 2, y = d.y - d.h / 2, horiz = d.w >= d.h;
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath(); ctx.roundRect(x, y, d.w, d.h, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 2;
    ctx.beginPath();
    if (horiz) for (let k = x + 7; k < x + d.w - 4; k += 7) { ctx.moveTo(k, y + 4); ctx.lineTo(k, y + d.h - 4); }
    else for (let k = y + 7; k < y + d.h - 4; k += 7) { ctx.moveTo(x + 4, k); ctx.lineTo(x + d.w - 4, k); }
    ctx.stroke();
  },
  // Plaque d'égout ronde
  manhole(d) {
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath(); ctx.arc(d.x, d.y, 24, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(d.x, d.y, 19, 0, TAU); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = -18; k <= 18; k += 6) { ctx.moveTo(d.x + k, d.y - 20); ctx.lineTo(d.x + k, d.y + 20); ctx.moveTo(d.x - 20, d.y + k); ctx.lineTo(d.x + 20, d.y + k); }
    ctx.stroke(); ctx.restore();
  },
  // Bande « danger » à rayures (couleur du quartier et noir)
  hazard(d, T) {
    const x = d.x - d.w / 2, y = d.y - d.h / 2;
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x, y, d.w, d.h, 3); ctx.clip();
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x, y, d.w, d.h);
    ctx.strokeStyle = 'rgba(255,194,31,0.2)'; ctx.lineWidth = 7;
    ctx.beginPath();
    for (let k = -d.h - d.w; k < d.w + d.h; k += 18) { ctx.moveTo(x + k, y + d.h + 4); ctx.lineTo(x + k + d.h + 8, y - 4); }
    ctx.stroke(); ctx.restore();
  },
  // Flèches peintes au sol (1 à 3 chevrons)
  arrow(d, T) {
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a);
    ctx.strokeStyle = rgba(T.accent, 0.13); ctx.lineWidth = 6;
    for (let i = 0; i < d.n; i++) {
      const o = (i - (d.n - 1) / 2) * 16;
      ctx.beginPath(); ctx.moveTo(o - 7, -13); ctx.lineTo(o + 7, 0); ctx.lineTo(o - 7, 13); ctx.stroke();
    }
    ctx.restore();
  },
  // Logo « V » de Valentin peint au sol
  logo(d, T) {
    ctx.strokeStyle = rgba(T.accent, 0.1); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(d.x, d.y, 38, 0, TAU); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(d.x, d.y, 30, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(T.accent, 0.14); ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(d.x - 16, d.y - 14); ctx.lineTo(d.x, d.y + 16); ctx.lineTo(d.x + 16, d.y - 14); ctx.stroke();
  },
  // Fissure : trait sombre qui serpente, avec une ou deux branches
  crack(d) {
    const r = floorRng(d.seed);
    const line = (x, y, a, n, len) => {
      const pts = [[x, y]];
      for (let i = 0; i < n; i++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * len; y += Math.sin(a) * len; pts.push([x, y]); }
      ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.strokeStyle = 'rgba(255,255,255,0.035)'; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
      return pts;
    };
    const a = r() * TAU, pts = line(d.x, d.y, a, 5, 9);
    const [bx, by] = pts[2]; line(bx, by, a + (r() < 0.5 ? 0.9 : -0.9), 3, 7);
  },
  // Trace de brûlé : tache sombre aux bords doux (dégradé, dessiné une seule fois)
  scorch(d) {
    const g = ctx.createRadialGradient(d.x, d.y, 2, d.x, d.y, 38);
    g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(0.6, 'rgba(10,6,4,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(d.x, d.y, 38, 0, TAU); ctx.fill();
  },
  // Flaque d'huile noire, avec un reflet
  puddle(d) {
    const r = floorRng(d.seed);
    const blobs = Array.from({ length: 4 }, () => [d.x + (r() - 0.5) * 34, d.y + (r() - 0.5) * 22, 10 + r() * 12]);
    ctx.fillStyle = 'rgba(2,2,4,0.6)';
    ctx.beginPath(); for (const [x, y, s] of blobs) { ctx.moveTo(x + s, y); ctx.arc(x, y, s, 0, TAU); } ctx.fill();
    ctx.strokeStyle = 'rgba(150,170,255,0.12)'; ctx.lineWidth = 2;
    const [x, y, s] = blobs[0]; ctx.beginPath(); ctx.arc(x, y, s * 0.6, -2.4, -1.4); ctx.stroke();
  },
  // Débris : boulons, éclats de métal
  debris(d) {
    const r = floorRng(d.seed);
    for (let i = 0; i < 9; i++) {
      const x = d.x + (r() - 0.5) * 50, y = d.y + (r() - 0.5) * 36;
      ctx.fillStyle = r() < 0.5 ? 'rgba(160,170,190,0.16)' : 'rgba(0,0,0,0.4)';
      if (r() < 0.5) { ctx.beginPath(); ctx.arc(x, y, 1.5 + r() * 2, 0, TAU); ctx.fill(); }
      else { ctx.save(); ctx.translate(x, y); ctx.rotate(r() * TAU); ctx.fillRect(-4, -1.5, 8, 3); ctx.restore(); }
    }
  },
  // Marquage autour d'une bobine Tesla : anneau à rayures « danger »
  coilmark(d) {
    ctx.save();
    ctx.lineWidth = 8;
    ctx.setLineDash([10, 10]);
    ctx.strokeStyle = 'rgba(255,194,31,0.22)'; ctx.beginPath(); ctx.arc(d.x, d.y + 4, 34, 0, TAU); ctx.stroke();
    ctx.lineDashOffset = 10; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.stroke();
    ctx.restore();
  },
  // Éboulis au bord d'un ravin
  rubble(d) {
    for (const [x, y, s] of d.pebbles) {
      ctx.fillStyle = '#2b303c'; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.arc(x - s * 0.3, y - s * 0.3, s * 0.45, 0, TAU); ctx.fill();
    }
  },
  // Écran cassé posé au sol
  screen(d, T) {
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.roundRect(-22, -12, 48, 32, 4); ctx.fill(); // ombre
    ctx.fillStyle = '#1b2030'; ctx.beginPath(); ctx.roundRect(-24, -16, 48, 30, 4); ctx.fill();
    ctx.strokeStyle = '#0b0d14'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#070912'; ctx.fillRect(-20, -12, 40, 22);
    ctx.fillStyle = rgba(T.accent, 0.16); ctx.fillRect(-20, -12, 18, 22); // reste d'image
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(4, -2); ctx.lineTo(-8, -12); ctx.moveTo(4, -2); ctx.lineTo(18, -9); ctx.moveTo(4, -2); ctx.lineTo(10, 10); ctx.moveTo(4, -2); ctx.lineTo(-12, 8); ctx.stroke(); // verre fêlé
    ctx.restore();
  },
  // Baril : debout (vu de dessus) ou couché
  barrel(d, T) {
    const body = '#3a4a66';
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    if (d.lying) {
      ctx.beginPath(); ctx.roundRect(-18, -8, 40, 24, 8); ctx.fill();
      ctx.fillStyle = body; ctx.beginPath(); ctx.roundRect(-20, -12, 40, 24, 8); ctx.fill();
      ctx.strokeStyle = '#0b0d14'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-8, -12); ctx.lineTo(-8, 12); ctx.moveTo(8, -12); ctx.lineTo(8, 12); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(-16, -9, 32, 3);
    } else {
      ctx.beginPath(); ctx.arc(4, 5, 15, 0, TAU); ctx.fill();
      ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#0b0d14'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 11, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(5, -4, 2.5, 0, TAU); ctx.fill(); // bouchon
      ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 13, -2.6, -1.6); ctx.stroke();
    }
    ctx.restore();
  },
};

/* ---------- Dessin en jeu ---------- */
// Sol des zones visibles (images en cache) ; une zone pas encore prête : fond et grille simples pour cette image
function drawFloors(visible) {
  FLOOR.drawnThisFrame = 0;
  const cap = Math.max(FLOOR_CACHE, visible.length + 6);
  for (const ch of visible) {
    const ox = ch.cx * CHUNK, oy = ch.cy * CHUNK;
    const img = chunkFloor(ch, cap);
    if (img) { ctx.drawImage(img, ox, oy, CHUNK + 1, CHUNK + 1); continue; } // +1 : pas de fine ligne entre deux zones
    const T = FLOOR_THEMES[ch.theme || 'lab'];
    ctx.fillStyle = T.base; ctx.fillRect(ox, oy, CHUNK + 1, CHUNK + 1);
    ctx.strokeStyle = T.grid; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let k = 0; k < CHUNK; k += FLOOR_GRID) { ctx.moveTo(ox + k, oy); ctx.lineTo(ox + k, oy + CHUNK); ctx.moveTo(ox, oy + k); ctx.lineTo(ox + CHUNK, oy + k); }
    ctx.stroke();
    for (const o of ch.obstacles) if (o.kind === 'ravine') drawRavine(o);
  }
}
