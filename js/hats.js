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
    id: 'beanie', name: 'Bonnet', price: 200,
    desc: 'Un bonnet tricoté par Thérèse (l\'originale), avec un gros pompon. Chaud, doux et très stylé.',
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
    id: 'cowboy', name: 'Chapeau de cowboy', price: 350,
    desc: 'Le shérif de la famille est arrivé. Les copies n\'ont qu\'à bien se tenir.',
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
    id: 'pirate', name: 'Chapeau de pirate', price: 450,
    desc: 'Un tricorne noir à liseré doré, avec une tête de mort. À l\'abordage des clones !',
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
    id: 'viking', name: 'Casque viking', price: 600, iconScale: 0.85,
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
    id: 'crown', name: 'Couronne', price: 900,
    desc: 'La couronne du roi (ou de la reine) de l\'arène. Réservée aux plus grands chasseurs de clones.',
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
    id: 'beret', name: 'Béret', price: 180,
    desc: 'Le béret bordeaux de l\'artiste. Parfait pour peindre l\'arène aux couleurs de la victoire.',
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
    id: 'party', name: 'Chapeau de fête', price: 220,
    desc: 'Un cône rayé avec un pompon, sorti tout droit d\'un anniversaire. Chaque vague est une fête !',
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
    id: 'straw', name: 'Chapeau de paille', price: 250,
    desc: 'Un grand chapeau de paille avec un ruban rouge. Idéal pour survivre sous le soleil (et sous les balles).',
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
    id: 'chef', name: 'Toque de chef', price: 300,
    desc: 'La toque du grand chef. Au menu ce soir : de la purée de clones.',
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
    id: 'hardhat', name: 'Casque de chantier', price: 400,
    desc: 'Casque jaune homologué. Protège des chutes de briques… et donne un air très sérieux.',
    draw(u, white) {
      hatStroke(u);
      // Visière
      ctx.fillStyle = white || '#f9a825';
      ctx.beginPath(); ctx.ellipse(0, -u * 0.55, u * 0.98, u * 0.14, 0, 0, TAU); ctx.fill(); ctx.stroke();
      // Dôme
      ctx.fillStyle = white || '#fdd835';
      ctx.beginPath(); ctx.ellipse(0, -u * 0.6, u * 0.78, u * 0.62, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Arête centrale
      ctx.fillStyle = white || '#f9a825';
      roundRectPath(-u * 0.13, -u * 1.2, u * 0.26, u * 0.6, u * 0.1); ctx.fill(); ctx.stroke();
      if (!white) {
        ctx.fillStyle = 'rgba(255,255,255,.5)';
        ctx.beginPath(); ctx.ellipse(-u * 0.42, -u * 0.9, u * 0.12, u * 0.06, -0.6, 0, TAU); ctx.fill();
      }
    },
  },
  {
    id: 'wizard', name: 'Chapeau de sorcier', price: 700,
    desc: 'Un chapeau pointu étoilé. Valentin n\'est pas le seul à connaître la magie !',
    draw(u, white) {
      hatStroke(u);
      // Cône à pointe tombante
      ctx.fillStyle = white || '#3949ab';
      ctx.beginPath();
      ctx.moveTo(-u * 0.6, -u * 0.6);
      ctx.quadraticCurveTo(-u * 0.25, -u * 1.3, u * 0.1, -u * 1.85);
      ctx.quadraticCurveTo(u * 0.45, -u * 1.75, u * 0.62, -u * 1.55);
      ctx.quadraticCurveTo(u * 0.3, -u * 1.45, u * 0.6, -u * 0.6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Bord
      ctx.fillStyle = white || '#283593';
      ctx.beginPath(); ctx.ellipse(0, -u * 0.58, u * 1.1, u * 0.2, 0, 0, TAU); ctx.fill(); ctx.stroke();
      if (!white) {
        // Étoiles
        ctx.fillStyle = '#ffe23f';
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
    id: 'bucket', name: 'Bob', price: 160,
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
    id: 'ninja', name: 'Bandeau de ninja', price: 170,
    desc: 'Un bandeau rouge noué derrière la tête. Rapide, silencieux… enfin, sauf quand il tire.',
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
    id: 'flowers', name: 'Couronne de fleurs', price: 280,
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
    id: 'cat', name: 'Oreilles de chat', price: 240,
    desc: 'Un serre-tête avec deux oreilles de chat. Miaou… et feu à volonté.',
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
        ctx.moveTo(sx * u * 0.62, -u * 0.72); ctx.lineTo(sx * u * 0.6, -u * 1.38); ctx.lineTo(sx * u * 0.18, -u * 0.95);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        if (!white) {
          ctx.fillStyle = '#f48fb1';
          ctx.beginPath();
          ctx.moveTo(sx * u * 0.55, -u * 0.82); ctx.lineTo(sx * u * 0.55, -u * 1.2); ctx.lineTo(sx * u * 0.3, -u * 0.96);
          ctx.closePath(); ctx.fill();
        }
      }
    },
  },
  {
    id: 'propeller', name: 'Casquette à hélice', price: 360,
    desc: 'Une casquette multicolore avec une hélice qui tourne pour de vrai. Ne fait pas voler, malheureusement.',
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
    id: 'santa', name: 'Bonnet de Noël', price: 380,
    desc: 'Le bonnet rouge et blanc des fêtes. Les clones reçoivent du plomb en cadeau.',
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
    id: 'firefighter', name: 'Casque de pompier', price: 420,
    desc: 'Le casque rouge des pompiers, avec son insigne doré. Pour éteindre l\'incendie… de clones.',
    draw(u, white) {
      hatStroke(u);
      // Large bord (plus long à l'arrière)
      ctx.fillStyle = white || '#b71c1c';
      ctx.beginPath(); ctx.ellipse(0, -u * 0.55, u * 1.05, u * 0.17, 0, 0, TAU); ctx.fill(); ctx.stroke();
      // Dôme
      ctx.fillStyle = white || '#e53935';
      ctx.beginPath(); ctx.ellipse(0, -u * 0.62, u * 0.78, u * 0.6, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Crête
      ctx.fillStyle = white || '#c62828';
      roundRectPath(-u * 0.08, -u * 1.26, u * 0.16, u * 0.5, u * 0.07); ctx.fill(); ctx.stroke();
      // Insigne
      ctx.fillStyle = white || '#ffca28';
      ctx.beginPath();
      ctx.moveTo(-u * 0.2, -u * 1.02); ctx.lineTo(u * 0.2, -u * 1.02); ctx.lineTo(u * 0.2, -u * 0.8);
      ctx.lineTo(0, -u * 0.66); ctx.lineTo(-u * 0.2, -u * 0.8);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    },
  },
  {
    id: 'sombrero', name: 'Sombrero', price: 480, iconScale: 0.72,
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
    id: 'tophat', name: 'Haut-de-forme', price: 500,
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
    id: 'halo', name: 'Auréole', price: 650,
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
    id: 'cyberhelm', name: 'Casque cyber', price: 550,
    desc: 'Un casque bleu nuit avec une bande lumineuse, des écouteurs intégrés et une antenne qui clignote.',
    draw(u, white) {
      hatStroke(u);
      // Antenne (derrière le dôme) et sa diode rose
      ctx.beginPath(); ctx.moveTo(u * 0.3, -u * 0.95); ctx.lineTo(u * 0.48, -u * 1.42); ctx.stroke();
      const blink = 0.5 + 0.5 * Math.sin(ANIM_T * 5);
      if (!white) { ctx.save(); ctx.shadowColor = '#ff2e88'; ctx.shadowBlur = u * 0.5 * blink; }
      ctx.fillStyle = white || '#ff2e88';
      ctx.beginPath(); ctx.arc(u * 0.48, -u * 1.45, u * 0.1, 0, TAU); ctx.fill(); ctx.stroke();
      if (!white) ctx.restore();
      // Dôme
      ctx.fillStyle = white || '#26305a';
      ctx.beginPath(); ctx.ellipse(0, -u * 0.5, u * 0.86, u * 0.62, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Arête centrale
      ctx.fillStyle = white || '#3a4780';
      ctx.beginPath(); ctx.moveTo(-u * 0.12, -u * 0.52); ctx.lineTo(-u * 0.06, -u * 1.1); ctx.lineTo(u * 0.06, -u * 1.1); ctx.lineTo(u * 0.12, -u * 0.52); ctx.closePath(); ctx.fill();
      // Bande lumineuse cyan à la base
      if (!white) { ctx.save(); ctx.shadowColor = '#22e4ff'; ctx.shadowBlur = u * 0.4; }
      ctx.fillStyle = white || '#22e4ff';
      roundRectPath(-u * 0.84, -u * 0.66, u * 1.68, u * 0.14, u * 0.07); ctx.fill();
      if (!white) ctx.restore();
      roundRectPath(-u * 0.84, -u * 0.66, u * 1.68, u * 0.14, u * 0.07); ctx.stroke();
      // Écouteurs sur les côtés
      for (const sx of [-1, 1]) {
        ctx.fillStyle = white || '#1a2142';
        ctx.beginPath(); ctx.ellipse(sx * u * 0.84, -u * 0.5, u * 0.16, u * 0.22, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = white || '#22e4ff';
        ctx.beginPath(); ctx.arc(sx * u * 0.84, -u * 0.5, u * 0.06, 0, TAU); ctx.fill();
      }
    },
  },
  {
    id: 'visor', name: 'Visière néon', price: 750,
    desc: 'Un bandeau high-tech et sa visière holographique relevée sur le front. Le look des pilotes du futur.',
    draw(u, white) {
      hatStroke(u);
      // Visière translucide relevée, inclinée vers l'avant
      const vis = [[-u * 0.82, -u * 0.74], [u * 0.82, -u * 0.74], [u * 0.98, -u * 1.08], [-u * 0.7, -u * 1.2]];
      ctx.fillStyle = white || 'rgba(34, 228, 255, .45)';
      ctx.beginPath(); vis.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath();
      ctx.fill(); ctx.stroke();
      if (!white) {
        // Reflet et arête lumineuse rose
        ctx.fillStyle = 'rgba(255, 255, 255, .35)';
        ctx.beginPath(); ctx.moveTo(-u * 0.45, -u * 0.8); ctx.lineTo(-u * 0.2, -u * 0.8); ctx.lineTo(-u * 0.1, -u * 1.12); ctx.lineTo(-u * 0.35, -u * 1.15); ctx.closePath(); ctx.fill();
        ctx.save(); ctx.shadowColor = '#ff2e88'; ctx.shadowBlur = u * 0.4;
        ctx.strokeStyle = '#ff2e88'; ctx.lineWidth = u * 0.07;
        ctx.beginPath(); ctx.moveTo(-u * 0.7, -u * 1.2); ctx.lineTo(u * 0.98, -u * 1.08); ctx.stroke();
        ctx.restore();
        hatStroke(u);
      }
      // Bandeau
      ctx.fillStyle = white || '#1c2242';
      roundRectPath(-u * 0.88, -u * 0.8, u * 1.76, u * 0.22, u * 0.1); ctx.fill(); ctx.stroke();
      // Diodes sur le bandeau
      const seq = Math.floor(ANIM_T * 6) % 3;
      [-0.45, 0, 0.45].forEach((dx, i) => {
        ctx.fillStyle = white || (i === seq ? '#7dff6a' : '#2f6b3a');
        ctx.beginPath(); ctx.arc(dx * u, -u * 0.69, u * 0.05, 0, TAU); ctx.fill();
      });
    },
  },
];
HATS.sort((a, b) => a.price - b.price); // boutique et page Personnages : du moins cher au plus cher

/* Les chapeaux vendus en boutique. Tous les autres sont « secrets » :
   on ne peut les obtenir que dans les coffres de boss. */
const SHOP_HAT_IDS = ['xmas-hat', 'beanie', 'straw', 'chef', 'cowboy', 'cyberhelm',
  'pop-creatureears', 'pop-pixelcap', 'pop-feather', 'pop-mohawk', 'pop-wings', 'pop-hood']; // 12 ; les « pop- » : popculture.js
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

/* Dessine un chapeau dans le repère de la tête (utilisé par drawCharacter) */
function drawHat(h, u, flash) {
  ctx.save();
  h.draw(u, typeof flash === 'string' ? flash : flash ? '#ffffff' : null); // texte : teinte (feu, glace)
  ctx.restore();
}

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
    g.translate(size / 2, size / 2 + u * 0.92); // le chapeau (de -1,45 u à -0,4 u) est centré dans le cadre
    drawHat(h, u, false);
  } finally {
    ctx = saved;
  }
}
