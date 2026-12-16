'use strict';

/* =====================================================================
 *  Tenues de Tatoune : changent le dessin du corps
 *  Achetées dans la boutique ou trouvées dans les coffres de boss,
 *  équipées depuis la page Personnages, visibles en jeu.
 *
 *  color : couleur de fond du corps · feet : couleur des pieds (facultatif)
 *  fill(b) : remplissage spécial (dégradé), à la place de color (facultatif)
 *  draw(b) : motifs dessinés par-dessus, déjà découpés à la forme du corps.
 *  b = { x, t, b, h, w, r } : centre x, haut, bas, hauteur, demi-largeur du corps, taille du personnage.
 * ===================================================================== */
const OUTFIT_LINE = '#1a1a1a';

/* Petits outils de dessin */
function ofRect(x, y, w, h, fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
function ofDot(x, y, r, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
function ofLine(pts, color, width) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}
function ofPoly(pts, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath(); ctx.fill();
}
function ofStar(x, y, s, fill) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? s * 0.45 : s;
    pts.push([x + Math.cos(a) * k, y + Math.sin(a) * k]);
  }
  ofPoly(pts, fill);
}

const OUTFITS = [
  {
    id: 'cyan', name: 'Tenue simple', price: 0, color: '#2f7bff', // en jeu : couleur du personnage (game.js, drawCharacter)
    desc: 'La tenue de départ (« Pas de tenue ») : bleue pour Tatoune, turquoise pour Loane. Simple, confortable, prête pour l\'aventure.',
  },
  {
    id: 'santa-suit', name: 'Tenue de Père Noël', price: 150, color: '#d32f2f', feet: '#1a1a1a',
    desc: 'Manteau rouge bordé de fourrure blanche, grosse ceinture à boucle dorée et bottes noires. Les clones vont recevoir leurs cadeaux.',
    draw(b) {
      const { x, t, h, w } = b;
      ofRect(x - w, t, w * 2, h * 0.12, '#ffffff');                     // col en fourrure
      ofRect(x - w * 0.12, t, w * 0.24, h, '#ffffff');                  // fourrure au milieu du manteau
      ofRect(x - w, t + h * 0.55, w * 2, h * 0.12, '#1a1a1a');          // ceinture
      ofRect(x - w * 0.22, t + h * 0.52, w * 0.44, h * 0.18, '#ffca28'); // boucle dorée
      ofRect(x - w * 0.11, t + h * 0.57, w * 0.22, h * 0.08, '#1a1a1a');
      ofRect(x - w, t + h * 0.88, w * 2, h * 0.12, '#ffffff');          // bas du manteau en fourrure
    },
  },
  {
    id: 'pyjama', name: 'Pyjama étoilé', price: 150, color: '#9fc5f8',
    desc: 'Tiré du lit par une armée de clones ? Pas le temps de se changer : on se bat en pyjama.',
    draw(b) {
      const { x, t, h, w, r } = b;
      for (const [dx, dy] of [[-0.55, 0.22], [0.45, 0.3], [-0.2, 0.62], [0.6, 0.78], [-0.7, 0.9], [0.1, 0.12]]) {
        ofStar(x + dx * w, t + dy * h, r * 0.09, '#ffe23f');
      }
      for (const dy of [0.3, 0.5, 0.7]) ofDot(x, t + dy * h, r * 0.035, '#ffffff');
    },
  },
  {
    id: 'stripes', name: 'Marinière', price: 180, color: '#f5f5f5',
    desc: 'La marinière bleu et blanc, comme un vrai moussaillon. Hissez haut !',
    draw(b) {
      const { x, t, h, w } = b;
      for (let y = t + h * 0.16; y < t + h; y += h * 0.19) ofRect(x - w, y, w * 2, h * 0.085, '#1a3d7c');
    },
  },
  {
    id: 'hoodie', name: 'Sweat à capuche', price: 220, color: '#8e9aa6',
    desc: 'Le sweat tout doux, capuche dans le dos et grande poche pour les bonbons.',
    draw(b) {
      const { x, t, h, w, r } = b;
      ctx.fillStyle = '#6f7b87';
      ctx.beginPath(); ctx.ellipse(x, t, w * 0.78, h * 0.2, 0, 0, TAU); ctx.fill(); // capuche
      ctx.fillStyle = '#7a8692';
      ctx.beginPath(); ctx.roundRect(x - w * 0.58, t + h * 0.55, w * 1.16, h * 0.3, r * 0.08); ctx.fill();
      ofLine([[x - w * 0.58, t + h * 0.55], [x + w * 0.58, t + h * 0.55]], '#5b6570', r * 0.04);
      ofLine([[x - w * 0.2, t + h * 0.14], [x - w * 0.24, t + h * 0.42]], '#ffffff', r * 0.045);
      ofLine([[x + w * 0.2, t + h * 0.14], [x + w * 0.24, t + h * 0.42]], '#ffffff', r * 0.045);
    },
  },
  {
    id: 'football', name: 'Maillot de foot', price: 250, color: '#e53935',
    desc: 'Le maillot numéro 10, celui du meneur de jeu. Les clones n\'ont qu\'à bien se tenir.',
    draw(b) {
      const { x, t, h, w, r } = b;
      ofRect(x - w, t, w * 0.2, h, '#ffffff');
      ofRect(x + w * 0.8, t, w * 0.2, h, '#ffffff');
      ofLine([[x - w * 0.36, t], [x, t + h * 0.22], [x + w * 0.36, t]], '#ffffff', r * 0.08);
      ctx.fillStyle = '#ffffff';
      ctx.font = `${r * 0.42}px Anton, Impact, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('10', x, t + h * 0.6);
    },
  },
  {
    id: 'camo', name: 'Treillis', price: 280, color: '#6b7d3c',
    desc: 'Tenue de camouflage pour se fondre dans le décor… sauf que les clones ont un excellent odorat.',
    draw(b) {
      const { x, t, h, w } = b;
      const blobs = [[-0.6, 0.2, '#4b5a2a'], [0.35, 0.15, '#8a7a4a'], [-0.1, 0.5, '#3e4a22'], [0.65, 0.6, '#4b5a2a'],
        [-0.6, 0.78, '#8a7a4a'], [0.15, 0.9, '#4b5a2a'], [0.0, 0.08, '#3e4a22']];
      for (const [dx, dy, c] of blobs) {
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.ellipse(x + dx * w, t + dy * h, w * 0.32, h * 0.12, dx, 0, TAU); ctx.fill();
      }
    },
  },
  {
    id: 'overalls', name: 'Salopette', price: 320, color: '#ffca28',
    desc: 'Une salopette en jean sur un t-shirt jaune. Parfaite pour bricoler… ou pour démonter des clones.',
    draw(b) {
      const { x, t, h, w, r } = b;
      ofRect(x - w * 0.62, t + h * 0.32, w * 1.24, h, '#1e63b5');
      ofRect(x - w * 0.62, t, w * 0.22, h * 0.36, '#1e63b5');
      ofRect(x + w * 0.4, t, w * 0.22, h * 0.36, '#1e63b5');
      ofDot(x - w * 0.5, t + h * 0.36, r * 0.05, '#ffe23f');
      ofDot(x + w * 0.5, t + h * 0.36, r * 0.05, '#ffe23f');
      ctx.strokeStyle = '#174c8c'; ctx.lineWidth = r * 0.035;
      ctx.beginPath(); ctx.roundRect(x - w * 0.3, t + h * 0.5, w * 0.6, h * 0.24, r * 0.04); ctx.stroke();
    },
  },
  {
    id: 'hawaii', name: 'Chemise hawaïenne', price: 360, color: '#ff8a3d',
    desc: 'Une chemise à fleurs, comme en vacances. Le Techno-Sorcier n\'a aucun goût vestimentaire, lui.',
    draw(b) {
      const { x, t, h, w, r } = b;
      for (const [dx, dy] of [[-0.55, 0.28], [0.38, 0.2], [-0.12, 0.62], [0.6, 0.66], [-0.68, 0.88], [0.18, 0.95]]) {
        const fx = x + dx * w, fy = t + dy * h, s = r * 0.085;
        for (let i = 0; i < 5; i++) {
          const a = i * TAU / 5;
          ofDot(fx + Math.cos(a) * s, fy + Math.sin(a) * s, s * 0.75, i % 2 ? '#ffffff' : '#ff4f9a');
        }
        ofDot(fx, fy, s * 0.55, '#ffe23f');
      }
      ofLine([[x - w * 0.4, t], [x, t + h * 0.3], [x + w * 0.4, t]], '#d9631f', r * 0.06);
    },
  },
  {
    id: 'karate', name: 'Kimono de judo', price: 420, color: '#fafafa',
    desc: 'Kimono blanc et ceinture noire. Tatoune a regardé beaucoup de films d\'arts martiaux.',
    draw(b) {
      const { x, t, h, w, r } = b;
      ofLine([[x - w * 0.5, t], [x + w * 0.2, t + h * 0.6]], '#b0b6c0', r * 0.06);
      ofLine([[x + w * 0.5, t], [x - w * 0.05, t + h * 0.42]], '#b0b6c0', r * 0.06);
      ofRect(x - w, t + h * 0.6, w * 2, h * 0.14, '#1a1a1a');
      ofLine([[x + w * 0.1, t + h * 0.72], [x + w * 0.02, t + h * 0.95]], '#1a1a1a', r * 0.07);
      ofLine([[x + w * 0.22, t + h * 0.72], [x + w * 0.34, t + h * 0.93]], '#1a1a1a', r * 0.07);
    },
  },
  {
    id: 'tuxedo', name: 'Smoking', price: 500, color: '#1f1f24',
    desc: 'Smoking noir et nœud papillon rouge. On sauve sa famille, mais avec classe.',
    draw(b) {
      const { x, t, h, w, r } = b;
      ofPoly([[x - w * 0.42, t], [x + w * 0.42, t], [x, t + h * 0.78]], '#ffffff');
      ofPoly([[x, t + h * 0.12], [x - w * 0.3, t + h * 0.02], [x - w * 0.3, t + h * 0.24]], '#e53935');
      ofPoly([[x, t + h * 0.12], [x + w * 0.3, t + h * 0.02], [x + w * 0.3, t + h * 0.24]], '#e53935');
      ofDot(x, t + h * 0.12, r * 0.05, '#b71c1c');
      ofDot(x, t + h * 0.38, r * 0.03, '#1f1f24');
      ofDot(x, t + h * 0.54, r * 0.03, '#1f1f24');
    },
  },
  /* ----- Tenues secrètes : uniquement dans les coffres de boss ----- */
  {
    id: 'hero', name: 'Costume de super-héros', price: 600, color: '#1e5bd8',
    desc: 'Un costume moulant avec un grand T sur la poitrine. Super-Tatoune vole au secours de sa famille !',
    draw(b) {
      const { x, t, h, w, r } = b;
      ofRect(x - w, t + h * 0.74, w * 2, h * 0.1, '#ffe23f');
      ofPoly([[x, t + h * 0.14], [x + w * 0.5, t + h * 0.38], [x, t + h * 0.64], [x - w * 0.5, t + h * 0.38]], '#ffe23f');
      ctx.fillStyle = '#e53935';
      ctx.font = `${r * 0.3}px Anton, Impact, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('T', x, t + h * 0.4);
    },
  },
  {
    id: 'astronaut', name: 'Combinaison spatiale', price: 600, color: '#eceff1', feet: '#cfd8dc',
    desc: 'Une combinaison d\'astronaute, avec son panneau de commande. Prochaine étape : la Lune.',
    draw(b) {
      const { x, t, h, w, r } = b;
      ctx.fillStyle = '#b0bec5';
      ctx.beginPath(); ctx.ellipse(x, t, w * 0.72, h * 0.16, 0, 0, TAU); ctx.fill();
      ofRect(x - w, t + h * 0.74, w * 2, h * 0.09, '#ff7a1a');
      ctx.fillStyle = '#455a64';
      ctx.beginPath(); ctx.roundRect(x - w * 0.42, t + h * 0.26, w * 0.84, h * 0.32, r * 0.05); ctx.fill();
      ofDot(x - w * 0.22, t + h * 0.42, r * 0.05, '#ff5252');
      ofDot(x, t + h * 0.42, r * 0.05, '#69f0ae');
      ofDot(x + w * 0.22, t + h * 0.42, r * 0.05, '#ffe23f');
    },
  },
  {
    id: 'knight', name: 'Armure de chevalier', price: 600, color: '#b8c4cc', feet: '#78909c',
    desc: 'Une armure étincelante. Un peu lourde pour courir, mais les clones n\'osent plus approcher.',
    draw(b) {
      const { x, t, h, w, r } = b;
      ofRect(x - w * 0.62, t + h * 0.16, w * 0.22, h, 'rgba(255,255,255,.45)'); // reflet
      for (const dy of [0.36, 0.62]) ofLine([[x - w, t + h * dy], [x + w, t + h * dy]], '#7d8b94', r * 0.05);
      ofLine([[x, t + h * 0.05], [x, t + h * 0.95]], '#7d8b94', r * 0.04);
      for (const [dx, dy] of [[-0.75, 0.25], [0.75, 0.25], [-0.75, 0.5], [0.75, 0.5]]) ofDot(x + dx * w, t + dy * h, r * 0.035, '#5f6b73');
      ofPoly([[x, t + h * 0.12], [x + w * 0.12, t + h * 0.22], [x, t + h * 0.32], [x - w * 0.12, t + h * 0.22]], '#ffd54f');
    },
  },
  {
    id: 'neon', name: 'Tenue néon', price: 600, color: '#0d0f1f',
    desc: 'Une tenue noire parcourue de lignes lumineuses. Volée dans le laboratoire de Valentin, et ça lui va mieux.',
    draw(b) {
      const { x, t, h, w, r } = b;
      const glow = (pts, c) => {
        ctx.save(); ctx.shadowColor = c; ctx.shadowBlur = r * 0.35;
        ofLine(pts, c, r * 0.07);
        ctx.restore();
      };
      glow([[x - w, t + h * 0.2], [x, t + h * 0.55], [x + w, t + h * 0.2]], '#22e4ff');
      glow([[x - w, t + h * 0.8], [x + w, t + h * 0.8]], '#ff2e88');
      ofDot(x, t + h * 0.55, r * 0.06, '#ffffff');
    },
  },
  {
    id: 'skeleton', name: 'Déguisement de squelette', price: 600, color: '#151515',
    desc: 'Le costume d\'Halloween, avec les os qui brillent. Même les clones ont peur dans le noir.',
    draw(b) {
      const { x, t, h, w, r } = b;
      ofRect(x - w * 0.06, t + h * 0.08, w * 0.12, h * 0.72, '#f2f2f2');
      ctx.strokeStyle = '#f2f2f2'; ctx.lineWidth = r * 0.06;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.ellipse(x, t + h * (0.18 + i * 0.15), w * 0.6, h * 0.08, 0, 0.1, Math.PI - 0.1); ctx.stroke();
      }
      ctx.fillStyle = '#f2f2f2';
      ctx.beginPath(); ctx.ellipse(x, t + h * 0.86, w * 0.45, h * 0.1, 0, 0, TAU); ctx.fill();
    },
  },
  {
    id: 'gold', name: 'Tenue en or massif', price: 600, color: '#f5c518', feet: '#b8860b',
    desc: 'Une tenue entièrement dorée. Totalement inutile, absolument magnifique.',
    fill(b) {
      const g = ctx.createLinearGradient(b.x - b.w, b.t, b.x + b.w, b.b);
      g.addColorStop(0, '#fff1a8'); g.addColorStop(0.45, '#f5c518'); g.addColorStop(1, '#b8860b');
      return g;
    },
    draw(b) {
      const { x, t, h, w, r } = b;
      ofPoly([[x - w * 0.4, t], [x - w * 0.1, t], [x - w * 0.6, t + h], [x - w * 0.9, t + h]], 'rgba(255,255,255,.35)');
      const tw = 0.5 + 0.5 * Math.sin(ANIM_T * 5);
      ofStar(x + w * 0.45, t + h * 0.3, r * (0.06 + 0.05 * tw), '#ffffff');
      ofStar(x - w * 0.3, t + h * 0.7, r * (0.05 + 0.04 * (1 - tw)), '#ffffff');
    },
  },
  /* ---------- Tenues futuristes ---------- */
  {
    id: 'cyber', name: 'Combinaison cyber', price: 650, color: '#101631', feet: '#1c2550',
    desc: 'Une combinaison bleu nuit parcourue de circuits lumineux. Les données circulent, Tatoune fonce.',
    draw(b) {
      const { x, t, h, w, r } = b;
      const pulse = 0.6 + 0.4 * Math.sin(ANIM_T * 4);
      ctx.save();
      ctx.shadowColor = '#22e4ff'; ctx.shadowBlur = r * 0.25;
      // Pistes de circuit (lignes coudées) et leurs pastilles
      const tracks = [
        [[x - w, t + h * 0.3], [x - w * 0.45, t + h * 0.3], [x - w * 0.25, t + h * 0.48], [x - w * 0.25, t + h * 0.75]],
        [[x + w, t + h * 0.22], [x + w * 0.5, t + h * 0.22], [x + w * 0.3, t + h * 0.4], [x + w * 0.3, t + h * 0.62], [x + w * 0.6, t + h * 0.62]],
        [[x - w * 0.7, t + h * 0.95], [x - w * 0.7, t + h * 0.82], [x + w * 0.1, t + h * 0.82]],
      ];
      for (const tr of tracks) {
        ofLine(tr, '#22e4ff', r * 0.045);
        const [ex, ey] = tr[tr.length - 1];
        ofDot(ex, ey, r * 0.06, '#22e4ff');
      }
      ctx.restore();
      // Cœur du circuit : petit carré rose qui pulse
      ctx.save();
      ctx.shadowColor = '#ff2e88'; ctx.shadowBlur = r * 0.3 * pulse;
      ofRect(x - w * 0.12, t + h * 0.42, w * 0.24, w * 0.24, `rgba(255, 46, 136, ${0.55 + 0.45 * pulse})`);
      ctx.restore();
    },
  },
  {
    id: 'mecha', name: 'Armure méca', price: 700, color: '#5d6b8a', feet: '#38425c',
    desc: 'Des plaques d\'acier bleuté et un réacteur au milieu du torse. Une armure de robot géant, taille Tatoune.',
    draw(b) {
      const { x, t, h, w, r } = b;
      // Plaques : bandes plus claires et lignes de jointure
      ofRect(x - w, t + h * 0.08, w * 2, h * 0.2, '#7d8bab');
      ofRect(x - w, t + h * 0.72, w * 2, h * 0.12, '#46526e');
      ofLine([[x - w, t + h * 0.28], [x + w, t + h * 0.28]], '#2c3448', r * 0.03);
      ofLine([[x - w, t + h * 0.72], [x + w, t + h * 0.72]], '#2c3448', r * 0.03);
      ofLine([[x - w * 0.55, t + h * 0.28], [x - w * 0.55, t + h * 0.72]], '#2c3448', r * 0.025);
      ofLine([[x + w * 0.55, t + h * 0.28], [x + w * 0.55, t + h * 0.72]], '#2c3448', r * 0.025);
      // Bandes de signalisation sur les épaules
      for (const sx of [-1, 1]) {
        ofPoly([[x + sx * w * 0.62, t + h * 0.08], [x + sx * w * 0.8, t + h * 0.08], [x + sx * w * 0.68, t + h * 0.28], [x + sx * w * 0.5, t + h * 0.28]], '#ff8a1f');
      }
      // Rivets
      for (const [dx, dy] of [[-0.8, 0.4], [0.8, 0.4], [-0.8, 0.62], [0.8, 0.62]]) ofDot(x + dx * w, t + dy * h, r * 0.03, '#2c3448');
      // Réacteur : anneau sombre, cœur cyan lumineux qui respire
      const k = 0.75 + 0.25 * Math.sin(ANIM_T * 3);
      ofDot(x, t + h * 0.5, r * 0.2, '#1a2033');
      ctx.save();
      ctx.shadowColor = '#22e4ff'; ctx.shadowBlur = r * 0.5 * k;
      ofDot(x, t + h * 0.5, r * 0.13, '#22e4ff');
      ctx.restore();
      ofDot(x, t + h * 0.5, r * 0.06 * k, '#e0fbff');
    },
  },
  {
    id: 'holo', name: 'Veste holographique', price: 800, color: '#7a5cff', feet: '#3d2a8a',
    desc: 'Une veste irisée qui change de couleur à chaque mouvement : rose, violet, cyan. Impossible de passer inaperçu.',
    fill(b) {
      // Dégradé irisé qui glisse doucement avec le temps
      const sh = Math.sin(ANIM_T * 1.5) * b.w * 0.6;
      const g = ctx.createLinearGradient(b.x - b.w + sh, b.t, b.x + b.w + sh, b.b);
      g.addColorStop(0, '#ff5fd2'); g.addColorStop(0.35, '#9b5cff'); g.addColorStop(0.7, '#22e4ff'); g.addColorStop(1, '#7dffc8');
      return g;
    },
    draw(b) {
      const { x, t, h, w, r } = b;
      // Reflets diagonaux (bandes claires translucides)
      const off = ((ANIM_T * 0.35) % 1) * w * 2;
      for (const k of [0, 1.1]) {
        const x0 = x - w * 1.6 + off + k * w;
        ofPoly([[x0, t], [x0 + w * 0.35, t], [x0 - w * 0.25, t + h], [x0 - w * 0.6, t + h]], 'rgba(255, 255, 255, .28)');
      }
      // Fermeture éclair et col
      ofLine([[x, t + h * 0.12], [x, t + h * 0.95]], 'rgba(20, 16, 50, .55)', r * 0.04);
      ofPoly([[x - w * 0.45, t], [x, t + h * 0.18], [x + w * 0.45, t]], 'rgba(20, 16, 50, .4)');
    },
  },
];

/* Les tenues vendues en boutique. Les autres sont « secrètes » : uniquement dans les coffres de boss.
   La tenue de base est offerte et ne se vend pas. */
const SHOP_OUTFIT_IDS = ['santa-suit', 'pyjama', 'hoodie', 'football', 'overalls', 'hawaii', 'karate',
  'pop-retro', 'pop-sylvan', 'pop-academy', 'pop-dragon', 'pop-midnight']; // 12 ; les « pop- » : popculture.js
const DEFAULT_OUTFIT = 'cyan'; // tenue de départ de Tatoune et de Loane (offerte, ne se vend pas)
for (const o of OUTFITS) o.shop = SHOP_OUTFIT_IDS.includes(o.id);

const outfitById = id => OUTFITS.find(o => o.id === id) || null;
const isOutfitOwned = o => o.id === DEFAULT_OUTFIT || SAVE.outfits.includes(o.id);
const isOutfitKnown = o => o.shop || o.id === DEFAULT_OUTFIT || isOutfitOwned(o); // connue : vendue, de base, ou obtenue
const equippedOutfit = () => {
  const o = outfitById(gearOf('tatoune').outfit); // Histoire ou Survivor (gearOf, save.js)
  return o && isOutfitOwned(o) ? o : outfitById(DEFAULT_OUTFIT);
};

function buyOutfit(o) {
  if (isOutfitOwned(o) || SAVE.coins < o.price) return false;
  SAVE.coins -= o.price;
  SAVE.outfits.push(o.id);
  markNew('outfits', o.id);
  persist();
  return true;
}

function equipOutfit(id) {
  gearOf('tatoune').outfit = id || DEFAULT_OUTFIT;
  persist();
}

/* Remplissage du corps (couleur ou dégradé) puis motifs, découpés à la forme du corps.
   Appelé par drawCharacter, le chemin du corps est déjà tracé. */
function paintOutfit(o, b) {
  ctx.fillStyle = o.fill ? o.fill(b) : o.color;
  ctx.fill();
  if (!o.draw) return;
  ctx.save();
  ctx.clip();
  o.draw(b);
  ctx.restore();
}

/* Petite icône d'une tenue seule (corps + pieds, sans tête) */
function drawOutfitIcon(canvas, o, size) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = size * dpr; canvas.height = size * dpr;
  canvas.style.width = size + 'px'; canvas.style.height = size + 'px';
  const g = canvas.getContext('2d');
  const saved = ctx;
  ctx = g;
  try {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, size, size);
    const r = size * 0.78;
    // Le corps va de -0,15 r à +0,89 r (pieds compris) : on le centre
    drawCharacter(size / 2, size / 2 - r * 0.37, r, {
      body: o.color, outfit: o, feet: o.feet, look: LOOKS.player,
      outline: OUTFIT_LINE, lineW: Math.max(1.5, size * 0.035), bodyOnly: true,
    });
  } finally {
    ctx = saved;
  }
}
