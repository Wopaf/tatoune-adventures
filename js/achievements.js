'use strict';

/* =====================================================================
 *  Succès : objectifs à long terme, récompensés en pièces et en points
 *  d'amélioration. Un succès terminé reste à « récupérer » dans la page
 *  Succès (pastille sur le bouton du menu).
 * ===================================================================== */

const ach = {
  kills: k => (SAVE.stats.killsByType || {})[k] || 0,
  lvl3: () => PASSIVES.filter(p => passiveLvl(p.id) >= 3).length,
  maxed: () => PASSIVES.filter(p => passiveLvl(p.id) >= p.max).length,
};

// Catégories (ordre d'affichage) ; color : couleur de toutes les cartes de la catégorie
const ACH_CATS = [
  { id: 'start', icon: 'play', name: 'Premiers pas', color: '#22e4ff' },
  { id: 'family', icon: 'skull', name: 'Clones', color: '#ff2e88' },
  { id: 'lair', icon: 'house', name: 'Repère de Valentin', color: '#ffb02e' },
  { id: 'fortune', icon: 'coins', name: 'Fortune', color: '#ffc21f' },
  { id: 'power', icon: 'sparkles', name: 'Améliorations', color: '#7dff6a' },
  { id: 'arsenal', icon: 'swords', name: 'Arsenal et collection', color: '#9b5cff' },
  { id: 'exploits', icon: 'trophy', name: 'Exploits', color: '#3d8bff' },
];

const ACHIEVEMENTS = [];
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

/* Ajoute une série de paliers : chaque palier est un succès à part entière.
 * tiers : [[objectif, pièces, points, options], ...]
 *   options (facultatif) : { boxes: coffres offerts, id: suffixe de l'identifiant (sinon le rang du palier).
 *   Un palier ajouté entre deux paliers existants garde ainsi les identifiants des autres : rien n'est récupérable deux fois.) }
 * Équilibrage : tous les succès réunis donnent environ la moitié des points nécessaires
 * pour monter toutes les améliorations au maximum (coûts : PASSIVES, save.js). */
function achSeries(base, tiers) {
  const { color } = ACH_CATS.find(c => c.id === base.cat);
  tiers.forEach(([goal, coins, gems, opt = {}], i) => {
    ACHIEVEMENTS.push({
      ...base, color,
      id: `${base.id}-${opt.id || i + 1}`,
      tier: tiers.length > 1 ? ROMAN[i] : '',
      goal,
      desc: base.desc(goal),
      reward: { coins, gems, boxes: opt.boxes || 0 },
    });
  });
}

/* ---------- Premiers pas ---------- */
achSeries({
  id: 'tutorial', cat: 'start', icon: 'graduation-cap',
  name: 'Bien préparé',
  desc: () => 'Terminer le didacticiel',
  value: () => SAVE.tutorialDone ? 1 : 0,
}, [[1, 100, 2]]);
achSeries({
  id: 'play-story', cat: 'start', icon: 'book-open',
  name: 'Il était une fois',
  desc: () => 'Jouer une partie en mode Histoire',
  value: () => (SAVE.stats.runs || 0) - (SAVE.stats.survivorRuns || 0), // runs compte les deux modes
}, [[1, 100, 2]]);
achSeries({
  id: 'play-survivor', cat: 'start', icon: 'hourglass',
  name: 'Contre la montre',
  desc: () => 'Jouer une partie en mode Survivor',
  value: () => SAVE.stats.survivorRuns || 0,
}, [[1, 100, 2]]);
achSeries({
  id: 'sandbox', cat: 'start', icon: 'gamepad-2',
  name: 'Salle de jeux',
  desc: () => 'Débloquer le mode Bac à sable',
  value: () => SAVE.sandboxUnlocked ? 1 : 0,
}, [[1, 300, 5]]);

/* ---------- La famille clonée ---------- */
const famille = [
  ['minival', 'Mini Valentin', [[50, 100, 5], [500, 300, 10], [1000, 600, 15]]],
  ['runner', 'Cyber Capucine', [[50, 100, 5], [500, 300, 10], [1000, 600, 15]]],
  ['shooter', 'Adélaïde Boostée', [[50, 120, 5], [500, 350, 10], [1000, 700, 15]]],
  ['therese', 'Mecha Thérèse', [[1, 150, 5], [5, 250, 8, { id: 'b' }], [10, 400, 10, { id: 2 }]]],
  ['jeje', 'Jéjé Blindé', [[1, 150, 5], [5, 250, 8, { id: 'b' }], [10, 400, 10, { id: 2 }]]],
];
for (const [key, name, tiers] of famille) {
  achSeries({
    id: `kill-${key}`, cat: 'family', portrait: key,
    name: `Chasseur de ${name}`,
    desc: g => `Vaincre ${g.toLocaleString('fr-FR')} ${name}`,
    value: () => ach.kills(key),
  }, tiers);
}
achSeries({
  id: 'win', cat: 'family', portrait: 'valentin',
  name: 'Fin du Techno-Sorcier',
  desc: g => g === 1 ? 'Vaincre Valentin le Techno-Sorcier' : `Vaincre ${g} fois Valentin le Techno-Sorcier`,
  value: () => SAVE.stats.wins || 0,
}, [[1, 500, 10], [5, 1200, 20]]);
achSeries({
  id: 'kills', cat: 'family', icon: 'skull',
  name: 'Faucheuse de clones',
  desc: g => `Vaincre ${g.toLocaleString('fr-FR')} ennemis au total`,
  value: () => SAVE.stats.totalKills || 0,
}, [[1000, 200, 5], [5000, 400, 8, { id: 'b' }], [10000, 600, 10, { id: 2 }]]);

/* ---------- Repère de Valentin : les clés USB (dans l'ordre, une par visite, lair.js) et la vraie fin (computer.js) ---------- */
CLUES.forEach((c, i) => achSeries({
  id: `usb-${c.key}`, cat: 'lair', portrait: c.key,
  name: `La clé de ${c.name}`,
  desc: () => `Obtenir la clé USB de ${c.name}`,
  value: () => ((SAVE.clues || 0) > i ? 1 : 0),
}, [[1, 300, 8]]));
achSeries({
  id: 'family-free', cat: 'lair', icon: 'house',
  name: 'Enfin réunis',
  desc: () => 'Libérer ta famille pour de bon',
  value: () => (SAVE.converterOff ? 1 : 0),
}, [[1, 2000, 30]]);

/* ---------- Fortune ---------- */
achSeries({
  id: 'coins', cat: 'fortune', icon: 'coins',
  name: 'Tirelire',
  desc: g => `Obtenir ${g.toLocaleString('fr-FR')} pièces au total`,
  value: () => SAVE.stats.totalCoins || 0,
}, [[1000, 0, 4], [10000, 0, 12]]);

achSeries({
  id: 'boxes', cat: 'fortune', icon: 'gift',
  name: 'Chasseur de coffres',
  desc: g => g === 1 ? 'Ouvrir un coffre' : `Ouvrir ${g} coffres`,
  value: () => SAVE.stats.boxesOpened || 0,
}, [[1, 100, 3], [3, 200, 5], [10, 500, 10]]);

/* ---------- Améliorations ---------- */
achSeries({
  id: 'lvl3-one', cat: 'power', icon: 'trending-up',
  name: 'Ça monte !',
  desc: () => 'Obtenir une amélioration de niveau 3',
  value: ach.lvl3,
}, [[1, 200, 4]]);
achSeries({
  id: 'lvl3-three', cat: 'power', icon: 'biceps-flexed',
  name: 'Triple dose',
  desc: () => 'Obtenir 3 améliorations de niveau 3',
  value: ach.lvl3,
}, [[3, 400, 8]]);
achSeries({
  id: 'lvl3-all', cat: 'power', icon: 'sparkles',
  name: 'Tout en 3',
  desc: () => `Obtenir toutes les améliorations au niveau 3`,
  value: ach.lvl3,
}, [[PASSIVES.length, 1000, 20]]);
achSeries({
  id: 'maxed', cat: 'power', icon: 'crown',
  name: 'Au maximum',
  desc: g => g === 1 ? 'Monter une amélioration au niveau maximum'
    : g >= PASSIVES.length ? 'Monter toutes les améliorations au niveau maximum' : `Monter ${g} améliorations au niveau maximum`,
  value: ach.maxed,
}, [[1, 300, 8], [3, 0, 0, { boxes: 1 }], [PASSIVES.length, 0, 0, { boxes: 3 }]]);

/* ---------- Arsenal et collection ---------- */
achSeries({
  id: 'buy-weapon', cat: 'arsenal', icon: 'shopping-cart',
  name: 'Client fidèle',
  desc: g => g === 1 ? 'Acheter une arme' : `Acheter ${g} armes`,
  value: () => WEAPONS.filter(w => !w.starter && !w.secret && isWeaponUnlocked(w)).length, // armes de la boutique obtenues (pas l'arme secrète)
}, [[1, 200, 4], [3, 500, 10]]);
achSeries({
  id: 'weapons', cat: 'arsenal', icon: 'swords',
  name: 'Arsenal complet',
  desc: () => 'Obtenir toutes les armes',
  value: () => WEAPONS.filter(isWeaponUnlocked).length,
}, [[WEAPONS.length, 1000, 20]]);
achSeries({
  id: 'hats', cat: 'arsenal', icon: 'top-hat',
  name: 'Chapelier',
  desc: g => g >= HATS.length ? 'Obtenir tous les chapeaux' : `Obtenir ${g} chapeaux`,
  value: () => HATS.filter(isHatOwned).length,
}, [[5, 200, 4]]);
achSeries({
  id: 'outfits', cat: 'arsenal', icon: 'shirt',
  name: 'Garde-robe',
  desc: g => g >= OUTFITS.length ? 'Obtenir toutes les tenues' : `Obtenir ${g} tenues`,
  value: () => OUTFITS.filter(isOutfitOwned).length,
}, [[5, 200, 4]]);
achSeries({
  id: 'glasses', cat: 'arsenal', icon: 'glasses',
  name: 'Bigleux',
  desc: g => g >= GLASSES.length ? 'Obtenir toutes les lunettes' : `Obtenir ${g} paires de lunettes`,
  value: () => GLASSES.filter(isGlassesOwned).length,
}, [[5, 200, 4]]);

/* ---------- Exploits ---------- */
achSeries({
  id: 'survive', cat: 'exploits', icon: 'timer',
  name: 'Survivante',
  desc: g => `Survivre ${g} minutes dans une partie`,
  value: () => Math.floor((SAVE.stats.bestTime || 0) / 60),
}, [[10, 250, 5]]);
achSeries({
  id: 'level', cat: 'exploits', icon: 'graduation-cap',
  name: 'Tête bien pleine',
  desc: g => `Atteindre le niveau ${g} dans une partie`,
  value: () => SAVE.stats.bestLevel || 0,
}, [[15, 250, 5]]);
achSeries({
  id: 'level-runs', cat: 'exploits', icon: 'star',
  name: 'Toujours au top',
  desc: g => `Atteindre le niveau ${ACH_LEVEL_RUNS} dans ${g} parties`,
  value: () => SAVE.stats.level15Runs || 0, // compté à la fin de chaque partie (recordRun, save.js)
}, [[3, 400, 8]]);
achSeries({
  id: 'runs', cat: 'exploits', icon: 'repeat',
  name: 'Infatigable',
  desc: g => `Jouer ${g} parties`,
  value: () => SAVE.stats.runs || 0,
}, [[10, 150, 5]]);

/* ---------- État ---------- */
const achDone = a => SAVE.achievements.done.includes(a.id);
const achClaimed = a => SAVE.achievements.claimed.includes(a.id);
const achValue = a => { try { return a.value(); } catch { return 0; } };
const achUnclaimed = () => ACHIEVEMENTS.filter(a => achDone(a) && !achClaimed(a));

// Marque les succès nouvellement terminés (toast sauf au chargement)
let achChecking = false;
function checkAchievements(silent = false) {
  if (achChecking || !SAVE.achievements) return;
  achChecking = true;
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (!achDone(a) && achValue(a) >= a.goal) { SAVE.achievements.done.push(a.id); fresh.push(a); }
  }
  achChecking = false;
  if (!silent && typeof toast === 'function') {
    for (const a of fresh.slice(0, 3)) toast(`${ico('trophy')} Succès terminé : <b>${a.name}${a.tier ? ' ' + a.tier : ''}</b>`, 'ok');
    if (fresh.length > 3) toast(`${ico('trophy')} +${fresh.length - 3} autres succès terminés !`, 'ok');
  }
  refreshAchDot();
}

// Chaque sauvegarde vérifie les succès (achat, fin de partie, etc.)
const persistBeforeAch = persist;
persist = function () {
  if (!achChecking) checkAchievements();
  persistBeforeAch();
};

function refreshAchDot() {
  const d = $('ach-dot');
  if (d) d.classList.toggle('hidden', achUnclaimed().length === 0);
}

function claimAchievement(a, quiet = false) {
  if (!achDone(a) || achClaimed(a)) return false;
  SAVE.achievements.claimed.push(a.id);
  SAVE.coins += a.reward.coins || 0;
  SAVE.gems += a.reward.gems || 0;
  SAVE.boxes += a.reward.boxes || 0; // coffres : à ouvrir depuis le menu principal
  if (!quiet) {
    persist();
    refreshCoins();
    if (a.reward.boxes) refreshMenuChest();
    if (a.reward.coins) bumpWallet('coins');
    if (a.reward.gems) bumpWallet('gems');
    playAchFx(a);
  }
  return true;
}

// Récompense récupérée : grande animation avec les gains (fx.js)
function playAchFx(a) {
  const { coins, gems, boxes } = a.reward;
  playFx({
    color: a.color, long: true, visual: achVisual(a),
    rise: [...(coins ? ['coins'] : []), ...(gems ? ['gem'] : []), ...(boxes ? ['gift'] : [])],
    title: `${coins ? `<span class="ufx-gain coins">${ico('coins')} +${coins.toLocaleString('fr-FR')}</span>` : ''}${gems ? `<span class="ufx-gain gems">${ico('gem')} +${gems}</span>` : ''}${boxes ? `<span class="ufx-gain boxes">${ico('gift')} +${boxes} coffre${boxes > 1 ? 's' : ''}</span>` : ''}`,
    sub: `Succès « ${a.name}${a.tier ? ' ' + a.tier : ''} »`,
  });
}

/* ---------- Page Succès ---------- */
function achVisual(a) {
  if (a.portrait && LOOKS[a.portrait]?.head) return `<img src="${LOOKS[a.portrait].head}" alt="" draggable="false">`;
  return ico(a.icon || 'trophy');
}

function achCardHtml(a) {
  const done = achDone(a), claimed = achClaimed(a);
  const v = Math.min(achValue(a), a.goal);
  const pct = Math.round((v / a.goal) * 100);
  const state = claimed ? 'claimed' : done ? 'ready' : 'locked';
  const reward = `${a.reward.coins ? `<span class="ach-rw coins">${ico('coins')} ${a.reward.coins.toLocaleString('fr-FR')}</span>` : ''}${a.reward.gems ? `<span class="ach-rw gems">${ico('gem')} ${a.reward.gems}</span>` : ''}${a.reward.boxes ? `<span class="ach-rw boxes">${ico('gift')} ${a.reward.boxes} coffre${a.reward.boxes > 1 ? 's' : ''}</span>` : ''}`;
  const action = claimed
    ? `<span class="ach-got">${ico('check')} Obtenu</span>`
    : done
      ? `<button class="ach-claim" data-id="${a.id}">${ico('gift')} Récupérer</button>`
      : `<span class="ach-prog-txt">${v.toLocaleString('fr-FR')} / ${a.goal.toLocaleString('fr-FR')}</span>`;
  return `<div class="ach-card ${state}" style="--ac:${a.color}">
    <span class="ach-gem${a.portrait ? ' portrait' : ''}">${achVisual(a)}</span>
    <div class="ach-info">
      <div class="ach-cat-tag">${ACH_CATS.find(c => c.id === a.cat)?.name || ''}</div>
      <div class="ach-name">${a.name}${a.tier ? ` <em>${a.tier}</em>` : ''}</div>
      <div class="ach-desc">${a.desc}</div>
      <div class="ach-bar"><i style="width:${pct}%"></i></div>
    </div>
    <div class="ach-side">
      <div class="ach-rewards">${reward}</div>
      ${action}
    </div>
  </div>`;
}

function renderAchievements(animate = false) {
  checkAchievements(true);
  renderHistory(animate); // historique des parties, à droite (menu.js)
  const total = ACHIEVEMENTS.length, done = ACHIEVEMENTS.filter(achDone).length;
  $('ach-count').textContent = `${done} / ${total}`;
  $('ach-bar').style.width = `${Math.round((done / total) * 100)}%`;
  // Une section par catégorie, chacune en grille.
  // Dans une catégorie : prêts à récupérer d'abord, puis en cours, puis obtenus.
  const rank = a => (achDone(a) && !achClaimed(a) ? 0 : achClaimed(a) ? 2 : 1);
  $('ach-list').innerHTML = ACH_CATS.map(c => {
    const list = ACHIEVEMENTS.filter(a => a.cat === c.id).map((a, n) => [a, n])
      .sort(([a, n], [b, m]) => rank(a) - rank(b) || n - m).map(([a]) => a);
    const n = list.filter(achDone).length;
    return `<section class="ach-cat" style="--cc:${c.color}">
      <h3>${ico(c.icon)} ${c.name} <small>${n} / ${list.length}</small></h3>
      <div class="ach-grid">${list.map(a => achCardHtml(a)).join('')}</div>
    </section>`;
  }).join('');
  for (const b of $('ach-list').querySelectorAll('.ach-claim')) {
    b.onclick = () => {
      const a = ACHIEVEMENTS.find(x => x.id === b.dataset.id);
      if (a && claimAchievement(a)) renderAchievements(false);
    };
  }
  refreshAchDot();
}


// Au chargement : rattrape les succès déjà remplis par la progression existante, sans toasts
checkAchievements(true);
