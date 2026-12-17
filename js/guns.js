'use strict';

/* =====================================================================
 *  Dessins des armes futuristes : coque sombre, plaques blanches, contour épais
 *  et bandes lumineuses (halo) de la couleur de l'arme.
 *
 *  Repère d'une arme : x vers le bout du canon, y vers le bas,
 *  origine = haut de la poignée (là où se trouve la main), 1 unité ≈ une demi-arme courte.
 *  box : [x0, y0, x1, y1] = cadre du dessin, utilisé pour centrer l'icône.
 *  scale : taille en jeu (le pistolet est plus petit que le fusil de précision).
 * ===================================================================== */
const GUN_LINE = '#1a1a1a';

/* Petits outils de dessin (g = contexte, déjà mis à l'échelle en unités) */
function gunPoly(g, pts, fill) {
  g.fillStyle = fill;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath(); g.fill(); g.stroke();
}
function gunRect(g, x, y, w, h, fill, r = 0.03) {
  g.fillStyle = fill;
  g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); g.stroke();
}
function gunShine(g, x, y, w, h) { // reflet clair, sans contour
  g.fillStyle = 'rgba(255,255,255,.28)';
  g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill();
}
function gunGuard(g, cx, cy, r) { // pontet + détente
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI); g.stroke();
  g.beginPath(); g.moveTo(cx - r * 0.1, cy - r * 0.2); g.lineTo(cx - r * 0.35, cy + r * 0.55); g.stroke();
}
function gunGrain(g, pts) { // rainures (bois, grip)
  g.save(); g.lineWidth *= 0.6; g.strokeStyle = 'rgba(0,0,0,.35)';
  for (const [x0, y0, x1, y1] of pts) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  g.restore();
}

/* Couleurs communes : coque sombre, plaques claires, pièces mécaniques */
const GUN_DARK = '#2a2e45', GUN_MID = '#41476b', GUN_PLATE = '#dfe6f5', GUN_DEEP = '#171a2b';

/* Bande lumineuse (couleur de l'arme) avec halo */
function gunGlow(g, x, y, w, h, c) {
  g.save();
  g.shadowColor = c; g.shadowBlur = 14;
  g.fillStyle = c;
  g.beginPath(); g.roundRect(x, y, w, h, Math.min(w, h) / 2); g.fill();
  g.restore();
  g.save(); g.fillStyle = 'rgba(255,255,255,.6)';
  g.beginPath(); g.roundRect(x + w * 0.1, y + h * 0.2, w * 0.8, h * 0.3, h * 0.15); g.fill();
  g.restore();
}
/* Cellule d'énergie ronde */
function gunCell(g, x, y, r, c) {
  g.fillStyle = GUN_DEEP; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke();
  g.save(); g.shadowColor = c; g.shadowBlur = 12; g.fillStyle = c;
  g.beginPath(); g.arc(x, y, r * 0.55, 0, TAU); g.fill(); g.restore();
  g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(x - r * 0.18, y - r * 0.18, r * 0.18, 0, TAU); g.fill();
}

const GUN_DRAW = {
  // Pistolet Blaster : pistolet compact, plaque blanche, canon à anneau lumineux
  pistol: {
    box: [-0.52, -0.56, 0.98, 0.62], scale: 0.9,
    draw(g, c) {
      gunPoly(g, [[-0.40, -0.12], [0.02, -0.12], [-0.08, 0.58], [-0.50, 0.55]], GUN_DARK);
      gunGlow(g, -0.36, 0.12, 0.3, 0.07, c);
      gunGuard(g, 0.14, -0.06, 0.14);
      gunPoly(g, [[-0.5, -0.46], [0.62, -0.46], [0.78, -0.32], [0.62, -0.1], [-0.5, -0.1]], GUN_PLATE);
      gunShine(g, -0.44, -0.42, 1.0, 0.06);
      gunRect(g, -0.5, -0.24, 1.12, 0.14, GUN_MID, 0.04);
      gunGlow(g, -0.3, -0.33, 0.72, 0.06, c);
      gunRect(g, 0.7, -0.36, 0.26, 0.22, GUN_DARK, 0.05);
      gunGlow(g, 0.9, -0.34, 0.06, 0.18, c);
    },
  },
  // Disperseur Ionique : canon large à 3 bouches, bobines ioniques
  shotgun: {
    box: [-1.12, -0.5, 1.12, 0.34], scale: 1.15,
    draw(g, c) {
      gunPoly(g, [[-0.42, -0.26], [-1.06, -0.22], [-1.1, 0.24], [-0.94, 0.28], [-0.36, 0.06]], GUN_DARK);
      gunGlow(g, -0.98, -0.06, 0.4, 0.07, c);
      gunGuard(g, -0.16, 0.04, 0.12);
      gunPoly(g, [[-0.52, -0.42], [0.9, -0.42], [1.06, -0.3], [1.06, 0.0], [-0.52, 0.0]], GUN_PLATE);
      gunShine(g, -0.46, -0.38, 1.3, 0.06);
      // Bobines
      for (const x of [0.06, 0.26, 0.46]) { gunRect(g, x, -0.48, 0.12, 0.54, GUN_MID, 0.04); gunGlow(g, x + 0.03, -0.38, 0.06, 0.34, c); }
      // Trois bouches
      for (const y of [-0.34, -0.21, -0.08]) gunRect(g, 0.98, y - 0.04, 0.14, 0.09, GUN_DEEP, 0.03);
      gunRect(g, -0.3, -0.16, 0.24, 0.12, GUN_DARK, 0.03);
    },
  },
  // Mitrailleur à Photons : corps anguleux, chargeur cellule, canon ventilé
  smg: {
    box: [-0.96, -0.56, 0.98, 0.7], scale: 0.95,
    draw(g, c) {
      gunPoly(g, [[-0.48, -0.3], [-0.92, -0.28], [-0.92, -0.02], [-0.5, -0.06]], GUN_MID);
      gunGlow(g, -0.86, -0.2, 0.3, 0.06, c);
      gunPoly(g, [[-0.38, -0.06], [-0.1, -0.06], [-0.18, 0.5], [-0.46, 0.47]], GUN_DARK);
      gunPoly(g, [[0.06, -0.04], [0.32, -0.04], [0.38, 0.62], [0.12, 0.66]], GUN_DARK);
      gunGlow(g, 0.16, 0.12, 0.13, 0.4, c);
      gunGuard(g, 0.0, 0.0, 0.08);
      gunPoly(g, [[-0.52, -0.46], [0.5, -0.46], [0.62, -0.3], [0.5, -0.02], [-0.52, -0.02]], GUN_PLATE);
      gunShine(g, -0.46, -0.42, 0.9, 0.06);
      gunRect(g, -0.3, -0.56, 0.46, 0.1, GUN_MID, 0.03);
      gunGlow(g, -0.4, -0.22, 0.6, 0.06, c);
      gunRect(g, 0.58, -0.34, 0.38, 0.16, GUN_DARK, 0.04);
      for (const x of [0.66, 0.76, 0.86]) gunRect(g, x, -0.32, 0.04, 0.12, GUN_DEEP, 0.01);
    },
  },
  // Sniper à Plasma : deux rails parallèles, lunette holographique, cellule arrière
  sniper: {
    box: [-1.16, -0.76, 1.24, 0.5], scale: 1.2,
    draw(g, c) {
      gunPoly(g, [[-0.4, -0.26], [-0.8, -0.34], [-1.12, -0.26], [-1.14, 0.22], [-0.98, 0.26], [-0.6, 0.06], [-0.4, 0.06]], GUN_DARK);
      gunGlow(g, -1.04, -0.1, 0.4, 0.06, c);
      gunPoly(g, [[-0.42, 0.0], [-0.18, 0.0], [-0.26, 0.46], [-0.5, 0.43]], GUN_MID);
      gunGuard(g, -0.06, 0.02, 0.1);
      gunRect(g, -0.5, -0.34, 0.84, 0.36, GUN_PLATE, 0.06);
      gunShine(g, -0.44, -0.3, 0.7, 0.05);
      gunCell(g, -0.28, -0.14, 0.11, c);
      // Rails
      gunRect(g, 0.3, -0.34, 0.92, 0.08, GUN_MID, 0.02);
      gunRect(g, 0.3, -0.08, 0.92, 0.08, GUN_MID, 0.02);
      gunGlow(g, 0.34, -0.22, 0.86, 0.06, c);
      for (const x of [0.5, 0.8, 1.08]) gunRect(g, x, -0.36, 0.06, 0.38, GUN_DARK, 0.01);
      // Lunette holographique
      gunRect(g, -0.2, -0.46, 0.06, 0.12, GUN_DARK, 0.01);
      gunRect(g, 0.1, -0.46, 0.06, 0.12, GUN_DARK, 0.01);
      gunRect(g, -0.4, -0.66, 0.66, 0.2, GUN_DARK, 0.08);
      g.save(); g.globalAlpha = 0.55; gunGlow(g, 0.22, -0.74, 0.05, 0.36, c); g.restore();
    },
  },
  // Lance-Plasma : gros canon bulbeux, réservoir de plasma visible
  grenade: {
    box: [-0.94, -0.58, 1.06, 0.52], scale: 1.1,
    draw(g, c) {
      gunPoly(g, [[-0.42, -0.2], [-0.86, -0.15], [-0.9, 0.22], [-0.74, 0.26], [-0.42, 0.06]], GUN_DARK);
      gunPoly(g, [[-0.42, 0.0], [-0.16, 0.0], [-0.24, 0.48], [-0.5, 0.45]], GUN_MID);
      gunGuard(g, -0.02, 0.04, 0.1);
      gunPoly(g, [[0.0, -0.46], [0.74, -0.5], [1.02, -0.36], [1.02, -0.02], [0.74, 0.08], [0.0, 0.0]], GUN_PLATE);
      gunShine(g, 0.06, -0.42, 0.8, 0.06);
      gunRect(g, 0.94, -0.34, 0.12, 0.3, GUN_DEEP, 0.04);
      gunGlow(g, 0.98, -0.28, 0.05, 0.18, c);
      gunRect(g, 0.5, 0.0, 0.14, 0.26, GUN_DARK, 0.03);
      // Réservoir de plasma
      g.fillStyle = GUN_DEEP; g.beginPath(); g.ellipse(-0.1, -0.24, 0.32, 0.26, 0, 0, TAU); g.fill(); g.stroke();
      g.save(); g.shadowColor = c; g.shadowBlur = 16; g.fillStyle = c;
      g.beginPath(); g.ellipse(-0.1, -0.24, 0.22, 0.17, 0, 0, TAU); g.fill(); g.restore();
      g.fillStyle = 'rgba(255,255,255,.65)'; g.beginPath(); g.ellipse(-0.17, -0.31, 0.08, 0.045, -0.4, 0, TAU); g.fill();
      gunGlow(g, 0.3, -0.3, 0.5, 0.06, c);
    },
  },
  // Arc Tesla : bobine centrale et deux électrodes en fourche
  tesla: {
    box: [-0.9, -0.66, 1.12, 0.52], scale: 1.05,
    draw(g, c) {
      gunPoly(g, [[-0.42, -0.2], [-0.84, -0.18], [-0.86, 0.16], [-0.42, 0.06]], GUN_DARK);
      gunPoly(g, [[-0.42, 0.0], [-0.16, 0.0], [-0.24, 0.48], [-0.5, 0.45]], GUN_MID);
      gunGuard(g, -0.02, 0.04, 0.1);
      gunRect(g, -0.5, -0.36, 0.7, 0.38, GUN_PLATE, 0.08);
      gunShine(g, -0.44, -0.32, 0.56, 0.05);
      // Bobine
      gunRect(g, 0.16, -0.46, 0.4, 0.56, GUN_MID, 0.06);
      for (const x of [0.22, 0.32, 0.42]) gunGlow(g, x, -0.42, 0.05, 0.48, c);
      // Fourche
      gunPoly(g, [[0.54, -0.36], [1.08, -0.6], [1.1, -0.48], [0.6, -0.2]], GUN_DARK);
      gunPoly(g, [[0.54, -0.02], [1.08, 0.18], [1.1, 0.06], [0.6, -0.16]], GUN_DARK);
      gunCell(g, 1.06, -0.54, 0.07, c);
      gunCell(g, 1.06, 0.12, 0.07, c);
      // Petit arc entre les pointes
      g.save(); g.strokeStyle = c; g.shadowColor = c; g.shadowBlur = 10; g.lineWidth *= 0.8;
      g.beginPath(); g.moveTo(1.06, -0.47); g.lineTo(1.0, -0.32); g.lineTo(1.1, -0.2); g.lineTo(1.0, -0.06); g.lineTo(1.06, 0.05); g.stroke();
      g.restore();
    },
  },
  // Canon à Singularité (id 'disc') : corps trapu, anneau émetteur à l'avant avec une petite sphère noire
  disc: {
    box: [-0.9, -0.74, 1.14, 0.52], scale: 1.05,
    draw(g, c) {
      gunPoly(g, [[-0.42, -0.2], [-0.84, -0.18], [-0.86, 0.16], [-0.42, 0.06]], GUN_DARK);
      gunPoly(g, [[-0.42, 0.0], [-0.16, 0.0], [-0.24, 0.48], [-0.5, 0.45]], GUN_MID);
      gunGuard(g, -0.02, 0.04, 0.1);
      gunRect(g, -0.5, -0.36, 0.92, 0.4, GUN_PLATE, 0.1);
      gunShine(g, -0.44, -0.32, 0.8, 0.05);
      gunGlow(g, -0.36, -0.1, 0.62, 0.06, c);
      // Bras qui tiennent l'anneau
      gunRect(g, 0.36, -0.52, 0.2, 0.08, GUN_DARK, 0.03);
      gunRect(g, 0.36, -0.08, 0.2, 0.08, GUN_DARK, 0.03);
      // Anneau émetteur
      g.fillStyle = GUN_DEEP; g.beginPath(); g.arc(0.72, -0.3, 0.32, 0, TAU); g.fill(); g.stroke();
      g.save(); g.strokeStyle = c; g.shadowColor = c; g.shadowBlur = 12; g.lineWidth *= 1.2;
      g.beginPath(); g.arc(0.72, -0.3, 0.22, 0, TAU); g.stroke(); g.restore();
      // Sphère noire au centre
      g.fillStyle = '#05030c'; g.beginPath(); g.arc(0.72, -0.3, 0.12, 0, TAU); g.fill();
      g.save(); g.strokeStyle = '#ffffff'; g.lineWidth *= 0.5;
      g.beginPath(); g.arc(0.72, -0.3, 0.12, -2.2, -0.9); g.stroke(); g.restore();
    },
  },
  // Lance Missile Téléguidé : lanceur à 4 tubes, écran radar
  seeker: {
    box: [-0.9, -0.62, 1.1, 0.52], scale: 1.1,
    draw(g, c) {
      gunPoly(g, [[-0.42, 0.0], [-0.16, 0.0], [-0.24, 0.48], [-0.5, 0.45]], GUN_DARK);
      gunPoly(g, [[-0.42, -0.2], [-0.84, -0.16], [-0.86, 0.16], [-0.42, 0.06]], GUN_MID);
      gunGuard(g, -0.02, 0.04, 0.1);
      // Bloc de tubes
      gunRect(g, -0.3, -0.56, 1.3, 0.56, GUN_PLATE, 0.08);
      gunShine(g, -0.24, -0.52, 1.16, 0.05);
      for (const [y] of [[-0.44], [-0.2]]) {
        for (const x of [0.62, 0.82]) {
          g.fillStyle = GUN_DEEP; g.beginPath(); g.arc(x + 0.08, y + 0.08, 0.09, 0, TAU); g.fill(); g.stroke();
          g.fillStyle = c; g.beginPath(); g.arc(x + 0.08, y + 0.08, 0.045, 0, TAU); g.fill();
        }
      }
      // Écran radar
      gunRect(g, -0.2, -0.46, 0.5, 0.36, GUN_DEEP, 0.05);
      g.save(); g.strokeStyle = c; g.lineWidth *= 0.6; g.shadowColor = c; g.shadowBlur = 8;
      g.beginPath(); g.arc(0.05, -0.28, 0.12, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(0.05, -0.28); g.lineTo(0.15, -0.36); g.stroke();
      g.restore();
      gunGlow(g, -0.24, -0.06, 1.2, 0.05, c);
    },
  },
};

/* Dessine l'arme dans le repère courant de g (déjà placé et mis à l'échelle).
 * lw : épaisseur du contour, en unités du repère. */
function drawGunShape(g, w, lw) {
  const d = GUN_DRAW[w.id];
  if (!d) return;
  g.save();
  g.lineWidth = lw; g.strokeStyle = GUN_LINE; g.lineJoin = 'round';
  d.draw(g, w.color);
  g.restore();
}

/* Icône d'une arme : image générée une seule fois puis mise en cache.
 * Inclinée vers le haut pour plus de dynamisme, centrée dans un cadre 16:10. */
const gunIconCache = {};
function weaponIconUrl(w) {
  if (gunIconCache[w.id]) return gunIconCache[w.id];
  const d = GUN_DRAW[w.id];
  const W = 320, H = 200, tilt = -0.2;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const [x0, y0, x1, y1] = d.box;
  // Taille du cadre une fois incliné, pour que l'arme tienne entière
  const bw = x1 - x0, bh = y1 - y0;
  const rw = bw * Math.cos(tilt) + bh * Math.abs(Math.sin(tilt));
  const rh = bw * Math.abs(Math.sin(tilt)) + bh * Math.cos(tilt);
  const k = Math.min((W - 16) / rw, (H - 16) / rh);
  g.translate(W / 2, H / 2);
  g.rotate(tilt);
  g.scale(k, k);
  g.translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
  drawGunShape(g, w, 9 / k);
  return (gunIconCache[w.id] = cv.toDataURL());
}
function weaponIcon(w) {
  return `<img class="wpn-ico" src="${weaponIconUrl(w)}" alt="">`;
}

/* Arme tenue en jeu : (x, y) = main, a = angle de visée, r = taille du personnage */
const HELD_GUN_SCALE = 0.95; // taille des armes en main (Tatoune, Loane), par rapport au rayon du personnage (avant : 1.1)
function drawHeldGun(w, x, y, a, r) {
  const d = GUN_DRAW[w.id];
  if (!d) return;
  const k = r * HELD_GUN_SCALE * d.scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  if (Math.cos(a) < 0) ctx.scale(1, -1); // vise à gauche : l'arme n'est pas à l'envers
  ctx.scale(k, k);
  ctx.translate(0.15, 0.2); // la main tient la poignée, le canon est dans l'axe de visée
  drawGunShape(ctx, w, Math.max(1.6, r * 0.07) / k);
  ctx.restore();
}
