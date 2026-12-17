'use strict';

/* =====================================================================
 *  Bonus au sol, dessinés (même style que le coffre : contour sombre, dégradés)
 *  - drawPotion : potion de vie, liquide rose vif qui ondule, bulles, cœur dessus
 *  - drawMagnet : aimant en fer à cheval noir, pointes jaunes, étincelles
 *  Les deux se dessinent centrés sur (x, y), hauteur totale ≈ s, animés avec t (secondes).
 *  Pas de flou (shadowBlur, filter) : ça doit rester léger sur un petit portable.
 * ===================================================================== */
const PICKUP_OUT = '#05060d'; // contour (comme CHEST_OUT, chest.js)

// Cœur centré sur (x, y), largeur w
function pickupHeartPath(g, x, y, w) {
  g.beginPath();
  g.moveTo(x, y + 0.38 * w);
  g.bezierCurveTo(x - 0.62 * w, y - 0.02 * w, x - 0.38 * w, y - 0.6 * w, x, y - 0.2 * w);
  g.bezierCurveTo(x + 0.38 * w, y - 0.6 * w, x + 0.62 * w, y - 0.02 * w, x, y + 0.38 * w);
  g.closePath();
}

/* ---------- Potion de vie ----------
 * Dessin dans un repère de 100 unités de haut : fiole ronde (centre 0,18, rayon 32), col, bouchon. */
const POTION_R = 32, POTION_CY = 18, POTION_NECK = 11;
const POTION_NECK_Y = POTION_CY - Math.sqrt(POTION_R ** 2 - POTION_NECK ** 2); // où le col rejoint la fiole

function potionGlassPath(g) {
  const a1 = Math.atan2(POTION_NECK_Y - POTION_CY, -POTION_NECK), a2 = Math.atan2(POTION_NECK_Y - POTION_CY, POTION_NECK);
  g.beginPath();
  g.moveTo(-POTION_NECK, -38);
  g.lineTo(-POTION_NECK, POTION_NECK_Y);
  g.arc(0, POTION_CY, POTION_R, a1, a2, true); // tout le tour par le bas
  g.lineTo(POTION_NECK, -38);
  g.closePath();
}

function drawPotion(g, x, y, s, t = 0) {
  g.save();
  g.translate(x, y);
  g.scale(s / 100, s / 100);
  g.lineJoin = 'round'; g.lineCap = 'round';

  // Verre (légèrement bleuté)
  potionGlassPath(g);
  g.fillStyle = 'rgba(190,225,255,0.25)';
  g.fill();

  // Liquide rose vif, surface qui ondule
  g.save();
  potionGlassPath(g); g.clip();
  const lvl = 2;
  const liquid = g.createLinearGradient(0, lvl, 0, POTION_CY + POTION_R);
  liquid.addColorStop(0, '#ff5fd0');
  liquid.addColorStop(1, '#c4007f');
  g.fillStyle = liquid;
  g.beginPath();
  for (let i = 0; i <= 10; i++) {
    const px = -POTION_R + (i / 10) * POTION_R * 2;
    const py = lvl + Math.sin(px * 0.12 + t * 4) * 2.2;
    if (i) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.lineTo(POTION_R, 60); g.lineTo(-POTION_R, 60); g.closePath();
  g.fill();
  // Ligne claire à la surface
  g.strokeStyle = '#ffb0ea'; g.lineWidth = 2.5;
  g.beginPath();
  for (let i = 0; i <= 10; i++) {
    const px = -POTION_R + (i / 10) * POTION_R * 2;
    const py = lvl + Math.sin(px * 0.12 + t * 4) * 2.2;
    if (i) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.stroke();
  // Bulles qui montent
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.6 + i / 3) % 1;
    const by = 44 - ph * 36;
    if (by < lvl + 3) continue;
    g.globalAlpha = 0.7 * (1 - ph);
    g.fillStyle = '#ffd9f4';
    g.beginPath(); g.arc(-15 + i * 13 + Math.sin(t * 2 + i) * 3, by, 2 + i * 0.6, 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  g.restore();

  // Cœur sur la fiole (bat doucement)
  const beat = 1 + 0.07 * Math.max(0, Math.sin(t * 5));
  pickupHeartPath(g, 0, 26, 27 * beat);
  g.fillStyle = '#ffffff'; g.fill();
  g.strokeStyle = '#8c005c'; g.lineWidth = 3; g.stroke();
  pickupHeartPath(g, -3.5, 23.5, 9 * beat); // petit reflet dans le cœur
  g.fillStyle = 'rgba(255,47,170,.35)'; g.fill();

  // Reflets du verre
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 4;
  g.beginPath(); g.arc(0, POTION_CY, POTION_R - 8, Math.PI * 1.1, Math.PI * 1.38); g.stroke();
  g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.5)';
  g.beginPath(); g.moveTo(-6, -34); g.lineTo(-6, POTION_NECK_Y + 2); g.stroke();

  // Contour du verre
  potionGlassPath(g);
  g.strokeStyle = PICKUP_OUT; g.lineWidth = 5; g.stroke();

  // Bord du col
  g.beginPath(); g.roundRect(-15, -44, 30, 8, 4);
  g.fillStyle = '#d7ecff'; g.fill();
  g.strokeStyle = PICKUP_OUT; g.lineWidth = 4; g.stroke();

  // Bouchon de liège
  const cork = g.createLinearGradient(-10, 0, 10, 0);
  cork.addColorStop(0, '#c98a55'); cork.addColorStop(1, '#7a4724');
  g.beginPath(); g.roundRect(-10, -57, 20, 14, 4);
  g.fillStyle = cork; g.fill();
  g.strokeStyle = PICKUP_OUT; g.lineWidth = 4; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-5, -53); g.lineTo(-5, -47); g.stroke();

  g.restore();
}

/* ---------- Aimant en fer à cheval ----------
 * Repère de 100 unités : arc (centre 0,8 ; rayons 36 et 15), branches jusqu'en y = -38, pointes argentées. */
const MAG_RO = 36, MAG_RI = 15, MAG_B = 8, MAG_TOP = -38, MAG_TIP = 18;

function magnetPath(g) {
  g.beginPath();
  g.moveTo(-MAG_RO, MAG_TOP);
  g.lineTo(-MAG_RO, MAG_B);
  g.arc(0, MAG_B, MAG_RO, Math.PI, 0, true); // par le bas
  g.lineTo(MAG_RO, MAG_TOP);
  g.lineTo(MAG_RI, MAG_TOP);
  g.lineTo(MAG_RI, MAG_B);
  g.arc(0, MAG_B, MAG_RI, 0, Math.PI, false);
  g.lineTo(-MAG_RI, MAG_TOP);
  g.closePath();
}

function drawMagnet(g, x, y, s, t = 0) {
  g.save();
  g.translate(x, y);
  g.scale(s / 100, s / 100);
  g.rotate(Math.sin(t * 2.2) * 0.12); // se balance doucement
  g.lineJoin = 'round'; g.lineCap = 'round';

  // Corps noir (dégradé de gauche à droite : effet arrondi)
  const body = g.createLinearGradient(-MAG_RO, 0, MAG_RO, 0);
  body.addColorStop(0, '#5a5f6e');
  body.addColorStop(0.45, '#23252e');
  body.addColorStop(1, '#0b0c11');
  magnetPath(g);
  g.fillStyle = body; g.fill();

  g.save();
  magnetPath(g); g.clip();
  // Pointes jaunes
  const metal = g.createLinearGradient(-MAG_RO, 0, MAG_RO, 0);
  metal.addColorStop(0, '#fff6a8');
  metal.addColorStop(0.5, '#ffd21f');
  metal.addColorStop(1, '#c78f00');
  g.fillStyle = metal;
  g.fillRect(-MAG_RO - 2, MAG_TOP - 2, MAG_RO * 2 + 4, MAG_TIP + 2);
  // Séparation entre le noir et le jaune
  g.strokeStyle = PICKUP_OUT; g.lineWidth = 3.5;
  g.beginPath(); g.moveTo(-MAG_RO, MAG_TOP + MAG_TIP); g.lineTo(MAG_RO, MAG_TOP + MAG_TIP); g.stroke();
  // Reflet le long de la branche gauche et de l'arc
  const mx = MAG_RI + (MAG_RO - MAG_RI) * 0.3;
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(-mx, MAG_TOP + MAG_TIP + 5); g.lineTo(-mx, MAG_B); g.arc(0, MAG_B, mx, Math.PI, Math.PI * 0.62, true); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-mx, MAG_TOP + 4); g.lineTo(-mx, MAG_TOP + MAG_TIP - 5); g.stroke();
  g.restore();

  // Contour
  magnetPath(g);
  g.strokeStyle = PICKUP_OUT; g.lineWidth = 5; g.stroke();

  // Étincelles d'attraction au-dessus des pointes (clignotent l'une après l'autre)
  g.strokeStyle = '#ffd21f'; g.lineWidth = 3.5;
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1, cx = side * (MAG_RO + MAG_RI) / 2;
    const on = 0.5 + 0.5 * Math.sin(t * 7 + i * Math.PI);
    g.globalAlpha = 0.25 + 0.75 * on;
    const lift = 4 * on;
    g.beginPath();
    g.moveTo(cx - 6, MAG_TOP - 9 - lift); g.lineTo(cx - 1, MAG_TOP - 15 - lift);
    g.lineTo(cx + 2, MAG_TOP - 10 - lift); g.lineTo(cx + 7, MAG_TOP - 17 - lift);
    g.stroke();
  }
  g.globalAlpha = 1;

  g.restore();
}
