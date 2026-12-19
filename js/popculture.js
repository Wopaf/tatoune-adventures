'use strict';

/* =====================================================================
 *  Collection « pop culture » : 16 tenues, 11 chapeaux et 3 lunettes ou masques
 *  Créations originales inspirées des grands genres : justicier masqué, école de magie, space opera,
 *  manga, jeu vidéo rétro… Ajoutées aux listes OUTFITS, HATS et GLASSES : mêmes règles que les autres
 *  (voir outfits.js, hats.js et glasses.js pour les repères de dessin).
 *  Vendus en boutique ou secrets : listes SHOP_HAT_IDS, SHOP_OUTFIT_IDS et SHOP_GLASSES_IDS.
 *
 *  Tenues : en jeu, la tête cache le haut du corps (jusqu'à 45 % de la hauteur) :
 *  les emblèmes sont donc placés vers 60 %.
 * ===================================================================== */

/* Polygone cerné, points en unités u (chapeaux) */
function popPoly(u, pts, fill) {
  ctx.fillStyle = fill; ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * u, y * u) : ctx.moveTo(x * u, y * u)));
  ctx.closePath(); ctx.fill(); ctx.stroke();
}
function popMoon(x, y, s, fill) { // croissant de lune
  ctx.fillStyle = fill; ctx.beginPath();
  ctx.arc(x, y, s, 0.9, TAU - 0.9);
  ctx.quadraticCurveTo(x - s * 0.35, y, x + Math.cos(0.9) * s, y + Math.sin(0.9) * s);
  ctx.closePath(); ctx.fill();
}
function popHeart(x, y, p, fill) { // cœur en pixels, p = taille d'un pixel
  ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'].forEach((row, j) => {
    for (let i = 0; i < 7; i++) if (row[i] === '1') ofRect(x + (i - 3.5) * p, y + (j - 3) * p, p * 1.04, p * 1.04, fill);
  });
}
// Ancienne lueur floue (shadowBlur) remplacée par glowDot / glowStroke (utils.js) : bien moins coûteux

/* ---------- Tenues ---------- */
/* Tenue de feu : petites flammes en orbite autour du personnage (front : moitié avant du cercle) */
function popFireOrbit({ x, t, b, r, solid, line, lw }, front) {
  const cy = (t + b) / 2 - r * 0.15, n = 5;
  for (let i = 0; i < n; i++) {
    const a = ANIM_T * 1.6 + (i * TAU) / n;
    const depth = Math.sin(a);             // > 0 : devant
    if ((depth > 0) !== front) continue;
    const fx = x + Math.cos(a) * r * 0.95;
    const fy = cy + depth * r * 0.32 + Math.sin(ANIM_T * 5 + i * 2) * r * 0.06; // ellipse aplatie + petit flottement
    const k = r * (0.16 + 0.03 * depth) * (0.9 + 0.15 * Math.sin(ANIM_T * 9 + i)); // plus grosses devant, vacillent
    const flame = (s) => {
      ctx.beginPath();
      ctx.moveTo(fx, fy - k * 1.9 * s);
      ctx.quadraticCurveTo(fx + k * 1.1 * s, fy - k * 0.2 * s, fx, fy + k * s);
      ctx.quadraticCurveTo(fx - k * 1.1 * s, fy - k * 0.2 * s, fx, fy - k * 1.9 * s);
      ctx.closePath();
    };
    flame(1); ctx.fillStyle = solid || '#ff6a1f'; ctx.fill(); ctx.lineWidth = lw * 0.8; ctx.strokeStyle = line; ctx.stroke();
    if (!solid) { flame(0.55); ctx.fillStyle = '#ffd23f'; ctx.fill(); }
  }
}

const POP_OUTFITS = [
  {
    // id 'pop-midnight' gardé (c'était le Costume du justicier de minuit) : les sauvegardes qui l'ont acheté récupèrent cette tenue
    id: 'pop-midnight', name: 'Tenue du pirate élastique', price: 290, color: '#d62828', feet: '#c98a4a',
    desc: 'Un gilet rouge ouvert, une ceinture jaune nouée et un short bleu. Il veut devenir le roi des clones… pardon, des pirates.',
    rear({ x, t, h, w, r }) { // vue de dos : gilet rouge fermé, ceinture nouée (pan de l'autre côté), short
      ofLine([[x, t + h * 0.1], [x, t + h * 0.54]], '#b51f1f', r * 0.03);
      ofRect(x - w, t + h * 0.62, w * 2, h * 0.38, '#2f5aa8');
      ofLine([[x, t + h * 0.72], [x, t + h]], '#1f3f7a', r * 0.03);
      for (const s of [-1, 1]) ofRect(x + s * w * 0.55 - w * 0.2, t + h * 0.9, w * 0.4, h * 0.1, '#f5e6c8');
      ofRect(x - w, t + h * 0.54, w * 2, h * 0.1, '#ffd23f');
      ofPoly([[x - w * 0.45, t + h * 0.6], [x - w * 0.72, t + h * 0.84], [x - w * 0.56, t + h * 0.86], [x - w * 0.38, t + h * 0.64]], '#ffd23f');
    },
    draw({ x, t, h, w, r }) {
      // Gilet rouge ouvert sur la poitrine (peau), boutons
      ofPoly([[x - w * 0.34, t], [x + w * 0.34, t], [x + w * 0.16, t + h * 0.56], [x - w * 0.16, t + h * 0.56]], '#f3c9a6');
      for (const s of [-1, 1]) for (const k of [0.22, 0.38]) ofDot(x + s * w * (0.34 - k * 0.32), t + h * k, r * 0.028, '#f5e6c8');
      // Short bleu
      ofRect(x - w, t + h * 0.62, w * 2, h * 0.38, '#2f5aa8');
      ofLine([[x, t + h * 0.72], [x, t + h]], '#1f3f7a', r * 0.03);
      for (const s of [-1, 1]) ofRect(x + s * w * 0.55 - w * 0.2, t + h * 0.9, w * 0.4, h * 0.1, '#f5e6c8'); // revers blancs
      // Ceinture jaune nouée sur le côté
      ofRect(x - w, t + h * 0.54, w * 2, h * 0.1, '#ffd23f');
      ofPoly([[x + w * 0.45, t + h * 0.6], [x + w * 0.72, t + h * 0.84], [x + w * 0.56, t + h * 0.86], [x + w * 0.38, t + h * 0.64]], '#ffd23f');
      ofDot(x + w * 0.45, t + h * 0.59, r * 0.05, '#e8b620');
    },
  },
  {
    id: 'pop-beetle', name: 'Costume du Scarabée', price: 290, color: '#1e5bd8', feet: '#123a8a',
    desc: 'Mordu par un scarabée très ordinaire, il a développé un sens aigu du costume moulant.',
    rear({ x, t, h, w, r }) { // vue de dos : les alvéoles et un grand scarabée rouge foncé
      for (let j = 0; j < 6; j++) for (let i = -4; i <= 4; i++) {
        ctx.strokeStyle = '#1748ad'; ctx.lineWidth = r * 0.02; ctx.beginPath();
        for (let k = 0; k < 6; k++) ctx.lineTo(x + (i + (j % 2) / 2) * r * 0.2 + Math.cos(k * TAU / 6 + 0.52) * r * 0.1, t + j * r * 0.17 + Math.sin(k * TAU / 6 + 0.52) * r * 0.1);
        ctx.closePath(); ctx.stroke();
      }
      const cy = t + h * 0.68;
      ctx.fillStyle = '#a81c1c'; ctx.beginPath(); ctx.ellipse(x, cy, r * 0.18, r * 0.22, 0, 0, TAU); ctx.fill();
      ofLine([[x, cy - r * 0.2], [x, cy + r * 0.22]], '#151515', r * 0.03);
      for (const [dx, dy] of [[-0.09, -0.06], [0.09, -0.06], [-0.1, 0.09], [0.1, 0.09]]) ofDot(x + dx * r, cy + dy * r, r * 0.035, '#151515');
      ofDot(x, cy - r * 0.24, r * 0.08, '#151515');
    },
    draw({ x, t, h, w, r }) {
      // Combinaison bleue à motif d'alvéoles
      for (let j = 0; j < 6; j++) for (let i = -4; i <= 4; i++) {
        ctx.strokeStyle = '#1748ad'; ctx.lineWidth = r * 0.02; ctx.beginPath();
        for (let k = 0; k < 6; k++) ctx.lineTo(x + (i + (j % 2) / 2) * r * 0.2 + Math.cos(k * TAU / 6 + 0.52) * r * 0.1, t + j * r * 0.17 + Math.sin(k * TAU / 6 + 0.52) * r * 0.1);
        ctx.closePath(); ctx.stroke();
      }
      // Emblème : scarabée rouge (pattes et tête noires, carapace fendue, reflet)
      const cy = t + h * 0.62;
      for (const s of [-1, 1]) for (const d of [-0.08, 0.02, 0.12]) ofLine([[x, cy + d * r], [x + s * r * 0.2, cy + (d - 0.04) * r], [x + s * r * 0.26, cy + (d + 0.07) * r]], '#151515', r * 0.035);
      ctx.fillStyle = '#e02424'; ctx.beginPath(); ctx.ellipse(x, cy + r * 0.02, r * 0.13, r * 0.17, 0, 0, TAU); ctx.fill();
      ofDot(x, cy - r * 0.16, r * 0.07, '#151515');
      ofLine([[x, cy - r * 0.1], [x, cy + r * 0.18]], '#151515', r * 0.025);
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.ellipse(x - r * 0.06, cy - r * 0.04, r * 0.025, r * 0.06, 0, 0, TAU); ctx.fill();
    },
  },
  {
    id: 'pop-sylvan', name: 'Tunique du rôdeur sylvain', price: 250, color: '#a4502c', feet: '#4a2c17',
    desc: 'L\'aventurier qui fouille toutes les jarres et parle aux arbres. Il a encore perdu son épée.',
    rear({ x, t, h, w, r }) { // vue de dos : la cape courte qui tombe en pointe, avec ses plis, et la ceinture
      ofPoly([[x - w, t], [x + w, t], [x + w, t + h * 0.5], [x, t + h * 0.68], [x - w, t + h * 0.5]], '#2f6b62');
      for (const s of [-1, 1]) ofLine([[x + s * w * 0.3, t + h * 0.2], [x + s * w * 0.42, t + h * 0.56]], '#245650', r * 0.03);
      ofRect(x - w, t + h * 0.72, w * 2, h * 0.11, '#4a2c17');
    },
    draw({ x, t, h, w, r }) {
      ofPoly([[x - w, t], [x + w, t], [x + w, t + h * 0.34], [x + w * 0.4, t + h * 0.5], [x, t + h * 0.4], [x - w * 0.4, t + h * 0.5], [x - w, t + h * 0.34]], '#2f6b62'); // cape courte
      ofPoly([[x, t + h * 0.36], [x + w * 0.2, t + h * 0.48], [x, t + h * 0.62], [x - w * 0.2, t + h * 0.48]], '#ffd166'); // broche en forme de feuille
      ofLine([[x, t + h * 0.4], [x, t + h * 0.6]], '#a87414', r * 0.025);
      ofRect(x - w, t + h * 0.72, w * 2, h * 0.11, '#4a2c17');
      ctx.fillStyle = '#6e4323'; ctx.beginPath(); ctx.roundRect(x + w * 0.3, t + h * 0.68, w * 0.4, h * 0.2, r * 0.04); ctx.fill();
      ofDot(x + w * 0.5, t + h * 0.77, r * 0.03, '#ffd166');
    },
  },
  {
    id: 'pop-academy', name: 'Robe d\'académie de magie', price: 270, color: '#123a4a', feet: '#0b2330',
    desc: 'L\'uniforme des apprentis mages. Les taches de potion ne partent pas au lavage.',
    rearUnder: null,
    // Vue de dos : la grande robe est fermée, du col jusqu'au sol, avec sa capuche, son liseré et ses étoiles
    rearOver({ x, t, b, w, r, walk, moving, solid, line, lw }) {
      const sway = moving ? Math.sin(walk) * r * 0.05 : 0, bot = b + r * 0.26;
      ctx.beginPath();
      ctx.moveTo(x - w * 1.02, t + r * 0.04);
      ctx.quadraticCurveTo(x - w * 1.16, (t + bot) / 2, x - w * 1.18 + sway, bot);
      ctx.quadraticCurveTo(x + sway, bot + r * 0.08, x + w * 1.18 + sway, bot);
      ctx.quadraticCurveTo(x + w * 1.16, (t + bot) / 2, x + w * 1.02, t + r * 0.04);
      ctx.closePath();
      ctx.fillStyle = solid || '#123a4a'; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
      if (solid) return;
      ofLine([[x - w * 1.1 + sway, bot - r * 0.05], [x + sway, bot + r * 0.03], [x + w * 1.1 + sway, bot - r * 0.05]], '#b48cff', r * 0.05);
      ctx.fillStyle = '#0b2330'; ctx.beginPath(); // capuche
      ctx.moveTo(x - w * 0.72, t + r * 0.04); ctx.quadraticCurveTo(x - w * 0.82, t + r * 0.5, x, t + r * 0.58);
      ctx.quadraticCurveTo(x + w * 0.82, t + r * 0.5, x + w * 0.72, t + r * 0.04); ctx.closePath(); ctx.fill(); ctx.stroke();
      ofStar(x - w * 0.6, t + (bot - t) * 0.72, r * (0.06 + 0.02 * Math.sin(ANIM_T * 3)), '#ffe9a3');
      ofStar(x + w * 0.62, t + (bot - t) * 0.6, r * (0.05 + 0.015 * Math.sin(ANIM_T * 3 + 2)), '#ffe9a3');
      ofStar(x + w * 0.2, t + (bot - t) * 0.86, r * (0.05 + 0.015 * Math.sin(ANIM_T * 3 + 4)), '#ffe9a3');
    },
    hideFeet: true,
    // Robe de mage : le dessous (chemise blanche + écharpe) est la tenue, et la grande robe bleu nuit passe
    // par-dessus (over) : deux pans qui partent des épaules et descendent jusqu'au sol en s'évasant, ouverts
    // devant, liseré violet et étoiles. Le fond de la robe (back) remplit l'espace sous le corps et cache les pieds.
    back({ x, t, b, w, r, walk, moving, solid, line, lw }) {
      const sway = moving ? Math.sin(walk) * r * 0.05 : 0;
      const bot = b + r * 0.26;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.9, t + (b - t) * 0.4); ctx.lineTo(x + w * 0.9, t + (b - t) * 0.4);
      ctx.lineTo(x + w * 1.1 + sway, bot); ctx.lineTo(x - w * 1.1 + sway, bot); ctx.closePath();
      ctx.fillStyle = solid || '#0b2330'; ctx.fill();
      ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
    },
    over({ x, t, b, w, r, walk, moving, solid, line, lw }) {
      const sway = moving ? Math.sin(walk) * r * 0.05 : 0;
      const bot = b + r * 0.26;
      for (const s of [-1, 1]) {
        // Pan : bord extérieur (épaule → sol, évasé), bas ondulé, bord intérieur (ouverture devant)
        const pts = [[x + s * w * 1.02, t + r * 0.04], [x + s * w * 1.18 + sway, bot],
          [x + s * w * 0.34 + sway, bot + r * 0.03], [x + s * w * 0.3, t + r * 0.04]];
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        ctx.quadraticCurveTo(x + s * w * 1.16, (t + bot) / 2, pts[1][0], pts[1][1]);
        ctx.quadraticCurveTo(x + s * w * 0.76 + sway, bot + r * 0.07, pts[2][0], pts[2][1]);
        ctx.lineTo(pts[3][0], pts[3][1]);
        ctx.closePath();
        ctx.fillStyle = solid || '#123a4a'; ctx.fill();
        ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
        if (!solid) {
          ofLine([[x + s * w * 0.36, t + r * 0.06], [x + s * w * 0.4 + sway, bot - r * 0.01]], '#b48cff', r * 0.05); // liseré
          const k = s < 0 ? 0 : 2;
          ofStar(x + s * w * 0.74, t + (bot - t) * (s < 0 ? 0.5 : 0.62), r * (0.06 + 0.02 * Math.sin(ANIM_T * 3 + k)), '#ffe9a3');
          if (s < 0) ofStar(x - w * 0.66, t + (bot - t) * 0.82, r * (0.05 + 0.015 * Math.sin(ANIM_T * 3 + 4)), '#ffe9a3');
        }
      }
    },
    draw({ x, t, h, w, r }) {
      // Dessous : chemise blanche et écharpe rayée (les pans de la robe passent par-dessus)
      ofRect(x - w, t, w * 2, h, '#e9e2f5');
      for (let i = 0; i < 6; i++) ofRect(x - w * 0.13, t + h * (0.14 + i * 0.12), w * 0.26, h * 0.12, i % 2 ? '#b48cff' : '#4bd6c8'); // écharpe
      for (const d of [-0.09, 0, 0.09]) ofLine([[x + d * w, t + h * 0.86], [x + d * w, t + h * 0.93]], '#4bd6c8', r * 0.03);
    },
  },
  {
    id: 'pop-retro', name: 'Salopette de jeu rétro', price: 230, color: '#e0262b', feet: '#5a3a22', // t-shirt rouge, salopette bleu foncé
    desc: 'Huit couleurs, trois vies, zéro sauvegarde. Souffler dessus si elle ne s\'allume pas.',
    rear({ x, t, h, w }) { // vue de dos : bretelles croisées et le fond de la salopette, deux poches
      ofRect(x - w, t + h * 0.62, w * 2, h, '#1f47b8');
      ofLine([[x - w * 0.5, t], [x + w * 0.25, t + h * 0.64]], '#1f47b8', w * 0.22);
      ofLine([[x + w * 0.5, t], [x - w * 0.25, t + h * 0.64]], '#1f47b8', w * 0.22);
      for (const s of [-1, 1]) ofRect(x + s * w * 0.42 - w * 0.16, t + h * 0.74, w * 0.32, h * 0.14, '#183a9a');
    },
    draw({ x, t, h, w, r }) {
      ofRect(x - w, t + h * 0.68, w * 2, h, '#1f47b8');
      ofRect(x - w * 0.62, t + h * 0.4, w * 1.24, h * 0.4, '#1f47b8');
      for (const s of [-1, 1]) { ofRect(x + s * w * 0.5 - w * 0.11, t, w * 0.22, h * 0.5, '#1f47b8'); ofRect(x + s * w * 0.5 - r * 0.05, t + h * 0.44, r * 0.1, r * 0.1, '#ffe23f'); }
      popHeart(x, t + h * 0.66, r * 0.055, '#ff4f7b');
    },
  },
  {
    id: 'pop-dragon', name: 'Kimono du dragon', price: 280, iconScale: 0.8, color: '#12776a', feet: '#f4ead2',
    desc: 'Trois épisodes entiers pour nouer la ceinture, en criant de plus en plus fort.',
    rear({ x, t, h, w, r }) { // vue de dos : le blason rond du dragon sur la ceinture, et les flammes du bas (les ailes passent devant)
      for (let i = -3; i <= 3; i++) {
        const k = Math.sin(ANIM_T * 4 + i * 1.7) * 0.03;
        ofPoly([[x + (i - 0.6) * w * 0.32, t + h], [x + i * w * 0.32, t + h * (0.8 + k)], [x + (i + 0.6) * w * 0.32, t + h]], i % 2 ? '#ff6b4a' : '#ffb347');
      }
      ofRect(x - w, t + h * 0.62, w * 2, h * 0.13, '#e8c15a');
      const cy = t + h * 0.69;
      ofDot(x, cy, r * 0.15, '#f4ead2'); ofDot(x, cy, r * 0.12, '#12776a');
      ctx.strokeStyle = '#f4ead2'; ctx.lineWidth = r * 0.03; ctx.lineCap = 'round'; // dragon enroulé
      ctx.beginPath(); ctx.arc(x - r * 0.03, cy - r * 0.03, r * 0.06, Math.PI * 0.2, Math.PI * 1.6); ctx.arc(x + r * 0.03, cy + r * 0.04, r * 0.06, Math.PI * 1.2, Math.PI * 0.6, true); ctx.stroke();
      ofDot(x - r * 0.07, cy - r * 0.07, r * 0.02, '#ff6b4a');
    },
    // Petites ailes de dragon dans le dos : membrane verte tendue sur trois doigts, griffe au sommet.
    // Elles battent un peu, plus vite en marchant.
    back({ x, t, b, w, r, walk, moving, solid, line, lw }) {
      const flap = Math.sin(moving ? walk * 1.3 : ANIM_T * 2.5) * (moving ? 0.14 : 0.07);
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.translate(x + s * w * 0.55, t + (b - t) * 0.3);
        ctx.rotate(s * flap);
        ctx.scale(s * 0.78, 0.78); // petites ailes
        const top = [r * 0.62, -r * 0.6];                                   // coude (haut de l'aile)
        const tips = [[r * 0.82, -r * 0.08], [r * 0.6, r * 0.18], [r * 0.3, r * 0.3]]; // bouts des doigts
        // Membrane : bord du haut, puis festons entre les doigts
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.12);
        ctx.quadraticCurveTo(r * 0.3, -r * 0.5, top[0], top[1]);
        let prev = top;
        for (const p of tips) { ctx.quadraticCurveTo((prev[0] + p[0]) / 2 - r * 0.02, (prev[1] + p[1]) / 2 - r * 0.1, p[0], p[1]); prev = p; }
        ctx.quadraticCurveTo(r * 0.12, r * 0.2, 0, r * 0.1);
        ctx.closePath();
        ctx.fillStyle = solid || '#1aa08f'; ctx.fill();
        ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
        if (!solid) { // os des doigts et griffe
          ctx.strokeStyle = '#0a4a42'; ctx.lineWidth = r * 0.045; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(0, -r * 0.04); ctx.lineTo(top[0], top[1]);
          for (const p of tips) { ctx.moveTo(top[0], top[1]); ctx.lineTo(p[0], p[1]); }
          ctx.stroke();
          ctx.fillStyle = '#f4ead2'; ctx.beginPath(); ctx.moveTo(top[0] - r * 0.03, top[1]); ctx.lineTo(top[0] + r * 0.02, top[1] - r * 0.13); ctx.lineTo(top[0] + r * 0.06, top[1] + r * 0.02); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
    },
    draw({ x, t, h, w, r }) {
      ofPoly([[x - w * 0.46, t], [x + w * 0.46, t], [x, t + h * 0.56]], '#f4ead2');
      ofLine([[x - w * 0.48, t], [x, t + h * 0.58], [x + w * 0.48, t]], '#0a4a42', r * 0.05);
      for (let i = -3; i <= 3; i++) { // flammes au bas du kimono
        const k = Math.sin(ANIM_T * 4 + i * 1.7) * 0.03;
        ofPoly([[x + (i - 0.6) * w * 0.32, t + h], [x + i * w * 0.32, t + h * (0.8 + k)], [x + (i + 0.6) * w * 0.32, t + h]], i % 2 ? '#ffb347' : '#ff6b4a');
      }
      ofRect(x - w, t + h * 0.62, w * 2, h * 0.13, '#e8c15a');
      ofDot(x + w * 0.3, t + h * 0.685, r * 0.08, '#b98a22');
      for (const d of [0.16, 0.46]) ofLine([[x + w * 0.3, t + h * 0.7], [x + w * d, t + h * 0.88]], '#e8c15a', r * 0.06);
    },
  },
  {
    // id 'pop-monk' gardé (c'était la Toge du moine stellaire) : les sauvegardes qui l'ont achetée récupèrent cette tenue
    id: 'pop-monk', name: 'Tenue du chevalier noir', price: 240, color: '#1c1c24', feet: '#0b0b10',
    desc: 'Tout en noir, de la tête aux bottes, avec une grande cape qui claque au vent. Il ne dort jamais… sauf après le goûter.',
    rear({ x, t, h, w }) { ofRect(x - w, t + h * 0.74, w * 2, h * 0.09, '#3a3a46'); }, // vue de dos : la ceinture (la grande cape passe devant)
    // Grande cape noire derrière le personnage : elle dépasse sur les côtés et sous les pieds, et ondule en marchant
    back(b) { ofCape(b, '#101016', '#2b2b36'); },
    draw({ x, t, h, w, r }) {
      // Pans de cape posés sur les épaules, ceinture et boucle grises, petit emblème en étoile
      for (const s of [-1, 1]) ofPoly([[x + s * w, t], [x + s * w * 0.55, t], [x + s * w * 0.8, t + h], [x + s * w, t + h]], '#101016');
      ofRect(x - w, t + h * 0.74, w * 2, h * 0.09, '#3a3a46');
      ofRect(x - w * 0.12, t + h * 0.73, w * 0.24, h * 0.11, '#8d8d9c');
      ofStar(x, t + h * 0.58, r * 0.09, '#4a4a58');
    },
  },
  {
    // id 'pop-emperor' gardé (c'était l'Armure de l'empereur galactique) : les sauvegardes qui l'ont achetée récupèrent cette tenue
    id: 'pop-emperor', name: 'Grosse gelée rose', price: 300, color: '#ff78b2', feet: '#d94f8f', hideFeet: true, iconScale: 0.8,
    desc: 'Une énorme gelée rose toute ronde, cousine de la gelée domestique. Elle rebondit partout, et ça colle un peu.',
    rearUnder: null,
    rearOver(b) { this.over(b); }, // vue de dos : la grosse gelée englobe toujours tout le corps
    // Grosse goutte ronde par-dessus le corps, jusqu'au sol, qui gigote et s'écrase en rebondissant
    over({ x, t, b, w, r, walk, moving, solid, line, lw }) {
      const k = moving ? Math.sin(walk * 2) * 0.06 : Math.sin(ANIM_T * 4) * 0.03; // écrasement
      const cx = x, bot = b + r * 0.24, top = t - r * 0.05;
      const hw = w * (1.4 + k * 1.5), hgt = (bot - top) * (1 - k);
      const ty = bot - hgt;
      const blob = () => {
        ctx.beginPath();
        ctx.moveTo(cx - hw, bot - r * 0.08);
        ctx.bezierCurveTo(cx - hw * 1.08, ty + hgt * 0.3, cx - hw * 0.6, ty, cx, ty);
        ctx.bezierCurveTo(cx + hw * 0.6, ty, cx + hw * 1.08, ty + hgt * 0.3, cx + hw, bot - r * 0.08);
        ctx.quadraticCurveTo(cx + hw * 0.9, bot + r * 0.04, cx + hw * 0.5, bot);
        ctx.quadraticCurveTo(cx, bot + r * 0.06, cx - hw * 0.5, bot);
        ctx.quadraticCurveTo(cx - hw * 0.9, bot + r * 0.04, cx - hw, bot - r * 0.08);
        ctx.closePath();
      };
      blob(); ctx.fillStyle = solid || '#ff78b2'; ctx.fill();
      if (!solid) {
        ctx.save(); blob(); ctx.clip();
        ctx.fillStyle = '#e85a98'; ctx.beginPath(); ctx.ellipse(cx + hw * 0.35, bot, hw * 0.9, hgt * 0.3, 0, 0, TAU); ctx.fill(); // ombre du bas
        ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(cx - hw * 0.62, ty + hgt * 0.42, hw * 0.12, hgt * 0.16, -0.3, 0, TAU); ctx.fill(); // reflet
        ctx.fillStyle = 'rgba(255,255,255,.45)'; // bulles
        for (const [dx, dy, rr] of [[0.5, 0.55, 0.07], [0.62, 0.38, 0.045], [-0.3, 0.75, 0.05]]) { ctx.beginPath(); ctx.arc(cx + dx * hw, ty + dy * hgt, r * rr, 0, TAU); ctx.fill(); }
        ctx.restore();
      }
      ctx.lineWidth = lw; ctx.strokeStyle = line; blob(); ctx.stroke();
    },
  },
  {
    id: 'pop-exo', name: 'Exo-armure turquoise', price: 300, color: '#eef3f6', feet: '#1aa6b8', iconScale: 0.82,
    desc: 'Assemblée un week-end dans le garage, avec des pièces de grille-pain. Elle fait aussi les tartines.',
    rear({ x, t, h, w, r }) { // vue de dos : colonne turquoise, aérations et plaques du bas
      ofRect(x - w * 0.14, t, w * 0.28, h, '#1aa6b8');
      for (const s of [-1, 1]) ofPoly([[x + s * w, t + h * 0.7], [x + s * w * 0.36, t + h * 0.84], [x + s * w * 0.36, t + h], [x + s * w, t + h]], '#1aa6b8');
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) ofRect(x + s * w * 0.55 - w * 0.25, t + h * (0.48 + i * 0.07), w * 0.5, h * 0.03, '#93a5b1');
    },
    rearUnder: null,
    rearOver(b) { this.over(b); this.back(b); }, // vue de dos : épaulières, hanches et bottes, puis le grille-pain par-dessus
    draw({ x, t, h, w, r }) {
      for (const s of [-1, 1]) {
        ofPoly([[x + s * w, t + h * 0.1], [x + s * w * 0.4, t + h * 0.34], [x + s * w * 0.55, t + h * 0.54], [x + s * w, t + h * 0.46]], '#1aa6b8');
        ofPoly([[x + s * w, t + h * 0.7], [x + s * w * 0.36, t + h * 0.84], [x + s * w * 0.36, t + h], [x + s * w, t + h]], '#1aa6b8');
        ofLine([[x + s * w, t + h * 0.58], [x + s * w * 0.5, t + h * 0.66]], '#93a5b1', r * 0.03);
      }
      const k = 0.7 + 0.3 * Math.sin(ANIM_T * 3), cy = t + h * 0.66; // cœur hexagonal
      const hex = s => Array.from({ length: 6 }, (_, i) => [x + Math.cos(i * TAU / 6) * s, cy + Math.sin(i * TAU / 6) * s]);
      ofPoly(hex(r * 0.19), '#2d3b46');
      glowDot(x, cy, r * (0.13 + 0.2 * k), '#9dff5c', 0.35);
      ofPoly(hex(r * 0.13), '#9dff5c');
      ofPoly(hex(r * 0.06), '#f2ffe6');
    },
    // Massive comme l'armure méca : grille-pain dorsal avec ses deux tartines (back), et par-dessus le corps (over)
    // de grosses épaulières arrondies, des plaques de hanches et de grosses bottes à la place des pieds.
    hideFeet: true,
    back({ x, t, w, r, walk, moving, solid, line, lw }) {
      const bob = moving ? Math.abs(Math.sin(walk)) * r * 0.03 : 0;
      const pop = Math.max(0, Math.sin(ANIM_T * 1.3)) * r * 0.06; // les tartines montent et descendent
      const box = (bx, by, bw, bh, rr, fill) => {
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, rr);
        ctx.fillStyle = solid || fill; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
      };
      for (const s of [-1, 1]) box(x + s * w * 0.42 - w * 0.26, t - r * 0.3 - bob - pop, w * 0.52, r * 0.3, r * 0.08, '#e8b46a'); // tartines
      box(x - w * 1.1, t - r * 0.16 - bob, w * 2.2, r * 0.62, r * 0.16, '#d5dee5');                                                  // grille-pain
      if (!solid) {
        for (const s of [-1, 1]) ofRect(x + s * w * 0.42 - w * 0.3, t - r * 0.13 - bob, w * 0.6, r * 0.05, '#2d3b46'); // fentes
        ofRect(x - w * 1.02, t + r * 0.02 - bob, w * 2.04, r * 0.06, '#1aa6b8');                                        // bande turquoise
      }
    },
    over({ x, t, b, w, r, walk, moving, solid, line, lw }) {
      const h = b - t;
      const plate = (pts, fill) => {
        ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath();
        ctx.fillStyle = solid || fill; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
      };
      const step = moving ? Math.sin(walk) * r * 0.14 : 0;
      // Grosses bottes blanches à semelle turquoise (remplacent les pieds, alternent en marchant)
      for (const [s, dy] of [[-1, step], [1, -step]]) {
        const bx = x + s * w * 0.66, by = b + dy;
        ctx.beginPath(); ctx.roundRect(bx - r * 0.28, by - r * 0.15, r * 0.56, r * 0.36, r * 0.14);
        ctx.fillStyle = solid || '#eef3f6'; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
        if (!solid) {
          ofRect(bx - r * 0.24, by + r * 0.09, r * 0.48, r * 0.07, '#1aa6b8');
          ofDot(bx, by - r * 0.03, r * 0.035, '#9dff5c');
        }
      }
      // Plaques de hanches
      for (const s of [-1, 1]) {
        plate([[x + s * w * 0.72, t + h * 0.6], [x + s * w * 1.26, t + h * 0.64], [x + s * w * 1.2, t + h * 0.92], [x + s * w * 0.78, t + h * 0.94]], '#d5dee5');
        if (!solid) ofLine([[x + s * w * 0.86, t + h * 0.72], [x + s * w * 1.16, t + h * 0.74]], '#1aa6b8', r * 0.04);
      }
      // Grosses épaulières arrondies, bord turquoise et voyant vert
      for (const s of [-1, 1]) {
        const cx = x + s * w * 1.05, cy = t + r * 0.15;
        ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.55, r * 0.27, s * 0.15, 0, TAU);
        ctx.fillStyle = solid || '#eef3f6'; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
        if (!solid) {
          ctx.save();
          ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.55, r * 0.27, s * 0.15, 0, TAU); ctx.clip();
          ofRect(cx - w * 0.6, cy + r * 0.1, w * 1.2, r * 0.2, '#1aa6b8');
          ctx.restore();
          ofDot(cx + s * w * 0.18, cy - r * 0.04, r * 0.04, '#9dff5c');
        }
      }
    },
  },
  {
    id: 'pop-valkyrie', name: 'Cuirasse de valkyrie', price: 280, color: '#a9b7c9', feet: '#7d4b2a',
    desc: 'Forgée dans les nuages par un forgeron grincheux. Les ailes sont décoratives, hélas.',
    rear({ x, t, h, w, r }) { // vue de dos : la plaque dorsale gravée, la ceinture et les lanières de cuir
      ofPoly([[x - w * 0.72, t + h * 0.3], [x + w * 0.72, t + h * 0.3], [x + w * 0.52, t + h * 0.76], [x - w * 0.52, t + h * 0.76]], '#dfe7f0');
      for (let i = 0; i < 3; i++) ofLine([[x - w * 0.42, t + h * (0.48 + i * 0.08)], [x, t + h * (0.54 + i * 0.08)], [x + w * 0.42, t + h * (0.48 + i * 0.08)]], '#a9b7c9', r * 0.025);
      ofRect(x - w, t + h * 0.78, w * 2, h * 0.07, '#7d4b2a');
      for (let i = -3; i <= 3; i++) ofPoly([[x + (i - 0.5) * w * 0.3, t + h * 0.85], [x + (i + 0.5) * w * 0.3, t + h * 0.85], [x + i * w * 0.3, t + h * 1.02]], i % 2 ? '#9a6038' : '#7d4b2a');
    },
    draw({ x, t, h, w, r }) {
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { // ailes gravées
        ofPoly([[x + s * w * 0.08, t + h * (0.6 + i * 0.05)], [x + s * w * (0.86 - i * 0.18), t + h * (0.4 + i * 0.1)], [x + s * w * (0.7 - i * 0.14), t + h * (0.54 + i * 0.09)]], i % 2 ? '#f7fafc' : '#dfe7f0');
      }
      ofDot(x, t + h * 0.62, r * 0.1, '#7d4b2a'); ofDot(x, t + h * 0.62, r * 0.07, '#ff7d5c');
      ofRect(x - w, t + h * 0.78, w * 2, h * 0.07, '#7d4b2a');
      for (let i = -3; i <= 3; i++) ofPoly([[x + (i - 0.5) * w * 0.3, t + h * 0.85], [x + (i + 0.5) * w * 0.3, t + h * 0.85], [x + i * w * 0.3, t + h * 1.02]], i % 2 ? '#7d4b2a' : '#9a6038');
    },
  },
  {
    // id 'pop-crab' gardé (c'était la Carapace du crabe samouraï) : les sauvegardes qui l'ont achetée récupèrent cette tenue
    id: 'pop-crab', name: 'Tenue de feu', price: 250, color: '#e8431c', feet: '#7a1d08', iconScale: 0.85,
    desc: 'Une tenue qui flambe pour de vrai. Ne pas porter à côté des rideaux.',
    rear(b) { this.draw(b); }, // vue de dos : les mêmes flammes ; celles qui tournent autour passent devant et derrière à l'envers
    // Flammes qui lèchent le corps de bas en haut (dans la tenue)
    draw({ x, t, h, w, r }) {
      for (const [c, k] of [['#ff8a1f', 1], ['#ffd23f', 0.62]]) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - w, t + h);
        const n = 5;
        for (let i = 0; i < n; i++) {
          const x0 = x - w + (w * 2 * i) / n, x1 = x0 + (w * 2) / n;
          const top = t + h * (1 - (0.55 + 0.18 * Math.sin(ANIM_T * 7 + i * 1.9)) * k);
          ctx.quadraticCurveTo(x0, t + h * (1 - 0.2 * k), (x0 + x1) / 2, top);
          ctx.quadraticCurveTo(x1, t + h * (1 - 0.2 * k), x1, t + h * (1 - 0.1 * k));
        }
        ctx.lineTo(x + w, t + h); ctx.closePath(); ctx.fill();
      }
    },
    // Petites flammes qui volent en cercle autour du personnage : celles de l'arrière du cercle passent derrière
    // le corps (back), celles de l'avant devant (over)
    back(b) { popFireOrbit(b, false); },
    over(b) { popFireOrbit(b, true); },
  },
  {
    id: 'pop-creature', name: 'Costume de monstre de poche', price: 240, color: '#ffd83a', feet: '#e0a800',
    desc: 'Petit, rond et collectionnable. Il en existe huit cents autres, mais c\'est lui le plus mignon.',
    rear({ x, t, h, w }) { // vue de dos : deux rayures brunes en travers du dos (la queue passe devant)
      for (const y of [0.52, 0.68]) { ctx.fillStyle = '#8a5a1e'; ctx.beginPath(); ctx.ellipse(x, t + h * y, w * 0.72, h * 0.045, 0, 0, TAU); ctx.fill(); }
    },
    // Queue en éclair derrière le personnage, qui pointe vers le haut et remue en marchant
    back({ x, t, b, w, r, walk, moving, solid, line, lw }) {
      const sway = moving ? Math.sin(walk) * 0.12 : Math.sin(ANIM_T * 2.4) * 0.05;
      ctx.save();
      ctx.translate(x + w * 0.55, b - r * 0.12);
      ctx.rotate(0.35 + sway);
      const u = r; // tracé de l'éclair, en unités du personnage (vers le haut = y négatif)
      const pts = [[-0.08, 0], [0.1, 0], [0.16, -0.28], [0.42, -0.3], [0.5, -0.62], [0.86, -0.66], [0.9, -1.06],
        [0.62, -1.08], [0.56, -0.78], [0.24, -0.76], [0.18, -0.44], [-0.04, -0.42]];
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px * u, py * u) : ctx.moveTo(px * u, py * u)));
      ctx.closePath();
      ctx.fillStyle = solid || '#ffd83a'; ctx.fill();
      ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.strokeStyle = line; ctx.stroke();
      if (!solid) { // base de la queue plus foncée
        ctx.save(); ctx.clip();
        ctx.fillStyle = '#e0a800'; ctx.fillRect(-0.2 * u, -0.3 * u, 0.5 * u, 0.32 * u);
        ctx.restore();
      }
      ctx.restore();
    },
    draw({ x, t, h, w, r }) {
      ctx.fillStyle = '#fff2a8'; ctx.beginPath(); ctx.ellipse(x, t + h * 0.72, w * 0.56, h * 0.34, 0, 0, TAU); ctx.fill(); // ventre clair
      for (const [dx, dy, k] of [[-0.82, 0.46, 0.1], [-0.76, 0.7, 0.07], [0.82, 0.5, 0.08], [0.78, 0.76, 0.1]]) ofDot(x + dx * w, t + dy * h, r * k, '#ff8f7a');
      ofPoly([[x, t + h * 0.5], [x + w * 0.22, t + h * 0.66], [x, t + h * 0.86], [x - w * 0.22, t + h * 0.66]], '#e0a800');
      ofLine([[x, t + h * 0.56], [x, t + h * 0.82]], '#fff2a8', r * 0.03);
    },
  },
  {
    // id 'pop-magical' gardé (c'était l'Uniforme de magicienne pastel) : les sauvegardes qui l'ont acheté récupèrent cette tenue
    id: 'pop-magical', name: 'Tenue du ninja orange', price: 270, color: '#ff8a1f', feet: '#2c3e75',
    desc: 'Une combinaison orange vif, impossible à rater pour un ninja. Il ne renonce jamais, et il le crie très fort.',
    rear({ x, t, h, w, r }) { // vue de dos : épaules bleu nuit et la grande spirale rouge au milieu du dos
      ofRect(x - w, t, w * 2, h * 0.3, '#1f2a4d');
      const cy = t + h * 0.62;
      ofDot(x, cy, r * 0.18, '#f5f5f5'); ofDot(x, cy, r * 0.15, '#e0262b');
      ctx.strokeStyle = '#f5f5f5'; ctx.lineWidth = r * 0.025; ctx.beginPath();
      for (let i = 0; i <= 30; i++) { const a = i * 0.42, rr = r * 0.0045 * i; ctx.lineTo(x + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
      ctx.stroke();
      ofRect(x - w, t + h * 0.86, w * 2, h * 0.14, '#1f2a4d');
    },
    draw({ x, t, h, w, r }) {
      // Épaules et haut des manches bleu nuit, col blanc
      ofPoly([[x - w, t], [x + w, t], [x + w, t + h * 0.3], [x + w * 0.4, t + h * 0.2], [x - w * 0.4, t + h * 0.2], [x - w, t + h * 0.3]], '#1f2a4d');
      ofPoly([[x - w * 0.42, t], [x + w * 0.42, t], [x + w * 0.24, t + h * 0.24], [x - w * 0.24, t + h * 0.24]], '#f5f5f5');
      // Fermeture éclair et sa tirette
      ofLine([[x, t + h * 0.24], [x, t + h * 0.8]], '#1f2a4d', r * 0.04);
      ofRect(x - r * 0.035, t + h * 0.3, r * 0.07, r * 0.1, '#c7cfdc');
      // Spirale rouge sur l'épaule
      const sx = x - w * 0.6, sy = t + h * 0.46;
      ofDot(sx, sy, r * 0.11, '#e0262b');
      ctx.strokeStyle = '#ffd1a8'; ctx.lineWidth = r * 0.025; ctx.beginPath();
      for (let i = 0; i <= 24; i++) { const a = i * 0.45, rr = r * 0.008 * i * 0.35; ctx.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); }
      ctx.stroke();
      // Bas du pantalon : bande bleu nuit
      ofRect(x - w, t + h * 0.86, w * 2, h * 0.14, '#1f2a4d');
    },
  },
  {
    id: 'pop-explorer', name: 'Blouson d\'explorateur', price: 250, iconScale: 0.76, color: '#efe0bd', feet: '#3c4a2a',
    desc: 'Boussole, carte au trésor et sandwich. Les temples maudits n\'ont qu\'à bien se tenir.',
    rear({ x, t, h, w, r }) { // vue de dos : le blouson kaki et sa couture (le gros sac passe devant)
      ofRect(x - w, t, w * 2, h, '#66773f');
      ofLine([[x, t], [x, t + h]], '#55652f', r * 0.03);
      ofRect(x - w, t + h * 0.9, w * 2, h * 0.1, '#50602f');
    },
    draw({ x, t, h, w, r }) {
      for (const s of [-1, 1]) {
        ofPoly([[x + s * w, t], [x + s * w * 0.3, t], [x + s * w * 0.42, t + h], [x + s * w, t + h]], '#66773f');
        ofPoly([[x + s * w * 0.3, t], [x + s * w * 0.66, t], [x + s * w * 0.4, t + h * 0.5]], '#7f9150');
      }
      ctx.fillStyle = '#50602f'; ctx.beginPath(); ctx.roundRect(x - w * 0.88, t + h * 0.6, w * 0.38, h * 0.24, r * 0.03); ctx.fill();
      ofPoly([[x - w * 0.84, t + h * 0.6], [x - w * 0.8, t + h * 0.48], [x - w * 0.58, t + h * 0.51], [x - w * 0.56, t + h * 0.6]], '#ffe9b0'); // carte
      const cx = x + w * 0.66, cy = t + h * 0.68, a = Math.sin(ANIM_T * 2) * 0.5; // boussole
      ofDot(cx, cy, r * 0.13, '#b98a22'); ofDot(cx, cy, r * 0.1, '#ffffff');
      ofLine([[cx, cy], [cx + Math.sin(a) * r * 0.08, cy - Math.cos(a) * r * 0.08]], '#e0442c', r * 0.03);
      ofLine([[cx, cy], [cx - Math.sin(a) * r * 0.07, cy + Math.cos(a) * r * 0.07]], '#33415c', r * 0.03);
    },
    // Gros sac d'aventurier en cuir dans le dos (rabat, boucle, poche), avec une corde enroulée attachée sur le côté
    // qui se balance en marchant
    back({ x, t, b, w, r, walk, moving, solid, line, lw }) {
      const bob = moving ? Math.abs(Math.sin(walk)) * r * 0.03 : 0;
      const top = t - r * 0.16 - bob;
      const box = (bx, by, bw, bh, rr, fill) => {
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, rr);
        ctx.fillStyle = solid || fill; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
      };
      box(x - w * 1.3, top, w * 2.6, b - top - r * 0.06, r * 0.2, '#8a5a2b');                   // sac
      box(x - w * 1.36, top - r * 0.04, w * 2.72, r * 0.36, r * 0.16, '#6e4521');                 // rabat
      if (!solid) {
        ofRect(x - w * 1.2, top + r * 0.12, w * 0.16, r * 0.5, '#5a3818');                        // sangle
        ofRect(x - w * 1.24, top + r * 0.3, w * 0.24, r * 0.08, '#d9b45a');                       // boucle
      }
      box(x - w * 1.5, top + r * 0.44, w * 0.42, r * 0.34, r * 0.08, '#7a4e25');                  // poche latérale
      // Corde enroulée accrochée sur le côté droit (3 boucles), se balance
      const sw = moving ? Math.sin(walk) * 0.12 : Math.sin(ANIM_T * 1.5) * 0.03;
      ctx.save();
      ctx.translate(x + w * 1.25, top + r * 0.22);
      ctx.rotate(sw);
      ctx.lineWidth = lw; ctx.strokeStyle = line;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, r * 0.12); ctx.stroke();                 // attache
      for (let i = 0; i < 3; i++) {
        const cy = r * 0.36 + i * r * 0.035, rx = r * (0.24 - i * 0.02), ry = r * 0.22;
        ctx.beginPath(); ctx.ellipse(r * 0.02 * i, cy, rx, ry, 0, 0, TAU);
        ctx.lineWidth = r * 0.11; ctx.strokeStyle = line; ctx.stroke();                           // contour de la corde
        ctx.lineWidth = r * 0.07; ctx.strokeStyle = solid || (i % 2 ? '#c99a52' : '#dcb36a'); ctx.stroke();
      }
      if (!solid) { // nœud
        ctx.fillStyle = '#b8853f'; ctx.beginPath(); ctx.ellipse(0, r * 0.14, r * 0.07, r * 0.05, 0, 0, TAU); ctx.fill();
        ctx.lineWidth = lw * 0.8; ctx.strokeStyle = line; ctx.stroke();
      }
      ctx.restore();
    },
  },
  {
    // id 'pop-specter' gardé (c'était la Combinaison de chasseur de spectres) : les sauvegardes qui l'ont achetée récupèrent cette tenue
    id: 'pop-specter', name: 'Tenue de petit robot', price: 270, color: '#eef1f6', feet: '#5b6577', hideFeet: true,
    desc: 'Une coque blanche, des panneaux bleus et une roue à la place des pieds. Bip bip, bloup ?',
    rear({ x, t, h, w, r }) { // vue de dos : bande bleue, trappe de la batterie et sa jauge de charge qui se remplit
      ofRect(x - w, t + h * 0.12, w * 2, h * 0.07, '#2f6fd6');
      ctx.fillStyle = '#c7cfdc'; ctx.beginPath(); ctx.roundRect(x - w * 0.55, t + h * 0.4, w * 1.1, h * 0.42, r * 0.04); ctx.fill();
      for (const [dx, dy] of [[-0.46, 0.45], [0.46, 0.45], [-0.46, 0.77], [0.46, 0.77]]) ofDot(x + dx * w, t + dy * h, r * 0.025, '#5b6577');
      ofRect(x - w * 0.32, t + h * 0.5, w * 0.64, h * 0.22, '#2f3b52');
      const n = 1 + Math.floor(ANIM_T * 1.5) % 3;
      for (let i = 0; i < n; i++) ofRect(x - w * 0.27 + i * w * 0.19, t + h * 0.53, w * 0.15, h * 0.16, '#5bff8a');
    },
    rearUnder: null,
    rearOver(b) { this.over(b); }, // la base à roulettes reste sous le corps
    // Coque : panneaux bleus, grille, voyants qui clignotent
    draw({ x, t, h, w, r }) {
      ofRect(x - w, t + h * 0.12, w * 2, h * 0.07, '#2f6fd6');
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#2f6fd6'; ctx.beginPath(); ctx.roundRect(x + s * w * 0.6 - w * 0.22, t + h * 0.3, w * 0.44, h * 0.5, r * 0.04); ctx.fill();
        ofRect(x + s * w * 0.6 - w * 0.12, t + h * 0.36, w * 0.24, h * 0.06, '#9fc2ff');
      }
      ctx.fillStyle = '#c7cfdc'; ctx.beginPath(); ctx.roundRect(x - w * 0.24, t + h * 0.3, w * 0.48, h * 0.38, r * 0.03); ctx.fill();
      for (let i = 0; i < 4; i++) ofRect(x - w * 0.18, t + h * (0.34 + i * 0.08), w * 0.36, h * 0.03, '#8792a6'); // grille
      const blink = Math.floor(ANIM_T * 3) % 3;
      for (let i = 0; i < 3; i++) ofDot(x + (i - 1) * w * 0.16, t + h * 0.76, r * 0.035, i === blink ? '#ff4f5e' : '#5b6577');
    },
    // Base à roulettes à la place des pieds : carénage bleu et une grosse roue dont les rayons tournent en roulant
    over({ x, b, w, r, walk, moving, solid, line, lw }) {
      const by = b - r * 0.04;
      // Carénage
      ctx.beginPath();
      ctx.moveTo(x - w * 0.82, by - r * 0.08); ctx.lineTo(x + w * 0.82, by - r * 0.08);
      ctx.lineTo(x + w * 0.62, by + r * 0.1); ctx.lineTo(x - w * 0.62, by + r * 0.1); ctx.closePath();
      ctx.fillStyle = solid || '#2f6fd6'; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
      // Roue
      const wy = by + r * 0.16, wr = r * 0.17;
      ctx.beginPath(); ctx.arc(x, wy, wr, 0, TAU);
      ctx.fillStyle = solid || '#3b4252'; ctx.fill(); ctx.stroke();
      if (!solid) {
        const rot = (moving ? walk * 1.5 : 0);
        ctx.strokeStyle = '#aab3c4'; ctx.lineWidth = r * 0.03;
        ctx.beginPath();
        for (let i = 0; i < 3; i++) { const a = rot + (i * Math.PI) / 3; ctx.moveTo(x + Math.cos(a) * wr * 0.75, wy + Math.sin(a) * wr * 0.75); ctx.lineTo(x - Math.cos(a) * wr * 0.75, wy - Math.sin(a) * wr * 0.75); }
        ctx.stroke();
        ofDot(x, wy, wr * 0.25, '#eef1f6');
      }
    },
  },
  {
    id: 'pop-hacker', name: 'Manteau de hacker', price: 300, color: '#0e0c18', feet: '#05040a',
    desc: 'Il tape très vite sur un clavier sans regarder, puis annonce : « C\'est bon, je suis dedans. »',
    rear({ x, t, h, w, r }) { // vue de dos : les pixels qui clignotent et la capuche du manteau
      const tick = Math.floor(ANIM_T * 5);
      for (let j = 0; j < 8; j++) for (let i = 0; i < 9; i++) {
        const n = (i * 23 + j * 13 + tick * ((i + j) % 3 ? 0 : 7)) % 11;
        if (n < 3) ofRect(x - w + i * w * 0.23, t + j * h * 0.125, w * 0.16, h * 0.05, ['#ff2e88', '#22e4ff', '#4a3d7a'][n]);
      }
      ctx.fillStyle = '#1f1a35'; ctx.beginPath(); ctx.moveTo(x - w * 0.8, t);
      ctx.quadraticCurveTo(x - w * 0.9, t + h * 0.56, x, t + h * 0.64);
      ctx.quadraticCurveTo(x + w * 0.9, t + h * 0.56, x + w * 0.8, t); ctx.closePath(); ctx.fill();
      ofLine([[x, t + h * 0.64], [x, t + h]], '#ff2e88', r * 0.035);
    },
    draw({ x, t, h, w, r }) {
      const tick = Math.floor(ANIM_T * 5);
      for (let j = 0; j < 8; j++) for (let i = 0; i < 9; i++) { // pixels qui clignotent
        const n = (i * 31 + j * 17 + tick * ((i + j) % 3 ? 0 : 7)) % 11;
        if (n < 3) ofRect(x - w + i * w * 0.23, t + j * h * 0.125, w * 0.16, h * 0.05, ['#ff2e88', '#22e4ff', '#4a3d7a'][n]);
      }
      for (const s of [-1, 1]) ofPoly([[x + s * w * 0.1, t], [x + s * w * 0.56, t], [x + s * w * 0.2, t + h], [x, t + h]], '#1f1a35');
      ofLine([[x, t + h * 0.1], [x, t + h]], 'rgba(255, 46, 136, .3)', r * 0.13);
      ofLine([[x, t + h * 0.1], [x, t + h]], '#ff2e88', r * 0.035);
    },
  },
];

/* ---------- Chapeaux ---------- */
const POP_HATS = [
  {
    // id 'pop-hood' gardé (c'était la Capuche du justicier de minuit) : les sauvegardes qui l'ont achetée récupèrent ce casque
    id: 'pop-hood', name: 'Casque militaire', price: 260, iconScale: 0.9,
    desc: 'Un casque kaki à taches de camouflage, avec sa jugulaire. Va très bien avec le Treillis.',
    rear(u, white) { hatMirror(this, u, white); }, // de dos : le même casque, taches de l'autre côté
    draw(u, white) {
      ctx.save(); // un peu moins gros (88 %), réduit autour du haut du visage pour rester bien posé
      ctx.translate(0, -u * 0.3); ctx.scale(0.88, 0.88); ctx.translate(0, u * 0.3);
      // Jugulaire (derrière le casque, descend le long des joues)
      ctx.strokeStyle = HAT_LINE; ctx.lineWidth = Math.max(2, u * 0.13); ctx.lineCap = 'round';
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * u * 0.82, -u * 0.5); ctx.quadraticCurveTo(s * u * 0.86, u * 0.2, s * u * 0.62, u * 0.55); ctx.stroke(); }
      ctx.strokeStyle = white || '#3a4320'; ctx.lineWidth = Math.max(1.2, u * 0.07);
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * u * 0.82, -u * 0.5); ctx.quadraticCurveTo(s * u * 0.86, u * 0.2, s * u * 0.62, u * 0.55); ctx.stroke(); }
      // Coque : dôme arrondi avec un bord légèrement évasé
      const shell = () => {
        ctx.beginPath();
        ctx.moveTo(-u * 1.02, -u * 0.42);
        ctx.quadraticCurveTo(-u * 0.98, -u * 1.38, 0, -u * 1.4);
        ctx.quadraticCurveTo(u * 0.98, -u * 1.38, u * 1.02, -u * 0.42);
        ctx.quadraticCurveTo(0, -u * 0.6, -u * 1.02, -u * 0.42);
        ctx.closePath();
      };
      shell(); ctx.fillStyle = white || '#5f6e34'; ctx.fill();
      if (!white) {
        ctx.save(); shell(); ctx.clip();
        for (const [dx, dy, rx, ry, c] of [[-0.5, -1.0, 0.28, 0.14, '#4b5a2a'], [0.35, -1.15, 0.24, 0.12, '#8a7a4a'], [0.55, -0.72, 0.26, 0.12, '#3e4a22'],
          [-0.1, -0.78, 0.22, 0.1, '#8a7a4a'], [-0.78, -0.62, 0.2, 0.1, '#3e4a22']]) {
          ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(dx * u, dy * u, rx * u, ry * u, dx, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.ellipse(-u * 0.42, -u * 1.12, u * 0.22, u * 0.08, -0.5, 0, TAU); ctx.fill();
        ctx.restore();
      }
      hatStroke(u); shell(); ctx.stroke();
      // Bord du casque (bande plus foncée)
      ctx.fillStyle = white || '#46522a';
      ctx.beginPath(); ctx.moveTo(-u * 1.02, -u * 0.42); ctx.quadraticCurveTo(0, -u * 0.6, u * 1.02, -u * 0.42);
      ctx.quadraticCurveTo(u * 1.04, -u * 0.32, u * 0.96, -u * 0.32); ctx.quadraticCurveTo(0, -u * 0.48, -u * 0.96, -u * 0.32);
      ctx.quadraticCurveTo(-u * 1.04, -u * 0.32, -u * 1.02, -u * 0.42); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    },
  },
  {
    id: 'pop-feather', name: 'Chapeau du rôdeur sylvain', price: 210,
    desc: 'Un chapeau de feutre avec une grande plume turquoise. L\'oiseau était d\'accord.',
    rear(u, white) { hatMirror(this, u, white); }, // de dos : la plume passe de l'autre côté
    draw(u, white) {
      hatStroke(u);
      ctx.save(); ctx.translate(u * 0.42, -u * 0.72); ctx.rotate(0.5 + Math.sin(ANIM_T * 2) * 0.05); // plume
      ctx.fillStyle = white || '#35c4b5'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-u * 0.34, -u * 0.55, 0, -u * 1.0); ctx.quadraticCurveTo(u * 0.3, -u * 0.5, 0, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!white) ofLine([[0, 0], [0, -u * 0.8]], '#1b7c72', u * 0.04);
      ctx.restore(); hatStroke(u);
      popPoly(u, [[-0.62, -0.5], [-0.5, -1.08], [0.1, -1.24], [0.6, -0.96], [0.64, -0.5]], white || '#a4502c');
      ofRect(-u * 0.6, -u * 0.72, u * 1.22, u * 0.14, white || '#ffd166');
      popPoly(u, [[-1.2, -0.66], [-0.6, -0.56], [0.6, -0.56], [1.05, -0.72], [0.9, -0.42], [0, -0.34], [-0.9, -0.44]], white || '#8a3f20');
    },
  },
  {
    id: 'pop-pixelcap', name: 'Casquette pixel', price: 200,
    desc: 'La casquette rouge du héros de jeu rétro, dessinée carré par carré. Elle saute plus haut que toi, et elle le sait.',
    rear(u, white) { hatMirror(this, u, white); }, // de dos : la queue et le reflet de l'autre côté
    // Béret rouge en pixel art, vu de face : large galette bouffante qui déborde de la tête, petite queue
    // sur le dessus et bandeau plus foncé en bas
    draw(u, white) {
      const p = u * 0.12, y0 = -u * 1.3; // carrés de 0,12 u : à peine plus large que la tête (0,17 avant, trop gros)
      const R = '#e0262b', RD = '#a8151a', RL = '#ff6a5c';
      // [colonne de départ, nombre de carrés] par rangée, du haut vers le bas ; dernière rangée = bandeau
      const rows = [[-1, 2], [-3, 6], [-6, 12], [-7, 14], [-7, 14], [-6, 12]];
      const cells = new Set();
      rows.forEach(([i0, n], j) => {
        for (let i = i0; i < i0 + n; i++) {
          cells.add(i + ',' + j);
          ofRect(i * p, y0 + j * p, p + 0.5, p + 0.5, white || (j === rows.length - 1 ? RD : R));
        }
      });
      if (!white) for (const [i, j] of [[-1, 0], [-2, 1], [-1, 1], [-5, 2], [-4, 2], [-3, 2], [-6, 3], [-5, 3]]) ofRect(i * p, y0 + j * p, p + 0.5, p + 0.5, RL); // reflet
      // Contour en escalier : chaque bord de carré sans voisin
      hatStroke(u); ctx.beginPath();
      for (const key of cells) {
        const [i, j] = key.split(',').map(Number), X = i * p, Y = y0 + j * p;
        if (!cells.has(i + ',' + (j - 1))) { ctx.moveTo(X, Y); ctx.lineTo(X + p, Y); }
        if (!cells.has(i + ',' + (j + 1))) { ctx.moveTo(X, Y + p); ctx.lineTo(X + p, Y + p); }
        if (!cells.has((i - 1) + ',' + j)) { ctx.moveTo(X, Y); ctx.lineTo(X, Y + p); }
        if (!cells.has((i + 1) + ',' + j)) { ctx.moveTo(X + p, Y); ctx.lineTo(X + p, Y + p); }
      }
      ctx.stroke();
    },
  },
  {
    id: 'pop-emperorhelm', name: 'Couronne de l\'empereur galactique', price: 280, iconScale: 0.85,
    desc: 'Cinq pointes, une par planète conquise. Il prétend que la cinquième était déjà vide.',
    rear(u, white) { // de dos : les cinq pointes et le bandeau, sans la gemme lumineuse (elle est devant)
      hatStroke(u);
      for (const [x, y, a] of [[-0.74, -1.3, -0.95], [0.74, -1.3, 0.95], [-0.4, -1.55, -0.5], [0.4, -1.55, 0.5]]) popPoly(u, [[x - 0.17, -0.7], [a, y], [x + 0.17, -0.7]], white || '#8d7aa8');
      popPoly(u, [[-0.2, -0.7], [0, -1.8], [0.2, -0.7]], white || '#b9a6d6');
      popPoly(u, [[-0.9, -0.42], [-0.82, -0.94], [0, -0.82], [0.82, -0.94], [0.9, -0.42], [0, -0.52]], white || '#5a0f2e');
      if (!white) ofLine([[-u * 0.6, -u * 0.62], [0, -u * 0.7], [u * 0.6, -u * 0.62]], '#8a2a52', u * 0.05); // rivure
    },
    draw(u, white) {
      hatStroke(u);
      for (const [x, y, a] of [[-0.74, -1.3, -0.95], [0.74, -1.3, 0.95], [-0.4, -1.55, -0.5], [0.4, -1.55, 0.5]]) popPoly(u, [[x - 0.17, -0.7], [a, y], [x + 0.17, -0.7]], white || '#8d7aa8');
      popPoly(u, [[-0.2, -0.7], [0, -1.8], [0.2, -0.7]], white || '#b9a6d6');
      popPoly(u, [[-0.9, -0.42], [-0.82, -0.94], [0, -0.78], [0.82, -0.94], [0.9, -0.42], [0, -0.58]], white || '#5a0f2e');
      if (white) return;
      const k = 0.7 + 0.3 * Math.sin(ANIM_T * 2.5);
      glowDot(0, -u * 0.72, u * (0.11 + 0.2 * k), '#d05cff', 0.35);
      ofDot(0, -u * 0.72, u * 0.11, '#d05cff');
      ofDot(0, -u * 0.72, u * 0.04, '#fbe6ff');
    },
  },
  {
    id: 'pop-creatureears', name: 'Oreilles de monstre de poche', price: 190, iconScale: 0.72,
    desc: 'Deux longues oreilles jaunes au bout noir, assorties au costume. Elles frétillent quand ça sent l\'orage.',
    rear(u, white) { this.draw(u, white); }, // de dos : les mêmes oreilles (jaunes au bout noir des deux côtés)
    draw(u, white) {
      // Serre-tête jaune
      hatStroke(u);
      ctx.fillStyle = white || '#ffd83a';
      ctx.beginPath(); ctx.moveTo(-u * 0.84, -u * 0.46); ctx.bezierCurveTo(-u * 0.8, -u * 1.18, u * 0.8, -u * 1.18, u * 0.84, -u * 0.46);
      ctx.quadraticCurveTo(0, -u * 0.86, -u * 0.84, -u * 0.46); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Longues oreilles pointues, inclinées vers l'extérieur, bout noir ; elles frétillent un peu
      for (const s of [-1, 1]) {
        const wig = Math.sin(ANIM_T * 4 + (s > 0 ? 1 : 0)) * 0.05;
        ctx.save();
        ctx.translate(s * u * 0.42, -u * 0.86);
        ctx.rotate(s * (0.5 + wig));
        const ear = () => { ctx.beginPath(); ctx.moveTo(-u * 0.2, 0); ctx.quadraticCurveTo(-u * 0.26, -u * 0.7, 0, -u * 1.15); ctx.quadraticCurveTo(u * 0.26, -u * 0.7, u * 0.2, 0); ctx.closePath(); };
        ear(); ctx.fillStyle = white || '#ffd83a'; ctx.fill();
        if (!white) { ctx.save(); ear(); ctx.clip(); ctx.fillStyle = '#1a1a1a'; ctx.fillRect(-u * 0.4, -u * 1.2, u * 0.8, u * 0.36); ctx.restore(); }
        hatStroke(u); ear(); ctx.stroke();
        ctx.restore();
      }
    },
  },
  {
    // id 'pop-mohawk' gardé (c'était la Crête de rockeur spatial) : les sauvegardes qui l'ont achetée récupèrent ce masque
    id: 'pop-mohawk', name: 'Masque du chevalier noir', price: 230, iconScale: 0.8, iconY: -0.55,
    desc: 'Une cagoule noire qui couvre tout le haut du visage, avec deux petites oreilles pointues. Ne sort que la nuit.',
    rear(u, white) { // de dos : la cagoule couvre toute la tête jusqu'à la nuque, avec ses deux oreilles pointues
      ctx.save();
      const ey = GL_EYE_Y * u;
      ctx.translate(0, ey); ctx.scale(0.93, 0.93); ctx.translate(0, -ey);
      ctx.beginPath();
      ctx.moveTo(-u * 0.9, u * 0.62);
      ctx.lineTo(-u * 0.9, -u * 0.4);
      ctx.quadraticCurveTo(-u * 0.88, -u * 0.86, -u * 0.62, -u * 0.94);
      ctx.lineTo(-u * 0.56, -u * 1.4); ctx.lineTo(-u * 0.32, -u * 1.02);
      ctx.quadraticCurveTo(0, -u * 1.1, u * 0.32, -u * 1.02);
      ctx.lineTo(u * 0.56, -u * 1.4); ctx.lineTo(u * 0.62, -u * 0.94);
      ctx.quadraticCurveTo(u * 0.88, -u * 0.86, u * 0.9, -u * 0.4);
      ctx.lineTo(u * 0.9, u * 0.62);
      ctx.quadraticCurveTo(0, u * 0.78, -u * 0.9, u * 0.62);
      ctx.closePath();
      ctx.fillStyle = white || '#1c1d26'; ctx.fill();
      hatStroke(u); ctx.stroke();
      if (!white) {
        ofLine([[0, -u * 1.04], [0, u * 0.7]], '#2c2d38', u * 0.05); // couture
        ctx.fillStyle = 'rgba(255,255,255,.14)';
        ctx.beginPath(); ctx.ellipse(u * 0.4, -u * 0.62, u * 0.22, u * 0.08, 0.4, 0, TAU); ctx.fill();
      }
      ctx.restore();
    },
    draw(u, white) {
      const ex = GL_EYE_X * u, ey = GL_EYE_Y * u;
      ctx.save(); // un peu plus petit (93 %), réduit autour des yeux pour qu'ils restent dans les trous
      ctx.translate(0, ey); ctx.scale(0.93, 0.93); ctx.translate(0, -ey);
      // Cagoule : couvre la tête et le visage jusque sous les yeux, petites oreilles pointues, pointe sur le nez
      ctx.beginPath();
      ctx.moveTo(-u * 0.9, ey + u * 0.36);
      ctx.lineTo(-u * 0.9, -u * 0.4);
      ctx.quadraticCurveTo(-u * 0.88, -u * 0.86, -u * 0.62, -u * 0.94);
      ctx.lineTo(-u * 0.56, -u * 1.4); ctx.lineTo(-u * 0.32, -u * 1.02);  // oreille gauche
      ctx.quadraticCurveTo(0, -u * 1.1, u * 0.32, -u * 1.02);
      ctx.lineTo(u * 0.56, -u * 1.4); ctx.lineTo(u * 0.62, -u * 0.94);    // oreille droite
      ctx.quadraticCurveTo(u * 0.88, -u * 0.86, u * 0.9, -u * 0.4);
      ctx.lineTo(u * 0.9, ey + u * 0.36);
      ctx.quadraticCurveTo(u * 0.5, ey + u * 0.32, u * 0.2, ey + u * 0.2);
      ctx.lineTo(0, ey + u * 0.32);                                        // pointe sur le nez
      ctx.lineTo(-u * 0.2, ey + u * 0.2);
      ctx.quadraticCurveTo(-u * 0.5, ey + u * 0.32, -u * 0.9, ey + u * 0.36);
      ctx.closePath();
      // Trous des yeux, en amande et un peu froncés
      for (const s of [-1, 1]) {
        ctx.moveTo(s * (ex + u * 0.22), ey - u * 0.02);
        ctx.quadraticCurveTo(s * ex, ey - u * 0.24, s * (ex - u * 0.2), ey - u * 0.12);
        ctx.quadraticCurveTo(s * ex, ey + u * 0.2, s * (ex + u * 0.22), ey - u * 0.02);
      }
      ctx.fillStyle = white || '#1c1d26'; ctx.fill('evenodd');
      hatStroke(u); ctx.stroke();
      if (!white) { // reflets sur le haut de la cagoule
        ctx.fillStyle = 'rgba(255,255,255,.14)';
        ctx.beginPath(); ctx.ellipse(-u * 0.4, -u * 0.62, u * 0.22, u * 0.08, -0.4, 0, TAU); ctx.fill();
      }
      ctx.restore();
    },
  },
  {
    id: 'pop-mangahair', name: 'Coiffure de héros de manga', price: 290, iconScale: 0.85,
    desc: 'Défie la gravité, le vent et tous les coiffeurs de la ville. Avec reflet brillant obligatoire.',
    rear(u, white) { // de dos : les mèches en pointes couvrent tout l'arrière de la tête, jusqu'à la nuque
      hatStroke(u);
      popPoly(u, [[-0.86, 0.5], [-1.08, 0.16], [-0.92, 0.0], [-1.16, -0.5], [-0.9, -0.6], [-1.12, -1.02], [-0.66, -1.04], [-0.52, -1.42], [-0.14, -1.2], [0.3, -1.6], [0.42, -1.16], [0.96, -1.24], [0.84, -0.78], [1.14, -0.56], [0.92, -0.38], [1.1, 0.12], [0.86, 0.5],
        [0.62, 0.34], [0.46, 0.66], [0.22, 0.4], [0, 0.72], [-0.2, 0.4], [-0.44, 0.66], [-0.6, 0.34]], white || '#2bb7c9');
      if (white) return;
      for (const p of [[[0.3, -1.6], [0.2, -1.34], [0.36, -1.32]], [[-0.52, -1.42], [-0.57, -1.2], [-0.36, -1.28]], [[0.96, -1.24], [0.7, -1.14], [0.88, -1.0]], [[-1.12, -1.02], [-0.9, -1.0], [-1.0, -0.8]]]) ofPoly(p.map(([a, b]) => [a * u, b * u]), '#ff7ab8');
      ctx.strokeStyle = '#1d8f9e'; ctx.lineWidth = u * 0.05; ctx.lineCap = 'round'; // mèches
      for (const [x0, x1] of [[-0.5, -0.4], [0, 0.02], [0.48, 0.4]]) { ctx.beginPath(); ctx.moveTo(x0 * u, -u * 0.7); ctx.lineTo(x1 * u, u * 0.3); ctx.stroke(); }
      ofLine([[u * 0.5, -u * 0.8], [u * 0.1, -u * 0.92], [-u * 0.3, -u * 0.88]], '#c8fbff', u * 0.08);
    },
    draw(u, white) {
      hatStroke(u);
      popPoly(u, [[-0.86, 0.02], [-1.05, -0.5], [-0.86, -0.56], [-1.12, -1.02], [-0.66, -1.04], [-0.52, -1.42], [-0.14, -1.2], [0.3, -1.6], [0.42, -1.16], [0.96, -1.24], [0.84, -0.78], [1.14, -0.56], [0.88, -0.42], [0.86, 0.02],
        [0.68, -0.4], [0.5, -0.16], [0.34, -0.5], [0.02, -0.14], [-0.1, -0.52], [-0.44, -0.2], [-0.62, -0.46]], white || '#2bb7c9');
      if (white) return;
      for (const p of [[[0.3, -1.6], [0.2, -1.34], [0.36, -1.32]], [[-0.52, -1.42], [-0.57, -1.2], [-0.36, -1.28]], [[0.96, -1.24], [0.7, -1.14], [0.88, -1.0]], [[-1.12, -1.02], [-0.9, -1.0], [-1.0, -0.8]]]) ofPoly(p.map(([a, b]) => [a * u, b * u]), '#ff7ab8');
      ofLine([[-u * 0.5, -u * 0.8], [-u * 0.1, -u * 0.92], [u * 0.3, -u * 0.88]], '#c8fbff', u * 0.08);
    },
  },
  {
    id: 'pop-mortarboard', name: 'Coiffe d\'académie de magie', price: 220,
    desc: 'Remise aux apprentis qui réussissent l\'examen de potions sans faire exploser la salle.',
    rear(u, white) { hatMirror(this, u, white); }, // de dos : le pompon pend de l'autre côté
    draw(u, white) {
      hatStroke(u);
      popPoly(u, [[-0.76, -0.46], [-0.7, -0.96], [0.7, -0.96], [0.76, -0.46], [0, -0.6]], white || '#0f2f3d');
      popPoly(u, [[0, -1.42], [1.14, -1.04], [0, -0.7], [-1.14, -1.04]], white || '#1b5468');
      if (white) return;
      ofLine([[0, -u * 1.06], [u * 0.8, -u * 0.96], [u * 0.8 + Math.sin(ANIM_T * 3) * u * 0.04, -u * 0.5]], '#b48cff', u * 0.06);
      const sx = u * 0.8 + Math.sin(ANIM_T * 3) * u * 0.05;
      glowDot(sx, -u * 0.42, u * 0.36, '#ffe9a3', 0.35);
      ofStar(sx, -u * 0.42, u * 0.16, '#ffe9a3');
      ofDot(0, -u * 1.06, u * 0.07, '#b48cff');
    },
  },
  {
    id: 'pop-wings', name: 'Casque de valkyrie', price: 250, iconScale: 0.72, iconY: -0.3,
    desc: 'Un casque d\'argent, deux grandes ailes blanches et de longues tresses blondes. Attention en passant les portes.',
    rear(u, white) { // de dos : les ailes, le casque et son bandeau, et les deux tresses qui tombent dans le dos
      hatStroke(u);
      for (const s of [-1, 1]) for (let i = 2; i >= 0; i--) {
        ctx.fillStyle = white || ['#ffffff', '#e3ebf5', '#c6d3e3'][i]; ctx.beginPath();
        ctx.moveTo(s * u * 0.7, -u * 0.46); ctx.quadraticCurveTo(s * u * (1.45 - i * 0.02), -u * (0.6 + i * 0.12), s * u * (1.42 - i * 0.16), -u * (1.0 + i * 0.3)); ctx.quadraticCurveTo(s * u * 0.95, -u * (0.9 + i * 0.2), s * u * 0.66, -u * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      // Cheveux blonds sous le casque, puis deux tresses côte à côte
      ctx.fillStyle = white || '#f2c94c';
      ctx.beginPath(); ctx.moveTo(-u * 0.86, -u * 0.5); ctx.quadraticCurveTo(-u * 0.9, u * 0.2, -u * 0.5, u * 0.4); ctx.lineTo(u * 0.5, u * 0.4); ctx.quadraticCurveTo(u * 0.9, u * 0.2, u * 0.86, -u * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      for (const s of [-1, 1]) {
        const sway = Math.sin(ANIM_T * 2 + (s > 0 ? 1 : 0)) * u * 0.03;
        for (let i = 0; i < 4; i++) {
          const k = 1 - i * 0.14, cy = u * (0.42 + i * 0.17);
          ctx.fillStyle = white || (i % 2 ? '#e0b43a' : '#f2c94c');
          ctx.beginPath(); ctx.ellipse(s * u * 0.28 + sway * (1 + i * 0.4), cy, u * 0.13 * k, u * 0.1, s * 0.3, 0, TAU); ctx.fill(); ctx.stroke();
        }
        ctx.fillStyle = white || '#d62828'; ctx.beginPath(); ctx.arc(s * u * 0.28 + sway * 2.6, u * 1.04, u * 0.05, 0, TAU); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = white || '#a9b7c9'; ctx.beginPath(); ctx.ellipse(0, -u * 0.5, u * 0.84, u * 0.62, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      popPoly(u, [[-0.86, -0.62], [0.86, -0.62], [0.84, -0.42], [-0.84, -0.42]], white || '#7d4b2a');
      if (!white) ofLine([[u * 0.5, -u * 0.76], [u * 0.3, -u * 0.96]], '#f2f6fb', u * 0.07);
    },
    draw(u, white) {
      hatStroke(u);
      // Cheveux blonds qui sortent du casque : mèches sur les côtés du visage, puis deux tresses jusqu'aux épaules
      for (const s of [-1, 1]) {
        const sway = Math.sin(ANIM_T * 2 + (s > 0 ? 1 : 0)) * u * 0.03;
        ctx.fillStyle = white || '#f2c94c';
        ctx.beginPath();
        ctx.moveTo(s * u * 0.86, -u * 0.5);
        ctx.quadraticCurveTo(s * u * 1.02, -u * 0.05, s * u * 0.9 + sway, u * 0.35);
        ctx.lineTo(s * u * 0.66 + sway, u * 0.3);
        ctx.quadraticCurveTo(s * u * 0.74, -u * 0.1, s * u * 0.6, -u * 0.48);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        for (let i = 0; i < 4; i++) { // tresse : maillons qui rétrécissent
          const k = 1 - i * 0.14, cy = u * (0.42 + i * 0.17);
          ctx.fillStyle = white || (i % 2 ? '#e0b43a' : '#f2c94c');
          ctx.beginPath(); ctx.ellipse(s * u * 0.78 + sway * (1 + i * 0.4), cy, u * 0.12 * k, u * 0.1, s * 0.3, 0, TAU); ctx.fill(); ctx.stroke();
        }
        ctx.fillStyle = white || '#d62828'; ctx.beginPath(); ctx.arc(s * u * 0.78 + sway * 2.6, u * 1.04, u * 0.05, 0, TAU); ctx.fill(); ctx.stroke(); // élastique
      }
      for (const s of [-1, 1]) for (let i = 2; i >= 0; i--) {
        ctx.fillStyle = white || ['#ffffff', '#e3ebf5', '#c6d3e3'][i]; ctx.beginPath();
        ctx.moveTo(s * u * 0.7, -u * 0.46); ctx.quadraticCurveTo(s * u * (1.45 - i * 0.02), -u * (0.6 + i * 0.12), s * u * (1.42 - i * 0.16), -u * (1.0 + i * 0.3)); ctx.quadraticCurveTo(s * u * 0.95, -u * (0.9 + i * 0.2), s * u * 0.66, -u * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = white || '#a9b7c9'; ctx.beginPath(); ctx.ellipse(0, -u * 0.5, u * 0.84, u * 0.62, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      popPoly(u, [[-0.86, -0.62], [0.86, -0.62], [0.84, -0.42], [0.16, -0.42], [0, -0.16], [-0.16, -0.42], [-0.84, -0.42]], white || '#7d4b2a');
      if (!white) { ofDot(0, -u * 0.52, u * 0.09, '#ff7d5c'); ofLine([[-u * 0.5, -u * 0.76], [-u * 0.3, -u * 0.96]], '#f2f6fb', u * 0.07); }
    },
  },
  {
    id: 'pop-slime', name: 'Gelée domestique', price: 260, iconScale: 0.8, iconY: -0.45,
    desc: 'Le tout premier monstre de l\'aventure, devenu chapeau. Il a avalé toute la tête, et il est très content. Va avec la Grosse gelée rose.',
    rear(u, white) { // de dos : la gelée toute ronde, sans son visage (il est devant)
      const k = Math.sin(ANIM_T * 4) * 0.03;
      const blob = () => { ctx.beginPath(); ctx.ellipse(0, -u * 0.04, u * (1.04 + k), u * (1.04 - k), 0, 0, TAU); };
      blob(); ctx.fillStyle = white || '#ff78b2'; ctx.fill();
      if (!white) {
        ctx.save(); blob(); ctx.clip();
        ctx.fillStyle = '#e85a98'; ctx.beginPath(); ctx.ellipse(-u * 0.3, u * 0.95, u * 1.0, u * 0.4, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(u * 0.5, -u * 0.72, u * 0.2, u * 0.09, 0.6, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.45)';
        for (const [dx, dy, rr] of [[-0.62, 0.3, 0.07], [-0.72, 0.05, 0.045], [0.7, 0.55, 0.05], [0.1, 0.4, 0.06]]) { ctx.beginPath(); ctx.arc(dx * u, dy * u, rr * u, 0, TAU); ctx.fill(); }
        ctx.restore();
      }
      hatStroke(u); blob(); ctx.stroke();
    },
    // Grosse goutte rose qui englobe toute la tête et gigote, avec son propre petit visage
    draw(u, white) {
      // Boule bien ronde qui gigote un peu (s'élargit / s'aplatit en rythme)
      const k = Math.sin(ANIM_T * 4) * 0.03;
      const blob = () => { ctx.beginPath(); ctx.ellipse(0, -u * 0.04, u * (1.04 + k), u * (1.04 - k), 0, 0, TAU); };
      blob(); ctx.fillStyle = white || '#ff78b2'; ctx.fill();
      if (!white) {
        ctx.save(); blob(); ctx.clip();
        ctx.fillStyle = '#e85a98'; ctx.beginPath(); ctx.ellipse(u * 0.3, u * 0.95, u * 1.0, u * 0.4, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(-u * 0.5, -u * 0.72, u * 0.2, u * 0.09, -0.6, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.45)';
        for (const [dx, dy, rr] of [[0.62, 0.3, 0.07], [0.72, 0.05, 0.045], [-0.7, 0.55, 0.05]]) { ctx.beginPath(); ctx.arc(dx * u, dy * u, rr * u, 0, TAU); ctx.fill(); }
        ctx.restore();
      }
      hatStroke(u); blob(); ctx.stroke();
      if (white) return;
      // Visage de la gelée : yeux qui clignent de temps en temps et petit sourire
      const shut = Math.sin(ANIM_T * 1.7) > 0.97;
      for (const s of [-1, 1]) {
        if (shut) ofRect(s * u * 0.3 - u * 0.09, -u * 0.1, u * 0.18, u * 0.045, '#4a1230');
        else { ofDot(s * u * 0.3, -u * 0.08, u * 0.1, '#4a1230'); ofDot(s * u * 0.3 - u * 0.03, -u * 0.12, u * 0.035, '#ffffff'); }
      }
      ctx.strokeStyle = '#4a1230'; ctx.lineWidth = u * 0.06; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, u * 0.12, u * 0.14, 0.2, Math.PI - 0.2); ctx.stroke();
      for (const s of [-1, 1]) ofDot(s * u * 0.55, u * 0.14, u * 0.08, 'rgba(255, 60, 120, .45)'); // joues
    },
  },
  {
    id: 'pop-ufo', name: 'Soucoupe volante', price: 270, iconScale: 0.82,
    desc: 'Elle voulait enlever Tatoune, mais il est trop lourd. Depuis, elle reste garée là.',
    rear(u, white) { // de dos : la même soucoupe, le petit pilote vert vu de dos (sans ses yeux)
      const y = -1.12 + Math.sin(ANIM_T * 2.5) * 0.06;
      if (!white) {
        const g = ctx.createLinearGradient(0, u * y, 0, -u * 0.45);
        g.addColorStop(0, 'rgba(157, 255, 92, .75)'); g.addColorStop(1, 'rgba(157, 255, 92, 0)');
        ofPoly([[-u * 0.3, u * y], [u * 0.3, u * y], [u * 0.72, -u * 0.45], [-u * 0.72, -u * 0.45]], g);
      }
      hatStroke(u);
      ctx.fillStyle = white || '#9fe8ff'; ctx.beginPath(); ctx.ellipse(0, u * (y - 0.1), u * 0.44, u * 0.42, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!white) { ofDot(0, u * (y - 0.31), u * 0.16, '#6ccf4a'); ofDot(u * 0.05, u * (y - 0.36), u * 0.04, '#9be878'); }
      ctx.fillStyle = white || '#8a93b8'; ctx.beginPath(); ctx.ellipse(0, u * y, u * 1.0, u * 0.22, 0, 0, TAU); ctx.fill(); ctx.stroke();
      const seq = (5 - Math.floor(ANIM_T * 5) % 5) % 5; // les lumières tournent dans l'autre sens, vues de dos
      [-0.7, -0.36, 0, 0.36, 0.7].forEach((d, i) => ofDot(d * u, u * (y + 0.1 - Math.abs(d) * 0.1), u * 0.06, white || (i === seq ? '#ffe23f' : '#ff4f7b')));
    },
    draw(u, white) {
      const y = -1.12 + Math.sin(ANIM_T * 2.5) * 0.06;
      if (!white) { // rayon
        const g = ctx.createLinearGradient(0, u * y, 0, -u * 0.45);
        g.addColorStop(0, 'rgba(157, 255, 92, .75)'); g.addColorStop(1, 'rgba(157, 255, 92, 0)');
        ofPoly([[-u * 0.3, u * y], [u * 0.3, u * y], [u * 0.72, -u * 0.45], [-u * 0.72, -u * 0.45]], g);
      }
      hatStroke(u);
      ctx.fillStyle = white || '#9fe8ff'; ctx.beginPath(); ctx.ellipse(0, u * (y - 0.1), u * 0.44, u * 0.42, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!white) { ofDot(0, u * (y - 0.31), u * 0.16, '#6ccf4a'); for (const s of [-1, 1]) ofDot(s * u * 0.06, u * (y - 0.33), u * 0.04, '#14220e'); }
      ctx.fillStyle = white || '#8a93b8'; ctx.beginPath(); ctx.ellipse(0, u * y, u * 1.0, u * 0.22, 0, 0, TAU); ctx.fill(); ctx.stroke();
      const seq = Math.floor(ANIM_T * 5) % 5;
      [-0.7, -0.36, 0, 0.36, 0.7].forEach((d, i) => ofDot(d * u, u * (y + 0.1 - Math.abs(d) * 0.1), u * 0.06, white || (i === seq ? '#ffe23f' : '#ff4f7b')));
    },
  },
];

/* ---------- Lunettes et masques ---------- */
const POP_GLASSES = [
  {
    id: 'pop-cinema', name: 'Lunettes de cinéma 3D', price: 180,
    desc: 'Un verre rouge, un verre bleu, une monture en carton. Les clones sortent vraiment de l\'écran.',
    draw(u, white) {
      const ex = GL_EYE_X * u, ey = GL_EYE_Y * u, w = u * 0.44, h = u * 0.28;
      glTemples(u, u * 0.56, white || '#e8e8ee', 0.09);
      roundRectPath(-u * 0.57, ey - u * 0.21, u * 1.14, u * 0.4, u * 0.05); ctx.fillStyle = white || '#f7f7fa'; ctx.fill(); glStroke(u, 0.045); ctx.stroke();
      for (const s of [-1, 1]) {
        roundRectPath(s * ex - w / 2, ey - h / 2, w, h, u * 0.04); ctx.fillStyle = white || (s < 0 ? '#ff3b4e' : '#28b6ff'); ctx.fill(); glStroke(u, 0.035); ctx.stroke();
        if (!white) glGlare(s * ex, ey, u);
      }
    },
  },
  {
    id: 'pop-domino', name: 'Loup du justicier de minuit', price: 250, iconScale: 0.78,
    desc: 'Un petit masque sur les yeux, et plus personne ne te reconnaît. Ça marche à tous les coups.',
    draw(u, white) {
      const ex = GL_EYE_X * u, ey = GL_EYE_Y * u;
      ctx.beginPath(); ctx.moveTo(0, ey - u * 0.14); ctx.quadraticCurveTo(u * 0.34, ey - u * 0.36, u * 0.78, ey - u * 0.4); ctx.quadraticCurveTo(u * 0.7, ey + u * 0.2, u * 0.3, ey + u * 0.22);
      ctx.quadraticCurveTo(u * 0.12, ey + u * 0.2, 0, ey + u * 0.06); ctx.quadraticCurveTo(-u * 0.12, ey + u * 0.2, -u * 0.3, ey + u * 0.22); ctx.quadraticCurveTo(-u * 0.7, ey + u * 0.2, -u * 0.78, ey - u * 0.4); ctx.quadraticCurveTo(-u * 0.34, ey - u * 0.36, 0, ey - u * 0.14); ctx.closePath();
      for (const s of [-1, 1]) { ctx.moveTo(s * ex + u * 0.16, ey); ctx.ellipse(s * ex, ey, u * 0.16, u * 0.11, 0, 0, TAU); } // trous des yeux
      ctx.fillStyle = white || '#3b2a73'; ctx.fill('evenodd'); glStroke(u, 0.05); ctx.stroke();
      if (!white) for (const s of [-1, 1]) ofStar(s * u * 0.6, ey - u * 0.2, u * 0.06, '#e3eaff');
    },
  },
  {
    id: 'pop-goggles', name: 'Lunettes de pilote steampunk', price: 280,
    desc: 'Du cuivre, du cuir et un petit engrenage qui tourne. Personne ne sait à quoi il sert.',
    draw(u, white) {
      const ex = GL_EYE_X * u, ey = GL_EYE_Y * u, R = u * 0.23;
      ofRect(-u * 0.66, ey - u * 0.08, u * 1.32, u * 0.15, white || '#5b3a20');
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.arc(s * ex, ey, R, 0, TAU); ctx.fillStyle = white || '#c77b3a'; ctx.fill(); glStroke(u, 0.05); ctx.stroke();
        ctx.beginPath(); ctx.arc(s * ex, ey, R * 0.68, 0, TAU); ctx.fillStyle = white || 'rgba(120, 235, 200, .9)'; ctx.fill(); glStroke(u, 0.04); ctx.stroke();
        if (!white) glGlare(s * ex, ey, u);
      }
      if (white) return;
      ctx.save(); ctx.translate(u * 0.52, ey - u * 0.2); ctx.rotate(ANIM_T); // engrenage
      for (let i = 0; i < 6; i++) { ctx.rotate(TAU / 6); ofRect(-u * 0.025, -u * 0.13, u * 0.05, u * 0.08, '#ffd166'); }
      ofDot(0, 0, u * 0.085, '#ffd166'); ofDot(0, 0, u * 0.035, '#5b3a20'); ctx.restore();
    },
  },
];

/* ---------- Ajout aux listes du jeu ---------- */
OUTFITS.push(...POP_OUTFITS);
ENEMY_GEAR.valentin.outfit = outfitById('pop-monk'); // Valentin porte la Tenue du justicier, cape noire comprise (ENEMY_GEAR : glasses.js)
HATS.push(...POP_HATS);
GLASSES.push(...POP_GLASSES);
GLASSES.sort((a, b) => a.price - b.price);

/* Chapeaux et tenues rangés du dessin le plus simple au plus complexe (boutique, page Personnages, encyclopédie).
 * Complexité = taille du code de dessin (draw, et pour les tenues fill, back et over), sans les commentaires
 * ni les espaces : plus un dessin a de formes et de détails, plus son code est long.
 * Les SHOP_COUNT plus simples sont vendus en boutique, les autres ne se trouvent que dans les coffres de boss. */
const SHOP_COUNT = 20;
const codeSize = fn => fn.toString().replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '').replace(/\s+/g, '').length;
const SHARED_DRAWS = { ofCape, popFireOrbit }; // dessins partagés appelés par certaines tenues : comptés aussi
function drawComplexity(item) {
  let n = 0;
  for (const k of ['draw', 'fill', 'back', 'over']) {
    if (typeof item[k] !== 'function') continue;
    const src = item[k].toString();
    n += codeSize(item[k]);
    for (const [name, fn] of Object.entries(SHARED_DRAWS)) if (src.includes(name + '(')) n += codeSize(fn);
  }
  return n;
}
for (const list of [HATS, OUTFITS]) {
  for (const it of list) it.complexity = drawComplexity(it);
  list.sort((a, b) => (a.id === DEFAULT_OUTFIT ? -1 : b.id === DEFAULT_OUTFIT ? 1 : a.complexity - b.complexity)); // tenue de base en tête
}
SHOP_HAT_IDS.length = 0;
SHOP_HAT_IDS.push(...HATS.slice(0, SHOP_COUNT).map(h => h.id));
SHOP_OUTFIT_IDS.length = 0;
SHOP_OUTFIT_IDS.push(...OUTFITS.filter(o => o.id !== DEFAULT_OUTFIT).slice(0, SHOP_COUNT).map(o => o.id));

// Vendu en boutique ou secret : voir SHOP_HAT_IDS, SHOP_OUTFIT_IDS et SHOP_GLASSES_IDS
for (const h of HATS) h.shop = SHOP_HAT_IDS.includes(h.id);
for (const o of OUTFITS) o.shop = SHOP_OUTFIT_IDS.includes(o.id);
for (const g of GLASSES) g.shop = SHOP_GLASSES_IDS.includes(g.id);
