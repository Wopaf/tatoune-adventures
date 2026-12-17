'use strict';

/* =====================================================================
 *  Grande animation de récompense, au centre de l'écran (style.css, « .ufx »)
 *  Utilisée par : améliorations, achats en boutique, coffres et succès.
 *  Elle ne bloque pas les clics ; la suivante remplace celle en cours.
 * ===================================================================== */
const FX_MS = 1900;      // durée par défaut (celle des animations .ufx)
const FX_LONG_MS = 2600; // version « long » : le temps de lire les gains
let fxTimer = 0;

/* o.color  : couleur de toute la scène
 * o.visual : contenu du losange (HTML, ou élément à y placer)
 * o.title, o.sub : grand texte et texte secondaire (HTML)
 * o.rise   : pictos qui montent (liste de noms) ; sans lui : des flèches
 * o.chevs  : trois grands chevrons au-dessus du losange
 * o.burst  : couleurs des éclats projetés depuis le centre
 * o.long   : reste un peu plus longtemps
 * o.hold   : reste affichée jusqu'à la suivante (coffres)
 * o.parent : élément qui la contient (la page par défaut)
 * o.cls, o.sfx : classe en plus, son (false : aucun son) */
function playFx(o) {
  clearTimeout(fxTimer);
  document.querySelector('.ufx')?.remove();
  const fx = document.createElement('div');
  const rnd = (a, b) => (a + Math.random() * (b - a)).toFixed(2);
  // Ce qui monte : position, taille, vitesse et départ au hasard
  const rise = Array.from({ length: 34 }, (_, i) => {
    const x = (i % 2 ? 1 : -1) * rnd(4, 46);
    const slow = o.hold ? 2.4 : 1;
    const st = `left:${50 + x}%;--s:${rnd(14, 46)}px;--d:${(rnd(.55, 1.05) * slow).toFixed(2)}s;--t:${(rnd(.1, .95) * slow).toFixed(2)}s;--o:${rnd(.35, 1)}`;
    return o.rise ? `<i class="ufx-rise r-${o.rise[i % o.rise.length]}" style="${st}">${ico(o.rise[i % o.rise.length])}</i>` : `<i class="ufx-arrow" style="${st}"></i>`;
  }).join('');
  const sparks = Array.from({ length: 26 }, (_, i) =>
    `<i class="ufx-spark" style="--a:${(i * 360 / 26 + +rnd(-6, 6)).toFixed(1)}deg;--l:${rnd(190, 430)}px;--t:${rnd(.2, .28)}s"></i>`).join('');
  const bits = !o.burst ? '' : Array.from({ length: 56 }, (_, i) => {
    const a = Math.random() * Math.PI * 2, d = +rnd(14, 48);
    return `<i class="ufx-bit${i % 3 ? '' : ' tri'}" style="--x:${(Math.cos(a) * d).toFixed(1)}vw;--y:${(Math.sin(a) * d * .7 - 14).toFixed(1)}vh;--r:${rnd(-900, 900)}deg;--z:${rnd(9, 24)}px;--d:${rnd(1.1, 2)}s;background:${o.burst[i % o.burst.length]}"></i>`;
  }).join('');
  fx.className = 'ufx' + (o.cls ? ' ' + o.cls : '') + (o.hold ? ' hold' : '') + (o.long ? ' long' : '');
  fx.setAttribute('aria-hidden', 'true');
  fx.style.setProperty('--pc', o.color);
  fx.innerHTML = `
    <div class="ufx-rays"></div><div class="ufx-beam"></div>${rise}
    <div class="ufx-core">
      <i class="ufx-wave"></i><i class="ufx-wave w2"></i><i class="ufx-wave w3"></i>${sparks}${bits}
      ${o.chevs ? '<div class="ufx-chevs"><i></i><i></i><i></i></div>' : ''}
      <div class="ufx-gem"><div class="ufx-frame"></div>${typeof o.visual === 'string' ? o.visual : ''}</div>
      <div class="ufx-text"><b>${o.title}</b>${o.sub ? `<small>${o.sub}</small>` : ''}</div>
    </div>
    <div class="ufx-flash"></div>`;
  if (typeof o.visual !== 'string') fx.querySelector('.ufx-gem').appendChild(o.visual);
  (o.parent || document.body).prepend(fx);
  if (o.sfx !== false) playSfx(o.sfx || 'levelup');
  if (!o.hold) fxTimer = setTimeout(() => fx.remove(), o.long ? FX_LONG_MS : FX_MS);
}

/* « débloqué » accordé avec le nom de l'article (d'après son premier mot) */
const FX_FEM = ['casquette', 'couronne', 'toque', 'auréole', 'visière', 'marinière', 'salopette', 'chemise', 'combinaison',
  'armure', 'tenue', 'veste', 'croix', 'lunette', 'étoile', 'cible',
  'cuirasse', 'carapace', 'tunique', 'robe', 'toge', 'exo', 'capuche', 'crête', 'coiffure', 'coiffe', 'gelée', 'soucoupe'];
const FX_FEM_PL = ['lunettes', 'oreilles'], FX_MASC_PL = ['chevrons', 'crochets'];
function unlockedWord(name) {
  const w = name.toLowerCase().split(/[\s-]/)[0];
  return 'débloqué' + (FX_FEM.includes(w) ? 'e' : FX_FEM_PL.includes(w) ? 'es' : FX_MASC_PL.includes(w) ? 's' : '');
}

/* Dessin d'un article dans un canvas (draw = drawHatIcon, drawOutfitIcon…) */
function fxCanvas(draw, item, size = 140) {
  const c = document.createElement('canvas');
  draw(c, item, size);
  return c;
}
