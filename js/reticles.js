'use strict';

/* =====================================================================
 *  Réticules de visée (curseur en jeu)
 *  La « Croix » est offerte ; les autres s'achètent à la boutique et se choisissent
 *  sur la page Personnages. En jeu, drawReticle (game.js) appelle draw() du réticule équipé.
 *
 *  draw(g, o) dessine autour de l'origine (centre du réticule) :
 *    o.gap   : écart au centre (grandit avec la dispersion de l'arme et à chaque tir)
 *    o.arm   : longueur de référence des branches
 *    o.color : couleur (celle de l'arme, rouge quand un tir touche)
 *    o.t     : temps (s), disponible pour les animations (aucun réticule ne tourne)
 *  Tous les traits ont un contour noir dessous, pour rester lisibles sur n'importe quel fond.
 * ===================================================================== */
const RET_OUT = '#05060d';

// Trace path() deux fois : noir épais dessous, couleur par-dessus
function retStroke(g, color, path, w = 3) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = RET_OUT; g.lineWidth = w + 3; path(); g.stroke();
  g.strokeStyle = color; g.lineWidth = w; path(); g.stroke();
}
// Point central blanc cerclé de noir
function retDot(g, r = 1.8, color = '#ffffff') {
  g.fillStyle = RET_OUT; g.beginPath(); g.arc(0, 0, r + 1.4, 0, TAU); g.fill();
  g.fillStyle = color; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
}
// Polygone régulier (n côtés, rayon R, rotation rot)
function retPoly(g, n, R, rot = 0) {
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + i * TAU / n;
    g.lineTo(Math.cos(a) * R, Math.sin(a) * R);
  }
  g.closePath();
}
// Branches droites aux angles donnés, de r1 à r2
function retArms(g, angles, r1, r2) {
  g.beginPath();
  for (const a of angles) {
    const c = Math.cos(a), s = Math.sin(a);
    g.moveTo(c * r1, s * r1); g.lineTo(c * r2, s * r2);
  }
}
const RET_CROSS = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
const RET_DIAG = RET_CROSS.map(a => a + Math.PI / 4);

const RETICLES = [
  {
    id: 'classic', name: 'Croix', price: 0,
    desc: 'Le réticule de base : quatre branches et un point central. Simple et efficace.',
    draw(g, o) {
      retStroke(g, o.color, () => retArms(g, RET_CROSS, o.gap, o.gap + o.arm));
      retDot(g);
    },
  },
  {
    id: 'dot', name: 'Point laser', price: 150,
    desc: 'Un gros point lumineux entouré d\'un fin cercle. Minimaliste, il ne cache rien.',
    draw(g, o) {
      retStroke(g, o.color, () => { g.beginPath(); g.arc(0, 0, o.gap * 0.6 + 5, 0, TAU); }, 1.6);
      retDot(g, 3.4, o.color);
    },
  },
  {
    id: 'ring', name: 'Anneau', price: 200,
    desc: 'Un cercle net autour du point de visée : on voit tout de suite la dispersion de l\'arme.',
    draw(g, o) {
      retStroke(g, o.color, () => { g.beginPath(); g.arc(0, 0, o.gap + 4, 0, TAU); });
      retDot(g);
    },
  },
  {
    id: 'chevrons', name: 'Chevrons', price: 250,
    desc: 'Quatre chevrons en diagonale pointés vers la cible.',
    draw(g, o) {
      retStroke(g, o.color, () => {
        g.beginPath();
        for (const a of RET_DIAG) {
          const tip = o.gap, wing = o.gap + o.arm * 0.8, s = 0.42;
          g.moveTo(Math.cos(a - s) * wing, Math.sin(a - s) * wing);
          g.lineTo(Math.cos(a) * tip, Math.sin(a) * tip);
          g.lineTo(Math.cos(a + s) * wing, Math.sin(a + s) * wing);
        }
      });
      retDot(g);
    },
  },
  {
    id: 'brackets', name: 'Crochets', price: 250,
    desc: 'Quatre coins de cadre, comme un viseur de caméra qui fait la mise au point.',
    draw(g, o) {
      const h = o.gap + 5, l = o.arm * 0.7;
      retStroke(g, o.color, () => {
        g.beginPath();
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          g.moveTo(sx * h, sy * (h - l)); g.lineTo(sx * h, sy * h); g.lineTo(sx * (h - l), sy * h);
        }
      });
      retDot(g);
    },
  },
  {
    id: 'diamond', name: 'Losange', price: 300,
    desc: 'Un losange néon, dans le style des gadgets. Il s\'ouvre à chaque tir.',
    draw(g, o) {
      retStroke(g, o.color, () => retPoly(g, 4, o.gap + 7, -Math.PI / 2));
      retDot(g);
    },
  },
  {
    id: 'trident', name: 'Trident', price: 300,
    desc: 'Trois branches seulement, dont une vers le haut : la cible reste bien dégagée.',
    draw(g, o) {
      const angles = [-Math.PI / 2, Math.PI / 6, Math.PI * 5 / 6];
      retStroke(g, o.color, () => retArms(g, angles, o.gap, o.gap + o.arm));
      retDot(g);
    },
  },
  {
    id: 'scope', name: 'Lunette', price: 400,
    desc: 'Un viseur de sniper : grand cercle, croix fine à l\'intérieur et repères à l\'extérieur.',
    draw(g, o) {
      const R = o.gap + o.arm + 2;
      retStroke(g, o.color, () => { g.beginPath(); g.arc(0, 0, R, 0, TAU); }, 2);
      retStroke(g, o.color, () => retArms(g, RET_CROSS, o.gap * 0.5 + 3, R), 1.6);
      retStroke(g, o.color, () => retArms(g, RET_CROSS, R + 3, R + 7), 2);
      retDot(g, 1.4);
    },
  },
  {
    id: 'star', name: 'Étoile', price: 450,
    desc: 'Une étoile à quatre branches autour du point de visée.',
    draw(g, o) {
      const R = o.gap + o.arm, r = o.gap * 0.45 + 3, rot = -Math.PI / 2; // pointe vers le haut, fixe
      retStroke(g, o.color, () => {
        g.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = rot + i * Math.PI / 4, rr = i % 2 ? r : R;
          g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        g.closePath();
      }, 2.4);
      retDot(g);
    },
  },
  {
    id: 'hex', name: 'Hexagone', price: 500,
    desc: 'Un hexagone tech autour du point de visée.',
    draw(g, o) {
      retStroke(g, o.color, () => retPoly(g, 6, o.gap + 7, 0), 2.6);
      retStroke(g, o.color, () => retArms(g, [0, Math.PI], o.gap + 7, o.gap + 12), 2.6);
      retDot(g);
    },
  },
  {
    id: 'bullseye', name: 'Cible', price: 600,
    desc: 'Deux anneaux concentriques et un point rouge au centre, comme une vraie cible.',
    draw(g, o) {
      retStroke(g, o.color, () => { g.beginPath(); g.arc(0, 0, o.gap + 3, 0, TAU); }, 2.2);
      retStroke(g, o.color, () => { g.beginPath(); g.arc(0, 0, o.gap + o.arm + 1, 0, TAU); }, 2.2);
      retDot(g, 2.4, '#ff1744');
    },
  },
  {
    id: 'holo', name: 'Viseur holo', price: 550,
    desc: 'Un viseur de pilote futuriste : deux arcs latéraux, des graduations en haut et en bas, un losange au centre.',
    draw(g, o) {
      const R = o.gap + 5;
      retStroke(g, o.color, () => {
        g.beginPath(); g.arc(0, 0, R, -0.65, 0.65);
        g.moveTo(Math.cos(Math.PI - 0.65) * R, Math.sin(Math.PI - 0.65) * R);
        g.arc(0, 0, R, Math.PI - 0.65, Math.PI + 0.65);
      }, 2.2);
      retStroke(g, o.color, () => retArms(g, [-Math.PI / 2, Math.PI / 2], o.gap + 1, o.gap + 1 + o.arm * 0.8), 2.2);
      retStroke(g, o.color, () => retArms(g, [0, Math.PI], R + 3, R + 7), 2.2);
      retStroke(g, o.color, () => retPoly(g, 4, 3.2, 0), 1.6);
    },
  },
];

const DEFAULT_RETICLE = 'classic';
const reticleById = id => RETICLES.find(r => r.id === id) || null;
const isReticleOwned = r => r.id === DEFAULT_RETICLE || SAVE.reticles.includes(r.id);
const equippedReticle = () => {
  const r = reticleById(SAVE.reticle);
  return r && isReticleOwned(r) ? r : reticleById(DEFAULT_RETICLE);
};

function buyReticle(r) {
  if (isReticleOwned(r) || SAVE.coins < r.price) return false;
  SAVE.coins -= r.price;
  SAVE.reticles.push(r.id);
  persist();
  return true;
}

function equipReticle(id) {
  SAVE.reticle = id || DEFAULT_RETICLE;
  persist();
}

/* Icône d'un réticule dans un canvas (boutique, page Personnages, fenêtre de choix).
 * Dessiné dans un repère de 60 px mis à l'échelle, avec une couleur fixe (cyan). */
function drawReticleIcon(canvas, r, size, color = '#ffffff') {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = size * dpr; canvas.height = size * dpr;
  canvas.style.width = size + 'px'; canvas.style.height = size + 'px';
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, size, size);
  g.save();
  g.translate(size / 2, size / 2);
  g.scale(size / 60, size / 60);
  r.draw(g, { gap: 8, arm: 9, color, t: 0.4 });
  g.restore();
}
