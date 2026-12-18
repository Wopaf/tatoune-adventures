'use strict';

/* =====================================================================
 *  Chapeaux de Tatoune
 *  Achetés dans la boutique, équipés depuis la page Personnages, visibles en jeu.
 *
 *  draw(u, white) dessine le chapeau dans le repère de la tête :
 *  origine = centre de la tête, u = demi-hauteur de la tête, y négatif = vers le haut.
 *  Le haut du crâne est vers y = -0,9 u, la tête fait environ ±0,8 u de large.
 *  white : couleur de flash (dégâts) ou null.
 * ===================================================================== */
const HAT_LINE = '#1a1a1a';

// Épaisseur imposée du contour (0 = selon la taille) : drawEnemy la fixe pour que le chapeau d'un ennemi
// ait le même trait fin que son corps
let hatLineOverride = 0;
function hatStroke(u) {
  ctx.lineWidth = hatLineOverride || Math.max(1.2, u * 0.06);
  ctx.strokeStyle = HAT_LINE;
  ctx.lineJoin = 'round';
}

const HATS = [
  {
    id: 'xmas-hat', name: 'Chapeau de Noël', price: 150,
    desc: 'Le grand chapeau du Père Noël : sa pointe retombe sur le côté avec un grelot doré, et un brin de houx décore la fourrure. Ho ho ho !',
    rear(u, white) { // de dos : la pointe retombe de l'autre côté, couture au milieu ; le houx est devant, on ne le voit pas
      ctx.save(); ctx.scale(-1, 1); hatStroke(u);
      ctx.fillStyle = white || '#c62828';
      ctx.beginPath();
      ctx.moveTo(-u * 0.72, -u * 0.66);
      ctx.quadraticCurveTo(-u * 0.35, -u * 1.7, u * 0.35, -u * 1.75);
      ctx.quadraticCurveTo(u * 0.85, -u * 1.75, u * 1.05, -u * 1.25);
      ctx.quadraticCurveTo(u * 0.7, -u * 1.45, u * 0.72, -u * 0.66);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!white) { ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.moveTo(0, -u * 0.8); ctx.quadraticCurveTo(u * 0.05, -u * 1.35, u * 0.55, -u * 1.62); ctx.stroke(); hatStroke(u); }
      ctx.fillStyle = white || '#ffffff';
      roundRectPath(-u * 0.88, -u * 0.8, u * 1.76, u * 0.32, u * 0.15); ctx.fill(); ctx.stroke();
      ctx.fillStyle = white || '#ffca28';
      ctx.beginPath(); ctx.arc(u * 1.05, -u * 1.15, u * 0.15, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
    },
    draw(u, white) {
      hatStroke(u);
      // Grande pointe rouge qui retombe sur le côté
      ctx.fillStyle = white || '#c62828';
      ctx.beginPath();
      ctx.moveTo(-u * 0.72, -u * 0.66);
      ctx.quadraticCurveTo(-u * 0.35, -u * 1.7, u * 0.35, -u * 1.75);
      ctx.quadraticCurveTo(u * 0.85, -u * 1.75, u * 1.05, -u * 1.25);
      ctx.quadraticCurveTo(u * 0.7, -u * 1.45, u * 0.72, -u * 0.66);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Bande de fourrure blanche
      ctx.fillStyle = white || '#ffffff';
      roundRectPath(-u * 0.88, -u * 0.8, u * 1.76, u * 0.32, u * 0.15); ctx.fill(); ctx.stroke();
      // Grelot doré au bout de la pointe
      ctx.fillStyle = white || '#ffca28';
      ctx.beginPath(); ctx.arc(u * 1.05, -u * 1.15, u * 0.15, 0, TAU); ctx.fill(); ctx.stroke();
      if (!white) {
        ctx.fillStyle = '#5d4037';
        ctx.beginPath(); ctx.arc(u * 1.05, -u * 1.1, u * 0.04, 0, TAU); ctx.fill();
      }
      // Brin de houx sur la fourrure : deux feuilles et trois baies
      ctx.fillStyle = white || '#2e7d32';
      ctx.beginPath(); ctx.ellipse(-u * 0.6, -u * 0.66, u * 0.17, u * 0.08, -0.5, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(-u * 0.3, -u * 0.66, u * 0.17, u * 0.08, 0.5, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = white || '#e53935';
      for (const [bx, by] of [[-0.45, -0.72], [-0.38, -0.6], [-0.52, -0.58]]) {
        ctx.beginPath(); ctx.arc(u * bx, u * by, u * 0.06, 0, TAU); ctx.fill();
      }
    },
  },
  {
    id: 'beanie', name: 'Bonnet', price: 160,
    desc: 'Un bonnet tricoté par Thérèse (l\'originale), avec un gros pompon. Chaud, doux et très stylé.',
    rear(u, white) { // de dos : le même bonnet, avec la petite étiquette cousue sur le revers
      this.draw(u, white);
      if (!white) { ofRect(-u * 0.13, -u * 0.62, u * 0.26, u * 0.16, '#ffffff'); ofRect(-u * 0.08, -u * 0.57, u * 0.16, u * 0.05, '#e53935'); }
    },
    draw(u, white) {
      hatStroke(u);
      // Calotte
      ctx.fillStyle = white || '#1e88e5';
      ctx.beginPath(); ctx.ellipse(0, -u * 0.55, u * 0.8, u * 0.6, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Côtes du tricot
      if (!white) {
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        for (const k of [-0.45, -0.15, 0.15, 0.45]) {
          ctx.beginPath(); ctx.moveTo(k * u, -u * 0.6); ctx.lineTo(k * u * 0.6, -u * 1.05); ctx.stroke();
        }
        hatStroke(u);
      }
      // Revers
      ctx.fillStyle = white || '#1565c0';
      roundRectPath(-u * 0.86, -u * 0.68, u * 1.72, u * 0.3, u * 0.12); ctx.fill(); ctx.stroke();
      // Pompon
      ctx.fillStyle = white || '#ffffff';
      ctx.beginPath(); ctx.arc(0, -u * 1.18, u * 0.2, 0, TAU); ctx.fill(); ctx.stroke();
    },
  },
  {
    id: 'cowboy', name: 'Chapeau de cowboy', price: 190,
    desc: 'Le shérif de la famille est arrivé. Les copies n\'ont qu\'à bien se tenir.',
    rear(u, white) { // de dos : le même chapeau, avec le petit nœud du ruban
      this.draw(u, white);
      if (!white) { ofPoly([[0, -u * 0.67], [-u * 0.16, -u * 0.76], [-u * 0.16, -u * 0.58]], '#5d4037'); ofPoly([[0, -u * 0.67], [u * 0.16, -u * 0.76], [u * 0.16, -u * 0.58]], '#5d4037'); }
    },
    draw(u, white) {
      hatStroke(u);
      // Calotte avec creux sur le dessus
      ctx.fillStyle = white || '#8d5524';
      ctx.beginPath();
      ctx.moveTo(-u * 0.55, -u * 0.55);
      ctx.lineTo(-u * 0.5, -u * 1.15);
      ctx.quadraticCurveTo(-u * 0.25, -u * 1.28, 0, -u * 1.08);
      ctx.quadraticCurveTo(u * 0.25, -u * 1.28, u * 0.5, -u * 1.15);
      ctx.lineTo(u * 0.55, -u * 0.55);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Ruban
      ctx.fillStyle = white || '#3e2723';
      ctx.fillRect(-u * 0.54, -u * 0.74, u * 1.08, u * 0.14);
      // Bord relevé sur les côtés
      ctx.fillStyle = white || '#6d4c41';
      ctx.beginPath();
      ctx.moveTo(-u * 1.2, -u * 0.72);
      ctx.quadraticCurveTo(-u * 1.0, -u * 0.42, 0, -u * 0.45);
      ctx.quadraticCurveTo(u * 1.0, -u * 0.42, u * 1.2, -u * 0.72);
      ctx.quadraticCurveTo(u * 0.9, -u * 0.56, 0, -u * 0.6);
      ctx.quadraticCurveTo(-u * 0.9, -u * 0.56, -u * 1.2, -u * 0.72);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    },
  },
  {
    id: 'pirate', name: 'Chapeau de pirate', price: 210,
    desc: 'Un tricorne noir à liseré doré, avec une tête de mort. À l\'abordage des clones !',
    rear(u, white) { // de dos : le tricorne et son liseré, sans la tête de mort (elle est devant)
      hatStroke(u);
      ctx.fillStyle = white || '#212121';
      ctx.beginPath();
      ctx.moveTo(-u * 1.05, -u * 0.5);
      ctx.quadraticCurveTo(-u * 0.7, -u * 1.3, 0, -u * 1.22);
      ctx.quadraticCurveTo(u * 0.7, -u * 1.3, u * 1.05, -u * 0.5);
      ctx.quadraticCurveTo(0, -u * 0.72, -u * 1.05, -u * 0.5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = white || '#ffca28';
      ctx.lineWidth = Math.max(1.2, u * 0.07);
      ctx.beginPath(); ctx.moveTo(-u * 0.98, -u * 0.55); ctx.quadraticCurveTo(0, -u * 0.8, u * 0.98, -u * 0.55); ctx.stroke();
    },
    draw(u, white) {
      hatStroke(u);
      ctx.fillStyle = white || '#212121';
      ctx.beginPath();
      ctx.moveTo(-u * 1.05, -u * 0.5);
      ctx.quadraticCurveTo(-u * 0.7, -u * 1.45, 0, -u * 1.3);
      ctx.quadraticCurveTo(u * 0.7, -u * 1.45, u * 1.05, -u * 0.5);
      ctx.quadraticCurveTo(0, -u * 0.78, -u * 1.05, -u * 0.5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Liseré doré
      ctx.strokeStyle = white || '#ffca28';
      ctx.lineWidth = Math.max(1.2, u * 0.07);
      ctx.beginPath();
      ctx.moveTo(-u * 0.98, -u * 0.55);
      ctx.quadraticCurveTo(0, -u * 0.86, u * 0.98, -u * 0.55);
      ctx.stroke();
      // Tête de mort
      if (!white) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, u * 0.05);
        ctx.beginPath();
        ctx.moveTo(-u * 0.2, -u * 0.82); ctx.lineTo(u * 0.2, -u * 1.08);
        ctx.moveTo(u * 0.2, -u * 0.82); ctx.lineTo(-u * 0.2, -u * 1.08);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, -u * 0.98, u * 0.13, 0, TAU); ctx.fill();
        ctx.fillStyle = '#212121';
        ctx.beginPath(); ctx.arc(-u * 0.05, -u * 0.99, u * 0.035, 0, TAU); ctx.arc(u * 0.05, -u * 0.99, u * 0.035, 0, TAU); ctx.fill();
      }
    },
  },
  {
    id: 'viking', name: 'Casque viking', price: 240, iconScale: 0.85,
    desc: 'Un casque en acier avec deux grandes cornes. Jéjé (le vrai) le prête pour les grandes occasions.',
    draw(u, white) {
      hatStroke(u);
      // Cornes
      ctx.fillStyle = white || '#fff3e0';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * u * 0.68, -u * 0.6);
        ctx.quadraticCurveTo(s * u * 1.35, -u * 0.75, s * u * 1.15, -u * 1.4);
        ctx.quadraticCurveTo(s * u * 1.0, -u * 0.98, s * u * 0.55, -u * 0.88);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      // Dôme
      ctx.fillStyle = white || '#9e9e9e';
      ctx.beginPath(); ctx.ellipse(0, -u * 0.58, u * 0.8, u * 0.6, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Bandeau et rivets
      ctx.fillStyle = white || '#757575';
      roundRectPath(-u * 0.84, -u * 0.7, u * 1.68, u * 0.2, u * 0.06); ctx.fill(); ctx.stroke();
      ctx.fillRect(-u * 0.08, -u * 1.15, u * 0.16, u * 0.5);
      if (!white) {
        ctx.fillStyle = '#e0e0e0';
        for (const k of [-0.6, -0.3, 0.3, 0.6]) { ctx.beginPath(); ctx.arc(k * u, -u * 0.6, u * 0.04, 0, TAU); ctx.fill(); }
      }
    },
  },
  {
    id: 'crown', name: 'Couronne', price: 300,
    desc: 'La couronne du roi (ou de la reine) de l\'arène. Réservée aux plus grands chasseurs de clones.',
    rear(u, white) { // de dos : la couronne et ses perles, une seule pierre bleue (la grosse rouge est devant)
      hatStroke(u);
      ctx.fillStyle = white || '#ffca28';
      const b = -u * 0.55, w = u * 0.72;
      ctx.beginPath();
      ctx.moveTo(-w, b); ctx.lineTo(-w, b - u * 0.55); ctx.lineTo(-w * 0.5, b - u * 0.25); ctx.lineTo(0, b - u * 0.72);
      ctx.lineTo(w * 0.5, b - u * 0.25); ctx.lineTo(w, b - u * 0.55); ctx.lineTo(w, b);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!white) {
        ofDot(0, b - u * 0.15, u * 0.08, '#1e88e5');
        for (const [px, py] of [[-w, b - u * 0.55], [0, b - u * 0.72], [w, b - u * 0.55]]) ofDot(px, py, u * 0.07, '#fff8e1');
        ofRect(-w, b - u * 0.1, w * 2, u * 0.06, '#e0a800'); // bord ciselé
      }
    },
    draw(u, white) {
      hatStroke(u);
      ctx.fillStyle = white || '#ffca28';
      const b = -u * 0.55, w = u * 0.72;
      ctx.beginPath();
      ctx.moveTo(-w, b);
      ctx.lineTo(-w, b - u * 0.55);
      ctx.lineTo(-w * 0.5, b - u * 0.25);
      ctx.lineTo(0, b - u * 0.72);
      ctx.lineTo(w * 0.5, b - u * 0.25);
      ctx.lineTo(w, b - u * 0.55);
      ctx.lineTo(w, b);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!white) {
        // Pierres précieuses
        ctx.fillStyle = '#e53935';
        ctx.beginPath(); ctx.arc(0, b - u * 0.15, u * 0.09, 0, TAU); ctx.fill();
        ctx.fillStyle = '#1e88e5';
        ctx.beginPath(); ctx.arc(-w * 0.55, b - u * 0.12, u * 0.07, 0, TAU); ctx.arc(w * 0.55, b - u * 0.12, u * 0.07, 0, TAU); ctx.fill();
        // Perles au bout des pointes
        ctx.fillStyle = '#fff8e1';
        for (const [px, py] of [[-w, b - u * 0.55], [0, b - u * 0.72], [w, b - u * 0.55]]) {
          ctx.beginPath(); ctx.arc(px, py, u * 0.07, 0, TAU); ctx.fill();
        }
      }
    },
  },
  {
    id: 'beret', name: 'Béret', price: 160,
    desc: 'Le béret bordeaux de l\'artiste. Parfait pour peindre l\'arène aux couleurs de la victoire.',
    rear(u, white) { hatMirror(this, u, white); }, // de dos : penché de l'autre côté
    draw(u, white) {
      hatStroke(u);
      ctx.fillStyle = white || '#8e1b3a';
      ctx.beginPath(); ctx.ellipse(-u * 0.08, -u * 0.72, u * 0.9, u * 0.32, -0.15, 0, TAU); ctx.fill(); ctx.stroke();
      // Petite queue sur le dessus
      ctx.beginPath(); ctx.moveTo(-u * 0.12, -u * 1.0); ctx.lineTo(-u * 0.05, -u * 1.16); ctx.lineTo(u * 0.04, -u * 1.0); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Bord
      ctx.fillStyle = white || '#6a1029';
      ctx.beginPath(); ctx.ellipse(0, -u * 0.55, u * 0.72, u * 0.1, 0, 0, TAU); ctx.fill(); ctx.stroke();
    },
  },
  {
    id: 'party', name: 'Chapeau de fête', price: 160,
    desc: 'Un cône rayé avec un pompon, sorti tout droit d\'un anniversaire. Chaque vague est une fête !',
    rear(u, white) { hatMirror(this, u, white); }, // de dos : penché de l'autre côté
    draw(u, white) {
      hatStroke(u);
      ctx.save();
      ctx.rotate(0.18); // légèrement de travers
      ctx.beginPath(); ctx.moveTo(-u * 0.5, -u * 0.55); ctx.lineTo(0, -u * 1.65); ctx.lineTo(u * 0.5, -u * 0.55); ctx.closePath();
      ctx.fillStyle = white || '#ab47bc'; ctx.fill();
      if (!white) {
        // Rayures
        ctx.save(); ctx.clip();
        ctx.fillStyle = '#ffe23f';
        for (const k of [0.25, 0.55, 0.85]) {
          ctx.beginPath(); ctx.moveTo(-u, -u * (0.55 + k * 1.1)); ctx.lineTo(u, -u * (0.45 + k * 1.1));
          ctx.lineTo(u, -u * (0.33 + k * 1.1)); ctx.lineTo(-u, -u * (0.43 + k * 1.1)); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
      ctx.beginPath(); ctx.moveTo(-u * 0.5, -u * 0.55); ctx.lineTo(0, -u * 1.65); ctx.lineTo(u * 0.5, -u * 0.55); ctx.closePath(); ctx.stroke();
      ctx.fillStyle = white || '#ff2e88';
      ctx.beginPath(); ctx.arc(0, -u * 1.68, u * 0.14, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
    },
  },
  {
    id: 'straw', name: 'Chapeau de paille', price: 170,
    desc: 'Un grand chapeau de paille avec un ruban rouge. Idéal pour survivre sous le soleil (et sous les balles).',
    rear(u, white) { // de dos : le même chapeau, et les deux bouts du ruban qui pendent dans le dos
      this.draw(u, white);
      hatStroke(u);
      ctx.fillStyle = white || '#e53935';
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(s * u * 0.04, -u * 0.62); ctx.lineTo(s * u * 0.26, -u * 0.08 + Math.sin(ANIM_T * 3 + s) * u * 0.03);
        ctx.lineTo(s * u * 0.12, -u * 0.04); ctx.lineTo(-s * u * 0.02, -u * 0.6); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    },
    draw(u, white) {
      hatStroke(u);
      // Bord large
      ctx.fillStyle = white || '#f2c94c';
      ctx.beginPath(); ctx.ellipse(0, -u * 0.55, u * 1.2, u * 0.24, 0, 0, TAU); ctx.fill(); ctx.stroke();
      // Calotte
      ctx.fillStyle = white || '#f6d365';
      ctx.beginPath(); ctx.ellipse(0, -u * 0.6, u * 0.62, u * 0.5, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Ruban
      ctx.fillStyle = white || '#e53935';
      ctx.fillRect(-u * 0.6, -u * 0.74, u * 1.2, u * 0.14);
      if (!white) {
        // Tressage
        ctx.strokeStyle = 'rgba(140, 90, 20, .45)'; ctx.lineWidth = Math.max(1, u * 0.03);
        for (const k of [-0.9, -0.7, 0.7, 0.9]) { ctx.beginPath(); ctx.moveTo(k * u, -u * 0.66); ctx.lineTo(k * u * 1.05, -u * 0.44); ctx.stroke(); }
      }
    },
  },
  {
    id: 'chef', name: 'Toque de chef', price: 180,
    desc: 'La toque du grand chef. Au menu ce soir : de la purée de clones.',
    rear(u, white) { // de dos : la même toque, avec son lien noué derrière
      this.draw(u, white);
      if (!white) { ofDot(0, -u * 0.72, u * 0.07, '#cfd8dc'); ofLine([[0, -u * 0.72], [-u * 0.1, -u * 0.5]], '#cfd8dc', u * 0.05); ofLine([[0, -u * 0.72], [u * 0.12, -u * 0.52]], '#cfd8dc', u * 0.05); }
    },
    draw(u, white) {
      hatStroke(u);
      ctx.fillStyle = white || '#ffffff';
      // Bouffant (trois boules)
      ctx.beginPath();
      ctx.arc(-u * 0.38, -u * 1.05, u * 0.34, 0, TAU);
      ctx.arc(u * 0.38, -u * 1.05, u * 0.34, 0, TAU);
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -u * 1.22, u * 0.4, 0, TAU); ctx.fill(); ctx.stroke();
      // Bandeau
      ctx.fillStyle = white || '#eceff1';
      roundRectPath(-u * 0.62, -u * 0.9, u * 1.24, u * 0.36, u * 0.06); ctx.fill(); ctx.stroke();
      if (!white) {
        ctx.strokeStyle = 'rgba(0,0,0,.15)';
        for (const k of [-0.3, 0, 0.3]) { ctx.beginPath(); ctx.moveTo(k * u, -u * 0.88); ctx.lineTo(k * u, -u * 0.56); ctx.stroke(); }
      }
    },
  },
  {
    // id 'hardhat' gardé (c'était le Casque de chantier) : les sauvegardes qui l'ont acheté récupèrent ce masque
    id: 'hardhat', name: 'Masque de fantôme', price: 200, iconScale: 0.8, iconY: -0.45,
    desc: 'Un drap blanc sur la tête, deux grands yeux noirs et une petite bouche ronde. Bouh ! Va avec la Tenue de fantôme.',
    rear(u, white) { // de dos : le drap seul, sans les yeux ni la bouche
      const sheet = () => {
        ctx.beginPath();
        ctx.moveTo(-u * 0.98, u * 0.95);
        ctx.quadraticCurveTo(-u * 1.0, -u * 0.2, -u * 0.8, -u * 0.62);
        ctx.quadraticCurveTo(0, -u * 1.42, u * 0.8, -u * 0.62);
        ctx.quadraticCurveTo(u * 1.0, -u * 0.2, u * 0.98, u * 0.95);
        const ph = ANIM_T * 3;
        for (let i = 0; i < 4; i++) {
          const x0 = u * 0.98 - (u * 1.96 * i) / 4, x1 = x0 - (u * 1.96) / 4;
          ctx.quadraticCurveTo((x0 + x1) / 2, u * (1.12 + 0.04 * Math.sin(ph + i * 1.7)), x1, u * 0.95);
        }
        ctx.closePath();
      };
      sheet(); ctx.fillStyle = white || '#eef2ff'; ctx.fill();
      if (!white) {
        ctx.save(); sheet(); ctx.clip();
        ctx.fillStyle = 'rgba(160, 190, 255, 0.35)'; ctx.beginPath(); ctx.ellipse(-u * 0.55, u * 0.3, u * 0.2, u * 0.45, -0.15, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'; ctx.beginPath(); ctx.ellipse(u * 0.45, -u * 0.6, u * 0.16, u * 0.08, 0.5, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(140, 160, 210, 0.5)'; ctx.lineWidth = u * 0.05; // plis du drap
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * u * 0.2, -u * 0.5); ctx.quadraticCurveTo(s * u * 0.35, u * 0.2, s * u * 0.3, u * 0.9); ctx.stroke(); }
        ctx.restore();
      }
      hatStroke(u); sheet(); ctx.stroke();
    },
    draw(u, white) {
      // Drap : couvre toute la tête et retombe en vagues sur les épaules
      const sheet = () => {
        ctx.beginPath();
        ctx.moveTo(-u * 0.98, u * 0.95);
        ctx.quadraticCurveTo(-u * 1.0, -u * 0.2, -u * 0.8, -u * 0.62);
        ctx.quadraticCurveTo(0, -u * 1.42, u * 0.8, -u * 0.62);
        ctx.quadraticCurveTo(u * 1.0, -u * 0.2, u * 0.98, u * 0.95);
        const ph = ANIM_T * 3;
        for (let i = 0; i < 4; i++) { // bord ondulé
          const x0 = u * 0.98 - (u * 1.96 * i) / 4, x1 = x0 - (u * 1.96) / 4;
          ctx.quadraticCurveTo((x0 + x1) / 2, u * (1.12 + 0.04 * Math.sin(ph + i * 1.7)), x1, u * 0.95);
        }
        ctx.closePath();
      };
      sheet(); ctx.fillStyle = white || '#eef2ff'; ctx.fill();
      if (!white) {
        ctx.save(); sheet(); ctx.clip();
        ctx.fillStyle = 'rgba(160, 190, 255, 0.35)'; ctx.beginPath(); ctx.ellipse(u * 0.55, u * 0.3, u * 0.2, u * 0.45, 0.15, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'; ctx.beginPath(); ctx.ellipse(-u * 0.45, -u * 0.6, u * 0.16, u * 0.08, -0.5, 0, TAU); ctx.fill();
        ctx.restore();
      }
      hatStroke(u); sheet(); ctx.stroke();
      // Grands yeux noirs et bouche ronde
      if (!white) {
        ctx.fillStyle = '#1a1a1a';
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * u * 0.3, -u * 0.08, u * 0.14, u * 0.21, 0, 0, TAU); ctx.fill(); }
        ctx.beginPath(); ctx.ellipse(0, u * 0.38, u * 0.1, u * 0.13, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff';
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * u * 0.3 - u * 0.04, -u * 0.16, u * 0.045, 0, TAU); ctx.fill(); }
      }
    },
  },
  {
    id: 'wizard', name: 'Chapeau de sorcier', price: 260,
    desc: 'Un chapeau pointu étoilé. Valentin n\'est pas le seul à connaître la magie !',
    rear(u, white) { hatMirror(this, u, white); }, // de dos : la pointe tombe de l'autre côté
    draw(u, white) {
      hatStroke(u);
      // Cône à pointe tombante
      ctx.fillStyle = white || '#123a4a'; // bleu nuit de la Robe d'académie de magie
      ctx.beginPath();
      ctx.moveTo(-u * 0.6, -u * 0.6);
      ctx.quadraticCurveTo(-u * 0.25, -u * 1.3, u * 0.1, -u * 1.85);
      ctx.quadraticCurveTo(u * 0.45, -u * 1.75, u * 0.62, -u * 1.55);
      ctx.quadraticCurveTo(u * 0.3, -u * 1.45, u * 0.6, -u * 0.6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Bord
      ctx.fillStyle = white || '#0b2330';
      ctx.beginPath(); ctx.ellipse(0, -u * 0.58, u * 1.1, u * 0.2, 0, 0, TAU); ctx.fill(); ctx.stroke();
      if (!white) { // ruban violet, comme le liseré de la robe
        ctx.fillStyle = '#b48cff';
        ctx.beginPath(); ctx.moveTo(-u * 0.57, -u * 0.66); ctx.lineTo(u * 0.57, -u * 0.66); ctx.lineTo(u * 0.53, -u * 0.8); ctx.lineTo(-u * 0.5, -u * 0.8); ctx.closePath(); ctx.fill();
      }
      if (!white) {
        // Étoiles
        ctx.fillStyle = '#ffe9a3'; // étoiles de la robe
        const star = (sx, sy, sr) => {
          ctx.beginPath();
          for (let k = 0; k < 10; k++) {
            const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? sr * 0.45 : sr;
            ctx.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
          }
          ctx.closePath(); ctx.fill();
        };
        star(-u * 0.12, -u * 0.98, u * 0.13);
        star(u * 0.22, -u * 1.3, u * 0.09);
        star(u * 0.3, -u * 0.8, u * 0.07);
      }
    },
  },
  {
    id: 'bucket', name: 'Bob', price: 150,
    desc: 'Le bob beige des vacances au camping. Discret, confortable, increvable.',
    draw(u, white) {
      hatStroke(u);
      ctx.fillStyle = white || '#c8b273';
      ctx.beginPath();
      ctx.moveTo(-u * 0.62, -u * 0.6); ctx.lineTo(-u * 0.5, -u * 1.1);
      ctx.quadraticCurveTo(0, -u * 1.25, u * 0.5, -u * 1.1); ctx.lineTo(u * 0.62, -u * 0.6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Bord tombant
      ctx.fillStyle = white || '#a8925a';
      ctx.beginPath();
      ctx.moveTo(-u * 0.98, -u * 0.4); ctx.quadraticCurveTo(0, -u * 0.26, u * 0.98, -u * 0.4);
      ctx.lineTo(u * 0.62, -u * 0.64); ctx.quadraticCurveTo(0, -u * 0.56, -u * 0.62, -u * 0.64);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!white) {
        ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = Math.max(1, u * 0.03);
        ctx.setLineDash([u * 0.06, u * 0.05]);
        ctx.beginPath(); ctx.moveTo(-u * 0.56, -u * 0.72); ctx.quadraticCurveTo(0, -u * 0.66, u * 0.56, -u * 0.72); ctx.stroke();
        ctx.setLineDash([]);
      }
    },
  },
  {
    id: 'ninja', name: 'Bandeau de ninja', price: 150,
    desc: 'Un bandeau rouge noué derrière la tête. Rapide, silencieux… enfin, sauf quand il tire.',
    rear(u, white) { // de dos : le bandeau et son nœud au milieu, les deux pans qui pendent (la plaque est devant)
      hatStroke(u);
      ctx.fillStyle = white || '#d32f2f';
      roundRectPath(-u * 0.82, -u * 0.62, u * 1.64, u * 0.22, u * 0.08); ctx.fill(); ctx.stroke();
      ctx.fillStyle = white || '#b71c1c';
      for (const s of [-1, 1]) {
        const fl = Math.sin(ANIM_T * 4 + s) * u * 0.05;
        ctx.beginPath(); ctx.moveTo(s * u * 0.04, -u * 0.5);
        ctx.quadraticCurveTo(s * u * 0.3, -u * 0.1, s * u * 0.36 + fl, u * 0.34);
        ctx.lineTo(s * u * 0.16 + fl, u * 0.3);
        ctx.quadraticCurveTo(s * u * 0.12, -u * 0.1, -s * u * 0.04, -u * 0.46);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.beginPath(); ctx.ellipse(0, -u * 0.51, u * 0.14, u * 0.12, 0, 0, TAU); ctx.fill(); ctx.stroke(); // nœud
    },
    draw(u, white) {
      hatStroke(u);
      // Pans du nœud qui flottent
      ctx.fillStyle = white || '#b71c1c';
      ctx.beginPath();
      ctx.moveTo(u * 0.75, -u * 0.55); ctx.quadraticCurveTo(u * 1.05, -u * 0.85, u * 1.35, -u * 0.72);
      ctx.quadraticCurveTo(u * 1.1, -u * 0.62, u * 0.8, -u * 0.45); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(u * 0.78, -u * 0.48); ctx.quadraticCurveTo(u * 1.1, -u * 0.4, u * 1.28, -u * 0.22);
      ctx.quadraticCurveTo(u * 1.02, -u * 0.3, u * 0.76, -u * 0.38); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Bandeau
      ctx.fillStyle = white || '#d32f2f';
      roundRectPath(-u * 0.82, -u * 0.62, u * 1.64, u * 0.22, u * 0.08); ctx.fill(); ctx.stroke();
      // Plaque de métal
      ctx.fillStyle = white || '#b0bec5';
      roundRectPath(-u * 0.24, -u * 0.66, u * 0.48, u * 0.3, u * 0.05); ctx.fill(); ctx.stroke();
      if (!white) {
        ctx.strokeStyle = '#546e7a'; ctx.lineWidth = Math.max(1, u * 0.04);
        ctx.beginPath(); ctx.arc(0, -u * 0.51, u * 0.08, 0, TAU); ctx.stroke();
      }
    },
  },
  {
    id: 'flowers', name: 'Couronne de fleurs', price: 180,
    desc: 'Une couronne de fleurs fraîches cueillies dans le jardin de Thérèse. Le printemps en pleine bataille.',
    draw(u, white) {
      hatStroke(u);
      const colors = ['#f48fb1', '#fff176', '#ffffff', '#ce93d8', '#ffab91'];
      const n = 7;
      for (let k = 0; k < n; k++) {
        const a = Math.PI * (1.12 + (k / (n - 1)) * 0.76);
        const fx = Math.cos(a) * u * 0.86, fy = -u * 0.12 + Math.sin(a) * u * 0.86;
        // Feuille
        ctx.fillStyle = white || '#66bb6a';
        ctx.beginPath(); ctx.ellipse(fx + u * 0.1, fy + u * 0.04, u * 0.1, u * 0.05, a, 0, TAU); ctx.fill();
        // Pétales
        ctx.fillStyle = white || colors[k % colors.length];
        for (let q = 0; q < 5; q++) {
          const pa = (q / 5) * TAU;
          ctx.beginPath(); ctx.arc(fx + Math.cos(pa) * u * 0.09, fy + Math.sin(pa) * u * 0.09, u * 0.08, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = white || '#ffb300';
        ctx.beginPath(); ctx.arc(fx, fy, u * 0.06, 0, TAU); ctx.fill();
      }
    },
  },
  {
    id: 'cat', name: 'Oreilles de chat', price: 170, iconScale: 0.88,
    desc: 'Un serre-tête avec deux oreilles de chat. Miaou… et feu à volonté.',
    rear(u, white) { // de dos : le serre-tête et le dos des oreilles (tout gris, sans le rose de l'intérieur)
      hatStroke(u);
      ctx.strokeStyle = HAT_LINE; ctx.lineWidth = Math.max(2, u * 0.16);
      ctx.beginPath(); ctx.arc(0, -u * 0.18, u * 0.8, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      ctx.strokeStyle = white || '#424242'; ctx.lineWidth = Math.max(1.5, u * 0.1);
      ctx.beginPath(); ctx.arc(0, -u * 0.18, u * 0.8, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      hatStroke(u);
      for (const sx of [-1, 1]) {
        ctx.fillStyle = white || '#424242';
        ctx.beginPath(); ctx.moveTo(sx * u * 0.74, -u * 0.6); ctx.lineTo(sx * u * 0.72, -u * 1.7); ctx.lineTo(sx * u * 0.08, -u * 0.98); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (!white) ofPoly([[sx * u * 0.66, -u * 0.8], [sx * u * 0.66, -u * 1.36], [sx * u * 0.4, -u * 1.0]], '#555555'); // reflet du feutre
      }
    },
    draw(u, white) {
      hatStroke(u);
      // Serre-tête
      ctx.strokeStyle = HAT_LINE; ctx.lineWidth = Math.max(2, u * 0.16);
      ctx.beginPath(); ctx.arc(0, -u * 0.18, u * 0.8, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      ctx.strokeStyle = white || '#424242'; ctx.lineWidth = Math.max(1.5, u * 0.1);
      ctx.beginPath(); ctx.arc(0, -u * 0.18, u * 0.8, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      hatStroke(u);
      for (const sx of [-1, 1]) {
        ctx.fillStyle = white || '#424242';
        ctx.beginPath();
        ctx.moveTo(sx * u * 0.74, -u * 0.6); ctx.lineTo(sx * u * 0.72, -u * 1.7); ctx.lineTo(sx * u * 0.08, -u * 0.98); // grandes oreilles
        ctx.closePath(); ctx.fill(); ctx.stroke();
        if (!white) {
          ctx.fillStyle = '#f48fb1';
          ctx.beginPath();
          ctx.moveTo(sx * u * 0.62, -u * 0.78); ctx.lineTo(sx * u * 0.62, -u * 1.42); ctx.lineTo(sx * u * 0.26, -u * 1.0);
          ctx.closePath(); ctx.fill();
        }
      }
    },
  },
  {
    id: 'propeller', name: 'Casquette à hélice', price: 190,
    desc: 'Une casquette multicolore avec une hélice qui tourne pour de vrai. Ne fait pas voler, malheureusement.',
    rear(u, white) { // de dos : la calotte et l'hélice ; la visière est devant, on voit la patte de réglage
      hatStroke(u);
      const dome = () => { ctx.beginPath(); ctx.ellipse(0, -u * 0.55, u * 0.78, u * 0.55, 0, Math.PI, TAU); ctx.closePath(); };
      dome(); ctx.fillStyle = white || '#1e88e5'; ctx.fill();
      if (!white) {
        ctx.save(); dome(); ctx.clip();
        ctx.fillStyle = '#fdd835'; ctx.fillRect(-u * 0.8, -u * 1.2, u * 0.52, u * 0.7);
        ctx.fillStyle = '#e53935'; ctx.fillRect(u * 0.28, -u * 1.2, u * 0.52, u * 0.7);
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(0, -u * 0.55, u * 0.22, u * 0.14, 0, Math.PI, TAU); ctx.fill(); // ouverture de réglage
        ofRect(-u * 0.3, -u * 0.62, u * 0.6, u * 0.07, '#1565c0');
        ctx.restore();
      }
      dome(); ctx.stroke();
      ctx.fillStyle = white || '#424242';
      ctx.fillRect(-u * 0.04, -u * 1.32, u * 0.08, u * 0.24);
      const spin = Math.abs(Math.cos(ANIM_T * 14));
      ctx.fillStyle = white || '#e53935';
      ctx.beginPath(); ctx.ellipse(0, -u * 1.34, u * (0.08 + 0.5 * spin), u * 0.07, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = white || '#fdd835';
      ctx.beginPath(); ctx.arc(0, -u * 1.34, u * 0.06, 0, TAU); ctx.fill(); ctx.stroke();
    },
    draw(u, white) {
      hatStroke(u);
      // Calotte en quartiers
      const dome = () => { ctx.beginPath(); ctx.ellipse(0, -u * 0.55, u * 0.78, u * 0.55, 0, Math.PI, TAU); ctx.closePath(); };
      dome(); ctx.fillStyle = white || '#1e88e5'; ctx.fill();
      if (!white) {
        ctx.save(); dome(); ctx.clip();
        ctx.fillStyle = '#e53935'; ctx.fillRect(-u * 0.8, -u * 1.2, u * 0.52, u * 0.7);
        ctx.fillStyle = '#fdd835'; ctx.fillRect(u * 0.28, -u * 1.2, u * 0.52, u * 0.7);
        ctx.restore();
      }
      dome(); ctx.stroke();
      // Visière
      ctx.fillStyle = white || '#1565c0';
      ctx.beginPath(); ctx.ellipse(0, -u * 0.52, u * 0.86, u * 0.12, 0, 0, TAU); ctx.fill(); ctx.stroke();
      // Tige et hélice qui tourne
      ctx.fillStyle = white || '#424242';
      ctx.fillRect(-u * 0.04, -u * 1.32, u * 0.08, u * 0.24);
      const spin = Math.abs(Math.cos(ANIM_T * 14));
      ctx.fillStyle = white || '#e53935';
      ctx.beginPath(); ctx.ellipse(0, -u * 1.34, u * (0.08 + 0.5 * spin), u * 0.07, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = white || '#fdd835';
      ctx.beginPath(); ctx.arc(0, -u * 1.34, u * 0.06, 0, TAU); ctx.fill(); ctx.stroke();
    },
  },
  {
    id: 'santa', name: 'Bonnet de Noël', price: 200,
    desc: 'Le bonnet rouge et blanc des fêtes. Les clones reçoivent du plomb en cadeau.',
    rear(u, white) { hatMirror(this, u, white); }, // de dos : le pompon tombe de l'autre côté
    draw(u, white) {
      hatStroke(u);
      ctx.fillStyle = white || '#d32f2f';
      ctx.beginPath();
      ctx.moveTo(-u * 0.72, -u * 0.62);
      ctx.quadraticCurveTo(-u * 0.3, -u * 1.55, u * 0.45, -u * 1.3);
      ctx.quadraticCurveTo(u * 0.8, -u * 1.15, u * 0.95, -u * 0.85);
      ctx.quadraticCurveTo(u * 0.6, -u * 1.0, u * 0.72, -u * 0.62);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = white || '#ffffff';
      roundRectPath(-u * 0.86, -u * 0.74, u * 1.72, u * 0.28, u * 0.14); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(u * 0.97, -u * 0.82, u * 0.17, 0, TAU); ctx.fill(); ctx.stroke();
    },
  },
  {
    // id 'firefighter' gardé (c'était le Casque de pompier) : les sauvegardes qui l'ont acheté récupèrent ce masque
    id: 'firefighter', name: 'Masque du petit cyclope jaune', price: 200, iconScale: 0.8, iconY: -0.45,
    desc: 'Une grosse tête jaune toute ronde et un seul œil derrière une énorme lunette. Banane ?',
    rear(u, white) { // de dos : la grosse tête jaune et la sangle de la lunette, avec sa boucle (l'œil est devant)
      ctx.save();
      ctx.translate(0, -u * 0.22); ctx.scale(0.92, 0.92); ctx.translate(0, u * 0.22);
      const head = () => { ctx.beginPath(); ctx.arc(0, -u * 0.02, u * 1.05, 0, TAU); };
      head(); ctx.fillStyle = white || '#ffd83a'; ctx.fill();
      if (!white) {
        ctx.save(); head(); ctx.clip();
        ctx.fillStyle = '#f0b800'; ctx.beginPath(); ctx.ellipse(-u * 0.35, u * 0.75, u * 1.0, u * 0.45, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.ellipse(u * 0.5, -u * 0.8, u * 0.2, u * 0.09, 0.6, 0, TAU); ctx.fill();
        ofRect(-u * 1.1, -u * 0.32, u * 2.2, u * 0.2, '#2b2b2b'); // sangle
        ofRect(-u * 0.16, -u * 0.36, u * 0.32, u * 0.28, '#b9c2cc'); // boucle
        ofRect(-u * 0.08, -u * 0.3, u * 0.16, u * 0.16, '#2b2b2b');
        ctx.restore();
      }
      hatStroke(u); head(); ctx.stroke();
      ctx.restore();
    },
    draw(u, white) {
      const Y = '#ffd83a';
      ctx.save(); // un peu moins gros (92 %), réduit autour de l'œil
      ctx.translate(0, -u * 0.22); ctx.scale(0.92, 0.92); ctx.translate(0, u * 0.22);
      // Tête ronde qui recouvre tout le visage
      const head = () => { ctx.beginPath(); ctx.arc(0, -u * 0.02, u * 1.05, 0, TAU); }; // cercle parfait (cache toute la tête une fois réduit)
      head(); ctx.fillStyle = white || Y; ctx.fill();
      if (!white) {
        ctx.save(); head(); ctx.clip();
        ctx.fillStyle = '#f0b800'; ctx.beginPath(); ctx.ellipse(u * 0.35, u * 0.75, u * 1.0, u * 0.45, 0, 0, TAU); ctx.fill(); // ombre du menton
        ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.ellipse(-u * 0.5, -u * 0.8, u * 0.2, u * 0.09, -0.6, 0, TAU); ctx.fill(); // reflet
        // Sangle de la lunette, d'un bord à l'autre
        ofRect(-u * 1.1, -u * 0.32, u * 2.2, u * 0.2, '#2b2b2b'); // sangle
        ctx.restore();
      }
      hatStroke(u); head(); ctx.stroke();
      // Grosse lunette : monture argentée, verre, un seul œil qui regarde un peu partout
      const ey = -u * 0.22, R = u * 0.42;
      ctx.fillStyle = white || '#b9c2cc'; ctx.beginPath(); ctx.arc(0, ey, R, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = white || '#ffffff'; ctx.beginPath(); ctx.arc(0, ey, R * 0.72, 0, TAU); ctx.fill(); ctx.stroke();
      if (!white) {
        const lx = Math.sin(ANIM_T * 1.3) * R * 0.18, blink = Math.sin(ANIM_T * 1.9) > 0.97;
        if (blink) ofRect(-R * 0.5, ey - u * 0.02, R, u * 0.05, '#5a3a14');
        else {
          ofDot(lx, ey, R * 0.34, '#7a4f1e');
          ofDot(lx, ey, R * 0.18, '#1a1a1a');
          ofDot(lx - R * 0.1, ey - R * 0.12, R * 0.08, '#ffffff');
        }
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; ofDot(Math.cos(a) * R * 0.86, ey + Math.sin(a) * R * 0.86, u * 0.025, '#7d8794'); } // rivets
        // Petit sourire
        ctx.strokeStyle = '#5a3a14'; ctx.lineWidth = u * 0.06; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, u * 0.42, u * 0.2, 0.25, Math.PI - 0.25); ctx.stroke();
      }
      ctx.restore();
    },
  },
  {
    id: 'sombrero', name: 'Sombrero', price: 220, iconScale: 0.72,
    desc: 'Un immense sombrero brodé. Il fait de l\'ombre à toute l\'arène.',
    draw(u, white) {
      hatStroke(u);
      ctx.fillStyle = white || '#e6b84f';
      ctx.beginPath(); ctx.ellipse(0, -u * 0.55, u * 1.5, u * 0.28, 0, 0, TAU); ctx.fill(); ctx.stroke();
      if (!white) {
        ctx.strokeStyle = '#c62828'; ctx.lineWidth = Math.max(1, u * 0.05);
        ctx.beginPath(); ctx.ellipse(0, -u * 0.55, u * 1.36, u * 0.22, 0, 0, TAU); ctx.stroke();
        hatStroke(u);
      }
      ctx.fillStyle = white || '#f0c75e';
      ctx.beginPath();
      ctx.moveTo(-u * 0.5, -u * 0.62); ctx.lineTo(-u * 0.38, -u * 1.25);
      ctx.quadraticCurveTo(0, -u * 1.42, u * 0.38, -u * 1.25); ctx.lineTo(u * 0.5, -u * 0.62);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = white || '#2e7d32';
      ctx.fillRect(-u * 0.47, -u * 0.84, u * 0.94, u * 0.14);
      if (!white) {
        ctx.fillStyle = '#c62828';
        for (const k of [-0.3, 0, 0.3]) {
          ctx.beginPath(); ctx.moveTo(k * u - u * 0.07, -u * 0.7); ctx.lineTo(k * u, -u * 0.84); ctx.lineTo(k * u + u * 0.07, -u * 0.7); ctx.closePath(); ctx.fill();
        }
      }
    },
  },
  {
    id: 'tophat', name: 'Haut-de-forme', price: 220,
    desc: 'Un haut-de-forme noir à ruban rouge. Très chic pour un gala… ou pour une bataille.',
    draw(u, white) {
      hatStroke(u);
      ctx.fillStyle = white || '#111111';
      ctx.beginPath(); ctx.ellipse(0, -u * 0.58, u * 0.98, u * 0.16, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = white || '#212121';
      ctx.fillRect(-u * 0.55, -u * 1.62, u * 1.1, u * 1.02);
      ctx.strokeRect(-u * 0.55, -u * 1.62, u * 1.1, u * 1.02);
      ctx.fillStyle = white || '#c62828';
      ctx.fillRect(-u * 0.55, -u * 0.86, u * 1.1, u * 0.18);
      ctx.fillStyle = white || '#333333';
      ctx.beginPath(); ctx.ellipse(0, -u * 1.62, u * 0.55, u * 0.1, 0, 0, TAU); ctx.fill(); ctx.stroke();
      if (!white) {
        ctx.fillStyle = 'rgba(255,255,255,.12)';
        ctx.fillRect(-u * 0.42, -u * 1.5, u * 0.12, u * 0.6);
      }
    },
  },
  {
    id: 'halo', name: 'Auréole', price: 250,
    desc: 'Une auréole dorée qui flotte au-dessus de la tête. Un vrai petit ange… armé jusqu\'aux dents.',
    draw(u, white) {
      const y = -u * 1.28 + Math.sin(ANIM_T * 3) * u * 0.05; // flotte doucement
      if (!white) {
        ctx.strokeStyle = 'rgba(255, 230, 120, .35)'; ctx.lineWidth = u * 0.3;
        ctx.beginPath(); ctx.ellipse(0, y, u * 0.55, u * 0.15, 0, 0, TAU); ctx.stroke();
      }
      ctx.strokeStyle = HAT_LINE; ctx.lineWidth = u * 0.17;
      ctx.beginPath(); ctx.ellipse(0, y, u * 0.55, u * 0.15, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = white || '#ffd54f'; ctx.lineWidth = u * 0.1;
      ctx.beginPath(); ctx.ellipse(0, y, u * 0.55, u * 0.15, 0, 0, TAU); ctx.stroke();
    },
  },
  /* ---------- Chapeaux futuristes ---------- */
  {
    // id 'cyberhelm' gardé (c'était le Casque cyber) : les sauvegardes qui l'ont acheté récupèrent ces oreilles
    id: 'cyberhelm', name: 'Oreilles d\'elfe', price: 230, iconScale: 0.8, iconY: -0.55,
    desc: 'Deux longues oreilles pointues de la forêt enchantée. On entend les clones arriver de très loin.',
    rear(u, white) { // de dos : les mêmes oreilles, vues par-derrière (sans le creux)
      for (const s of [-1, 1]) {
        const wig = Math.sin(ANIM_T * 3 + (s > 0 ? 1.5 : 0)) * 0.04;
        ctx.save();
        ctx.translate(s * u * 0.72, u * 0.04);
        ctx.rotate(s * (-0.12 + wig));
        ctx.scale(s * 0.72, 0.72);
        ctx.beginPath();
        ctx.moveTo(-u * 0.05, -u * 0.2);
        ctx.quadraticCurveTo(u * 0.3, -u * 0.32, u * 0.78, -u * 0.5);
        ctx.quadraticCurveTo(u * 0.48, -u * 0.02, u * 0.18, u * 0.26);
        ctx.quadraticCurveTo(u * 0.02, u * 0.3, -u * 0.05, u * 0.16);
        ctx.closePath();
        ctx.fillStyle = white || '#eab894'; ctx.fill();
        hatStroke(u); ctx.stroke();
        ctx.restore();
      }
    },
    draw(u, white) {
      // Oreilles pointues qui sortent des côtés de la tête, à hauteur des yeux ; elles frémissent un peu
      for (const s of [-1, 1]) {
        const wig = Math.sin(ANIM_T * 3 + (s > 0 ? 1.5 : 0)) * 0.04;
        ctx.save();
        ctx.translate(s * u * 0.72, u * 0.04); // un peu plus resserrées et plus basses (0.78 / -0.05 avant)
        ctx.rotate(s * (-0.12 + wig));
        ctx.scale(s * 0.72, 0.72); // taille des oreilles
        const ear = () => {
          ctx.beginPath();
          ctx.moveTo(-u * 0.05, -u * 0.2);
          ctx.quadraticCurveTo(u * 0.3, -u * 0.32, u * 0.78, -u * 0.5);   // bord du haut jusqu'à la pointe
          ctx.quadraticCurveTo(u * 0.48, -u * 0.02, u * 0.18, u * 0.26);  // bord du bas
          ctx.quadraticCurveTo(u * 0.02, u * 0.3, -u * 0.05, u * 0.16);   // lobe
          ctx.closePath();
        };
        ear(); ctx.fillStyle = white || '#f3c9a6'; ctx.fill();
        hatStroke(u); ear(); ctx.stroke();
        if (!white) { // creux de l'oreille
          ctx.fillStyle = '#e8a58a';
          ctx.beginPath(); ctx.moveTo(u * 0.06, -u * 0.12); ctx.quadraticCurveTo(u * 0.34, -u * 0.22, u * 0.58, -u * 0.38);
          ctx.quadraticCurveTo(u * 0.34, -u * 0.04, u * 0.12, u * 0.14); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
    },
  },
  {
    // id 'visor' gardé (c'était la Visière néon) : les sauvegardes qui l'ont achetée récupèrent ce casque
    id: 'visor', name: 'Casque de petit robot', price: 270, iconScale: 0.78, iconY: -0.45,
    desc: 'Un dôme de robot qui recouvre toute la tête, avec un gros œil-caméra. Va parfaitement avec la Tenue de petit robot.',
    rear(u, white) { // de dos : le dôme et ses panneaux, une grille d'aération et une petite antenne (l'œil-caméra est devant)
      const W = '#eef1f6', B = '#2f6fd6', G = '#c7cfdc';
      hatStroke(u);
      const body = () => {
        ctx.beginPath();
        ctx.moveTo(-u * 0.95, u * 0.98); ctx.lineTo(-u * 0.95, -u * 0.12);
        ctx.arc(0, -u * 0.12, u * 0.95, Math.PI, 0);
        ctx.lineTo(u * 0.95, u * 0.98); ctx.closePath();
      };
      // Antenne derrière le dôme
      ctx.beginPath(); ctx.moveTo(u * 0.4, -u * 0.9); ctx.lineTo(u * 0.55, -u * 1.35); ctx.stroke();
      ofDot(u * 0.55, -u * 1.38, u * 0.08, white || '#ff4f5e'); ctx.beginPath(); ctx.arc(u * 0.55, -u * 1.38, u * 0.08, 0, TAU); ctx.stroke();
      body(); ctx.fillStyle = white || W; ctx.fill();
      if (!white) {
        ctx.save(); body(); ctx.clip();
        ofRect(-u, -u * 0.18, u * 2, u * 0.12, '#8792a6');
        for (const s of [-1, 1]) { ctx.fillStyle = B; ctx.beginPath(); ctx.moveTo(s * u * 0.25, -u * 0.22); ctx.lineTo(s * u * 0.4, -u * 0.8); ctx.lineTo(s * u * 0.78, -u * 0.55); ctx.lineTo(s * u * 0.88, -u * 0.22); ctx.closePath(); ctx.fill(); }
        ofRect(-u, u * 0.1, u * 2, u * 0.1, B);
        ctx.fillStyle = G; ctx.beginPath(); ctx.roundRect(-u * 0.42, u * 0.3, u * 0.84, u * 0.56, u * 0.06); ctx.fill(); // trappe de maintenance
        for (let i = 0; i < 4; i++) ofRect(-u * 0.32, u * (0.36 + i * 0.12), u * 0.64, u * 0.05, '#8792a6');
        for (const [dx, dy] of [[-0.36, 0.34], [0.36, 0.34], [-0.36, 0.82], [0.36, 0.82]]) ofDot(dx * u, dy * u, u * 0.03, '#5b6577'); // vis
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(u * 0.5, -u * 0.62, u * 0.14, u * 0.06, 0.6, 0, TAU); ctx.fill();
        ctx.restore();
      }
      hatStroke(u); body(); ctx.stroke();
    },
    draw(u, white) {
      const W = '#eef1f6', B = '#2f6fd6', G = '#c7cfdc';
      hatStroke(u);
      // Corps du casque : dôme + cylindre qui descend jusqu'au corps
      const body = () => {
        ctx.beginPath();
        ctx.moveTo(-u * 0.95, u * 0.98);
        ctx.lineTo(-u * 0.95, -u * 0.12);
        ctx.arc(0, -u * 0.12, u * 0.95, Math.PI, 0);
        ctx.lineTo(u * 0.95, u * 0.98);
        ctx.closePath();
      };
      body(); ctx.fillStyle = white || W; ctx.fill();
      if (!white) {
        ctx.save(); body(); ctx.clip();
        ofRect(-u, -u * 0.18, u * 2, u * 0.12, '#8792a6');                       // jointure dôme / corps
        for (const s of [-1, 1]) {                                               // panneaux bleus du dôme
          ctx.fillStyle = B; ctx.beginPath(); ctx.moveTo(s * u * 0.25, -u * 0.22); ctx.lineTo(s * u * 0.4, -u * 0.8); ctx.lineTo(s * u * 0.78, -u * 0.55); ctx.lineTo(s * u * 0.88, -u * 0.22); ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = B; ctx.beginPath(); ctx.moveTo(-u * 0.14, -u * 0.22); ctx.lineTo(-u * 0.1, -u * 0.98); ctx.lineTo(u * 0.1, -u * 0.98); ctx.lineTo(u * 0.14, -u * 0.22); ctx.closePath(); ctx.fill();
        ofRect(-u, u * 0.1, u * 2, u * 0.1, B);                                   // bande bleue du bas
        for (const s of [-1, 1]) { ctx.fillStyle = G; ctx.beginPath(); ctx.roundRect(s * u * 0.6 - u * 0.2, u * 0.32, u * 0.4, u * 0.5, u * 0.05); ctx.fill(); } // trappes
        for (let i = 0; i < 3; i++) ofRect(-u * 0.2, u * (0.36 + i * 0.14), u * 0.4, u * 0.06, '#8792a6'); // grille
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(-u * 0.5, -u * 0.62, u * 0.14, u * 0.06, -0.6, 0, TAU); ctx.fill(); // reflet
        ctx.restore();
      }
      hatStroke(u); body(); ctx.stroke();
      // Gros œil-caméra + petit voyant qui clignote
      ctx.fillStyle = white || '#1c2230'; ctx.beginPath(); ctx.arc(-u * 0.12, -u * 0.48, u * 0.2, 0, TAU); ctx.fill(); ctx.stroke();
      if (!white) {
        ctx.fillStyle = '#3b6cff'; ctx.beginPath(); ctx.arc(-u * 0.12, -u * 0.48, u * 0.11, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-u * 0.17, -u * 0.53, u * 0.04, 0, TAU); ctx.fill();
        ofDot(u * 0.36, -u * 0.36, u * 0.07, Math.floor(ANIM_T * 2) % 2 ? '#ff4f5e' : '#5b6577');
      }
    },
  },
  {
    id: 'moustache', name: 'Grosse moustache', price: 200, iconScale: 1.2, iconY: -1.24, // icône : moustache (sous le nez) centrée et agrandie
    desc: 'Une énorme moustache brune aux pointes recourbées. Distinguée, élégante, et un peu chatouilleuse.',
    rear(u, white) { // de dos : la tête cache la moustache, seules les pointes recourbées dépassent sur les côtés
      ctx.save();
      ctx.beginPath(); ctx.rect(-u * 3, -u * 3, u * 2.26, u * 6); ctx.rect(u * 0.74, -u * 3, u * 2.26, u * 6); ctx.clip();
      this.draw(u, white);
      ctx.restore();
    },
    draw(u, white) {
      // Sous le nez : deux grosses touffes qui partent du milieu et se recourbent vers le haut ; elle frémit un peu
      const y = u * 0.34, wig = Math.sin(ANIM_T * 3) * 0.03;
      for (const s of [-1, 1]) {
        ctx.save(); ctx.scale(s, 1); ctx.rotate(-wig);
        ctx.beginPath();
        ctx.moveTo(0, y - u * 0.06);
        ctx.bezierCurveTo(u * 0.2, y - u * 0.2, u * 0.5, y - u * 0.12, u * 0.62, y - u * 0.02);
        ctx.bezierCurveTo(u * 0.74, y + u * 0.06, u * 0.86, y - u * 0.06, u * 0.84, y - u * 0.22); // pointe recourbée
        ctx.bezierCurveTo(u * 0.96, y - u * 0.04, u * 0.84, y + u * 0.2, u * 0.6, y + u * 0.14);
        ctx.bezierCurveTo(u * 0.4, y + u * 0.1, u * 0.2, y + u * 0.18, 0, y + u * 0.06);
        ctx.closePath();
        ctx.fillStyle = white || '#5a3a22'; ctx.fill(); hatStroke(u); ctx.stroke();
        if (!white) { ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.ellipse(u * 0.32, y - u * 0.07, u * 0.14, u * 0.03, -0.15, 0, TAU); ctx.fill(); }
        ctx.restore();
      }
    },
  },
];
HATS.sort((a, b) => a.price - b.price); // boutique et page Personnages : du moins cher au plus cher

/* Les chapeaux vendus en boutique. Tous les autres sont « secrets » :
   on ne peut les obtenir que dans les coffres de boss. */
const SHOP_HAT_IDS = ['xmas-hat', 'beanie', 'straw', 'chef', 'cowboy', 'cyberhelm',
  'pop-creatureears', 'pop-pixelcap', 'pop-feather', 'pop-mohawk', 'pop-wings', 'pop-hood']; // liste remplacée dans popculture.js : les 20 dessins les plus simples (SHOP_COUNT)
for (const h of HATS) h.shop = SHOP_HAT_IDS.includes(h.id);

const hatById = id => HATS.find(h => h.id === id) || null;
const isHatOwned = h => SAVE.hats.includes(h.id);
const isHatKnown = h => h.shop || isHatOwned(h); // connu : vendu en boutique ou déjà obtenu
const equippedHat = () => { const id = gearOf('tatoune').hat; return id && SAVE.hats.includes(id) ? hatById(id) : null; }; // Histoire ou Survivor (gearOf, save.js)

function buyHat(h) {
  if (isHatOwned(h) || SAVE.coins < h.price) return false;
  SAVE.coins -= h.price;
  SAVE.hats.push(h.id);
  markNew('hats', h.id);
  persist();
  return true;
}

function equipHat(id) {
  gearOf('tatoune').hat = id;
  persist();
}

/* =====================================================================
 *  Coffres de boss
 *  Chaque boss lâche un coffre. Ouvert dans la page Personnages, il donne à chaque fois :
 *  un chapeau, une tenue OU des lunettes pas encore obtenus (au hasard) + des pièces.
 *  Quand tout est obtenu, l'objet est remplacé par un bonus de pièces.
 * ===================================================================== */
const BOX_COINS_MIN = 50, BOX_COINS_MAX = 300;
const BOX_NO_HAT_BONUS = 200; // pièces en plus quand il n'y a plus rien à gagner

/* Coffres vendus en boutique (n = nombre de coffres). Un coffre donne au plus 500 pièces quand la collection
 * est complète : le prix par coffre reste au-dessus, pour qu'acheter des coffres ne rapporte jamais de pièces. */
const CHEST_PACKS = [
  { id: 'chest1', name: 'Coffre', n: 1, price: 600, desc: 'Un coffre de boss, sans le boss. Livré sans égratignure.' },
  { id: 'chest3', name: 'Lot de 3 coffres', n: 3, price: 1700, desc: 'Trois coffres pour un peu moins cher. Le Brocanteur jure qu\'il n\'a pas regardé dedans.' },
  { id: 'chest5', name: 'Lot de 5 coffres', n: 5, price: 2700, desc: 'Cinq coffres d\'un coup, pour les collectionneurs pressés.' },
];
function buyChests(p) {
  if (SAVE.coins < p.price) return false;
  SAVE.coins -= p.price;
  SAVE.boxes += p.n;
  persist();
  return true;
}

/* Ouvre un coffre : renvoie { hat, outfit, glasses (un seul des trois, ou aucun), coins } (null s'il n'y a pas de coffre) */
function openBox() {
  if (SAVE.boxes <= 0) return null;
  SAVE.boxes--;
  SAVE.stats.boxesOpened = (SAVE.stats.boxesOpened || 0) + 1;
  const missingHats = HATS.filter(h => !isHatOwned(h));
  const missingOutfits = OUTFITS.filter(o => !isOutfitOwned(o));
  const missingGlasses = GLASSES.filter(g => !isGlassesOwned(g));
  // Au hasard entre chapeau, tenue et lunettes (parmi les sortes qui restent)
  const kinds = [];
  if (missingHats.length) kinds.push('hat');
  if (missingOutfits.length) kinds.push('outfit');
  if (missingGlasses.length) kinds.push('glasses');
  const kind = kinds.length ? pick(kinds) : null;
  const hat = kind === 'hat' ? pick(missingHats) : null;
  const outfit = kind === 'outfit' ? pick(missingOutfits) : null;
  const glasses = kind === 'glasses' ? pick(missingGlasses) : null;
  if (hat) { SAVE.hats.push(hat.id); markNew('hats', hat.id); }
  if (outfit) { SAVE.outfits.push(outfit.id); markNew('outfits', outfit.id); }
  if (glasses) { SAVE.glasses.push(glasses.id); markNew('glasses', glasses.id); }
  const coins = Math.round(rand(BOX_COINS_MIN, BOX_COINS_MAX) / 5) * 5 + (kind ? 0 : BOX_NO_HAT_BONUS); // arrondi à 5 pièces
  SAVE.coins += coins;
  persist();
  return { hat, outfit, glasses, coins };
}

/* Dessine un chapeau dans le repère de la tête (utilisé par drawCharacter). rear : vu de dos (dessin rear du chapeau) */
function drawHat(h, u, flash, rear = false) {
  ctx.save();
  (rear && h.rear ? h.rear : h.draw).call(h, u, typeof flash === 'string' ? flash : flash ? '#ffffff' : null); // texte : teinte (feu, glace)
  ctx.restore();
}
/* Dos d'un chapeau symétrique dont la pointe, la plume ou le pompon tombe d'un côté : le dessin de face retourné */
function hatMirror(h, u, white) { ctx.save(); ctx.scale(-1, 1); h.draw(u, white); ctx.restore(); }

/* Petite icône d'un chapeau seul dans un canvas (boutons de la page Personnages) */
function drawHatIcon(canvas, h, size) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = size * dpr; canvas.height = size * dpr;
  canvas.style.width = size + 'px'; canvas.style.height = size + 'px';
  const g = canvas.getContext('2d');
  const saved = ctx;
  ctx = g;
  try {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, size, size);
    const u = size * 0.4 * (h.iconScale || 1); // iconScale : chapeaux très larges réduits pour tenir dans l'icône
    g.translate(size / 2, size / 2 + u * (0.92 + (h.iconY || 0))); // le chapeau (de -1,45 u à -0,4 u) est centré dans le cadre ; iconY : masques qui descendent sur le visage
    drawHat(h, u, false);
  } finally {
    ctx = saved;
  }
}
