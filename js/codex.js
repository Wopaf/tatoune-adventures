'use strict';

/* =====================================================================
 *  Encyclopédie : ennemis, armes, chapeaux, tenues, atouts
 *  Tout est généré à partir des données du jeu (ENEMY_TYPES, WEAPONS, UPGRADES),
 *  donc l'encyclopédie reste à jour quand on modifie les stats.
 * ===================================================================== */
const codexEl = document.getElementById('codex');
const codexBody = document.getElementById('codexbody');
let codexTab = 'upgrades';

const stat = (label, value) => `<span>${label} <b>${value}</b></span>`;

function enemyAppearance(key, T) {
  if (T.final) return `Vague ${SAVE.finalWave} (recule d'une vague à chaque victoire)`;
  if (T.boss) return T.appear + ` — sauf à la vague du boss final (${SAVE.finalWave})`;
  const s = SPAWN_TABLE.find(x => x.key === key);
  return s ? `Dès la vague ${s.from}` : '—';
}

function renderCodexEnemies() {
  const items = Object.entries(ENEMY_TYPES).filter(([, T]) => !T.ally && !T.dummy).map(([key, T]) => {
    const stats = [
      stat('PV', T.hp),
      stat('Vitesse', T.speed),
      stat('Dégâts contact', T.dmg),
      stat('XP', T.xp),
      stat('Taille', T.r),
    ];
    if (T.ranged || T.boss) stats.push(stat('Dégâts tir', T.bulletDmg));
    if (T.shootEvery) stats.push(stat('Tir toutes les', T.shootEvery + ' s'));
    if (T.ranged) stats.push(stat('Portée', T.range));
    if (T.burst) stats.push(stat('Salve', T.burst + ' projectiles en éventail'));
    if (T.pattern === 'ring') stats.push(stat('Cercle', '14+ projectiles'));
    if (T.pattern === 'charge') stats.push(stat('Charge', `toutes les ${T.chargeEvery} s · vitesse ${T.chargeSpeed}`));
    if (T.pattern === 'final') stats.push(
      stat('Attaques', 'spirale · éventail de ' + T.fanCount + ' · cercles (surcharge)'),
      stat('Téléportation', `toutes les ${T.teleportEvery} s`),
      stat('Renforts', `clones mélangés / ${T.summonEvery} s`),
      stat('Surcharge', 'sous 50% PV'));
    if (T.summonKey) stats.push(stat('Renforts', `${T.summonCount} ${ENEMY_TYPES[T.summonKey].name} / ${T.summonEvery} s`));
    if (T.kbRes !== undefined) stats.push(stat('Recul subi', Math.round(T.kbRes * 100) + '%'));
    return `
      <div class="cx-item cx-enemy" style="--rc:${T.accent || T.color}; --bc:${enemyBorderColor(T)}">
        <div class="cx-visual cx-portrait"><canvas data-enemy="${key}"></canvas></div>
        <div class="cx-info">
          <div class="cx-name">${T.name}${T.boss ? '<span class="cx-tag">BOSS</span>' : ''}</div>
          <div class="cx-desc">${T.desc || ''}</div>
          <div class="cx-stats">${stats.join('')}</div>
          <div class="cx-note req">Apparition : ${enemyAppearance(key, T)}</div>
        </div>
      </div>`;
  });
  return `
    <p class="cx-intro">Stats de base (vague 1). À chaque vague, les PV augmentent (+18% par vague, puis plus vite), les dégâts de +6% et la vitesse légèrement.<br>
    Un boss apparaît toutes les 5 vagues, en alternant Thérèse et Jéjé, avec +60% de PV supplémentaires à chaque nouvelle apparition.<br>
    À la vague ${SAVE.finalWave}, ${ENEMY_TYPES.valentin.name} vient en personne : le battre gagne la partie. Victoires : ${SAVE.stats.wins}.</p>
    <div class="cx-grid wide">${items.join('')}</div>`;
}

/* Contour d'une card d'ennemi : la couleur de son corps.
 * Si le corps est trop sombre pour se voir sur la card : la couleur de son contour s'il en a un
 * (Thérèse, noire → gris clair), sinon la couleur du corps éclaircie (Valentin, violet foncé → violet clair). */
function enemyBorderColor(T) {
  const hex = (T.color || '#ffffff').replace('#', '');
  const full = hex.length === 3 ? hex.split('').map(c => c + c).join('') : hex;
  const [r, g, b] = [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16) / 255);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (lum >= 0.18) return T.color;
  if (T.outline) return T.outline;
  const light = v => Math.round((v + (1 - v) * 0.5) * 255); // moitié chemin vers le blanc
  return `rgb(${light(r)}, ${light(g)}, ${light(b)})`;
}

function renderCodexWeapons() {
  const items = WEAPONS.map(w => {
    const dps = w.damage * w.pellets * w.fireRate;
    // DPS soutenu : on vide le chargeur puis on recharge
    const sustained = (w.damage * w.pellets * w.mag) / (w.mag / w.fireRate + w.reload);
    // Les 6 stats principales sont en barres (comme au choix de l'arme) ; le détail reste en étiquettes
    const stats = [
      stat('DPS max', Math.round(dps)),
      stat('DPS avec recharge', Math.round(sustained)),
      stat('Vitesse tir', w.speed),
      stat('Perforation', w.pierce),
      stat('Critique', Math.round((0.05 + w.crit) * 100) + '%'),
      stat('Recul', w.knock),
    ];
    if (w.explosion) stats.push(stat('Explosion', w.explosion + ' px'));
    const unlocked = isWeaponUnlocked(w);
    // Arme secrète pas encore trouvée : cachée derrière un cadenas (ni nom, ni dessin, ni stats)
    if (w.secret && !unlocked) {
      return `
      <div class="cx-item locked secret">
        <div class="cx-visual cx-secret">${ico('lock')}</div>
        <div class="cx-info">
          <div class="cx-name">Arme secrète<span class="cx-tag gold">${ico('sparkles')} SECRÈTE</span></div>
        </div>
      </div>`;
    }
    const status = (w.secret ? `<span class="cx-tag gold">${ico('sparkles')} SECRÈTE</span>` : '') + (w.starter
      ? '<span class="cx-tag">DÉPART</span>'
      : unlocked ? '<span class="cx-tag">DÉBLOQUÉE</span>' : '<span class="cx-tag off"><svg class="ico i-lock"><use href="#i-lock"/></svg> VERROUILLÉE</span>');
    const unlockNote = w.starter ? '' : w.secret
      ? `<div class="cx-note req">${ico('sparkles')} Arme secrète, trouvée sur l'établi du repère de Valentin</div>`
      : `<div class="cx-note${unlocked ? ' req' : ''}"><svg class="ico i-shopping-cart"><use href="#i-shopping-cart"/></svg> Boutique : ${w.price} pièces</div>`;
    return `
      <div class="cx-item${unlocked ? '' : ' locked'}" data-nk="weapons" data-nid="${w.id}" style="--rc:${w.color}">
        <div class="cx-visual">${weaponIcon(w)}</div>
        <div class="cx-info">
          <div class="cx-name">${w.name}${status}</div>
          <div class="cx-desc">${w.desc}</div>
          <div class="stats cx-bars">${weaponBarsHtml(w, true)}</div>
          <div class="cx-stats">${stats.join('')}</div>
          <div class="cx-note req">${w.special}</div>
          ${unlockNote}
        </div>
      </div>`;
  });
  const count = WEAPONS.filter(isWeaponUnlocked).length;
  return `
    <p class="cx-intro">Armes débloquées : ${count} / ${WEAPONS.length}. « DPS avec recharge » = dégâts par seconde en vidant le chargeur puis en rechargeant, si toutes les balles touchent.<br>
    La critique inclut les 5% de base du personnage (dégâts critiques ×1,5). Recharge automatique après ${RELOAD_IDLE_DELAY} s sans tirer.</p>
    <div class="cx-grid weapons">${items.join('')}</div>`;
}

/* Atouts : menu des catégories à gauche, atouts de la catégorie choisie à droite (2 par rangée) */
const PERK_CATS = { all: { label: 'Tous', icon: 'star', color: '#3d8bff' }, ...UPGRADE_TYPES };
let codexPerkType = 'all';
// « Tous » : rangés par type, dans l'ordre du menu
const perksOf = type => (type === 'all' ? Object.keys(UPGRADE_TYPES).flatMap(perksOf) : UPGRADES.filter(u => u.type === type));

function renderCodexUpgrades() {
  const cats = Object.entries(PERK_CATS).map(([type, T]) => `
      <button class="cx-cat" data-perk-type="${type}" style="--rc:${T.color}">${ico(T.icon)}<span>${T.label}</span><b>${perksOf(type).length}</b></button>`);
  return `
    <p class="cx-intro">À chaque niveau, tu choisis d'abord une catégorie parmi 3, puis un atout parmi 3 de cette catégorie. Leur couleur indique leur type. Feu, glace ou électrique : un seul élément par partie, le premier choisi écarte les deux autres.</p>
    <div class="cx-perks">
      <nav class="cx-cats" aria-label="Catégories d'atouts">${cats.join('')}</nav>
      <div class="cx-perk-list" id="cx-perk-list"></div>
    </div>`;
}

function showPerkType(type) {
  codexPerkType = type;
  for (const b of codexBody.querySelectorAll('.cx-cat')) {
    const on = b.dataset.perkType === type;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  }
  $('cx-perk-list').innerHTML = perksOf(type).map(u => `
        <div class="cx-item cx-perk" style="--rc:${UPGRADE_TYPES[u.type].color}">
          <div class="cx-visual">${upgradeIcon(u)}</div>
          <div class="cx-info">
            <div class="cx-name">${u.name}<span class="cx-tag">${u.max === 1 ? 'Unique' : 'Max ' + u.max}</span></div>
            <div class="cx-desc">${upgradeDesc(u)}</div>
          </div>
        </div>`).join('');
}

function renderCodexHats() {
  const owned = HATS.filter(isHatOwned).length;
  const secrets = HATS.filter(h => !isHatKnown(h)).length;
  const items = HATS.map(h => {
    if (!isHatKnown(h)) {
      return `
      <div class="cx-item locked secret">
        <div class="cx-visual cx-secret">?</div>
        <div class="cx-info">
          <div class="cx-name">Chapeau secret</div>
        </div>
      </div>`;
    }
    const have = isHatOwned(h);
    const tag = have ? `<span class="cx-tag">${ico('check')} POSSÉDÉ</span>` : '';
    return `
      <div class="cx-item" data-nk="hats" data-nid="${h.id}" style="--rc:#3d8bff">
        <div class="cx-visual"><canvas data-hat="${h.id}"></canvas></div>
        <div class="cx-info">
          <div class="cx-name">${h.name}${tag}</div>
        </div>
      </div>`;
  });
  return `
    <p class="cx-intro">Chapeaux obtenus : <b>${owned} / ${HATS.length}</b> · Chapeaux secrets encore à découvrir : <b>${secrets}</b><br>
    ${SHOP_HAT_IDS.length} chapeaux sont vendus dans la boutique. Les ${HATS.length - SHOP_HAT_IDS.length} autres ne se trouvent que dans les coffres lâchés par les boss.</p>
    <div class="cx-grid compact">${items.join('')}</div>`;
}

function renderCodexOutfits() {
  const owned = OUTFITS.filter(isOutfitOwned).length;
  const secrets = OUTFITS.filter(o => !isOutfitKnown(o)).length;
  const items = OUTFITS.map(o => {
    if (!isOutfitKnown(o)) {
      return `
      <div class="cx-item locked secret">
        <div class="cx-visual cx-secret">?</div>
        <div class="cx-info">
          <div class="cx-name">Tenue secrète</div>
        </div>
      </div>`;
    }
    const have = isOutfitOwned(o);
    const tag = have ? `<span class="cx-tag">${ico('check')} POSSÉDÉE</span>` : '';
    return `
      <div class="cx-item" data-nk="outfits" data-nid="${o.id}" style="--rc:#3d8bff">
        <div class="cx-visual"><canvas data-outfit="${o.id}"></canvas></div>
        <div class="cx-info">
          <div class="cx-name">${o.name}${tag}</div>
        </div>
      </div>`;
  });
  return `
    <p class="cx-intro">Tenues obtenues : <b>${owned} / ${OUTFITS.length}</b> · Tenues secrètes encore à découvrir : <b>${secrets}</b><br>
    ${SHOP_OUTFIT_IDS.length} tenues sont vendues dans la boutique. Les ${OUTFITS.length - SHOP_OUTFIT_IDS.length - 1} autres ne se trouvent que dans les coffres lâchés par les boss.</p>
    <div class="cx-grid compact">${items.join('')}</div>`;
}

function renderCodexGlasses() {
  const secrets = GLASSES.filter(g => !isGlassesKnown(g)).length;
  const items = GLASSES.map(g => {
    if (!isGlassesKnown(g)) {
      return `
      <div class="cx-item locked secret">
        <div class="cx-visual cx-secret">?</div>
        <div class="cx-info">
          <div class="cx-name">Lunettes secrètes</div>
        </div>
      </div>`;
    }
    const have = isGlassesOwned(g);
    const tag = have ? `<span class="cx-tag">${ico('check')} POSSÉDÉES</span>` : '';
    return `
      <div class="cx-item" data-nk="glasses" data-nid="${g.id}" style="--rc:#3d8bff">
        <div class="cx-visual"><canvas data-glasses="${g.id}"></canvas></div>
        <div class="cx-info">
          <div class="cx-name">${g.name}${tag}</div>
        </div>
      </div>`;
  });
  return `
    <p class="cx-intro">Lunettes et masques obtenus : <b>${GLASSES.filter(isGlassesOwned).length} / ${GLASSES.length}</b> · Encore à découvrir : <b>${secrets}</b><br>
    ${SHOP_GLASSES_IDS.length} paires sont vendues dans la boutique. Les ${GLASSES.length - SHOP_GLASSES_IDS.length - 1} autres ne se trouvent que dans les coffres lâchés par les boss.</p>
    <div class="cx-grid compact">${items.join('')}</div>`;
}

/* Code secret : 4 clés USB, secrètes tant qu'elles n'ont pas été remises dans le repère de Valentin */
function renderCodexRiddle() {
  const found = SAVE.clues || 0;
  const items = CLUES.map((c, i) => {
    if (i >= found) {
      return `
      <div class="cx-item locked secret cx-clue-locked">
        <div class="cx-visual cx-secret">?</div>
        <div class="cx-info">
          <div class="cx-name">Clé USB n°${i + 1}</div>
          <div class="cx-note">Bats Valentin et libère ta famille dans son repère pour l'obtenir.</div>
        </div>
      </div>`;
    }
    const T = familyType(c.key);
    return `
      <div class="cx-item cx-clue" data-nk="riddle" data-nid="${i}" style="--rc:${enemyBorderColor(T)}">
        <div class="cx-visual cx-portrait"><img src="${LOOKS[c.key].head}" alt="" draggable="false"></div>
        <div class="cx-info">
          <div class="cx-name">Clé USB n°${i + 1}<span class="cx-tag">${c.name}</span></div>
          <div class="cx-clue-text usb-line">${USB_SVG} Morceau du code : <span class="usb-part">${c.part}</span></div>
        </div>
      </div>`;
  });
  return `
    <p class="cx-intro">Clés USB récupérées : <b>${found} / ${CLUES.length}</b> · Code : <b class="usb-sofar">${usbCodeSoFar(found)}</b><br>
    Tant que le Convertisseur convex temporel fonctionne, Valentin remonte le temps après chaque défaite.
    À chaque victoire, un membre de ta famille te donne une clé USB avec un morceau du code de son ordinateur.</p>
    <div class="cx-grid riddle">${items.join('')}</div>`;
}

/* Pastilles orange : bouton Encyclopédie du menu et onglets Armes / Chapeaux / Tenues / Lunettes */
function refreshNewDots() {
  for (const d of document.querySelectorAll('[data-new-for]')) {
    const k = d.dataset.newFor;
    d.classList.toggle('hidden', !hasNew(k === 'all' ? null : k));
  }
}

function renderCodex() {
  for (const t of codexEl.querySelectorAll('.tab')) t.classList.toggle('active', t.dataset.tab === codexTab);
  codexBody.innerHTML =
    codexTab === 'enemies' ? renderCodexEnemies() :
    codexTab === 'weapons' ? renderCodexWeapons() :
    codexTab === 'hats' ? renderCodexHats() :
    codexTab === 'outfits' ? renderCodexOutfits() :
    codexTab === 'glasses' ? renderCodexGlasses() :
    codexTab === 'riddle' ? renderCodexRiddle() :
    renderCodexUpgrades();
  if (codexTab === 'upgrades') {
    showPerkType(codexPerkType);
    for (const b of codexBody.querySelectorAll('.cx-cat')) b.onclick = () => { showPerkType(b.dataset.perkType); codexEl.scrollTop = 0; };
  }
  codexEl.scrollTop = 0;
  if (codexTab === 'enemies') startEnemyPreviews();
  // Icônes des chapeaux connus
  for (const c of codexBody.querySelectorAll('canvas[data-hat]')) drawHatIcon(c, hatById(c.dataset.hat), 60);
  for (const c of codexBody.querySelectorAll('canvas[data-outfit]')) drawOutfitIcon(c, outfitById(c.dataset.outfit), 60);
  for (const c of codexBody.querySelectorAll('canvas[data-glasses]')) drawGlassesIcon(c, glassesById(c.dataset.glasses), 60);
  // Nouveautés : pastille orange sur la carte, retirée au survol (avec un « blop »)
  for (const card of codexBody.querySelectorAll('[data-nk]')) {
    const { nk, nid } = card.dataset;
    if (!isNew(nk, nid)) continue;
    card.classList.add('has-new');
    card.insertAdjacentHTML('beforeend', '<span class="new-dot" title="Nouveau !"></span>');
    card.addEventListener('mouseenter', () => {
      playSfx('blop');
      clearNew(nk, nid);
      card.classList.remove('has-new');
      card.querySelector('.new-dot')?.remove();
      refreshNewDots();
    }, { once: true });
  }
  refreshNewDots();
}

// Aperçus des ennemis (dessinés comme en jeu) : immobiles, animés seulement au survol de leur carte
let previewRaf = 0;
function startEnemyPreviews() {
  cancelAnimationFrame(previewRaf);
  const SIZE = 140; // garder en phase avec .cx-portrait (style.css)
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  for (const c of codexBody.querySelectorAll('canvas[data-enemy]')) {
    c.width = c.height = SIZE * dpr;
    c.style.width = c.style.height = SIZE + 'px';
    const g = c.getContext('2d'), card = c.closest('.cx-item');
    const draw = t => { g.setTransform(dpr, 0, 0, dpr, 0, 0); drawEnemyPreview(g, c.dataset.enemy, SIZE, SIZE, t); };
    draw(0);
    let time = 0; // l'animation reprend là où elle s'est arrêtée
    card.addEventListener('mouseenter', () => {
      cancelAnimationFrame(previewRaf);
      let lastDraw = performance.now();
      const loop = now => {
        if (!c.isConnected || state !== 'codex' || !card.matches(':hover')) return;
        previewRaf = requestAnimationFrame(loop);
        if (now - lastDraw < PREVIEW_MS) return; // 30 images par seconde (menu.js)
        time += Math.min(.1, (now - lastDraw) / 1000);
        lastDraw = now;
        draw(time);
      };
      previewRaf = requestAnimationFrame(loop);
    });
  }
}

for (const t of codexEl.querySelectorAll('.tab')) {
  t.onclick = () => {
    const prev = codexTab;
    codexTab = t.dataset.tab;
    renderCodex();
    tabSlide(codexBody, codexEl.querySelectorAll('.tab'), b => b.dataset.tab === prev, b => b === t);
  };
}
// Ouverture / fermeture gérées par menu.js (openScreen)
document.getElementById('opencodex').onclick = () => openScreen('codex');
document.getElementById('closecodex').onclick = () => openScreen('menu');
