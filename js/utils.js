'use strict';

const TAU = Math.PI * 2;

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

/* Changement d'onglet : la liste glisse un peu depuis la droite (onglet suivant) ou la gauche (précédent).
 * tabs : les boutons d'onglets ; isFrom / isTo : reconnaissent l'onglet quitté et l'onglet choisi (voir .tab-slide-* dans style.css) */
function tabSlide(list, tabs, isFrom, isTo) {
  const order = [...tabs], from = order.findIndex(isFrom), to = order.findIndex(isTo);
  if (from === to) return; // même onglet : rien ne bouge
  const dir = to > from ? 'r' : 'l';
  list.classList.remove('tab-slide-l', 'tab-slide-r');
  void list.offsetWidth; // relance l'animation
  list.classList.add('tab-slide-' + dir);
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return dx * dx + dy * dy;
}

function weightedPick(items, weightFn) {
  let total = 0;
  for (const it of items) total += weightFn(it);
  let r = Math.random() * total;
  for (const it of items) {
    r -= weightFn(it);
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}

// Nombre à virgule, à la française (1,25)
const frNum = (v, d = 1) => v.toFixed(d).replace('.', ',');

function formatTime(s) {
  const m = Math.floor(s / 60), r = Math.floor(s % 60);
  return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}

/**
 * Grille spatiale pour accélérer les collisions.
 * Les objets sont rangés par leur centre ; `margin` doit couvrir le plus grand rayon.
 */
class SpatialGrid {
  constructor(cellSize, margin) {
    this.cs = cellSize;
    this.margin = margin;
    this.cells = new Map();
  }
  clear() { this.cells.clear(); }
  key(cx, cy) { return (cx + 32768) * 65536 + (cy + 32768); }
  insert(o) {
    const k = this.key(Math.floor(o.x / this.cs), Math.floor(o.y / this.cs));
    let c = this.cells.get(k);
    if (!c) { c = []; this.cells.set(k, c); }
    c.push(o);
  }
  query(x, y, r) {
    const out = [];
    const R = r + this.margin, cs = this.cs;
    const x0 = Math.floor((x - R) / cs), x1 = Math.floor((x + R) / cs);
    const y0 = Math.floor((y - R) / cs), y1 = Math.floor((y + R) / cs);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const c = this.cells.get(this.key(cx, cy));
        if (c) for (let i = 0; i < c.length; i++) out.push(c[i]);
      }
    }
    return out;
  }
}

/* Lueurs SANS flou : shadowBlur coûte très cher (recalculé à chaque image, pour chaque personnage),
 * surtout sur un petit portable. On l'imite avec des formes transparentes, presque gratuites.
 * glowStroke : repasse le tracé courant en trait large et transparent (à appeler AVANT le trait net) ;
 * glowDot    : deux disques transparents l'un dans l'autre, comme un halo autour d'un point lumineux. */
function glowStroke(color, width, alpha = 0.3) {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); ctx.restore();
}
function glowDot(x, y, R, color, alpha = 0.3) {
  ctx.save(); ctx.fillStyle = color;
  ctx.globalAlpha *= alpha * 0.6; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha /= 0.6; ctx.beginPath(); ctx.arc(x, y, R * 0.68, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
