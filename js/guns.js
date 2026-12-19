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
  // Canon à Singularité (id 'disc') : canon lourd et blindé. Ailettes de refroidissement sur le dos,
  // chambre de confinement vitrée avec un mini trou noir, conduit d'énergie, et à l'avant deux griffes
  // qui retiennent une singularité entourée de son disque d'accrétion (même look que le trou noir en jeu).
  disc: {
    box: [-1.02, -0.66, 1.24, 0.5], scale: 1.15,
    draw(g, c) {
      const HOLE = '#05030c';
      // Crosse anguleuse avec sa bande lumineuse
      gunPoly(g, [[-0.42, -0.26], [-0.88, -0.32], [-1.0, -0.2], [-1.0, 0.18], [-0.86, 0.26], [-0.42, 0.06]], GUN_DARK);
      gunGlow(g, -0.92, -0.08, 0.38, 0.05, c);
      // Poignée
      gunPoly(g, [[-0.42, 0.0], [-0.16, 0.0], [-0.24, 0.48], [-0.5, 0.45]], GUN_MID);
      gunGuard(g, -0.02, 0.04, 0.1);
      // Support sous le canon
      gunPoly(g, [[0.18, -0.04], [0.74, -0.06], [0.68, 0.1], [0.24, 0.12]], GUN_DARK);
      // Ailettes de refroidissement sur le dos (derrière la coque)
      for (const x of [-0.06, 0.1, 0.26]) gunPoly(g, [[x, -0.44], [x + 0.03, -0.62], [x + 0.11, -0.62], [x + 0.12, -0.45]], GUN_DARK);
      // Coque blindée, avant biseauté
      gunPoly(g, [[-0.52, -0.38], [0.34, -0.48], [0.6, -0.38], [0.6, -0.02], [0.36, 0.04], [-0.52, 0.04]], GUN_PLATE);
      gunShine(g, -0.46, -0.36, 0.74, 0.05);
      // Plaque de blindage sombre et ses rivets
      gunPoly(g, [[0.2, -0.4], [0.5, -0.33], [0.5, -0.06], [0.2, -0.02]], GUN_MID);
      g.fillStyle = GUN_PLATE;
      for (const [x, y] of [[0.27, -0.32], [0.43, -0.28], [0.27, -0.1], [0.43, -0.12]]) { g.beginPath(); g.arc(x, y, 0.025, 0, TAU); g.fill(); }
      // Chambre de confinement : vitre sombre, mini trou noir et son anneau
      gunRect(g, -0.44, -0.32, 0.56, 0.28, GUN_DEEP, 0.06);
      g.save(); g.strokeStyle = c; g.lineWidth *= 0.7; g.shadowColor = c; g.shadowBlur = 10;
      g.beginPath(); g.ellipse(-0.16, -0.18, 0.2, 0.06, -0.25, 0, TAU); g.stroke(); g.restore();
      g.fillStyle = HOLE; g.beginPath(); g.arc(-0.16, -0.18, 0.07, 0, TAU); g.fill();
      g.save(); g.strokeStyle = '#ffffff'; g.lineWidth *= 0.45;
      g.beginPath(); g.arc(-0.16, -0.18, 0.07, 0, TAU); g.stroke(); g.restore();
      g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.roundRect(-0.4, -0.29, 0.14, 0.04, 0.02); g.fill(); // reflet de la vitre
      // Conduit d'énergie vers l'émetteur
      gunGlow(g, 0.12, -0.02, 0.5, 0.05, c);
      // Col de l'émetteur
      gunRect(g, 0.56, -0.34, 0.16, 0.28, GUN_DARK, 0.04);
      // Griffes de l'émetteur (haut et bas)
      gunPoly(g, [[0.66, -0.36], [0.9, -0.58], [1.22, -0.5], [1.1, -0.4], [0.92, -0.44], [0.74, -0.28]], GUN_DARK);
      gunPoly(g, [[0.66, -0.04], [0.9, 0.18], [1.22, 0.1], [1.1, 0.0], [0.92, 0.04], [0.74, -0.12]], GUN_DARK);
      gunGlow(g, 0.86, -0.5, 0.2, 0.04, c);
      gunGlow(g, 0.86, 0.06, 0.2, 0.04, c);
      gunCell(g, 1.15, -0.47, 0.06, c);
      gunCell(g, 1.15, 0.07, 0.06, c);
      // Singularité retenue entre les griffes : halo, sphère noire, disque incliné
      const cx = 0.96, cy = -0.2;
      g.save(); g.strokeStyle = c; g.shadowColor = c; g.shadowBlur = 14; g.lineWidth *= 1.1;
      g.beginPath(); g.arc(cx, cy, 0.15, 0, TAU); g.stroke(); g.restore();
      g.fillStyle = HOLE; g.beginPath(); g.arc(cx, cy, 0.11, 0, TAU); g.fill();
      g.save(); g.strokeStyle = '#ffffff'; g.lineWidth *= 0.5;
      g.beginPath(); g.arc(cx, cy, 0.11, -2.3, -0.8); g.stroke();
      g.strokeStyle = c; g.lineWidth *= 1.6;
      g.beginPath(); g.ellipse(cx, cy, 0.24, 0.06, -0.3, 0, Math.PI); g.stroke(); // moitié avant du disque
      g.restore();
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
  // Lance Canard Robotisé (arme secrète) : entièrement jaune, compact et anguleux. Caisson rectangulaire blindé,
  // cœur d'énergie, bobines lumineuses, et à l'avant une grosse bouche carrée d'où sortent les canards.
  // Sur le dos, une tête de canard sert de viseur : œil globuleux et hélice de casquette (un poil ridicule).
  duck: {
    box: [-0.92, -1.1, 1.0, 0.56], scale: 1.05,
    draw(g, c) {
      const DK = '#d99a00', MD = '#f2b705', LT = '#fff3b0', BEAK = '#ffb300', HOLE = '#2a1c00';
      g.lineWidth *= 0.7; // beaucoup de petits détails : contour plus fin que les autres armes
      // Poignée anguleuse et pontet
      gunPoly(g, [[-0.36, -0.08], [-0.06, -0.08], [-0.1, 0.06], [-0.18, 0.52], [-0.46, 0.49], [-0.4, 0.06]], DK);
      g.fillStyle = LT; g.beginPath(); g.roundRect(-0.36, 0.14, 0.05, 0.26, 0.025); g.fill();
      gunGuard(g, 0.06, -0.02, 0.12);
      // Réacteur arrière : tuyère carrée et flamme, aileron stabilisateur
      gunRect(g, -0.86, -0.42, 0.16, 0.22, DK, 0.03);
      g.fillStyle = LT; g.beginPath(); g.moveTo(-0.86, -0.37); g.lineTo(-0.98, -0.31); g.lineTo(-0.86, -0.25); g.closePath(); g.fill();
      gunPoly(g, [[-0.62, -0.5], [-0.84, -0.76], [-0.66, -0.76], [-0.46, -0.5]], MD);
      // Canon rectangulaire à deux bobines lumineuses
      gunRect(g, 0.06, -0.48, 0.58, 0.36, c, 0.04);
      for (const x of [0.16, 0.34]) {
        gunRect(g, x, -0.54, 0.11, 0.48, DK, 0.025);
        g.fillStyle = LT; g.beginPath(); g.roundRect(x + 0.035, -0.48, 0.04, 0.36, 0.02); g.fill();
      }
      // Caisson principal : boîte blindée aux coins arrondis
      gunRect(g, -0.72, -0.58, 0.82, 0.54, c, 0.1);
      gunShine(g, -0.64, -0.54, 0.66, 0.05);
      g.fillStyle = MD; g.beginPath(); g.roundRect(-0.66, -0.44, 0.2, 0.3, 0.04); g.fill(); g.stroke(); // trappe arrière
      g.fillStyle = DK; for (const y of [-0.38, -0.3, -0.22]) { g.beginPath(); g.roundRect(-0.62, y, 0.12, 0.035, 0.017); g.fill(); }
      // Cœur d'énergie : hublot rond, anneau et noyau lumineux
      g.fillStyle = DK; g.beginPath(); g.arc(-0.18, -0.31, 0.15, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = LT; g.beginPath(); g.arc(-0.18, -0.31, 0.09, 0, TAU); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(-0.2, -0.33, 0.035, 0, TAU); g.fill();
      // Bande lumineuse sous le caisson
      g.fillStyle = LT; g.beginPath(); g.roundRect(-0.62, -0.11, 0.66, 0.04, 0.02); g.fill();
      // Grosse bouche carrée : cadre, trou noir à liseré lumineux, et un canard qui attend son tour
      gunRect(g, 0.62, -0.7, 0.32, 0.8, DK, 0.08);
      g.fillStyle = HOLE; g.beginPath(); g.roundRect(0.7, -0.62, 0.2, 0.64, 0.05); g.fill();
      g.save(); g.lineWidth *= 0.8; g.strokeStyle = LT; g.beginPath(); g.roundRect(0.7, -0.62, 0.2, 0.64, 0.05); g.stroke(); g.restore();
      g.fillStyle = c; g.beginPath(); g.arc(0.8, -0.44, 0.07, 0, TAU); g.fill();
      g.fillStyle = BEAK; g.beginPath(); g.moveTo(0.86, -0.46); g.lineTo(0.92, -0.43); g.lineTo(0.86, -0.4); g.closePath(); g.fill();
      g.fillStyle = HOLE; g.beginPath(); g.arc(0.82, -0.46, 0.018, 0, TAU); g.fill();
      g.fillStyle = MD; g.beginPath(); g.roundRect(0.66, -0.66, 0.24, 0.025, 0.012); g.fill(); // arête claire du cadre
      g.lineWidth *= 0.75; // tête-viseur : détails encore plus fins
      // Cou + tête-viseur sur le dos
      g.fillStyle = c; g.beginPath(); g.moveTo(-0.16, -0.56); g.lineTo(0.02, -0.6); g.lineTo(0.1, -0.74); g.lineTo(-0.18, -0.74); g.closePath(); g.fill();
      g.fillStyle = c; g.beginPath(); g.arc(-0.04, -0.8, 0.23, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-0.12, -0.92, 0.08, 0.04, -0.5, 0, TAU); g.fill();
      gunPoly(g, [[0.15, -0.86], [0.42, -0.8], [0.15, -0.72]], BEAK);
      // Visière robotique lumineuse + gros œil globuleux
      gunRect(g, -0.16, -0.92, 0.3, 0.11, DK, 0.05);
      g.fillStyle = LT; g.beginPath(); g.roundRect(-0.13, -0.885, 0.12, 0.035, 0.017); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0.04, -0.86, 0.105, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = GUN_LINE; g.beginPath(); g.arc(0.08, -0.83, 0.043, 0, TAU); g.fill();
      // Antenne + hélice de casquette
      g.beginPath(); g.moveTo(-0.06, -1.02); g.lineTo(-0.07, -1.05); g.stroke();
      g.fillStyle = MD; g.beginPath(); g.ellipse(-0.22, -1.06, 0.15, 0.042, -0.15, 0, TAU); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(0.08, -1.06, 0.15, 0.042, 0.15, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = LT; g.beginPath(); g.arc(-0.07, -1.06, 0.043, 0, TAU); g.fill(); g.stroke();
    },
  },
};

/* ---------- Canards robots (projectiles du Lance Canard Robotisé) ----------
 * Canard jaune vu de profil (tourné vers la droite) avec casque de métal, aile blindée à rivets,
 * œil rouge et antenne. Dessiné une seule fois par position des pattes dans un petit canvas, puis recopié :
 * léger, même avec beaucoup de canards à l'écran. */
const DUCK_U = 26;                      // taille d'une unité du dessin dans le sprite (px)
const DUCK_OX = 44, DUCK_OY = 52;       // centre du corps dans le sprite
const DUCK_SIZE = 0.95;                 // taille du canard en jeu (rayon du corps), × rayon du projectile (avant : 2 puis 1.15)
const duckSprites = [];
function duckSprite(frame) {
  if (duckSprites[frame]) return duckSprites[frame];
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d');
  g.translate(DUCK_OX, DUCK_OY);
  g.scale(DUCK_U, DUCK_U);
  g.lineWidth = 0.09; g.strokeStyle = GUN_LINE; g.lineJoin = 'round'; g.lineCap = 'round';
  const Y = '#ffd23f', O = '#ff9a1f', M = '#9aa3c7';
  // Pattes palmées (deux positions : le canard se dandine)
  const step = frame ? 0.22 : -0.22;
  g.fillStyle = O;
  for (const [lx, s] of [[-0.25, step], [0.2, -step]]) {
    g.beginPath(); g.moveTo(lx, 0.7); g.lineTo(lx + s * 0.5, 0.95); g.stroke();
    g.beginPath(); g.moveTo(lx + s * 0.5 - 0.2, 1.0); g.lineTo(lx + s * 0.5 + 0.28, 1.0); g.lineTo(lx + s * 0.5 + 0.05, 0.86); g.closePath(); g.fill(); g.stroke();
  }
  // Queue
  g.fillStyle = Y;
  g.beginPath(); g.moveTo(-0.8, -0.05); g.lineTo(-1.12, -0.42); g.lineTo(-0.65, -0.25); g.closePath(); g.fill(); g.stroke();
  // Corps
  g.beginPath(); g.ellipse(0, 0.15, 1.0, 0.68, 0, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(0.2, -0.22, 0.45, 0.12, -0.15, 0, TAU); g.fill();
  // Aile blindée : plaque de métal, rivets, bande cyan
  g.fillStyle = M; g.beginPath(); g.ellipse(-0.15, 0.2, 0.52, 0.32, -0.15, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#22e4ff'; g.fillRect(-0.5, 0.17, 0.62, 0.08);
  g.fillStyle = GUN_DEEP; for (const [rx, ry] of [[-0.48, 0.05], [-0.15, 0.0], [0.18, 0.08]]) { g.beginPath(); g.arc(rx, ry, 0.045, 0, TAU); g.fill(); }
  // Grosse tête (rayon 0.66), casque de métal, antenne
  const HX = 0.6, HY = -0.8, HR = 0.66;
  g.fillStyle = Y; g.beginPath(); g.arc(HX, HY, HR, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = M; g.beginPath(); g.arc(HX, HY, HR, Math.PI * 1.02, Math.PI * 1.9); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = GUN_DEEP; g.beginPath(); g.arc(0.4, -1.2, 0.05, 0, TAU); g.fill(); g.beginPath(); g.arc(0.84, -1.24, 0.05, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(0.5, -1.44); g.lineTo(0.42, -1.66); g.stroke();
  g.fillStyle = '#ff1744'; g.beginPath(); g.arc(0.42, -1.7, 0.1, 0, TAU); g.fill(); g.stroke();
  // Bec
  g.fillStyle = O; g.beginPath(); g.moveTo(1.18, -0.86); g.lineTo(1.74, -0.72); g.lineTo(1.18, -0.56); g.closePath(); g.fill(); g.stroke();
  // Œil robot : visière sombre et point rouge
  g.fillStyle = GUN_DEEP; g.beginPath(); g.arc(0.86, -0.86, 0.24, 0, TAU); g.fill();
  g.fillStyle = '#ff1744'; g.beginPath(); g.arc(0.91, -0.88, 0.11, 0, TAU); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0.87, -0.93, 0.04, 0, TAU); g.fill();
  return (duckSprites[frame] = c);
}
// Canard robot en jeu : sautille comme Tatoune en marche (un bond par pas, l'ombre reste au sol et rétrécit
// pendant le saut), pattes alternées à chaque bond, petite bascule dans le sens de la marche
const DUCK_HOP = 0.55;   // hauteur du bond, × taille du canard
const DUCK_HOP_RATE = 20; // vitesse des bonds (environ 6,4 bonds par seconde ; 9 avant)
function drawDuckBullet(b) {
  const R = b.r * DUCK_SIZE, k = R / DUCK_U;
  const t = G.time * DUCK_HOP_RATE + b.ph;
  const flying = b.age < DUCK_STRAIGHT;   // propulsé : il file en l'air, sans se dandiner
  const air = flying ? 0.5 : Math.abs(Math.sin(t)); // 0 au sol, 1 en haut du bond
  const hop = air * R * DUCK_HOP;
  // Ombre : ovale noir sous ses pattes, qui rétrécit et pâlit quand il est en l'air
  ctx.globalAlpha = (0.55 - air * 0.2) * b.alpha; ctx.fillStyle = '#000';
  ellipse(b.x, b.y + R * 1.05, R * 1.0 * (1 - air * 0.3), R * 0.32 * (1 - air * 0.3)); ctx.fill();
  ctx.globalAlpha = b.alpha;
  ctx.save();
  ctx.translate(b.x, b.y - hop);
  ctx.rotate(flying ? 0 : Math.cos(t) * 0.14 * (b.vx < 0 ? -1 : 1));
  ctx.scale(b.vx < 0 ? -k : k, k);
  ctx.drawImage(duckSprite(Math.floor(t / Math.PI) & 1), -DUCK_OX, -DUCK_OY);
  ctx.restore();
  ctx.globalAlpha = 1;
}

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
/* Arme tenue : dessinée UNE fois dans une image en mémoire (lueurs floues comprises), puis recopiée à chaque image.
 * Le flou des bandes lumineuses n'est ainsi calculé qu'une fois par arme et par taille à l'écran, au lieu de
 * l'être à chaque image pour Tatoune, Loane et chacun de ses clones. Rendu identique. */
const heldGunCache = new Map();
function heldGunSprite(w, d, px, lw) {
  const key = `${w.id}|${w.color}|${px}|${lw.toFixed(3)}`;
  let s = heldGunCache.get(key);
  if (!s) {
    if (heldGunCache.size > 40) heldGunCache.clear(); // tailles d'écran changeantes : on repart de zéro
    const [x0, y0, x1, y1] = d.box, pad = Math.max(0.3, 20 / px); // marge pour les halos (20 px de flou au plus)
    const c = document.createElement('canvas');
    c.width = Math.ceil((x1 - x0 + 2 * pad) * px); c.height = Math.ceil((y1 - y0 + 2 * pad) * px);
    const g = c.getContext('2d');
    g.scale(px, px); g.translate(pad - x0, pad - y0);
    drawGunShape(g, w, lw);
    s = { c, x: x0 - pad, y: y0 - pad, w: c.width / px, h: c.height / px };
    heldGunCache.set(key, s);
  }
  return s;
}
function drawHeldGun(w, x, y, a, r) {
  const d = GUN_DRAW[w.id];
  if (!d) return;
  const k = r * HELD_GUN_SCALE * d.scale;
  ctx.save();
  ctx.translate(x, y);
  const m = ctx.getTransform(); // pixels réels par unité (écran, zoom, scène de mort…), arrondis par paliers de 5 %
  const px = Math.pow(1.05, Math.round(Math.log(Math.hypot(m.a, m.b) * k) / Math.log(1.05)));
  ctx.rotate(a);
  if (Math.cos(a) < 0) ctx.scale(1, -1); // vise à gauche : l'arme n'est pas à l'envers
  ctx.scale(k, k);
  ctx.translate(0.15, 0.2); // la main tient la poignée, le canon est dans l'axe de visée
  const s = heldGunSprite(w, d, px, Math.max(1.6, r * 0.07) / k);
  ctx.drawImage(s.c, s.x, s.y, s.w, s.h);
  ctx.restore();
}
