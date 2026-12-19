'use strict';

/* =====================================================================
 *  Page Personnages : onglets « Histoire » et « Survivor »
 *  - Histoire : l'équipement habituel de Tatoune et de Loane ;
 *  - Survivor : un équipement à part, utilisé seulement dans ce mode (SAVE.survivorGear) :
 *    chapeau, tenue, lunettes, et le personnage (la tête) parmi les 7 de HEROES (game.js),
 *    choisi dans la fenêtre d'équipement (rangée de têtes, menu.js).
 *  L'onglet choisi est charMode (save.js) : gearOf() renvoie alors l'équipement Survivor,
 *  donc les vitrines, la fenêtre « Personnaliser » et ses listes s'en servent sans autre changement.
 * ===================================================================== */
const HERO_SLOTS = { tatoune: { name: 'Tatoune', role: 'Principal' }, loane: { name: 'Loane', role: 'Acolyte' } };

// Onglets Histoire / Survivor : vitrines et noms
function renderCharMode() {
  const surv = charMode === 'survivor';
  for (const t of document.querySelectorAll('[data-charmode]')) t.classList.toggle('active', t.dataset.charmode === charMode);
  $('character').classList.toggle('char-survivor', surv);
  for (const card of document.querySelectorAll('#character .char-card')) {
    const slot = card.dataset.who;
    // Survivor : la vitrine porte son rôle (le personnage choisi peut être n'importe qui)
    card.querySelector('.char-card-name').textContent = surv ? HERO_SLOTS[slot].role : HERO_SLOTS[slot].name;
  }
}
for (const t of document.querySelectorAll('[data-charmode]')) {
  t.onclick = () => { charMode = t.dataset.charmode; renderCharMode(); };
}

/* « Personnaliser » (bouton ou vitrine, menu.js) : ouvre directement la fenêtre d'équipement.
 * En mode Survivor, on y choisit aussi le personnage (rangée de têtes sous la vitrine, menu.js). */
function openCustomize(slot) { openEquipModal(slot); }
