'use strict';

/* =====================================================================
 *  Lunettes de Tatoune
 *  Achetées dans la boutique, équipées depuis la page Personnages, visibles en jeu.
 *
 *  draw(u, white) dessine les lunettes dans le repère de la tête (le même que les chapeaux) :
 *  origine = centre de la tête, u = demi-hauteur de la tête, y négatif = vers le haut.
 *  Sur le portrait de Tatoune, les yeux sont à (±0,29 u ; +0,095 u) et le visage fait ±0,6 u de large.
 *  white : couleur de flash (dégâts) ou null.
 * ===================================================================== */
const GL_LINE = '#1a1a1a';
const GL_EYE_X = 0.29, GL_EYE_Y = 0.095; // position des yeux (en u)

function glStroke(u, w = 0.05) {
  ctx.lineWidth = Math.max(1, u * w);
  ctx.strokeStyle = GL_LINE;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
}
// Branches : de l'extérieur des verres jusqu'aux oreilles
function glTemples(u, from, color = GL_LINE, w = 0.05) {
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, u * w); ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * from, GL_EYE_Y * u - u * 0.04); ctx.lineTo(s * u * 0.6, GL_EYE_Y * u - u * 0.08); ctx.stroke();
  }
}
// Pont entre les deux verres
function glBridge(u, gap, color = GL_LINE, w = 0.05) {
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, u * w); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-gap, GL_EYE_Y * u - u * 0.02); ctx.quadraticCurveTo(0, GL_EYE_Y * u - u * 0.07, gap, GL_EYE_Y * u - u * 0.02); ctx.stroke();
}
// Petit reflet blanc sur un verre
function glGlare(x, y, u) {
  ctx.fillStyle = 'rgba(255, 255, 255, .55)';
  ctx.beginPath(); ctx.ellipse(x - u * 0.06, y - u * 0.05, u * 0.045, u * 0.022, -0.6, 0, TAU); ctx.fill();
}
function glHeartPath(cx, cy, s) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.75);
  ctx.bezierCurveTo(cx - s * 1.25, cy - s * 0.05, cx - s * 0.6, cy - s * 1.05, cx, cy - s * 0.35);
  ctx.bezierCurveTo(cx + s * 0.6, cy - s * 1.05, cx + s * 1.25, cy - s * 0.05, cx, cy + s * 0.75);
  ctx.closePath();
}

// Monture épaisse rectangulaire aux coins arrondis (Capucine, Jéjé) : couleur + contour plus foncé
function glFamilyRect(u, white, color, dark) {
  const ex = GL_EYE_X * u, ey = GL_EYE_Y * u + u * 0.01, w = u * 0.48, h = u * 0.35;
  glTemples(u, ex + w / 2, white || color, 0.055);
  glBridge(u, ex - w / 2, white || color, 0.055);
  for (const s of [-1, 1]) {
    roundRectPath(s * ex - w / 2, ey - h / 2, w, h, u * 0.11);
    ctx.fillStyle = white || 'rgba(255, 230, 245, .14)'; ctx.fill();
    ctx.strokeStyle = white || dark; ctx.lineWidth = Math.max(1, u * 0.085); ctx.stroke();
    ctx.strokeStyle = white || color; ctx.lineWidth = Math.max(1, u * 0.05); ctx.stroke();
    if (!white) glGlare(s * ex, ey, u);
  }
}
// Pointeur de carte : cercle de rayon R centré en (cx, cy), pointe dans la direction dir
function glPinPath(cx, cy, R, dir) {
  const k = 1.75, a = Math.acos(1 / k);               // angle des tangentes vers la pointe
  ctx.beginPath();
  ctx.arc(cx, cy, R, dir + a, dir - a + TAU);
  ctx.lineTo(cx + Math.cos(dir) * R * k, cy + Math.sin(dir) * R * k);
  ctx.closePath();
}

const GLASSES = [
  {
    id: 'round', name: 'Lunettes rondes', price: 150,
    desc: 'De petites lunettes rondes à monture fine. Le look du petit génie de la bande.',
    draw(u, white) {
      const ex = GL_EYE_X * u, ey = GL_EYE_Y * u, r = u * 0.17;
      glTemples(u, ex + r);
      glBridge(u, ex - r);
      for (const s of [-1, 1]) {
        ctx.fillStyle = white || 'rgba(200, 235, 255, .18)';
        ctx.beginPath(); ctx.arc(s * ex, ey, r, 0, TAU); ctx.fill();
        glStroke(u, 0.055); ctx.stroke();
        if (!white) glGlare(s * ex, ey, u);
      }
    },
  },
  {
    id: 'sun', name: 'Lunettes de soleil', price: 170,
    desc: 'Des verres noirs et une monture épaisse. Rien ne peut éblouir Tatoune, même pas les lasers.',
    draw(u, white) {
      const ex = GL_EYE_X * u, ey = GL_EYE_Y * u + u * 0.02, w = u * 0.5, h = u * 0.36; // grands verres
      glTemples(u, ex + w / 2, GL_LINE, 0.07);
      glBridge(u, ex - w / 2, GL_LINE, 0.07);
      for (const s of [-1, 1]) {
        ctx.fillStyle = white || '#14161f';
        ctx.beginPath();
        ctx.moveTo(s * ex - w / 2, ey - h / 2);
        ctx.lineTo(s * ex + w / 2, ey - h / 2);
        ctx.quadraticCurveTo(s * ex + w / 2, ey + h / 2, s * ex, ey + h / 2);
        ctx.quadraticCurveTo(s * ex - w / 2, ey + h / 2, s * ex - w / 2, ey - h / 2);
        ctx.closePath(); ctx.fill();
        glStroke(u, 0.08); ctx.stroke();
        if (!white) {
          ctx.fillStyle = 'rgba(255, 255, 255, .35)';
          ctx.beginPath(); ctx.moveTo(s * ex - w * 0.32, ey - h * 0.35); ctx.lineTo(s * ex - w * 0.12, ey - h * 0.35); ctx.lineTo(s * ex - w * 0.28, ey + h * 0.2); ctx.closePath(); ctx.fill();
        }
      }
    },
  },
  {
    id: 'heart', name: 'Lunettes cœur', price: 190,
    desc: 'Des verres roses en forme de cœur. Tatoune adore sa famille, et ça se voit.',
    draw(u, white) {
      const ex = GL_EYE_X * u, ey = GL_EYE_Y * u, s = u * 0.2;
      glTemples(u, ex + s * 1.05, white || '#d81b60', 0.05);
      glBridge(u, ex - s * 0.95, white || '#d81b60', 0.05);
      for (const k of [-1, 1]) {
        glHeartPath(k * ex, ey + s * 0.1, s);
        ctx.fillStyle = white || 'rgba(255, 64, 129, .7)'; ctx.fill();
        glStroke(u, 0.055); ctx.stroke();
        if (!white) glGlare(k * ex, ey, u);
      }
    },
  },
  {
    id: 'pixel', name: 'Lunettes pixel', price: 230,
    desc: 'Des lunettes noires en gros pixels, comme dans les vieux jeux vidéo. Trop stylé pour s\'en soucier.',
    draw(u, white) {
      const p = u * 0.075;                       // taille d'un pixel
      const y0 = GL_EYE_Y * u - p * 1.5;
      const black = white || '#111111', glint = white || '#ffffff';
      // Barre du haut, sur toute la largeur
      ctx.fillStyle = black;
      ctx.fillRect(-p * 8, y0 - p, p * 16, p);
      // Verres (rangées de pixels qui se resserrent vers le bas)
      for (const s of [-1, 1]) {
        const cx = s * GL_EYE_X * u;
        ctx.fillRect(cx - p * 3, y0, p * 6, p);
        ctx.fillRect(cx - p * 3, y0 + p, p * 6, p);
        ctx.fillRect(cx - p * 2, y0 + p * 2, p * 4, p);
        ctx.fillStyle = glint;
        ctx.fillRect(cx - p * 2, y0, p, p);
        ctx.fillRect(cx - p, y0 + p, p, p);
        ctx.fillStyle = black;
      }
    },
  },
  {
    id: 'shutter', name: 'Lunettes à stores néon', price: 240,
    desc: 'Une monture rose fluo avec des lamelles à la place des verres. La fête continue même en pleine bataille.',
    draw(u, white) {
      const ex = GL_EYE_X * u, ey = GL_EYE_Y * u, w = u * 0.42, h = u * 0.26;
      const pink = white || '#ff2e88';
      glTemples(u, ex + w / 2, pink, 0.055);
      glBridge(u, ex - w / 2, pink, 0.055);
      if (!white) { ctx.save(); ctx.shadowColor = '#ff2e88'; ctx.shadowBlur = u * 0.25; }
      for (const s of [-1, 1]) {
        roundRectPath(s * ex - w / 2, ey - h / 2, w, h, u * 0.06);
        ctx.strokeStyle = pink; ctx.lineWidth = Math.max(1, u * 0.07); ctx.stroke();
        ctx.lineWidth = Math.max(1, u * 0.035);
        for (let i = 1; i <= 3; i++) {
          const y = ey - h / 2 + (h * i) / 4;
          ctx.beginPath(); ctx.moveTo(s * ex - w / 2 + u * 0.03, y); ctx.lineTo(s * ex + w / 2 - u * 0.03, y); ctx.stroke();
        }
      }
      if (!white) ctx.restore();
    },
  },
  {
    id: 'cybervisor', name: 'Visière cyber', price: 270,
    desc: 'Une visière holographique d\'une seule pièce, qui affiche des données en continu. Le futur, c\'est maintenant.',
    draw(u, white) {
      const ey = GL_EYE_Y * u, w = u * 1.08, h = u * 0.26;
      // Bande translucide d'un seul bloc devant les deux yeux
      ctx.beginPath();
      ctx.moveTo(-w / 2, ey - h / 2);
      ctx.lineTo(w / 2, ey - h / 2);
      ctx.lineTo(w / 2 - u * 0.06, ey + h / 2);
      ctx.lineTo(-w / 2 + u * 0.06, ey + h / 2);
      ctx.closePath();
      ctx.fillStyle = white || 'rgba(34, 228, 255, .5)'; ctx.fill();
      if (!white) { ctx.save(); ctx.shadowColor = '#22e4ff'; ctx.shadowBlur = u * 0.3; }
      ctx.strokeStyle = white || '#22e4ff'; ctx.lineWidth = Math.max(1, u * 0.05); ctx.stroke();
      if (!white) {
        ctx.restore();
        // Ligne de balayage qui défile + reflet
        const k = (Math.sin(ANIM_T * 3) + 1) / 2;
        ctx.strokeStyle = 'rgba(255, 255, 255, .7)'; ctx.lineWidth = Math.max(1, u * 0.025);
        ctx.beginPath(); ctx.moveTo(-w / 2 + u * 0.08 + k * (w - u * 0.3), ey - h * 0.35); ctx.lineTo(-w / 2 + u * 0.02 + k * (w - u * 0.3), ey + h * 0.35); ctx.stroke();
        ctx.fillStyle = 'rgba(255, 46, 136, .9)';
        ctx.fillRect(w / 2 - u * 0.2, ey - h * 0.3, u * 0.08, u * 0.035);
      }
      glStroke(u, 0.035);
      ctx.beginPath(); ctx.moveTo(-w / 2, ey - h / 2); ctx.lineTo(w / 2, ey - h / 2); ctx.stroke();
    },
  },
  {
    id: 'hud', name: 'Lunettes HUD', price: 300,
    desc: 'Des verres hexagonaux irisés avec un affichage tête haute : un viseur à gauche, des jauges qui bougent à droite.',
    draw(u, white) {
      const ex = GL_EYE_X * u, ey = GL_EYE_Y * u, R = u * 0.22;
      const hex = cx => {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          ctx.lineTo(cx + Math.cos(a) * R, ey + Math.sin(a) * R * 0.82);
        }
        ctx.closePath();
      };
      // Monture : branches et pont fins, couleur néon
      glTemples(u, ex + R, white || '#7a5cff', 0.045);
      glBridge(u, ex - R, white || '#7a5cff', 0.045);
      for (const s of [-1, 1]) {
        const cx = s * ex;
        hex(cx);
        if (white) ctx.fillStyle = white;
        else {
          const g = ctx.createLinearGradient(cx - R, ey - R, cx + R, ey + R);
          g.addColorStop(0, 'rgba(255, 46, 136, .55)'); g.addColorStop(1, 'rgba(34, 228, 255, .55)');
          ctx.fillStyle = g;
        }
        ctx.fill();
        ctx.strokeStyle = GL_LINE; ctx.lineWidth = Math.max(1, u * 0.08); ctx.stroke();
        if (!white) { ctx.save(); ctx.shadowColor = '#b388ff'; ctx.shadowBlur = u * 0.25; }
        ctx.strokeStyle = white || '#c3a6ff'; ctx.lineWidth = Math.max(1, u * 0.04); ctx.stroke();
        if (!white) ctx.restore();
      }
      if (white) return;
      // Affichage tête haute
      ctx.strokeStyle = 'rgba(255, 255, 255, .9)'; ctx.fillStyle = 'rgba(255, 255, 255, .9)';
      ctx.lineWidth = Math.max(0.8, u * 0.022);
      // Verre gauche : petit viseur
      const lx = -ex, rr = R * 0.32;
      ctx.beginPath(); ctx.arc(lx, ey, rr, 0, TAU); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lx - rr * 1.6, ey); ctx.lineTo(lx - rr * 0.5, ey);
      ctx.moveTo(lx + rr * 0.5, ey); ctx.lineTo(lx + rr * 1.6, ey);
      ctx.moveTo(lx, ey - rr * 1.6); ctx.lineTo(lx, ey - rr * 0.5);
      ctx.stroke();
      // Verre droit : trois jauges qui montent et descendent
      for (let i = 0; i < 3; i++) {
        const k = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(ANIM_T * (2 + i) + i * 1.7));
        ctx.fillRect(ex - R * 0.45, ey - R * 0.35 + i * R * 0.3, R * 0.9 * k, R * 0.14);
      }
    },
  },
  /* ---------- Lunettes de la famille ---------- */
  {
    id: 'valentin', name: 'Lunettes de Valentin', price: 280,
    desc: 'Les grandes lunettes noires et rondes de Valentin, au bord supérieur bien droit. Le regard du Techno-Sorcier.',
    draw(u, white) {
      const ex = GL_EYE_X * u, ey = GL_EYE_Y * u, r = u * 0.22, top = ey - r * 0.62;
      glTemples(u, ex + r, GL_LINE, 0.07);
      glBridge(u, ex - r * 0.98, GL_LINE, 0.07);
      for (const s of [-1, 1]) {
        // Cercle coupé en haut par une ligne droite
        const a = Math.asin((ey - top) / r); // angle où la ligne droite coupe le cercle
        ctx.beginPath();
        ctx.arc(s * ex, ey, r, -Math.PI + a, -a, true);
        ctx.closePath();
        ctx.fillStyle = white || 'rgba(170, 200, 230, .16)'; ctx.fill();
        glStroke(u, 0.09); ctx.stroke();
        if (!white) glGlare(s * ex, ey + r * 0.1, u);
      }
    },
  },
  {
    id: 'capucine', name: 'Lunettes de Capucine', price: 230,
    desc: 'Les grosses lunettes roses de Capucine, un peu rectangulaires, aux coins bien arrondis.',
    draw(u, white) { glFamilyRect(u, white, '#ff5fa8', '#c2185b'); },
  },
  {
    id: 'jeje', name: 'Lunettes de Jéjé', price: 230,
    desc: 'Les mêmes que celles de Capucine, mais en bleu foncé. Jéjé et Capucine, toujours assortis.',
    draw(u, white) { glFamilyRect(u, white, '#1f3f9a', '#0d1f55'); },
  },
  {
    id: 'adelaide', name: 'Lunettes d\'Adélaïde', price: 240,
    desc: 'Les lunettes ovales bleu foncé d\'Adélaïde. Discrètes, élégantes, impossibles à oublier.',
    draw(u, white) {
      const ex = GL_EYE_X * u, ey = GL_EYE_Y * u + u * 0.01, rx = u * 0.245, ry = u * 0.22; // grandes, presque rondes, juste un peu ovales
      const blue = white || '#1f3f9a';
      glTemples(u, ex + rx, blue, 0.055);
      glBridge(u, ex - rx, blue, 0.055);
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.ellipse(s * ex, ey, rx, ry, 0, 0, TAU);
        ctx.fillStyle = white || 'rgba(190, 215, 255, .16)'; ctx.fill();
        ctx.strokeStyle = GL_LINE; ctx.lineWidth = Math.max(1, u * 0.09); ctx.stroke();
        ctx.strokeStyle = blue; ctx.lineWidth = Math.max(1, u * 0.055); ctx.stroke();
        if (!white) glGlare(s * ex, ey, u);
      }
    },
  },
  {
    id: 'therese', name: 'Lunettes de Thérèse', price: 260,
    desc: 'Une arête dorée et deux verres cerclés de marron en forme de pointeur de carte. Chacun vise sa propre direction.',
    draw(u, white) {
      const ex = GL_EYE_X * u, ey = GL_EYE_Y * u, R = u * 0.21; // verres plus gros (0,15 avant)
      const brown = white || '#6d4c41';
      // Arête dorée au-dessus du nez
      ctx.strokeStyle = GL_LINE; ctx.lineWidth = Math.max(1, u * 0.08); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-ex + R, ey - R * 0.35); ctx.quadraticCurveTo(0, ey - R * 0.9, ex - R, ey - R * 0.35); ctx.stroke();
      ctx.strokeStyle = white || '#e0b23c'; ctx.lineWidth = Math.max(1, u * 0.05);
      ctx.beginPath(); ctx.moveTo(-ex + R, ey - R * 0.35); ctx.quadraticCurveTo(0, ey - R * 0.9, ex - R, ey - R * 0.35); ctx.stroke();
      glTemples(u, ex + R, brown, 0.05);
      // Deux pointeurs : gauche vers le bas-gauche, droite vers le haut-droite
      for (const [s, dir] of [[-1, Math.PI * 0.72], [1, -Math.PI * 0.22]]) {
        glPinPath(s * ex, ey, R, dir);
        ctx.fillStyle = white || 'rgba(255, 230, 200, .18)'; ctx.fill();
        ctx.strokeStyle = GL_LINE; ctx.lineWidth = Math.max(1, u * 0.085); ctx.stroke();
        ctx.strokeStyle = brown; ctx.lineWidth = Math.max(1, u * 0.05); ctx.stroke();
        if (!white) glGlare(s * ex, ey, u);
      }
    },
  },
  {
    id: 'herobandmask', name: 'Masque de super-héros', price: 200, iconScale: 0.62, // bandeau + pans du nœud : plus large que des lunettes
    desc: 'Un bandeau-masque rouge qui fait tout le tour de la tête, noué derrière. Identité secrète garantie.',
    draw(u, white) {
      const ex = GL_EYE_X * u, ey = GL_EYE_Y * u;
      // Pans du nœud qui flottent derrière, à droite
      const fl = Math.sin(ANIM_T * 5) * u * 0.05;
      for (const [dy, len] of [[-0.04, 0.36], [0.08, 0.3]]) {
        ctx.beginPath(); ctx.moveTo(u * 0.74, ey + dy * u - u * 0.06);
        ctx.quadraticCurveTo(u * (0.74 + len * 0.6), ey + dy * u + fl, u * (0.74 + len), ey + dy * u + u * 0.14 + fl);
        ctx.lineTo(u * (0.72 + len), ey + dy * u + u * 0.24 + fl);
        ctx.quadraticCurveTo(u * (0.74 + len * 0.5), ey + dy * u + u * 0.12, u * 0.74, ey + dy * u + u * 0.08);
        ctx.closePath(); ctx.fillStyle = white || '#b71c1c'; ctx.fill(); glStroke(u, 0.045); ctx.stroke();
      }
      // Bandeau qui fait toute la largeur de la tête, avec deux trous pour les yeux
      ctx.beginPath();
      ctx.moveTo(-u * 0.8, ey - u * 0.2);
      ctx.quadraticCurveTo(0, ey - u * 0.3, u * 0.8, ey - u * 0.2);
      ctx.lineTo(u * 0.8, ey + u * 0.17);
      ctx.quadraticCurveTo(u * 0.4, ey + u * 0.22, u * 0.12, ey + u * 0.14);
      ctx.quadraticCurveTo(0, ey + u * 0.06, -u * 0.12, ey + u * 0.14);
      ctx.quadraticCurveTo(-u * 0.4, ey + u * 0.22, -u * 0.8, ey + u * 0.17);
      ctx.closePath();
      for (const s of [-1, 1]) { ctx.moveTo(s * ex + u * 0.15, ey); ctx.ellipse(s * ex, ey, u * 0.15, u * 0.1, s * -0.15, 0, TAU); }
      ctx.fillStyle = white || '#e0262b'; ctx.fill('evenodd');
      glStroke(u, 0.05); ctx.stroke();
      if (!white) { // reflet
        ctx.fillStyle = 'rgba(255,255,255,.25)';
        ctx.beginPath(); ctx.ellipse(-u * 0.5, ey - u * 0.13, u * 0.14, u * 0.035, -0.08, 0, TAU); ctx.fill();
      }
    },
  },
  {
    id: 'funnynose', name: 'Lunettes drôles', price: 200,
    desc: 'Les lunettes du magasin de farces et attrapes : grosses montures rondes, sourcils touffus et un énorme nez rose. Personne ne te reconnaîtra.',
    draw(u, white) {
      const ex = GL_EYE_X * u, ey = GL_EYE_Y * u, R = u * 0.19;
      glTemples(u, ex + R);
      glBridge(u, ex - R);
      // Sourcils touffus au-dessus des verres
      for (const s of [-1, 1]) {
        ctx.fillStyle = white || '#2b2b2b';
        ctx.beginPath(); ctx.ellipse(s * ex, ey - R * 1.45, R * 1.05, R * 0.32, s * -0.12, 0, TAU); ctx.fill();
      }
      // Grosses montures rondes noires
      for (const s of [-1, 1]) {
        ctx.fillStyle = white || 'rgba(200, 235, 255, .2)';
        ctx.beginPath(); ctx.arc(s * ex, ey, R, 0, TAU); ctx.fill();
        ctx.strokeStyle = GL_LINE; ctx.lineWidth = Math.max(1.5, u * 0.09); ctx.stroke();
        if (!white) glGlare(s * ex, ey, u);
      }
      // Énorme nez rose qui pend sous le pont
      const ny = ey + R * 0.95;
      ctx.fillStyle = white || '#ff9aa8';
      ctx.beginPath(); ctx.ellipse(0, ny, u * 0.2, u * 0.24, 0, 0, TAU); ctx.fill(); glStroke(u, 0.05); ctx.stroke();
      if (!white) {
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(-u * 0.07, ny - u * 0.1, u * 0.05, u * 0.07, -0.4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#c45a6a'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * u * 0.07, ny + u * 0.15, u * 0.035, u * 0.025, 0, 0, TAU); ctx.fill(); } // narines
      }
    },
  },
];
GLASSES.sort((a, b) => a.price - b.price); // boutique et page Personnages : du moins cher au plus cher

/* Les lunettes vendues en boutique. Les autres sont « secrètes » : uniquement dans les coffres de boss.
   Les lunettes de soleil sont offertes et ne se vendent pas. */
const SHOP_GLASSES_IDS = ['round', 'heart', 'pixel', 'shutter', 'valentin', 'capucine', 'jeje', 'adelaide', 'therese',
  'pop-cinema', 'pop-domino', 'pop-goggles', 'herobandmask', 'funnynose']; // 14 ; les « pop- » : popculture.js

const glassesById = id => GLASSES.find(g => g.id === id) || null;
const DEFAULT_GLASSES = 'sun'; // lunettes de soleil : débloquées dès le départ
const isGlassesOwned = g => g.id === DEFAULT_GLASSES || SAVE.glasses.includes(g.id);
const isGlassesKnown = g => g.shop || isGlassesOwned(g); // connues : vendues, offertes ou déjà obtenues
const equippedGlasses = () => { const id = gearOf('tatoune').glass, g = id && glassesById(id); return g && isGlassesOwned(g) ? g : null; }; // Histoire ou Survivor (gearOf, save.js)

/* ---------- Accessoires des clones (jamais vendus) ---------- */
const ENEMY_GLASSES = {
  // Capucine : lunettes cyber roses, verres en biseau lumineux
  capucyber: {
    id: 'capucyber',
    draw(u, white) {
      const ex = GL_EYE_X * u, ey = GL_EYE_Y * u, w = u * 0.46, h = u * 0.24;
      glTemples(u, ex + w / 2, white || '#ff2e88', 0.05);
      glBridge(u, ex - w / 2, white || '#ff2e88', 0.05);
      for (const s of [-1, 1]) {
        const x0 = s * ex - w / 2;
        ctx.beginPath();
        ctx.moveTo(x0 + (s < 0 ? u * 0.07 : 0), ey - h / 2);
        ctx.lineTo(x0 + w - (s > 0 ? u * 0.07 : 0), ey - h / 2);
        ctx.lineTo(x0 + w, ey + h / 2);
        ctx.lineTo(x0, ey + h / 2);
        ctx.closePath();
        ctx.fillStyle = white || 'rgba(255, 46, 136, .55)'; ctx.fill();
        if (!white) { ctx.save(); ctx.shadowColor = '#ff2e88'; ctx.shadowBlur = u * 0.25; }
        ctx.strokeStyle = white || '#ff8cc6'; ctx.lineWidth = Math.max(1, u * 0.045); ctx.stroke();
        if (!white) {
          ctx.restore();
          ctx.strokeStyle = 'rgba(255, 255, 255, .75)'; ctx.lineWidth = Math.max(1, u * 0.022);
          const k = (Math.sin(ANIM_T * 2.5 + s) + 1) / 2;
          ctx.beginPath(); ctx.moveTo(x0 + u * 0.05 + k * w * 0.7, ey - h * 0.35); ctx.lineTo(x0 + k * w * 0.7, ey + h * 0.35); ctx.stroke();
        }
      }
    },
  },
  // Adélaïde : monocle cyber sur l'œil droit (anneau, lentille rouge, petite antenne)
  monocle: {
    id: 'monocle',
    draw(u, white) {
      const ex = GL_EYE_X * u, ey = GL_EYE_Y * u, R = u * 0.17;
      ctx.beginPath(); ctx.arc(ex, ey, R, 0, TAU);
      ctx.fillStyle = white || 'rgba(255, 23, 68, .35)'; ctx.fill();
      ctx.strokeStyle = white || '#1a1a1a'; ctx.lineWidth = Math.max(1, u * 0.09); ctx.stroke();
      if (!white) { ctx.save(); ctx.shadowColor = '#22e4ff'; ctx.shadowBlur = u * 0.25; }
      ctx.strokeStyle = white || '#22e4ff'; ctx.lineWidth = Math.max(1, u * 0.035); ctx.stroke();
      if (!white) ctx.restore();
      // Pupille lumineuse qui pulse
      if (!white) {
        const p = 0.5 + 0.5 * Math.sin(ANIM_T * 4);
        ctx.fillStyle = `rgba(255, 60, 90, ${0.6 + 0.4 * p})`;
        ctx.beginPath(); ctx.arc(ex, ey, R * (0.28 + 0.1 * p), 0, TAU); ctx.fill();
        // Graduations
        ctx.strokeStyle = 'rgba(255, 255, 255, .7)'; ctx.lineWidth = Math.max(1, u * 0.02);
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI / 2 + ANIM_T * 0.8;
          ctx.beginPath(); ctx.moveTo(ex + Math.cos(a) * R * 0.55, ey + Math.sin(a) * R * 0.55); ctx.lineTo(ex + Math.cos(a) * R * 0.8, ey + Math.sin(a) * R * 0.8); ctx.stroke();
        }
      }
      // Bras vers l'oreille et petite antenne
      ctx.strokeStyle = white || '#1a1a1a'; ctx.lineWidth = Math.max(1, u * 0.05); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ex + R, ey); ctx.lineTo(u * 0.6, ey - u * 0.05); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ex + R * 0.7, ey - R * 0.7); ctx.lineTo(ex + R * 1.25, ey - R * 1.6); ctx.stroke();
      ctx.fillStyle = white || '#22e4ff';
      ctx.beginPath(); ctx.arc(ex + R * 1.25, ey - R * 1.6, u * 0.035, 0, TAU); ctx.fill();
    },
  },
};
/* Costume noir chic de Mecha Thérèse (tenue réservée au clone) : veste à revers, chemise blanche,
 * boutons dorés et pochette rose. Aplats seulement. */
const CHIC_SUIT = {
  id: 'chicsuit', name: 'Costume noir chic', color: '#17171c', feet: '#0b0b0e',
  draw(b) {
    const { x, t, h, w, r } = b;
    // Chemise blanche en V
    ofPoly([[x - w * 0.42, t], [x + w * 0.42, t], [x, t + h * 0.5]], '#f4f4f6');
    // Revers de la veste (satin un peu plus clair)
    ofPoly([[x - w * 0.42, t], [x - w * 0.62, t], [x - w * 0.1, t + h * 0.58], [x, t + h * 0.5]], '#2c2c35');
    ofPoly([[x + w * 0.42, t], [x + w * 0.62, t], [x + w * 0.1, t + h * 0.58], [x, t + h * 0.5]], '#2c2c35');
    // Nœud noir sous le col
    ofPoly([[x - w * 0.16, t + h * 0.04], [x, t + h * 0.1], [x - w * 0.16, t + h * 0.16]], '#0b0b0e');
    ofPoly([[x + w * 0.16, t + h * 0.04], [x, t + h * 0.1], [x + w * 0.16, t + h * 0.16]], '#0b0b0e');
    ofDot(x, t + h * 0.1, r * 0.04, '#0b0b0e');
    // Boutons dorés
    for (const dy of [0.62, 0.76]) ofDot(x, t + h * dy, r * 0.045, '#e8c15a');
    // Pochette rose
    ofPoly([[x - w * 0.82, t + h * 0.3], [x - w * 0.5, t + h * 0.3], [x - w * 0.58, t + h * 0.2], [x - w * 0.7, t + h * 0.25], [x - w * 0.78, t + h * 0.19]], '#ff5fa2');
    ofLine([[x - w * 0.86, t + h * 0.3], [x - w * 0.46, t + h * 0.3]], '#2c2c35', r * 0.03);
  },
};

// Ce que porte chaque clone (hat : id de chapeau, glasses : objet lunettes, outfit : tenue)
const ENEMY_GEAR = {
  therese: { outfit: CHIC_SUIT },                                // Mecha Thérèse : costume noir chic
  jeje: {},                                                     // Jéjé Blindé : armure méca (branchée dans outfits.js, chargé après)
  walker: { hat: 'cyberhelm' },                                  // Loane : casque cyber
  minival: { hat: 'tophat', glasses: glassesById('valentin') },  // Mini Valentin : comme le grand
  runner: { glasses: ENEMY_GLASSES.capucyber },                  // Capucine : lunettes roses cyber
  shooter: { glasses: ENEMY_GLASSES.monocle },                   // Adélaïde : monocle cyber
  valentin: { hat: 'tophat', glasses: glassesById('valentin') }, // Valentin : haut-de-forme et ses lunettes
};

function buyGlasses(g) {
  if (isGlassesOwned(g) || SAVE.coins < g.price) return false;
  SAVE.coins -= g.price;
  SAVE.glasses.push(g.id);
  markNew('glasses', g.id);
  persist();
  return true;
}

function equipGlasses(id) {
  gearOf('tatoune').glass = id || null;
  persist();
}

function drawGlasses(g, u, flash) {
  ctx.save();
  g.draw(u, typeof flash === 'string' ? flash : flash ? '#ffffff' : null); // texte : teinte (feu, glace)
  ctx.restore();
}

/* Petite icône des lunettes seules dans un canvas (boutique, page Personnages, fenêtre de choix) */
function drawGlassesIcon(canvas, g, size) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = size * dpr; canvas.height = size * dpr;
  canvas.style.width = size + 'px'; canvas.style.height = size + 'px';
  const c = canvas.getContext('2d');
  const saved = ctx;
  ctx = c;
  try {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, size, size);
    const u = size * 0.75 * (g.iconScale || 1); // iconScale : masques plus grands que des lunettes ; les lunettes font environ ±0,6 u de large
    c.translate(size / 2, size / 2 - (g.iconY ?? GL_EYE_Y) * u); // iconY : milieu du dessin (en u)
    drawGlasses(g, u, false);
  } finally {
    ctx = saved;
  }
}
