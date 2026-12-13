'use strict';

/* =====================================================================
 *  Curseur des interfaces (flèche avec ombre portée), dessiné par la page (et non par le système)
 *  pour que le clic soit animé en douceur : la flèche rétrécit vers sa pointe
 *  quand on appuie, puis revient avec un petit rebond.
 *  - cyan par défaut, blanche au survol d'un élément cliquable, grise avec un
 *    panneau d'interdiction sur un élément désactivé ;
 *  - le type vient du curseur CSS de l'élément survolé (style.css : --cur-default,
 *    --cur-pointer, --cur-no deviennent des images transparentes nommées nc-d / nc-p / nc-n) ;
 *  - tout autre curseur (none en partie, texte, main de déplacement) : la flèche se cache
 *    et le système affiche le sien.
 *  Sans souris (tactile) ou avant le premier mouvement : curseurs CSS normaux.
 * ===================================================================== */
(() => {
  const root = document.documentElement;
  const A = 'M6.5 5.3 Q4 3 4 6.4 L4 19.1 Q4 23.5 7.3 20.6 L7.5 20.5 Q10 18.2 13.4 18.2 L16.1 18.2 Q20.5 18.2 17.3 15.2 Z';
  const el = document.createElement('div');
  el.className = 'neo-cursor';
  el.innerHTML = `
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path class="nc-line" d="${A}" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M6.4 9.5 L6.4 15.5" stroke="#fff" stroke-opacity=".85" stroke-width="1.2" stroke-linecap="round"/>
      <g class="nc-ban">
        <circle cx="23" cy="23" r="6.5" fill="#05060d" stroke="#ff4d5e" stroke-width="2"/>
        <path d="M18.6 27.4 L27.4 18.6" stroke="#ff4d5e" stroke-width="2" stroke-linecap="round"/>
      </g>
    </svg>`;
  document.body.appendChild(el);

  let x = -100, y = -100, inside = false;
  const kindOf = t => {
    if (!(t instanceof Element)) return null;
    const c = getComputedStyle(t).cursor;
    return c.includes('nc-p') ? 'hot' : c.includes('nc-n') ? 'no' : c.includes('nc-d') ? 'def' : null;
  };
  const apply = kind => {
    el.classList.toggle('on', inside && !!kind);
    el.classList.toggle('hot', kind === 'hot');
    el.classList.toggle('no', kind === 'no');
  };

  window.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (!root.classList.contains('dom-cursor')) root.classList.add('dom-cursor');
    x = e.clientX; y = e.clientY; inside = true;
    el.style.transform = `translate3d(${x - 4.5}px, ${y - 4}px, 0)`; // pointe (arrondie) de la flèche en (4.5, 4)
    apply(kindOf(e.target));
  }, { capture: true, passive: true });

  // La page change sous la souris sans qu'elle bouge (changement d'écran, fenêtre ouverte...)
  setInterval(() => { if (inside) apply(kindOf(document.elementFromPoint(x, y))); }, 120);

  document.addEventListener('mouseleave', () => { inside = false; apply(null); });
  window.addEventListener('blur', () => el.classList.remove('down'));
  window.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') el.classList.add('down'); }, true);
  window.addEventListener('pointerup', () => el.classList.remove('down'), true);
  window.addEventListener('pointercancel', () => el.classList.remove('down'), true);
})();
