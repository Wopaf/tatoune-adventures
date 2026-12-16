'use strict';

/* =====================================================================
 *  Page Personnages : onglets « Histoire » et « Survivor »
 *  - Histoire : l'équipement habituel de Tatoune et de Loane ;
 *  - Survivor : un équipement à part, utilisé seulement dans ce mode (SAVE.survivorGear) :
 *    chapeau, tenue, lunettes, et le personnage (la tête) parmi les 7 de HEROES (game.js).
 *  L'onglet choisi est charMode (save.js) : gearOf() renvoie alors l'équipement Survivor,
 *  donc les vitrines, la fenêtre « Personnaliser » et ses listes s'en servent sans autre changement.
 * ===================================================================== */
const HERO_SLOTS = { tatoune: { name: 'Tatoune', role: 'Principal' }, loane: { name: 'Loane', role: 'Acolyte' } };
let heroSlot = 'tatoune'; // personnage dont on choisit la tête dans la fenêtre

// Onglets Histoire / Survivor : vitrines, noms et boutons « Personnage »
function renderCharMode() {
  const surv = charMode === 'survivor';
  for (const t of document.querySelectorAll('[data-charmode]')) t.classList.toggle('active', t.dataset.charmode === charMode);
  $('character').classList.toggle('char-survivor', surv);
  for (const card of document.querySelectorAll('#character .char-card')) {
    const slot = card.dataset.who;
    // Survivor : la vitrine porte son rôle (le personnage choisi peut être n'importe qui)
    card.querySelector('.char-card-name').textContent = surv ? HERO_SLOTS[slot].role : HERO_SLOTS[slot].name;
    card.querySelector('.char-hero').classList.toggle('hidden', !surv);
  }
}
for (const t of document.querySelectorAll('[data-charmode]')) {
  t.onclick = () => { charMode = t.dataset.charmode; renderCharMode(); };
}
for (const b of document.querySelectorAll('.char-hero')) b.onclick = () => { playSfx('click'); openHeroModal(b.dataset.who); };

// La fenêtre : les 7 personnages, celui choisi est marqué
function renderHeroList() {
  const S = HERO_SLOTS[heroSlot], cur = SAVE.survivorGear[heroSlot].hero;
  $('hero-modal-title').innerHTML = `${ico('user')} Personnage de ${S.name} <span class="eq-mode">${ico('hourglass')} Survivor</span>`;
  $('hero-note').textContent = `Seule la tête change : ${S.name} garde son corps, sa tenue, son chapeau et ses lunettes du mode Survivor.`;
  const list = $('hero-list');
  list.innerHTML = '';
  HEROES.forEach((H, i) => {
    const on = H.id === cur;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hat-tile' + (on ? ' on' : '');
    b.style.setProperty('--i', i);
    b.style.setProperty('--gc', H.color);
    // Seulement la tête : ni corps, ni chapeau, ni tenue, ni lunettes
    b.innerHTML = `<span class="ht-icon hero-head"><img src="${LOOKS[H.look].head}" alt="" draggable="false"></span><span class="ht-name">${H.name}</span>`
      + (on ? `<span class="gc-badge">${ico('check')} Choisi</span>` : '');
    b.onclick = () => {
      SAVE.survivorGear[heroSlot].hero = H.id;
      persist();
      $('hero-modal').classList.add('hidden');
      renderCharMode();
      document.querySelector(`.char-hero[data-who="${heroSlot}"]`).focus({ preventScroll: true });
    };
    list.appendChild(b);
  });
}

function openHeroModal(slot) {
  heroSlot = slot;
  renderHeroList();
  showModal('hero-modal');
}
