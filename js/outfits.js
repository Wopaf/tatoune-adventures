'use strict';

/* =====================================================================
 *  Tenues de Tatoune : changent le dessin du corps
 *  Achetées dans la boutique ou trouvées dans les coffres de boss,
 *  équipées depuis la page Personnages, visibles en jeu.
 *
 *  color : couleur de fond du corps · feet : couleur des pieds (facultatif)
 *  fill(b) : remplissage spécial (dégradé), à la place de color (facultatif)
 *  draw(b) : motifs dessinés par-dessus, déjà découpés à la forme du corps.
 *  back(b) : partie dessinée derrière le corps et les pieds, sans découpe (cape…) (facultatif).
 *            b reçoit en plus walk, moving, solid (couleur unique pendant un flash), line et lw (contour).
 *  over(b) : partie dessinée par-dessus le corps, sans découpe (robe ouverte, cape portée devant…) (facultatif),
 *            mêmes champs que back.
 *  hideFeet : true pour une robe longue qui recouvre les pieds (le bas de la robe se dessine alors dans back).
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

/* Grande cape derrière le personnage (calque back) : dépasse sur les côtés et sous les pieds, ondule en marchant.
 * fill : couleur de la cape · lining : doublure visible au bas */
function ofCape({ x, t, b, w, r, walk, moving, solid, line, lw }, fill, lining) {
  const wave = moving ? Math.sin(walk * 2) * r * 0.05 : Math.sin(ANIM_T * 2) * r * 0.015;
  const top = t + r * 0.02, bot = b + r * 0.24;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.86, top);
  ctx.quadraticCurveTo(x - w * 1.12, (top + bot) / 2, x - w * 1.18 - wave, bot);
  for (let i = 1; i <= 4; i++) { // bas de cape festonné
    const px = x - w * 1.18 + (w * 2.36 * i) / 4 + (i < 4 ? 0 : wave);
    ctx.quadraticCurveTo(px - w * 0.3, bot - r * 0.1 + (i % 2 ? wave : -wave) * 0.5, px, bot);
  }
  ctx.quadraticCurveTo(x + w * 1.12, (top + bot) / 2, x + w * 0.86, top);
  ctx.closePath();
  ctx.fillStyle = solid || fill; ctx.fill();
  ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
  if (!solid) { // doublure qui dépasse au bas
    ctx.save(); ctx.clip();
    ctx.fillStyle = lining; ctx.fillRect(x - w * 1.3, bot - r * 0.07, w * 2.6, r * 0.1);
    ctx.restore();
  }
}

const OUTFITS = [
  {
    id: 'cyan', name: 'Tenue simple', price: 0, color: '#2f7bff', // en jeu : couleur du personnage (game.js, drawCharacter)
    desc: 'La tenue de départ (« Pas de tenue ») : bleue pour Tatoune, turquoise pour Loane. Simple, confortable, prête pour l\'aventure.',
  },
  {
    id: 'santa-suit', name: 'Tenue de Père Noël', price: 150, iconScale: 0.85, color: '#d32f2f', feet: '#1a1a1a',
    desc: 'Manteau rouge bordé de fourrure blanche, grosse ceinture à boucle dorée et bottes noires. Les clones vont recevoir leurs cadeaux.',
    // Vue de dos : col et bas en fourrure, ceinture tout autour, couture du dos (boucle et bande du milieu sont devant).
    // Le gros ventre passe derrière le corps : on le voit dépasser sur les côtés.
    rear({ x, t, h, w, r }) {
      ofRect(x - w, t, w * 2, h * 0.12, '#ffffff');
      ofLine([[x, t + h * 0.12], [x, t + h * 0.55]], '#b71c1c', r * 0.03);
      ofRect(x - w, t + h * 0.55, w * 2, h * 0.12, '#1a1a1a');
      ofRect(x - w, t + h * 0.88, w * 2, h * 0.12, '#ffffff');
    },
    draw(b) {
      const { x, t, h, w } = b;
      ofRect(x - w, t, w * 2, h * 0.12, '#ffffff');                     // col en fourrure
      ofRect(x - w * 0.12, t, w * 0.24, h, '#ffffff');                  // fourrure au milieu du manteau
      ofRect(x - w, t + h * 0.55, w * 2, h * 0.12, '#1a1a1a');          // ceinture
      ofRect(x - w * 0.22, t + h * 0.52, w * 0.44, h * 0.18, '#ffca28'); // boucle dorée
      ofRect(x - w * 0.11, t + h * 0.57, w * 0.22, h * 0.08, '#1a1a1a');
      ofRect(x - w, t + h * 0.88, w * 2, h * 0.12, '#ffffff');          // bas du manteau en fourrure
    },
    // Gros ventre rond par-dessus le corps (déborde sur les côtés), avec la ceinture et la boucle dessus.
    // Il ballotte un peu en marchant.
    over({ x, t, b, w, r, walk, moving, solid, line, lw }) {
      const jig = moving ? Math.sin(walk * 2) * 0.04 : Math.sin(ANIM_T * 2) * 0.01;
      const h = b - t, cy = t + h * 0.58, rx = w * (1.48 + jig), ry = h * (0.47 - jig * 0.5);
      const belly = () => { ctx.beginPath(); ctx.ellipse(x, cy, rx, ry, 0, 0, TAU); };
      belly(); ctx.fillStyle = solid || '#d32f2f'; ctx.fill();
      if (!solid) {
        ctx.save(); belly(); ctx.clip();
        ctx.fillStyle = '#b71c1c'; ctx.beginPath(); ctx.ellipse(x + rx * 0.3, cy + ry * 0.55, rx, ry * 0.55, 0, 0, TAU); ctx.fill(); // ombre
        ofRect(x - w * 0.12, cy - ry, w * 0.24, ry * 2, '#ffffff');                         // fourrure au milieu
        ofRect(x - rx, cy - ry * 0.12, rx * 2, ry * 0.3, '#1a1a1a');                         // ceinture
        ofRect(x - w * 0.24, cy - ry * 0.2, w * 0.48, ry * 0.46, '#ffca28');                 // boucle dorée
        ofRect(x - w * 0.12, cy - ry * 0.08, w * 0.24, ry * 0.22, '#1a1a1a');
        ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(x - rx * 0.5, cy - ry * 0.5, rx * 0.2, ry * 0.12, -0.5, 0, TAU); ctx.fill(); // reflet
        ctx.restore();
      }
      ctx.lineWidth = lw; ctx.strokeStyle = line; belly(); ctx.stroke();
    },
  },
  {
    // id 'pyjama' gardé (c'était le Pyjama étoilé) : les sauvegardes qui l'ont acheté récupèrent cette tenue
    id: 'pyjama', name: 'Tenue traditionnelle', price: 150, color: '#f5f5f5', feet: '#1a1a1a', iconScale: 0.85,
    desc: 'Marinière, foulard rouge et baguette fraîche sous le bras. Il ne manque que le fromage.',
    rear({ x, t, h, w }) { // vue de dos : les rayures et la pointe du foulard nouée derrière le cou (la baguette passe derrière)
      for (let y = t + h * 0.2; y < t + h; y += h * 0.13) ofRect(x - w, y, w * 2, h * 0.055, '#1a3d7c');
      ofPoly([[x - w * 0.42, t], [x + w * 0.42, t], [x, t + h * 0.3]], '#d62828');
      ofDot(x, t + h * 0.05, w * 0.14, '#b71c1c');
    },
    draw(b) { // marinière à rayures fines + foulard rouge noué au cou
      const { x, t, h, w, r } = b;
      for (let y = t + h * 0.2; y < t + h; y += h * 0.13) ofRect(x - w, y, w * 2, h * 0.055, '#1a3d7c');
      ofPoly([[x - w * 0.5, t], [x + w * 0.5, t], [x, t + h * 0.34]], '#d62828');
      ofPoly([[x + w * 0.05, t + h * 0.2], [x + w * 0.32, t + h * 0.46], [x + w * 0.14, t + h * 0.5], [x - w * 0.02, t + h * 0.26]], '#b71c1c');
    },
    // Baguette tenue sous le bras droit : longue, dorée, avec ses entailles ; elle bouge un peu en marchant
    over({ x, t, b, w, r, walk, moving, solid, line, lw }) {
      const sw = moving ? Math.sin(walk) * 0.06 : 0;
      ctx.save();
      ctx.translate(x + w * 0.85, t + (b - t) * 0.5);
      ctx.rotate(-0.55 + sw);
      const L = r * 0.75, T = r * 0.1;
      ctx.beginPath(); ctx.roundRect(-L / 2, -T, L, T * 2, T);
      ctx.fillStyle = solid || '#d99a3c'; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
      if (!solid) {
        ctx.fillStyle = '#efc070'; ctx.beginPath(); ctx.roundRect(-L / 2 + T * 0.4, -T * 0.7, L - T * 0.8, T * 0.6, T * 0.3); ctx.fill(); // dessus doré
        ctx.strokeStyle = '#a86a22'; ctx.lineWidth = r * 0.02; ctx.lineCap = 'round';
        for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * L * 0.17 - T * 0.35, -T * 0.55); ctx.lineTo(i * L * 0.17 + T * 0.35, T * 0.1); ctx.stroke(); } // entailles
      }
      ctx.restore();
    },
  },
  {
    // id 'stripes' gardé (c'était la Marinière) : les sauvegardes qui l'ont achetée récupèrent cette tenue
    id: 'stripes', name: 'Tenue de cuisinier', price: 160, color: '#f7f7f7', feet: '#2b2b2b',
    desc: 'La veste blanche du chef, croisée et bien boutonnée, avec le couteau glissé à la ceinture. Les clones vont passer à la casserole.',
    rear({ x, t, h, w, r }) { // vue de dos : veste lisse et sa couture, ceinture, fente du bas (le couteau est devant, sur la hanche)
      ofRect(x - w, t, w * 2, h * 0.1, '#dcdce4');
      ofLine([[x, t + h * 0.1], [x, t + h * 0.6]], '#d2d2dc', r * 0.025);
      ofRect(x - w, t + h * 0.6, w * 2, h * 0.09, '#4e342e');
      ofRect(x - w, t + h * 0.92, w * 2, h * 0.08, '#e2e2e8');
      ofLine([[x, t + h * 0.69], [x, t + h * 0.92]], '#c9c9d2', r * 0.025);
    },
    draw(b) { // veste de chef croisée, deux rangées de boutons, ceinture
      const { x, t, h, w, r } = b;
      ofPoly([[x + w * 0.05, t + h * 0.1], [x + w, t + h * 0.1], [x + w, t + h], [x + w * 0.05, t + h]], '#e9e9ee'); // pan croisé (ombre)
      ofLine([[x + w * 0.05, t + h * 0.1], [x + w * 0.05, t + h]], '#c9c9d2', r * 0.025);                       // bord du pan
      ofRect(x - w, t, w * 2, h * 0.1, '#dcdce4');                                                                 // col montant
      for (const yy of [0.22, 0.36, 0.5]) for (const s of [-1, 1]) {                                               // boutons
        ofDot(x + s * w * 0.36 + w * 0.05, t + h * yy, r * 0.035, '#9e9eaa');
      }
      ofRect(x - w, t + h * 0.6, w * 2, h * 0.09, '#4e342e');                                                      // ceinture
      ofRect(x - w * 0.12, t + h * 0.6, w * 0.24, h * 0.09, '#b0b7bf');                                            // boucle
      ofRect(x - w * 0.06, t + h * 0.625, w * 0.12, h * 0.04, '#4e342e');
      ofRect(x - w, t + h * 0.92, w * 2, h * 0.08, '#e2e2e8');                                                     // ourlet du bas
    },
    // Couteau de cuisine glissé dans la ceinture sur la hanche droite, lame vers le bas ; il se balance un peu en marchant
    over({ x, t, b, w, r, walk, moving, solid, line, lw }) {
      const h = b - t, sw = moving ? Math.sin(walk) * 0.08 : 0;
      const kx = x + w * 0.72, ky = t + h * 0.645, T = r * 0.05, L = r * 0.34;
      ctx.save();
      ctx.translate(kx, ky);
      ctx.rotate(0.22 + sw);
      // Lame : dos droit à gauche, tranchant courbe jusqu'à la pointe
      ctx.beginPath();
      ctx.moveTo(-T, r * 0.02); ctx.lineTo(T * 1.4, r * 0.02);
      ctx.quadraticCurveTo(T * 1.5, L * 0.75, -T, L);
      ctx.closePath();
      ctx.fillStyle = solid || '#cfd8dc'; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
      if (!solid) ofPoly([[-T * 0.6, r * 0.04], [T * 0.2, r * 0.04], [-T * 0.6, L * 0.8]], '#eceff1'); // reflet
      // Manche en bois avec rivets, au-dessus de la ceinture
      ctx.beginPath(); ctx.roundRect(-T * 1.1, -r * 0.17, T * 2.4, r * 0.19, T * 0.6);
      ctx.fillStyle = solid || '#6d4c41'; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
      if (!solid) for (const yy of [-0.13, -0.075, -0.02]) ofDot(T * 0.1, r * yy, r * 0.014, '#d7ccc8');
      ctx.restore();
      // Passant de ceinture qui tient le couteau
      ctx.beginPath(); ctx.rect(kx - T * 1.8, t + h * 0.6, T * 3.6, h * 0.09);
      ctx.fillStyle = solid || '#3e2723'; ctx.fill(); ctx.lineWidth = lw * 0.6; ctx.strokeStyle = line; ctx.stroke();
    },
  },
  {
    id: 'hoodie', name: 'Sweat à capuche', price: 170, color: '#8e9aa6',
    desc: 'Le sweat tout doux, capuche dans le dos et grande poche pour les bonbons.',
    rear({ x, t, h, w, r }) { // vue de dos : la capuche qui retombe dans le dos, et la bande élastique du bas
      ctx.fillStyle = '#6f7b87';
      ctx.beginPath(); ctx.moveTo(x - w * 0.82, t);
      ctx.quadraticCurveTo(x - w * 0.9, t + h * 0.56, x, t + h * 0.64);
      ctx.quadraticCurveTo(x + w * 0.9, t + h * 0.56, x + w * 0.82, t); ctx.closePath(); ctx.fill();
      ofLine([[x - w * 0.5, t + h * 0.14], [x, t + h * 0.5], [x + w * 0.5, t + h * 0.14]], '#5b6570', r * 0.035);
      ofRect(x - w, t + h * 0.88, w * 2, h * 0.12, '#7a8692');
    },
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
    id: 'football', name: 'Maillot de foot', price: 170, color: '#e53935',
    desc: 'Le maillot numéro 10, celui du meneur de jeu. Les clones n\'ont qu\'à bien se tenir.',
    rear({ x, t, h, w, r }) { // vue de dos : bandes blanches, col et le grand numéro 10
      ofRect(x - w, t, w * 0.2, h, '#ffffff');
      ofRect(x + w * 0.8, t, w * 0.2, h, '#ffffff');
      ofRect(x - w * 0.36, t, w * 0.72, h * 0.06, '#ffffff');
      ctx.fillStyle = '#ffffff';
      ctx.font = (r * 0.5) + 'px Anton, Impact, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('10', x, t + h * 0.66);
    },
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
    id: 'camo', name: 'Treillis', price: 180, color: '#6b7d3c',
    desc: 'Tenue de camouflage pour se fondre dans le décor… sauf que les clones ont un excellent odorat.',
    rear({ x, t, h, w }) { // vue de dos : taches de camouflage (le sac à dos passe devant)
      for (const [dx, dy, c] of [[0.6, 0.2, '#4b5a2a'], [-0.35, 0.15, '#8a7a4a'], [0.1, 0.5, '#3e4a22'], [-0.65, 0.6, '#4b5a2a'],
        [0.6, 0.78, '#8a7a4a'], [-0.15, 0.9, '#4b5a2a']]) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x + dx * w, t + dy * h, w * 0.32, h * 0.12, -dx, 0, TAU); ctx.fill();
      }
    },
    rearOver(b) { // vue de dos : le sac à dos devant le corps, avec sa poche à rabat et sa boucle
      this.back(b);
      const { x, t, w, r, solid, line, lw } = b;
      if (solid) return;
      ctx.lineWidth = lw; ctx.strokeStyle = line;
      ctx.beginPath(); ctx.roundRect(x - w * 0.7, t + r * 0.44, w * 1.4, r * 0.28, r * 0.06); ctx.fillStyle = '#4b5a2a'; ctx.fill(); ctx.stroke(); // poche
      ctx.beginPath(); ctx.roundRect(x - w * 0.76, t + r * 0.4, w * 1.52, r * 0.12, r * 0.05); ctx.fillStyle = '#3e4a22'; ctx.fill(); ctx.stroke(); // rabat
      ofRect(x - w * 0.08, t + r * 0.46, w * 0.16, r * 0.16, '#3a4320');
      ofRect(x - w * 0.14, t + r * 0.56, w * 0.28, r * 0.06, '#b9a66a'); // boucle
    },
    draw(b) {
      const { x, t, h, w } = b;
      const blobs = [[-0.6, 0.2, '#4b5a2a'], [0.35, 0.15, '#8a7a4a'], [-0.1, 0.5, '#3e4a22'], [0.65, 0.6, '#4b5a2a'],
        [-0.6, 0.78, '#8a7a4a'], [0.15, 0.9, '#4b5a2a'], [0.0, 0.08, '#3e4a22']];
      for (const [dx, dy, c] of blobs) {
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.ellipse(x + dx * w, t + dy * h, w * 0.32, h * 0.12, dx, 0, TAU); ctx.fill();
      }
      // Bretelles du sac à dos, avec boucles
      for (const s of [-1, 1]) {
        ofRect(x + s * w * 0.62 - w * 0.13, t, w * 0.26, h * 0.62, '#3a4320');
        ofRect(x + s * w * 0.62 - w * 0.17, t + h * 0.5, w * 0.34, h * 0.08, '#b9a66a');
      }
    },
    // Gros sac à dos militaire derrière : il dépasse sur les côtés (poches latérales) et au-dessus des épaules
    // (sac de couchage roulé). Il tressaute un peu en marchant.
    back({ x, t, b, w, r, walk, moving, solid, line, lw }) {
      const bob = moving ? Math.abs(Math.sin(walk)) * r * 0.03 : 0;
      const top = t - r * 0.12 - bob;
      const box = (bx, by, bw, bh, rr, fill) => {
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, rr);
        ctx.fillStyle = solid || fill; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
      };
      box(x - w * 1.22, top + r * 0.1, w * 2.44, b - top - r * 0.2, r * 0.16, '#55632e'); // sac
      for (const s of [-1, 1]) box(x + s * w * 1.22 - (s < 0 ? w * 0.34 : 0) - s * w * 0.1, top + r * 0.32, w * 0.44, r * 0.36, r * 0.08, '#4b5a2a'); // poches latérales
      box(x - w * 1.32, top - r * 0.08, w * 2.64, r * 0.26, r * 0.13, '#8a7a4a'); // sac de couchage roulé
      if (!solid) for (const s of [-1, 1]) ofRect(x + s * w * 0.9 - w * 0.06, top - r * 0.08, w * 0.12, r * 0.26, '#3a4320'); // sangles du sac de couchage
    },
  },
  {
    id: 'overalls', name: 'Salopette mignonne', price: 190, color: '#ffca28',
    desc: 'Une salopette en jean sur un t-shirt jaune. Parfaite pour bricoler… ou pour démonter des clones.',
    rear({ x, t, h, w, r }) { // vue de dos : bretelles croisées en X et poche arrière
      ofRect(x - w * 0.62, t + h * 0.5, w * 1.24, h, '#1e63b5');
      ofLine([[x - w * 0.5, t], [x + w * 0.3, t + h * 0.54]], '#1e63b5', w * 0.22);
      ofLine([[x + w * 0.5, t], [x - w * 0.3, t + h * 0.54]], '#1e63b5', w * 0.22);
      ctx.strokeStyle = '#174c8c'; ctx.lineWidth = r * 0.035;
      ctx.beginPath(); ctx.roundRect(x - w * 0.26, t + h * 0.64, w * 0.52, h * 0.2, r * 0.04); ctx.stroke();
    },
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
    id: 'hawaii', name: 'Chemise hawaïenne', price: 200, color: '#ff8a3d',
    desc: 'Une chemise à fleurs, comme en vacances. Le Techno-Sorcier n\'a aucun goût vestimentaire, lui.',
    rear({ x, t, h, w, r }) { // vue de dos : les fleurs, ailleurs, et le col
      for (const [dx, dy] of [[0.5, 0.3], [-0.4, 0.18], [0.1, 0.58], [-0.62, 0.66], [0.7, 0.86], [-0.2, 0.92]]) {
        const fx = x + dx * w, fy = t + dy * h, s = r * 0.085;
        for (let i = 0; i < 5; i++) { const a = i * TAU / 5; ofDot(fx + Math.cos(a) * s, fy + Math.sin(a) * s, s * 0.75, i % 2 ? '#ffffff' : '#ff4f9a'); }
        ofDot(fx, fy, s * 0.55, '#ffe23f');
      }
      ofRect(x - w * 0.5, t, w, h * 0.06, '#d9631f');
    },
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
    id: 'karate', name: 'Kimono de judo', price: 210, color: '#fafafa',
    desc: 'Kimono blanc et ceinture noire. Tatoune a regardé beaucoup de films d\'arts martiaux.',
    rear({ x, t, h, w, r }) { // vue de dos : kimono lisse et sa couture, ceinture noire tout autour, plis du bas
      ofLine([[x, t], [x, t + h * 0.6]], '#dfe3ea', r * 0.03);
      ofRect(x - w, t + h * 0.6, w * 2, h * 0.14, '#1a1a1a');
      for (const s of [-1, 1]) ofLine([[x + s * w * 0.5, t + h * 0.78], [x + s * w * 0.6, t + h]], '#dfe3ea', r * 0.03);
    },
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
    id: 'tuxedo', name: 'Smoking', price: 230, color: '#1f1f24',
    desc: 'Smoking noir et nœud papillon rouge. On sauve sa famille, mais avec classe.',
    rear({ x, t, h, w, r }) { // vue de dos : couture, deux boutons à la taille et la queue-de-pie fendue
      ofLine([[x, t + h * 0.1], [x, t + h * 0.62]], '#2c2c33', r * 0.025);
      for (const s of [-1, 1]) ofDot(x + s * w * 0.3, t + h * 0.6, r * 0.03, '#3a3a44');
      ofPoly([[x, t + h * 0.62], [x + w * 0.14, t + h], [x - w * 0.14, t + h]], '#0e0e12');
    },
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
    id: 'hero', name: 'Costume de super-héros', price: 250, color: '#1e5bd8',
    desc: 'Un costume moulant avec un grand T sur la poitrine. Super-Tatoune vole au secours de sa famille !',
    rear({ x, t, h, w }) { ofRect(x - w, t + h * 0.74, w * 2, h * 0.1, '#ffe23f'); }, // vue de dos : la ceinture (la cape couvre le reste)
    rearOver(b) { // vue de dos : la grande cape devant le corps, avec le losange jaune et son T
      ofCape(b, '#e53935', '#a31f1c');
      if (b.solid) return;
      const { x, t, h, w, r } = b, cy = t + h * 0.66;
      ofPoly([[x, cy - h * 0.16], [x + w * 0.42, cy], [x, cy + h * 0.16], [x - w * 0.42, cy]], '#ffe23f');
      ctx.fillStyle = '#e53935'; ctx.font = (r * 0.22) + 'px Anton, Impact, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('T', x, cy + r * 0.01);
    },
    draw(b) {
      const { x, t, h, w, r } = b;
      ofRect(x - w, t + h * 0.74, w * 2, h * 0.1, '#ffe23f');
      ofPoly([[x, t + h * 0.14], [x + w * 0.5, t + h * 0.38], [x, t + h * 0.64], [x - w * 0.5, t + h * 0.38]], '#ffe23f');
      ctx.fillStyle = '#e53935';
      ctx.font = `${r * 0.3}px Anton, Impact, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('T', x, t + h * 0.4);
    },
    back(b) { ofCape(b, '#e53935', '#a31f1c'); }, // grande cape rouge
  },
  {
    id: 'astronaut', name: 'Combinaison spatiale', price: 250, iconScale: 0.9, color: '#eceff1', feet: '#cfd8dc',
    desc: 'Une combinaison d\'astronaute, avec son panneau de commande. Prochaine étape : la Lune.',
    rear({ x, t, h, w }) { // vue de dos : l'anneau du col et la bande orange
      ctx.fillStyle = '#b0bec5'; ctx.beginPath(); ctx.ellipse(x, t, w * 0.72, h * 0.16, 0, 0, TAU); ctx.fill();
      ofRect(x - w, t + h * 0.74, w * 2, h * 0.09, '#ff7a1a');
    },
    rearOver(b) { // vue de dos : le sac de survie devant le corps, avec sa grille et ses tuyaux
      this.back(b);
      const { x, t, w, r, solid } = b;
      if (solid) return;
      ofRect(x - w * 0.7, t + r * 0.42, w * 1.4, r * 0.24, '#78909c');
      for (let i = 0; i < 4; i++) ofRect(x - w * 0.6, t + r * (0.45 + i * 0.055), w * 1.2, r * 0.025, '#455a64');
      for (const s of [-1, 1]) ofLine([[x + s * w * 1.02, t + r * 0.2], [x + s * w * 0.8, t + r * 0.36], [x + s * w * 0.4, t + r * 0.4]], '#607d8b', r * 0.05); // tuyaux
    },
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
    // Gros sac de survie dans le dos : caisson gris qui déborde du corps, deux bouteilles d'oxygène qui
    // dépassent au-dessus des épaules, petite antenne à voyant. Il tressaute un peu en marchant.
    back({ x, t, b, w, r, walk, moving, solid, line, lw }) {
      const bob = moving ? Math.abs(Math.sin(walk)) * r * 0.03 : 0;
      const top = t - r * 0.08 - bob;
      const box = (bx, by, bw, bh, rr, fill) => {
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, rr);
        ctx.fillStyle = solid || fill; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
      };
      // Antenne
      ctx.lineWidth = lw; ctx.strokeStyle = line;
      ctx.beginPath(); ctx.moveTo(x + w * 1.3, top + r * 0.1); ctx.lineTo(x + w * 1.48, top - r * 0.5); ctx.stroke();
      ctx.fillStyle = solid || '#ff5252'; ctx.beginPath(); ctx.arc(x + w * 1.48, top - r * 0.54, r * 0.06, 0, TAU); ctx.fill(); ctx.stroke();
      // Bouteilles d'oxygène
      for (const s of [-1, 1]) box(x + s * w * 1.02 - w * 0.28, top - r * 0.3, w * 0.56, r * 0.56, r * 0.13, '#cfd8dc');
      if (!solid) for (const s of [-1, 1]) ofRect(x + s * w * 1.02 - w * 0.28, top - r * 0.1, w * 0.56, r * 0.07, '#ff7a1a');
      // Caisson principal et ses côtés
      box(x - w * 1.42, top, w * 2.84, b - top - r * 0.08, r * 0.16, '#9fb0ba');
      if (!solid) for (const s of [-1, 1]) {
        ofRect(x + s * w * 1.24 - w * 0.06, top + r * 0.14, w * 0.12, r * 0.4, '#607d8b'); // aérations latérales
        ofDot(x + s * w * 1.24, top + r * 0.66, r * 0.035, s < 0 ? '#69f0ae' : '#ffe23f');
      }
    },
  },
  {
    // id 'knight' gardé (c'était l'Armure de chevalier) : les sauvegardes qui l'ont trouvée récupèrent cette tenue
    id: 'knight', name: 'Tenue en slip rose', price: 250, color: '#f3c9a6', feet: '#f3c9a6',
    desc: 'Rien qu\'un slip rose à petits cœurs. Les clones sont tellement gênés qu\'ils visent à côté.',
    rear({ x, t, h, w, r }) { // vue de dos : le dos nu, le slip couvre tout le bas, avec ses petits cœurs
      ofLine([[x, t + h * 0.42], [x, t + h * 0.57]], '#e0a98a', r * 0.025);
      ofRect(x - w, t + h * 0.6, w * 2, h * 0.4, '#ff8fc8');
      ofRect(x - w, t + h * 0.6, w * 2, h * 0.07, '#e0408f');
      ofLine([[x, t + h * 0.72], [x, t + h * 0.88]], '#e86aa8', r * 0.02);
      for (const [dx, dy] of [[-0.55, 0.78], [0.5, 0.76], [-0.3, 0.92], [0.4, 0.92]]) popHeart(x + dx * w, t + dy * h, r * 0.014, '#ffffff');
    },
    draw(b) {
      const { x, t, h, w, r } = b;
      ofDot(x, t + h * 0.5, r * 0.03, '#c98f6e');                                       // nombril
      // Slip : ceinture élastique, puis échancrure en V vers les jambes
      ofPoly([[x - w, t + h * 0.6], [x + w, t + h * 0.6], [x + w, t + h * 0.78], [x + w * 0.32, t + h], [x - w * 0.32, t + h], [x - w, t + h * 0.78]], '#ff8fc8');
      ofRect(x - w, t + h * 0.6, w * 2, h * 0.07, '#e0408f');
      for (const [dx, dy] of [[-0.6, 0.76], [0.5, 0.74], [-0.08, 0.86], [0.55, 0.88]]) popHeart(x + dx * w, t + dy * h, r * 0.014, '#ffffff');
    },
  },
  {
    // id 'neon' gardé (c'était la Tenue néon) : les sauvegardes qui l'ont trouvée récupèrent cette robe
    id: 'neon', name: 'Robe de princesse', price: 250, color: '#ff8fc8', feet: '#d94f9a',
    desc: 'Une grande robe rose bouffante, avec un nœud et des volants. Parfaite pour un bal… ou pour une bataille.',
    rear({ x, t, h, w, r }) { // vue de dos : le laçage croisé du corsage
      ofRect(x - w, t, w * 2, h, '#ff8fc8');
      for (let i = 0; i < 4; i++) {
        const y = t + h * (0.16 + i * 0.08);
        ofLine([[x - w * 0.14, y], [x + w * 0.14, y + h * 0.08]], '#ffffff', r * 0.022);
        ofLine([[x + w * 0.14, y], [x - w * 0.14, y + h * 0.08]], '#ffffff', r * 0.022);
      }
    },
    rearUnder: null,
    rearOver(b) { // vue de dos : la jupe reste devant le corps, avec un grand nœud et ses rubans dans le dos
      this.over(b);
      const { x, t, b: bot, w, r, walk, moving, solid, line, lw } = b;
      if (solid) return;
      const waist = t + (bot - t) * 0.5, sway = moving ? Math.sin(walk) * r * 0.05 : 0;
      ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.fillStyle = '#e0408f';
      for (const s of [-1, 1]) { // rubans qui pendent
        ctx.beginPath(); ctx.moveTo(x, waist); ctx.lineTo(x + s * w * 0.34 + sway, waist + r * 0.52);
        ctx.lineTo(x + s * w * 0.12 + sway, waist + r * 0.46); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + s * w * 0.36, waist - r * 0.02, w * 0.36, r * 0.13, s * 0.3, 0, TAU); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = '#ffd1e8'; ctx.beginPath(); ctx.arc(x, waist, r * 0.07, 0, TAU); ctx.fill(); ctx.stroke();
    },
    hideFeet: true,
    draw(b) { // corsage : lacet et petites perles
      const { x, t, h, w, r } = b;
      ofRect(x - w, t, w * 2, h, '#ff8fc8');
      for (let i = 0; i < 3; i++) ofLine([[x - w * 0.16, t + h * (0.3 + i * 0.07)], [x + w * 0.16, t + h * (0.34 + i * 0.07)]], '#ffffff', r * 0.025);
      for (const s of [-1, 1]) ofDot(x + s * w * 0.55, t + h * 0.36, r * 0.035, '#ffffff');
    },
    // Grande jupe bouffante par-dessus le corps, de la taille jusqu'au sol : volants, nœud, perles.
    // Elle se balance un peu en marchant.
    over({ x, t, b, w, r, walk, moving, solid, line, lw }) {
      const sway = moving ? Math.sin(walk) * r * 0.05 : 0;
      const waist = t + (b - t) * 0.5, bot = b + r * 0.28, half = w * 1.36;
      const skirt = (y0, y1, hw0, hw1, fill, n) => { // cloche + bas festonné
        ctx.beginPath();
        ctx.moveTo(x - hw0, y0);
        ctx.lineTo(x + hw0, y0);
        ctx.quadraticCurveTo(x + hw1 * 0.96 + sway, (y0 + y1) / 2, x + hw1 + sway, y1);
        for (let i = 1; i <= n; i++) {
          const px = x + hw1 - (hw1 * 2 * i) / n + sway;
          ctx.quadraticCurveTo(px + hw1 / n, y1 + r * 0.09, px, y1);
        }
        ctx.quadraticCurveTo(x - hw1 * 0.96 + sway, (y0 + y1) / 2, x - hw0, y0);
        ctx.closePath();
        ctx.fillStyle = solid || fill; ctx.fill();
        ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
      };
      skirt(waist, bot, w * 0.98, half, '#ff7ab8', 6);                          // jupe
      if (!solid) {
        skirt(bot - r * 0.2, bot - r * 0.02, half * 0.86, half * 1.0, '#ffc2e0', 7); // volant clair
        ctx.fillStyle = 'rgba(255,255,255,.3)'; // reflet
        ctx.beginPath(); ctx.ellipse(x - w * 0.55 + sway, waist + r * 0.25, w * 0.14, r * 0.16, 0.3, 0, TAU); ctx.fill();
        for (const [dx, dy] of [[-0.5, 0.42], [0.45, 0.5], [0.05, 0.64], [-0.75, 0.66], [0.85, 0.7]]) ofDot(x + dx * w + sway * dy, waist + (bot - waist) * dy, r * 0.03, '#ffffff');
        // Nœud à la taille
        ctx.lineWidth = lw; ctx.strokeStyle = line;
        for (const s of [-1, 1]) {
          ctx.fillStyle = '#e0408f';
          ctx.beginPath(); ctx.moveTo(x, waist); ctx.lineTo(x + s * w * 0.42, waist - r * 0.1); ctx.lineTo(x + s * w * 0.42, waist + r * 0.1); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.fillStyle = '#ffd1e8'; ctx.beginPath(); ctx.arc(x, waist, r * 0.06, 0, TAU); ctx.fill(); ctx.stroke();
      }
    },
  },
  {
    // id 'skeleton' gardé (c'était le Déguisement de squelette) : les sauvegardes qui l'ont trouvé récupèrent cette tenue
    id: 'skeleton', name: 'Tenue de fantôme', price: 250, color: '#eef2ff', hideFeet: true,
    desc: 'Un drap blanc tout léger : plus de pieds, on flotte ! Les clones n\'osent plus regarder derrière eux.',
    rear({ x, t, h, w }) { // vue de dos : le reflet passe de l'autre côté
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.beginPath(); ctx.ellipse(x + w * 0.52, t + h * 0.4, w * 0.12, h * 0.2, 0.1, 0, TAU); ctx.fill();
    },
    rearUnder: null,
    rearOver(b) { this.over(b); }, // le bas du drap flotte toujours devant le corps
    draw(b) { // reflets bleutés dans le drap
      const { x, t, h, w, r } = b;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.beginPath(); ctx.ellipse(x - w * 0.52, t + h * 0.4, w * 0.12, h * 0.2, -0.1, 0, TAU); ctx.fill();
    },
    // Bas du drap à la place des pieds : traîne ondulée qui flotte et ondoie. Dessinée par-dessus le corps
    // (over) pour cacher le bas arrondi du corps ; contour seulement sur les côtés et le bas
    over({ x, t, b, w, r, walk, moving, solid, line, lw }) {
      const ph = (moving ? walk * 1.5 : 0) + ANIM_T * 3;
      const top = t + (b - t) * 0.4, bot = b + r * 0.3, n = 4;
      ctx.beginPath();
      ctx.moveTo(x - w, top);
      ctx.lineTo(x - w * 1.04, bot - r * 0.06);
      for (let i = 0; i < n; i++) { // pointes arrondies du bas, qui ondulent
        const x0 = x - w * 1.04 + (w * 2.08 * i) / n, x1 = x0 + (w * 2.08) / n;
        const d = Math.sin(ph + i * 1.6) * r * 0.05;
        ctx.quadraticCurveTo((x0 + x1) / 2, bot + r * 0.1 + d, x1, bot - r * 0.06);
      }
      ctx.lineTo(x + w, top);
      // Chemin laissé ouvert : fill() le referme, stroke() non (pas de trait en travers du corps)
      ctx.fillStyle = solid || '#eef2ff'; ctx.fill();
      ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
      if (!solid) { ctx.fillStyle = 'rgba(160, 190, 255, 0.35)'; ctx.beginPath(); ctx.ellipse(x + w * 0.5, top + (bot - top) * 0.4, w * 0.2, (bot - top) * 0.25, 0.1, 0, TAU); ctx.fill(); }
    },
  },
  {
    // id 'gold' gardé (c'était la Tenue en or massif) : les sauvegardes qui l'ont trouvée récupèrent cette tenue
    id: 'gold', name: 'Tenue d\'ange', price: 250, color: '#fbfbff', feet: '#f2e7c4', iconScale: 0.56, // ailes larges : icône réduite
    desc: 'Une tunique blanche, une ceinture dorée et deux grandes ailes de plumes. Un ange… armé jusqu\'aux dents.',
    rear({ x, t, h, w, r }) { // vue de dos : plis de la tunique, bretelles dorées croisées et ceinture (les ailes passent devant)
      for (const dx of [-0.5, 0, 0.5]) ofLine([[x + dx * w, t + h * 0.62], [x + dx * w * 1.15, t + h]], '#dfe3f0', r * 0.03);
      for (const s of [-1, 1]) ofLine([[x + s * w * 0.75, t], [x - s * w * 0.2, t + h * 0.5]], '#f2c94c', r * 0.04);
      ofRect(x - w, t + h * 0.5, w * 2, h * 0.09, '#f2c94c');
    },
    draw(b) { // tunique : plis, col et ceinture dorés
      const { x, t, h, w, r } = b;
      for (const dx of [-0.5, 0, 0.5]) ofLine([[x + dx * w, t + h * 0.62], [x + dx * w * 1.15, t + h]], '#dfe3f0', r * 0.03);
      ofRect(x - w, t + h * 0.5, w * 2, h * 0.09, '#f2c94c');
      ofDot(x, t + h * 0.545, r * 0.06, '#ffe58a');
      for (const s of [-1, 1]) ofLine([[x + s * w * 0.75, t], [x + s * w * 0.3, t + h * 0.3]], '#f2c94c', r * 0.04);
    },
    // Deux grandes ailes de plumes derrière le dos ; elles battent doucement, plus vite en marchant
    back({ x, t, b, w, r, walk, moving, solid, line, lw }) {
      const flap = Math.sin(moving ? walk * 1.2 : ANIM_T * 2.2) * (moving ? 0.16 : 0.08);
      const sy = t + (b - t) * 0.28; // attache des ailes
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.translate(x + s * w * 0.4, sy);
        ctx.rotate(s * flap);
        ctx.scale(s * 0.8, 0.8); // taille des ailes
        // Trois rangées de plumes (de la plus grande à la plus petite), bords arrondis
        for (const [k, fill] of [[1, '#e6ecff'], [0.78, '#f4f7ff'], [0.55, '#ffffff']]) {
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.1);
          ctx.quadraticCurveTo(r * 0.5 * k, -r * 0.62 * k, r * 1.15 * k, -r * 0.5 * k);
          const tips = 4;
          for (let i = 0; i < tips; i++) { // bout des plumes, vers le bas
            const a0 = i / tips, a1 = (i + 1) / tips;
            const p0 = [r * 1.15 * k * (1 - a0 * 0.45), -r * 0.5 * k + a0 * r * 0.95 * k];
            const p1 = [r * 1.15 * k * (1 - a1 * 0.45), -r * 0.5 * k + a1 * r * 0.95 * k];
            ctx.quadraticCurveTo(p0[0] + r * 0.16 * k, (p0[1] + p1[1]) / 2 + r * 0.06 * k, p1[0], p1[1]);
          }
          ctx.quadraticCurveTo(r * 0.3 * k, r * 0.4 * k, 0, r * 0.12);
          ctx.closePath();
          ctx.fillStyle = solid || fill; ctx.fill();
          ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
        }
        ctx.restore();
      }
    },
  },
  /* ---------- Tenues futuristes ---------- */
  {
    id: 'cyber', name: 'Combinaison cyber', price: 270, color: '#101631', feet: '#1c2550',
    desc: 'Une combinaison bleu nuit parcourue de circuits lumineux. Les données circulent, Tatoune fonce.',
    rear({ x, t, h, w, r }) { // vue de dos : la colonne lumineuse, ses pistes de circuit et les points roses qui défilent
      ofLine([[x, t], [x, t + h * 0.95]], '#22e4ff', r * 0.05);
      for (const [y, s, k] of [[0.46, -1, 0.75], [0.58, 1, 0.85], [0.72, -1, 0.6], [0.84, 1, 0.65]]) {
        const yy = t + h * y;
        ofLine([[x, yy], [x + s * w * 0.35, yy], [x + s * w * k, yy + h * 0.08]], '#22e4ff', r * 0.04);
        ofDot(x + s * w * k, yy + h * 0.08, r * 0.05, '#22e4ff');
      }
      const on = Math.floor(ANIM_T * 4) % 4;
      for (let i = 0; i < 4; i++) ofDot(x, t + h * (0.48 + i * 0.13), r * 0.05, i === on ? '#ff2e88' : '#7a1d4a');
    },
    draw(b) {
      const { x, t, h, w, r } = b;
      const pulse = 0.6 + 0.4 * Math.sin(ANIM_T * 4);
      // Pistes de circuit (lueur sans flou : trait large et transparent dessous) (lignes coudées) et leurs pastilles
      const tracks = [
        [[x - w, t + h * 0.3], [x - w * 0.45, t + h * 0.3], [x - w * 0.25, t + h * 0.48], [x - w * 0.25, t + h * 0.75]],
        [[x + w, t + h * 0.22], [x + w * 0.5, t + h * 0.22], [x + w * 0.3, t + h * 0.4], [x + w * 0.3, t + h * 0.62], [x + w * 0.6, t + h * 0.62]],
        [[x - w * 0.7, t + h * 0.95], [x - w * 0.7, t + h * 0.82], [x + w * 0.1, t + h * 0.82]],
      ];
      for (const tr of tracks) {
        ofLine(tr, 'rgba(34, 228, 255, .28)', r * 0.15);
        ofLine(tr, '#22e4ff', r * 0.045);
        const [ex, ey] = tr[tr.length - 1];
        glowDot(ex, ey, r * 0.16, '#22e4ff');
        ofDot(ex, ey, r * 0.06, '#22e4ff');
      }
      // Cœur du circuit : petit carré rose qui pulse, avec son halo
      const gw = w * 0.24 + r * 0.25 * pulse;
      ofRect(x - gw / 2, t + h * 0.42 + w * 0.12 - gw / 2, gw, gw, `rgba(255, 46, 136, ${0.25 * pulse})`);
      ofRect(x - w * 0.12, t + h * 0.42, w * 0.24, w * 0.24, `rgba(255, 46, 136, ${0.55 + 0.45 * pulse})`);
    },
  },
  {
    id: 'mecha', name: 'Armure méca', price: 280, iconScale: 0.82, color: '#5d6b8a', feet: '#38425c',
    desc: 'Des plaques d\'acier bleuté et un réacteur au milieu du torse. Une armure de robot géant, taille Tatoune.',
    rear({ x, t, h, w, r }) { // vue de dos : plaques du dos et grande grille d'aération
      ofRect(x - w, t + h * 0.08, w * 2, h * 0.2, '#7d8bab');
      ofRect(x - w, t + h * 0.72, w * 2, h * 0.12, '#46526e');
      ofLine([[x - w, t + h * 0.28], [x + w, t + h * 0.28]], '#2c3448', r * 0.03);
      ofLine([[x - w, t + h * 0.72], [x + w, t + h * 0.72]], '#2c3448', r * 0.03);
      ofRect(x - w * 0.55, t + h * 0.42, w * 1.1, h * 0.25, '#46526e');
      for (let i = 0; i < 4; i++) ofRect(x - w * 0.46, t + h * (0.45 + i * 0.055), w * 0.92, h * 0.025, '#2c3448');
      for (const [dx, dy] of [[-0.8, 0.4], [0.8, 0.4], [-0.8, 0.62], [0.8, 0.62]]) ofDot(x + dx * w, t + dy * h, r * 0.03, '#2c3448');
    },
    rearUnder: null,
    rearOver(b) { this.over(b); this.back(b); }, // vue de dos : épaulières, hanches et bottes, puis les réacteurs dorsaux par-dessus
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
      glowDot(x, t + h * 0.5, r * (0.13 + 0.22 * k), '#22e4ff', 0.35); // halo sans flou
      ofDot(x, t + h * 0.5, r * 0.13, '#22e4ff');
      ofDot(x, t + h * 0.5, r * 0.06 * k, '#e0fbff');
    },
    // Plus massive que les autres tenues : réacteurs dorsaux au-dessus des épaules (back), et par-dessus le corps
    // (over) d'énormes épaulières, des plaques de hanches et de grosses bottes blindées à la place des pieds.
    hideFeet: true,
    back({ x, t, b, w, r, walk, moving, solid, line, lw }) {
      const bob = moving ? Math.abs(Math.sin(walk)) * r * 0.03 : 0;
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.roundRect(x + s * w * 0.78 - w * 0.24, t - r * 0.3 - bob, w * 0.48, r * 0.6, r * 0.08);
        ctx.fillStyle = solid || '#46526e'; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
        if (!solid) ofRect(x + s * w * 0.78 - w * 0.16, t - r * 0.24 - bob, w * 0.32, r * 0.06, '#ff8a1f');
      }
    },
    over({ x, t, b, w, r, walk, moving, solid, line, lw }) {
      const plate = (pts, fill) => {
        ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath();
        ctx.fillStyle = solid || fill; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
      };
      const step = moving ? Math.sin(walk) * r * 0.14 : 0;
      // Grosses bottes (remplacent les pieds, alternent en marchant)
      for (const [s, dy] of [[-1, step], [1, -step]]) {
        const bx = x + s * w * 0.66, by = b + dy;
        ctx.beginPath(); ctx.roundRect(bx - r * 0.27, by - r * 0.14, r * 0.54, r * 0.34, r * 0.09);
        ctx.fillStyle = solid || '#38425c'; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke();
        if (!solid) ofRect(bx - r * 0.2, by - r * 0.1, r * 0.4, r * 0.06, '#7d8bab');
      }
      // Plaques de hanches
      for (const s of [-1, 1]) plate([[x + s * w * 0.72, t + (b - t) * 0.6], [x + s * w * 1.28, t + (b - t) * 0.64],
        [x + s * w * 1.22, t + (b - t) * 0.92], [x + s * w * 0.78, t + (b - t) * 0.94]], '#5d6b8a');
      // Énormes épaulières, bande orange et rivet
      for (const s of [-1, 1]) {
        plate([[x + s * w * 0.55, t - r * 0.04], [x + s * w * 1.2, t - r * 0.1], [x + s * w * 1.5, t + r * 0.12],
          [x + s * w * 1.42, t + r * 0.42], [x + s * w * 0.8, t + r * 0.36]], '#7d8bab');
        if (!solid) {
          ofPoly([[x + s * w * 1.06, t - r * 0.08], [x + s * w * 1.22, t - r * 0.09], [x + s * w * 1.1, t + r * 0.37], [x + s * w * 0.94, t + r * 0.36]], '#ff8a1f');
          ofDot(x + s * w * 1.3, t + r * 0.2, r * 0.035, '#2c3448');
        }
      }
    },
  },
  {
    id: 'holo', name: 'Veste holographique', price: 300, color: '#7a5cff', feet: '#3d2a8a',
    desc: 'Une veste irisée qui change de couleur à chaque mouvement : rose, violet, cyan. Impossible de passer inaperçu.',
    rear({ x, t, h, w, r }) { // vue de dos : les reflets irisés et la couture du dos
      const off = ((ANIM_T * 0.35) % 1) * w * 2;
      for (const k of [0, 1.1]) {
        const x0 = x - w * 1.6 + off + k * w;
        ofPoly([[x0, t], [x0 + w * 0.35, t], [x0 - w * 0.25, t + h], [x0 - w * 0.6, t + h]], 'rgba(255, 255, 255, .28)');
      }
      ofLine([[x, t + h * 0.08], [x, t + h * 0.95]], 'rgba(20, 16, 50, .3)', r * 0.025);
      ofRect(x - w * 0.5, t, w, h * 0.07, 'rgba(20, 16, 50, .4)');
    },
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
  'pop-retro', 'pop-sylvan', 'pop-academy', 'pop-dragon', 'pop-midnight']; // liste remplacée dans popculture.js : les 20 dessins les plus simples (SHOP_COUNT)
const DEFAULT_OUTFIT = 'cyan'; // tenue de départ de Tatoune et de Loane (offerte, ne se vend pas)
for (const o of OUTFITS) o.shop = SHOP_OUTFIT_IDS.includes(o.id);

const outfitById = id => OUTFITS.find(o => o.id === id) || null;
ENEMY_GEAR.jeje.outfit = outfitById('mecha'); // Jéjé Blindé porte l'armure méca (ENEMY_GEAR : glasses.js)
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
   Appelé par drawCharacter, le chemin du corps est déjà tracé. rear : vu de dos (motifs rear(b) à la place de draw(b)). */
function paintOutfit(o, b, rear = false) {
  ctx.fillStyle = o.fill ? o.fill(b) : o.color;
  ctx.fill();
  const fn = rear && o.rear ? o.rear : o.draw;
  if (!fn) return;
  ctx.save();
  ctx.clip();
  fn.call(o, b);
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
    const r = size * 0.78 * (o.iconScale || 1); // iconScale : tenues qui débordent du corps (épaulières, sac…)
    // Le corps va de -0,15 r à +0,89 r (pieds compris) : on le centre
    drawCharacter(size / 2, size / 2 - r * 0.37, r, {
      body: o.color, outfit: o, feet: o.feet, look: LOOKS.player,
      outline: OUTFIT_LINE, lineW: Math.max(1.5, size * 0.035), bodyOnly: true,
    });
  } finally {
    ctx = saved;
  }
}
