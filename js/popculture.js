'use strict';

/* =====================================================================
 *  Collection « pop culture » : 16 tenues, 11 chapeaux et 4 lunettes ou masques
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
function popGlow(color, blur, fn) { ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = blur; fn(); ctx.restore(); }

/* ---------- Tenues ---------- */
const POP_OUTFITS = [
  {
    id: 'pop-midnight', name: 'Costume du justicier de minuit', price: 750, color: '#3b2a73', feet: '#1d1440',
    desc: 'Il surveille les toits dès que la lune se lève. Le reste du temps, il fait la sieste.',
    draw({ x, t, h, w, r }) {
      for (const s of [-1, 1]) ofPoly([[x + s * w, t], [x + s * w * 0.55, t], [x + s * w * 0.74, t + h], [x + s * w, t + h]], '#1d1440');
      popGlow('#c9d6ff', r * 0.25, () => popMoon(x, t + h * 0.56, r * 0.17, '#e3eaff'));
      ofStar(x + w * 0.16, t + h * 0.53, r * 0.06, '#e3eaff');
      ofRect(x - w * 0.8, t + h * 0.79, w * 1.6, h * 0.1, '#b9c2dd');
      ofDot(x, t + h * 0.84, r * 0.08, '#1d1440');
    },
  },
  {
    id: 'pop-beetle', name: 'Costume du Scarabée', price: 750, color: '#0f8a7e', feet: '#0a4f49',
    desc: 'Mordu par un scarabée très ordinaire, il a développé un sens aigu du costume moulant.',
    draw({ x, t, h, w, r }) {
      for (let j = 0; j < 6; j++) for (let i = -4; i <= 4; i++) {
        ctx.strokeStyle = '#0b6b62'; ctx.lineWidth = r * 0.02; ctx.beginPath();
        for (let k = 0; k < 6; k++) ctx.lineTo(x + (i + (j % 2) / 2) * r * 0.2 + Math.cos(k * TAU / 6 + 0.52) * r * 0.1, t + j * r * 0.17 + Math.sin(k * TAU / 6 + 0.52) * r * 0.1);
        ctx.closePath(); ctx.stroke();
      }
      const cy = t + h * 0.62;
      for (const s of [-1, 1]) for (const d of [-0.08, 0.02, 0.12]) ofLine([[x, cy + d * r], [x + s * r * 0.2, cy + (d - 0.04) * r], [x + s * r * 0.26, cy + (d + 0.07) * r]], '#e07b39', r * 0.035);
      ctx.fillStyle = '#e07b39'; ctx.beginPath(); ctx.ellipse(x, cy + r * 0.02, r * 0.13, r * 0.17, 0, 0, TAU); ctx.fill();
      ofDot(x, cy - r * 0.16, r * 0.07, '#e07b39');
      ofLine([[x, cy - r * 0.1], [x, cy + r * 0.18]], '#7c3a12', r * 0.025);
    },
  },
  {
    id: 'pop-sylvan', name: 'Tunique du rôdeur sylvain', price: 600, color: '#a4502c', feet: '#4a2c17',
    desc: 'L\'aventurier qui fouille toutes les jarres et parle aux arbres. Il a encore perdu son épée.',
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
    id: 'pop-academy', name: 'Robe d\'académie de magie', price: 650, color: '#123a4a', feet: '#0b2330',
    desc: 'L\'uniforme des apprentis mages. Les taches de potion ne partent pas au lavage.',
    draw({ x, t, h, w, r }) {
      ofPoly([[x - w * 0.4, t], [x + w * 0.4, t], [x + w * 0.24, t + h], [x - w * 0.24, t + h]], '#e9e2f5');
      for (const s of [-1, 1]) ofLine([[x + s * w * 0.42, t], [x + s * w * 0.26, t + h]], '#b48cff', r * 0.06);
      for (let i = 0; i < 6; i++) ofRect(x - w * 0.13, t + h * (0.14 + i * 0.12), w * 0.26, h * 0.12, i % 2 ? '#b48cff' : '#4bd6c8'); // écharpe
      for (const d of [-0.09, 0, 0.09]) ofLine([[x + d * w, t + h * 0.86], [x + d * w, t + h * 0.93]], '#4bd6c8', r * 0.03);
      for (const [dx, dy, k] of [[-0.68, 0.5, 0], [0.66, 0.6, 2], [-0.6, 0.82, 4]]) ofStar(x + dx * w, t + dy * h, r * (0.065 + 0.02 * Math.sin(ANIM_T * 3 + k)), '#ffe9a3');
    },
  },
  {
    id: 'pop-retro', name: 'Salopette de jeu rétro', price: 500, color: '#b6e34a', feet: '#3d1d66',
    desc: 'Huit couleurs, trois vies, zéro sauvegarde. Souffler dessus si elle ne s\'allume pas.',
    draw({ x, t, h, w, r }) {
      ofRect(x - w, t + h * 0.68, w * 2, h, '#7b3fc4');
      ofRect(x - w * 0.62, t + h * 0.4, w * 1.24, h * 0.4, '#7b3fc4');
      for (const s of [-1, 1]) { ofRect(x + s * w * 0.5 - w * 0.11, t, w * 0.22, h * 0.5, '#7b3fc4'); ofRect(x + s * w * 0.5 - r * 0.05, t + h * 0.44, r * 0.1, r * 0.1, '#ffe23f'); }
      popHeart(x, t + h * 0.66, r * 0.055, '#ff4f7b');
    },
  },
  {
    id: 'pop-dragon', name: 'Kimono du dragon', price: 700, color: '#12776a', feet: '#f4ead2',
    desc: 'Trois épisodes entiers pour nouer la ceinture, en criant de plus en plus fort.',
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
    id: 'pop-monk', name: 'Toge du moine stellaire', price: 550, color: '#c9b6e8', feet: '#5a4785',
    desc: 'Il médite entre deux planètes et déplace les cuillères par la pensée. Surtout celles du dessert.',
    draw({ x, t, h, w, r }) {
      ofPoly([[x + w * 0.2, t], [x + w, t], [x + w, t + h], [x - w * 0.5, t + h]], '#5a4785');
      ofLine([[x + w * 0.2, t], [x - w * 0.5, t + h]], '#ffcf7a', r * 0.05);
      const cx = x + w * 0.36, cy = t + h * 0.66, a = ANIM_T * 1.2; // planète et ses lunes
      ctx.strokeStyle = 'rgba(255, 255, 255, .6)'; ctx.lineWidth = r * 0.02;
      for (const k of [0.16, 0.24]) { ctx.beginPath(); ctx.ellipse(cx, cy, r * k, r * k * 0.6, -0.4, 0, TAU); ctx.stroke(); }
      ofDot(cx, cy, r * 0.075, '#ffcf7a');
      ofDot(cx + Math.cos(a) * r * 0.16, cy + Math.sin(a) * r * 0.1, r * 0.03, '#ffffff');
      ofDot(cx - Math.cos(a * 0.7) * r * 0.24, cy - Math.sin(a * 0.7) * r * 0.14, r * 0.035, '#7fe3ff');
    },
  },
  {
    id: 'pop-emperor', name: 'Armure de l\'empereur galactique', price: 850, color: '#5a0f2e', feet: '#2b0616',
    desc: 'Il règne sur douze systèmes solaires, et il n\'a toujours pas trouvé le bouton de la lumière.',
    draw({ x, t, h, w, r }) {
      for (const s of [-1, 1]) {
        ofPoly([[x + s * w, t], [x + s * w * 0.3, t], [x + s * w * 0.6, t + h * 0.5], [x + s * w, t + h * 0.4]], '#8d7aa8');
        ofPoly([[x + s * w * 0.9, t + h * 0.56], [x + s * w * 0.44, t + h * 0.7], [x + s * w * 0.9, t + h * 0.76]], '#8d7aa8');
        ofPoly([[x + s * w * 0.9, t + h * 0.78], [x + s * w * 0.44, t + h * 0.88], [x + s * w * 0.9, t + h * 0.96]], '#8d7aa8');
      }
      const k = 0.7 + 0.3 * Math.sin(ANIM_T * 2.5); // œil violet
      ctx.fillStyle = '#1c0410'; ctx.beginPath(); ctx.ellipse(x, t + h * 0.6, r * 0.22, r * 0.13, 0, 0, TAU); ctx.fill();
      popGlow('#d05cff', r * 0.4 * k, () => ofDot(x, t + h * 0.6, r * 0.1, '#d05cff'));
      ctx.fillStyle = '#1c0410'; ctx.beginPath(); ctx.ellipse(x, t + h * 0.6, r * 0.025, r * 0.085, 0, 0, TAU); ctx.fill();
    },
  },
  {
    id: 'pop-exo', name: 'Exo-armure turquoise', price: 900, color: '#eef3f6', feet: '#1aa6b8',
    desc: 'Assemblée un week-end dans le garage, avec des pièces de grille-pain. Elle fait aussi les tartines.',
    draw({ x, t, h, w, r }) {
      for (const s of [-1, 1]) {
        ofPoly([[x + s * w, t + h * 0.1], [x + s * w * 0.4, t + h * 0.34], [x + s * w * 0.55, t + h * 0.54], [x + s * w, t + h * 0.46]], '#1aa6b8');
        ofPoly([[x + s * w, t + h * 0.7], [x + s * w * 0.36, t + h * 0.84], [x + s * w * 0.36, t + h], [x + s * w, t + h]], '#1aa6b8');
        ofLine([[x + s * w, t + h * 0.58], [x + s * w * 0.5, t + h * 0.66]], '#93a5b1', r * 0.03);
      }
      const k = 0.7 + 0.3 * Math.sin(ANIM_T * 3), cy = t + h * 0.66; // cœur hexagonal
      const hex = s => Array.from({ length: 6 }, (_, i) => [x + Math.cos(i * TAU / 6) * s, cy + Math.sin(i * TAU / 6) * s]);
      ofPoly(hex(r * 0.19), '#2d3b46');
      popGlow('#9dff5c', r * 0.4 * k, () => ofPoly(hex(r * 0.13), '#9dff5c'));
      ofPoly(hex(r * 0.06), '#f2ffe6');
    },
  },
  {
    id: 'pop-valkyrie', name: 'Cuirasse de valkyrie', price: 700, color: '#a9b7c9', feet: '#7d4b2a',
    desc: 'Forgée dans les nuages par un forgeron grincheux. Les ailes sont décoratives, hélas.',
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
    id: 'pop-crab', name: 'Carapace du crabe samouraï', price: 600, color: '#f0643c', feet: '#a5331a',
    desc: 'Son code d\'honneur est très strict : il n\'avance jamais, il se décale.',
    draw({ x, t, h, w, r }) {
      for (let i = 0; i < 4; i++) { // plaques qui se chevauchent
        const y = t + h * (0.36 + i * 0.16);
        ofRect(x - w, y, w * 2, h * 0.15, i % 2 ? '#f98a5e' : '#e0522c');
        ofLine([[x - w, y + h * 0.15], [x + w, y + h * 0.15]], '#8a2510', r * 0.03);
        for (const d of [-0.7, -0.35, 0.35, 0.7]) ofLine([[x + d * w, y + h * 0.03], [x + d * w, y + h * 0.11]], '#fff0d8', r * 0.03);
      }
      ofDot(x, t + h * 0.6, r * 0.15, '#fff0d8');
      for (const s of [-1, 1]) { ofDot(x + s * r * 0.06, t + h * 0.58, r * 0.03, '#2a1410'); ofLine([[x + s * r * 0.16, t + h * 0.6], [x + s * r * 0.24, t + h * 0.54]], '#fff0d8', r * 0.05); }
    },
  },
  {
    id: 'pop-creature', name: 'Costume de monstre de poche', price: 550, color: '#7fe0b4', feet: '#4bb98a',
    desc: 'Petit, rond et collectionnable. Il en existe huit cents autres, mais c\'est lui le plus mignon.',
    draw({ x, t, h, w, r }) {
      ctx.fillStyle = '#eafff3'; ctx.beginPath(); ctx.ellipse(x, t + h * 0.72, w * 0.56, h * 0.34, 0, 0, TAU); ctx.fill();
      for (const [dx, dy, k] of [[-0.82, 0.46, 0.1], [-0.76, 0.7, 0.07], [0.82, 0.5, 0.08], [0.78, 0.76, 0.1]]) ofDot(x + dx * w, t + dy * h, r * k, '#ff8f7a');
      ofPoly([[x, t + h * 0.5], [x + w * 0.22, t + h * 0.66], [x, t + h * 0.86], [x - w * 0.22, t + h * 0.66]], '#4bb98a');
      ofLine([[x, t + h * 0.56], [x, t + h * 0.82]], '#eafff3', r * 0.03);
    },
  },
  {
    id: 'pop-magical', name: 'Uniforme de magicienne pastel', price: 650, color: '#fff3fb', feet: '#ff9ec7',
    desc: 'Deux minutes de transformation avec paillettes. Les méchants attendent poliment la fin.',
    draw({ x, t, h, w, r }) {
      ofPoly([[x - w, t], [x + w, t], [x + w * 0.7, t + h * 0.36], [x, t + h * 0.46], [x - w * 0.7, t + h * 0.36]], '#c3a3f5');
      for (let i = -2; i <= 2; i++) ofPoly([[x + (i - 0.55) * w * 0.44, t + h], [x + i * w * 0.44 - w * 0.08, t + h * 0.76], [x + i * w * 0.44 + w * 0.08, t + h * 0.76], [x + (i + 0.55) * w * 0.44, t + h]], i % 2 ? '#ffc9a8' : '#c3a3f5');
      ofRect(x - w, t + h * 0.72, w * 2, h * 0.06, '#ff9ec7');
      for (const s of [-1, 1]) ofPoly([[x + s * r * 0.06, t + h * 0.58], [x + s * w * 0.6, t + h * 0.46], [x + s * w * 0.46, t + h * 0.6], [x + s * w * 0.54, t + h * 0.7]], '#ffffff'); // petites ailes
      glHeartPath(x, t + h * 0.58, r * 0.14); ctx.fillStyle = '#ff6fa8'; ctx.fill();
      const k = 0.5 + 0.5 * Math.sin(ANIM_T * 5);
      ofStar(x - w * 0.62, t + h * 0.5, r * 0.05 * k, '#ffd166'); ofStar(x + w * 0.66, t + h * 0.66, r * 0.05 * (1 - k), '#ffd166');
    },
  },
  {
    id: 'pop-explorer', name: 'Blouson d\'explorateur', price: 600, color: '#efe0bd', feet: '#3c4a2a',
    desc: 'Boussole, carte au trésor et sandwich. Les temples maudits n\'ont qu\'à bien se tenir.',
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
  },
  {
    id: 'pop-specter', name: 'Combinaison de chasseur de spectres', price: 650, color: '#24365c', feet: '#101a30',
    desc: 'Un bruit bizarre au grenier ? Il arrive avec son bocal. Neuf fois sur dix, c\'était le chat.',
    draw({ x, t, h, w, r }) {
      for (const s of [-1, 1]) ofRect(x + s * w * 0.66 - w * 0.08, t, w * 0.16, h, '#ffb03b');
      ctx.fillStyle = '#101a30'; ctx.beginPath(); ctx.roundRect(x - r * 0.17, t + h * 0.4, r * 0.34, h * 0.5, r * 0.08); ctx.fill();
      ofRect(x - r * 0.12, t + h * 0.4, r * 0.24, h * 0.07, '#b9c2dd');
      const y = t + h * 0.68 + Math.sin(ANIM_T * 2.5) * r * 0.03; // petit spectre dans le bocal
      popGlow('#6ff7ff', r * 0.35, () => ofPoly([[x - r * 0.08, y + r * 0.12], [x - r * 0.09, y - r * 0.04], [x, y - r * 0.13], [x + r * 0.09, y - r * 0.04], [x + r * 0.08, y + r * 0.12], [x, y + r * 0.06]], '#a8fbff'));
      for (const s of [-1, 1]) ofDot(x + s * r * 0.035, y - r * 0.02, r * 0.018, '#101a30');
    },
  },
  {
    id: 'pop-hacker', name: 'Manteau de hacker', price: 850, color: '#0e0c18', feet: '#05040a',
    desc: 'Il tape très vite sur un clavier sans regarder, puis annonce : « C\'est bon, je suis dedans. »',
    draw({ x, t, h, w, r }) {
      const tick = Math.floor(ANIM_T * 5);
      for (let j = 0; j < 8; j++) for (let i = 0; i < 9; i++) { // pixels qui clignotent
        const n = (i * 31 + j * 17 + tick * ((i + j) % 3 ? 0 : 7)) % 11;
        if (n < 3) ofRect(x - w + i * w * 0.23, t + j * h * 0.125, w * 0.16, h * 0.05, ['#ff2e88', '#22e4ff', '#4a3d7a'][n]);
      }
      for (const s of [-1, 1]) ofPoly([[x + s * w * 0.1, t], [x + s * w * 0.56, t], [x + s * w * 0.2, t + h], [x, t + h]], '#1f1a35');
      popGlow('#ff2e88', r * 0.25, () => ofLine([[x, t + h * 0.1], [x, t + h]], '#ff2e88', r * 0.035));
    },
  },
];

/* ---------- Chapeaux ---------- */
const POP_HATS = [
  {
    id: 'pop-hood', name: 'Capuche du justicier de minuit', price: 700, iconScale: 0.9,
    desc: 'Une capuche profonde, idéale pour prendre un air mystérieux. Et pour cacher les épis.',
    draw(u, white) {
      hatStroke(u);
      ctx.fillStyle = white || '#3b2a73'; ctx.beginPath();
      ctx.moveTo(-u * 0.98, u * 0.12); ctx.bezierCurveTo(-u * 1.1, -u * 0.9, -u * 0.5, -u * 1.15, u * 0.05, -u * 1.5);
      ctx.bezierCurveTo(u * 0.5, -u * 1.1, u * 1.1, -u * 0.9, u * 0.98, u * 0.12); ctx.lineTo(u * 0.72, u * 0.02);
      ctx.bezierCurveTo(u * 0.74, -u * 0.6, u * 0.3, -u * 0.66, 0, -u * 0.74); ctx.bezierCurveTo(-u * 0.3, -u * 0.66, -u * 0.74, -u * 0.6, -u * 0.72, u * 0.02);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      if (white) return;
      ofLine([[-u * 0.78, -u * 0.4], [-u * 0.5, -u * 0.84], [-u * 0.2, -u * 1.02]], '#6a55b8', u * 0.06);
      popGlow('#c9d6ff', u * 0.3, () => popMoon(0, -u * 1.02, u * 0.14, '#e3eaff'));
    },
  },
  {
    id: 'pop-feather', name: 'Chapeau du rôdeur sylvain', price: 450,
    desc: 'Un chapeau de feutre avec une grande plume turquoise. L\'oiseau était d\'accord.',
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
    id: 'pop-pixelcap', name: 'Casquette pixel', price: 400,
    desc: 'Une casquette dessinée carré par carré. De près, on peut presque compter les couleurs.',
    draw(u, white) {
      const p = u * 0.2, put = (i, j, n, c) => ofRect(i * p, -u * 1.36 + j * p, n * p + 0.5, p + 0.5, white || c);
      const rows = [[-2, 4], [-3, 6], [-4, 8], [-4, 8]];
      rows.forEach(([i, n], j) => put(i, j, n, '#7b3fc4'));
      put(-4, 4, 11, '#b6e34a');
      if (!white) { put(-2, 0, 2, '#a46be6'); put(-3, 1, 1, '#a46be6'); popHeart(0, -u * 0.86, u * 0.075, '#ff4f7b'); }
      hatStroke(u); ctx.beginPath();
      [[-2, 0], [2, 0], [2, 1], [3, 1], [3, 2], [4, 2], [4, 4], [7, 4], [7, 5], [-4, 5], [-4, 2], [-3, 2], [-3, 1], [-2, 1]].forEach(([i, j], k) => (k ? ctx.lineTo(i * p, -u * 1.36 + j * p) : ctx.moveTo(i * p, -u * 1.36 + j * p)));
      ctx.closePath(); ctx.stroke();
    },
  },
  {
    id: 'pop-emperorhelm', name: 'Couronne de l\'empereur galactique', price: 800, iconScale: 0.85,
    desc: 'Cinq pointes, une par planète conquise. Il prétend que la cinquième était déjà vide.',
    draw(u, white) {
      hatStroke(u);
      for (const [x, y, a] of [[-0.74, -1.3, -0.95], [0.74, -1.3, 0.95], [-0.4, -1.55, -0.5], [0.4, -1.55, 0.5]]) popPoly(u, [[x - 0.17, -0.7], [a, y], [x + 0.17, -0.7]], white || '#8d7aa8');
      popPoly(u, [[-0.2, -0.7], [0, -1.8], [0.2, -0.7]], white || '#b9a6d6');
      popPoly(u, [[-0.9, -0.42], [-0.82, -0.94], [0, -0.78], [0.82, -0.94], [0.9, -0.42], [0, -0.58]], white || '#5a0f2e');
      if (white) return;
      const k = 0.7 + 0.3 * Math.sin(ANIM_T * 2.5);
      popGlow('#d05cff', u * 0.4 * k, () => ofDot(0, -u * 0.72, u * 0.11, '#d05cff'));
      ofDot(0, -u * 0.72, u * 0.04, '#fbe6ff');
    },
  },
  {
    id: 'pop-creatureears', name: 'Oreilles de monstre de poche', price: 350,
    desc: 'Deux oreilles rondes et une petite pousse au milieu. À arroser le dimanche.',
    draw(u, white) {
      hatStroke(u);
      for (const s of [-1, 1]) {
        ctx.fillStyle = white || '#7fe0b4'; ctx.beginPath(); ctx.ellipse(s * u * 0.66, -u * 0.92, u * 0.32, u * 0.36, s * 0.4, 0, TAU); ctx.fill(); ctx.stroke();
        if (!white) { ctx.fillStyle = '#ff8f7a'; ctx.beginPath(); ctx.ellipse(s * u * 0.66, -u * 0.9, u * 0.16, u * 0.2, s * 0.4, 0, TAU); ctx.fill(); }
      }
      const k = Math.sin(ANIM_T * 3) * 0.08; // pousse
      for (const [c, lw] of [[HAT_LINE, 0.17], [white || '#4bb98a', 0.08]]) ofLine([[0, -u * 0.9], [k * u, -u * 1.25]], c, u * lw);
      hatStroke(u);
      for (const s of [-1, 1]) { ctx.fillStyle = white || '#4bb98a'; ctx.beginPath(); ctx.ellipse(k * u + s * u * 0.2, -u * 1.33, u * 0.22, u * 0.1, s * -0.45, 0, TAU); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = white || '#7fe0b4'; ctx.beginPath(); ctx.moveTo(-u * 0.84, -u * 0.46); ctx.bezierCurveTo(-u * 0.8, -u * 1.18, u * 0.8, -u * 1.18, u * 0.84, -u * 0.46); ctx.quadraticCurveTo(0, -u * 0.86, -u * 0.84, -u * 0.46); ctx.closePath(); ctx.fill(); ctx.stroke();
    },
  },
  {
    id: 'pop-mohawk', name: 'Crête de rockeur spatial', price: 550, iconScale: 0.85,
    desc: 'Coiffée au laser, fixée à la poussière d\'étoiles. Dans l\'espace, personne ne l\'entend chanter. Heureusement.',
    draw(u, white) {
      hatStroke(u);
      const C = ['#22e4ff', '#5fa8ff', '#9b6cff', '#d94fe0', '#ff2e88'];
      [-0.56, -0.3, 0, 0.3, 0.56].forEach((x, i) => {
        const top = -1.75 + Math.abs(i - 2) * 0.17 + Math.sin(ANIM_T * 5 + i) * 0.03;
        popPoly(u, [[x - 0.2, -0.72], [x * 1.35, top], [x + 0.2, -0.72]], white || C[i]);
      });
      ctx.fillStyle = white || '#23263a'; ctx.beginPath(); ctx.moveTo(-u * 0.84, -u * 0.44); ctx.bezierCurveTo(-u * 0.8, -u * 1.1, u * 0.8, -u * 1.1, u * 0.84, -u * 0.44); ctx.quadraticCurveTo(0, -u * 0.74, -u * 0.84, -u * 0.44); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!white) for (const d of [-0.5, 0, 0.5]) ofStar(d * u, -u * (0.78 - Math.abs(d) * 0.16), u * 0.09, '#ffe23f');
    },
  },
  {
    id: 'pop-mangahair', name: 'Coiffure de héros de manga', price: 850, iconScale: 0.85,
    desc: 'Défie la gravité, le vent et tous les coiffeurs de la ville. Avec reflet brillant obligatoire.',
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
    id: 'pop-mortarboard', name: 'Coiffe d\'académie de magie', price: 500,
    desc: 'Remise aux apprentis qui réussissent l\'examen de potions sans faire exploser la salle.',
    draw(u, white) {
      hatStroke(u);
      popPoly(u, [[-0.76, -0.46], [-0.7, -0.96], [0.7, -0.96], [0.76, -0.46], [0, -0.6]], white || '#0f2f3d');
      popPoly(u, [[0, -1.42], [1.14, -1.04], [0, -0.7], [-1.14, -1.04]], white || '#1b5468');
      if (white) return;
      ofLine([[0, -u * 1.06], [u * 0.8, -u * 0.96], [u * 0.8 + Math.sin(ANIM_T * 3) * u * 0.04, -u * 0.5]], '#b48cff', u * 0.06);
      popGlow('#ffe9a3', u * 0.4, () => ofStar(u * 0.8 + Math.sin(ANIM_T * 3) * u * 0.05, -u * 0.42, u * 0.16, '#ffe9a3'));
      ofDot(0, -u * 1.06, u * 0.07, '#b48cff');
    },
  },
  {
    id: 'pop-wings', name: 'Casque de valkyrie', price: 650, iconScale: 0.78,
    desc: 'Un casque d\'argent et deux grandes ailes blanches. Attention en passant les portes.',
    draw(u, white) {
      hatStroke(u);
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
    id: 'pop-slime', name: 'Gelée domestique', price: 700, iconScale: 0.95,
    desc: 'Le tout premier monstre de l\'aventure, devenu chapeau. Elle est contente d\'être là.',
    draw(u, white) {
      hatStroke(u);
      const k = Math.sin(ANIM_T * 4) * 0.05, top = -1.45 - k;
      ctx.fillStyle = white || 'rgba(255, 120, 178, .92)'; ctx.beginPath();
      ctx.moveTo(-u * 0.9, -u * 0.5); ctx.bezierCurveTo(-u * (1.0 - k), -u * 1.2, -u * 0.5, u * top, 0, u * top); ctx.bezierCurveTo(u * 0.5, u * top, u * (1.0 - k), -u * 1.2, u * 0.9, -u * 0.5);
      ctx.quadraticCurveTo(u * 0.82, -u * 0.22, u * 0.66, -u * 0.44); ctx.quadraticCurveTo(u * 0.3, -u * 0.6, 0, -u * 0.48); ctx.quadraticCurveTo(-u * 0.3, -u * 0.62, -u * 0.5, -u * 0.4); ctx.quadraticCurveTo(-u * 0.72, -u * 0.14, -u * 0.9, -u * 0.5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      if (white) return;
      ctx.fillStyle = 'rgba(255, 255, 255, .7)'; ctx.beginPath(); ctx.ellipse(-u * 0.42, -u * 1.15, u * 0.17, u * 0.08, -0.6, 0, TAU); ctx.fill();
      const shut = Math.sin(ANIM_T * 1.7) > 0.97;
      for (const s of [-1, 1]) { if (shut) ofRect(s * u * 0.24 - u * 0.07, -u * 0.93, u * 0.14, u * 0.035, '#4a1230'); else ofDot(s * u * 0.24, -u * 0.92, u * 0.07, '#4a1230'); }
      ctx.strokeStyle = '#4a1230'; ctx.lineWidth = u * 0.045; ctx.beginPath(); ctx.arc(0, -u * 0.86, u * 0.1, 0.2, Math.PI - 0.2); ctx.stroke();
    },
  },
  {
    id: 'pop-ufo', name: 'Soucoupe volante', price: 750, iconScale: 0.82,
    desc: 'Elle voulait enlever Tatoune, mais il est trop lourd. Depuis, elle reste garée là.',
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
    id: 'pop-cinema', name: 'Lunettes de cinéma 3D', price: 250,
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
    id: 'pop-domino', name: 'Loup du justicier de minuit', price: 450, iconScale: 0.78,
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
    id: 'pop-goggles', name: 'Lunettes de pilote steampunk', price: 550,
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
  {
    id: 'pop-foxmask', name: 'Masque de renard néon', price: 800, iconScale: 0.8, iconY: -0.1,
    desc: 'Un masque de festival aux motifs lumineux. Il sourit toujours, même quand Tatoune perd.',
    draw(u, white) {
      ctx.beginPath(); ctx.moveTo(0, -u * 0.34); ctx.lineTo(u * 0.36, -u * 0.42); ctx.lineTo(u * 0.72, -u * 0.82); ctx.lineTo(u * 0.7, -u * 0.1); ctx.quadraticCurveTo(u * 0.56, u * 0.36, 0, u * 0.62);
      ctx.quadraticCurveTo(-u * 0.56, u * 0.36, -u * 0.7, -u * 0.1); ctx.lineTo(-u * 0.72, -u * 0.82); ctx.lineTo(-u * 0.36, -u * 0.42); ctx.closePath();
      ctx.fillStyle = white || '#20233f'; ctx.fill(); glStroke(u, 0.06); ctx.stroke();
      if (white) return;
      const c = `hsl(${180 + 70 * Math.sin(ANIM_T * 1.2)}, 100%, 65%)`;
      popGlow(c, u * 0.25, () => {
        for (const s of [-1, 1]) {
          ctx.strokeStyle = c; ctx.lineWidth = u * 0.07; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(s * GL_EYE_X * u, GL_EYE_Y * u + u * 0.08, u * 0.16, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); // yeux rieurs
          ofPoly([[s * u * 0.46, -u * 0.42], [s * u * 0.64, -u * 0.64], [s * u * 0.62, -u * 0.34]], c);
          ofLine([[s * u * 0.36, u * 0.26], [s * u * 0.58, u * 0.18]], c, u * 0.035);
        }
        ofPoly([[0, -u * 0.26], [u * 0.07, -u * 0.12], [0, u * 0.02], [-u * 0.07, -u * 0.12]], '#ff2e88');
        ofPoly([[-u * 0.07, u * 0.4], [u * 0.07, u * 0.4], [0, u * 0.5]], '#ff2e88');
      });
    },
  },
];

/* ---------- Ajout aux listes du jeu ---------- */
OUTFITS.push(...POP_OUTFITS);
HATS.push(...POP_HATS);
HATS.sort((a, b) => a.price - b.price);
GLASSES.push(...POP_GLASSES);
GLASSES.sort((a, b) => a.price - b.price);
// Vendu en boutique ou secret : voir SHOP_HAT_IDS, SHOP_OUTFIT_IDS et SHOP_GLASSES_IDS
for (const h of HATS) h.shop = SHOP_HAT_IDS.includes(h.id);
for (const o of OUTFITS) o.shop = SHOP_OUTFIT_IDS.includes(o.id);
for (const g of GLASSES) g.shop = SHOP_GLASSES_IDS.includes(g.id);
