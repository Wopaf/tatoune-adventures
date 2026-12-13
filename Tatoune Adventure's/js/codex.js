'use strict';

/* =====================================================================
 *  Encyclopédie : ennemis, armes, améliorations
 *  Tout est généré à partir des données du jeu (ENEMY_TYPES, WEAPONS, UPGRADES),
 *  donc l'encyclopédie reste à jour quand on modifie les stats.
 * ===================================================================== */
const codexEl = document.getElementById('codex');
const codexBody = document.getElementById('codexbody');
let codexTab = 'story';

const stat = (label, value) => `<span>${label} <b>${value}</b></span>`;

function enemyAppearance(key, T) {
  if (T.final) return `Vague ${SAVE.finalWave} (recule d'une vague à chaque victoire)`;
  if (T.boss) return T.appear + ` — sauf à la vague du boss final (${SAVE.finalWave})`;
  const s = SPAWN_TABLE.find(x => x.key === key);
  return s ? `Dès la vague ${s.from}` : '—';
}

function renderCodexEnemies() {
  const items = Object.entries(ENEMY_TYPES).map(([key, T]) => {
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
      <div class="cx-item" style="--rc:${T.color}">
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
    <div class="cx-grid">${items.join('')}</div>`;
}

function renderCodexWeapons() {
  const items = WEAPONS.map(w => {
    const dps = w.damage * w.pellets * w.fireRate;
    // DPS soutenu : on vide le chargeur puis on recharge
    const sustained = (w.damage * w.pellets * w.mag) / (w.mag / w.fireRate + w.reload);
    const stats = [
      stat('Dégâts', w.pellets > 1 ? `${w.damage} × ${w.pellets}` : w.damage),
      stat('Cadence', w.fireRate + ' /s'),
      stat('DPS max', Math.round(dps)),
      stat('DPS avec recharge', Math.round(sustained)),
      stat('Chargeur', w.mag + ' balles'),
      stat('Rechargement', w.reload + ' s'),
      stat('Portée', w.range),
      stat('Vitesse balle', w.speed),
      stat('Dispersion', Math.round(w.spread * 180 / Math.PI) + '°'),
      stat('Perforation', w.pierce),
      stat('Critique', Math.round((0.05 + w.crit) * 100) + '%'),
      stat('Recul', w.knock),
    ];
    if (w.explosion) stats.push(stat('Explosion', w.explosion + ' px'));
    const unlocked = isWeaponUnlocked(w);
    const status = w.starter
      ? '<span class="cx-tag">DÉPART</span>'
      : unlocked ? '<span class="cx-tag">DÉBLOQUÉE</span>' : '<span class="cx-tag">🔒 VERROUILLÉE</span>';
    const unlockNote = w.starter ? '' :
      `<div class="cx-note${unlocked ? ' req' : ''}">🛒 Boutique : ${w.price} pièces</div>`;
    return `
      <div class="cx-item${unlocked ? '' : ' locked'}" style="--rc:${w.color}">
        <div class="cx-visual">${w.icon}</div>
        <div class="cx-info">
          <div class="cx-name">${w.name}${status}</div>
          <div class="cx-desc">${w.desc}</div>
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
    <div class="cx-grid">${items.join('')}</div>`;
}

function renderCodexUpgrades() {
  const order = ['common', 'rare', 'epic', 'legendary', 'synergy'];
  const sections = order.map(rk => {
    const r = RARITIES[rk];
    const list = UPGRADES.filter(u => u.rarity === rk);
    if (!list.length) return '';
    const items = list.map(u => {
      let note = '';
      if (u.reqText) note = `<div class="cx-note req">Nécessite : ${u.reqText}</div>`;
      else if (u.syn) note = `<div class="cx-note">Synergie avec : ${u.syn}</div>`;
      return `
        <div class="cx-item" style="--rc:${r.color}">
          <div class="cx-visual">${u.icon}</div>
          <div class="cx-info">
            <div class="cx-name">${u.name}<span class="cx-tag">${u.max === 1 ? 'Unique' : 'Max ' + u.max}</span></div>
            <div class="cx-desc">${upgradeDesc(u)}</div>
            ${note}
          </div>
        </div>`;
    }).join('');
    return `<div class="cx-section" style="--rc:${r.color}"><h3>${r.label} (${list.length})</h3><div class="cx-grid">${items}</div></div>`;
  });
  return `
    <p class="cx-intro">À chaque niveau, 3 améliorations sont tirées au hasard. Les synergies n'apparaissent qu'une fois leurs conditions remplies.</p>
    ${sections.join('')}`;
}

function renderCodexStory() {
  return `<div class="lore">${LORE.map(s => `<section><h3>${s.title}</h3><p>${s.text}</p></section>`).join('')}</div>`;
}

function renderCodex() {
  for (const t of codexEl.querySelectorAll('.tab')) t.classList.toggle('active', t.dataset.tab === codexTab);
  codexBody.innerHTML =
    codexTab === 'story' ? renderCodexStory() :
    codexTab === 'enemies' ? renderCodexEnemies() :
    codexTab === 'weapons' ? renderCodexWeapons() :
    renderCodexUpgrades();
  codexEl.scrollTop = 0;
  if (codexTab === 'enemies') startEnemyPreviews();
}

// Aperçus animés des ennemis (dessinés comme en jeu)
let previewRaf = 0;
function startEnemyPreviews() {
  cancelAnimationFrame(previewRaf);
  const SIZE = 96;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvases = [...codexBody.querySelectorAll('canvas[data-enemy]')].map(c => {
    c.width = SIZE * dpr;
    c.height = SIZE * dpr;
    c.style.width = SIZE + 'px';
    c.style.height = SIZE + 'px';
    return { c, key: c.dataset.enemy, g: c.getContext('2d') };
  });
  const t0 = performance.now();
  const loop = now => {
    // On s'arrête dès qu'on quitte l'onglet Ennemis
    if (state !== 'codex' || codexTab !== 'enemies' || !canvases[0] || !canvases[0].c.isConnected) return;
    const t = (now - t0) / 1000;
    for (const p of canvases) {
      p.g.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawEnemyPreview(p.g, p.key, SIZE, SIZE, t);
    }
    previewRaf = requestAnimationFrame(loop);
  };
  previewRaf = requestAnimationFrame(loop);
}

for (const t of codexEl.querySelectorAll('.tab')) {
  t.onclick = () => { codexTab = t.dataset.tab; renderCodex(); };
}
// Ouverture / fermeture gérées par menu.js (openScreen)
document.getElementById('opencodex').onclick = () => openScreen('codex');
document.getElementById('closecodex').onclick = () => openScreen('menu');
