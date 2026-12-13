'use strict';

/* =====================================================================
 *  Menu principal, boutique et écrans d'information
 * ===================================================================== */
const SCREENS = {
  menu: $('menu'),
  weaponselect: $('weaponselect'),
  shop: $('shop'),
  character: $('character'),
  codex: $('codex'),
  controls: $('controls'),
  howto: $('howto'),
};

function refreshCoins() {
  for (const el of document.querySelectorAll('.coincount')) el.textContent = SAVE.coins;
}

function refreshRecords() {
  const s = SAVE.stats;
  $('records').textContent = s.runs
    ? `Parties : ${s.runs} · Meilleure vague : ${s.bestWave} · Meilleur temps : ${formatTime(s.bestTime)} · Ennemis tués : ${s.totalKills} · Victoires : ${s.wins || 0}`
    : '';
}

function openScreen(name) {
  state = name;
  if (name === 'menu') { refreshCoins(); refreshRecords(); }
  if (name === 'weaponselect') buildWeaponMenu();
  if (name === 'shop') { openShop(); renderShop(); }
  if (name === 'character') renderCharacter();
  if (name === 'codex') renderCodex();
  showOnly(SCREENS[name]);
  SCREENS[name].scrollTop = 0;
}

/* ---------- Boutique : chez le Brocanteur ---------- */
let shopTab = 'weapons';
let shopSel = { weapons: null, passives: null };

const KEEPER = {
  hello: [
    'Bienvenue, Tatoune ! Fais ton choix, tout est garanti… enfin presque.',
    'Ah, te revoilà ! J\'ai de la nouvelle marchandise.',
    'Les pièces de Valentin valent de l\'or chez moi. Enfin, du métal.',
    'Prends ton temps. Les copies, elles, ne t\'attendront pas.',
  ],
  buy: [
    'Excellent choix ! Et voilà ton bonbon à la menthe.',
    'Marché conclu ! Ta famille sera fière de toi.',
    'Ça va faire mal aux copies, ça !',
    'Bonne affaire ! Reviens quand tu veux.',
  ],
  poor: [
    'Hmm… il te manque quelques pièces. Va donc secouer des copies.',
    'Pas assez de pièces, Tatoune. Je ne fais pas crédit !',
  ],
  maxed: 'Tu as déjà tout ce que je peux t\'offrir là-dessus.',
  owned: 'Celle-là est déjà à toi. Prends-en soin !',
};

function keeperSay(text) {
  const b = $('shop-bubble');
  b.textContent = text;
  b.classList.remove('pop');
  void b.offsetWidth;
  b.classList.add('pop');
}

function shopItems() {
  if (shopTab === 'weapons') {
    return WEAPONS.map(w => {
      const owned = isWeaponUnlocked(w);
      return {
        id: w.id, icon: w.icon, name: w.name, owned,
        sub: owned ? (w.starter ? 'Arme de départ' : 'Débloquée') : w.special,
        price: owned ? null : w.price, data: w,
      };
    });
  }
  return PASSIVES.map(p => {
    const l = passiveLvl(p.id), cost = passiveCost(p);
    return {
      id: p.id, icon: p.icon, name: p.name, owned: cost === null,
      sub: p.per, level: l, max: p.max, price: cost, data: p,
    };
  });
}

const pipsHtml = (l, max) => `<div class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div>`;

function renderShop() {
  refreshCoins();
  for (const t of document.querySelectorAll('[data-shoptab]')) t.classList.toggle('active', t.dataset.shoptab === shopTab);

  const items = shopItems();
  if (!items.find(i => i.id === shopSel[shopTab])) {
    // Sélection par défaut : le premier article encore achetable
    shopSel[shopTab] = (items.find(i => !i.owned) || items[0]).id;
  }

  const list = $('shop-list');
  list.innerHTML = '';
  for (const it of items) {
    const row = document.createElement('div');
    row.className = 'shop-item' + (it.owned ? ' owned' : '') + (it.id === shopSel[shopTab] ? ' sel' : '');
    let price;
    if (it.owned) price = `<span class="si-price done">${it.max ? 'MAX' : '✔'}</span>`;
    else price = `<span class="si-price ${SAVE.coins < it.price ? 'poor' : ''}">🪙 ${it.price}</span>`;
    row.innerHTML = `
      <div class="si-icon">${it.icon}</div>
      <div>
        <div class="si-name">${it.name}</div>
        <div class="si-sub">${it.sub}</div>
        ${it.max ? pipsHtml(it.level, it.max) : ''}
      </div>
      ${price}`;
    row.onclick = () => { shopSel[shopTab] = it.id; renderShop(); };
    list.appendChild(row);
  }

  renderShopDetail(items.find(i => i.id === shopSel[shopTab]));
}

function renderShopDetail(it) {
  const el = $('shop-detail');
  let body = '';
  if (shopTab === 'weapons') {
    const w = it.data;
    const sustained = Math.round((w.damage * w.pellets * w.mag) / (w.mag / w.fireRate + w.reload));
    body = `
      <div class="sd-desc">${w.desc}</div>
      <div class="sd-box stats">${weaponBarsHtml(w)}</div>
      <div class="sd-box">
        <div class="sd-row"><span>Dégâts</span><b>${w.pellets > 1 ? `${w.damage} × ${w.pellets}` : w.damage}</b></div>
        <div class="sd-row"><span>Chargeur</span><b>${w.mag} balles · ${String(w.reload).replace('.', ',')} s</b></div>
        <div class="sd-row"><span>DPS avec recharge</span><b>${sustained}</b></div>
        <div class="sd-row"><span>Spécial</span><b>${w.special}</b></div>
      </div>`;
  } else {
    const p = it.data, l = it.level;
    body = `
      ${pipsHtml(l, p.max).replace('class="pips"', 'class="pips" style="justify-content:center"')}
      <div class="sd-desc">${p.per} par niveau · niveau ${l} / ${p.max}</div>
      <div class="sd-box">
        <div class="sd-row"><span>Actuel</span><b>${l ? p.total(l) : 'aucun bonus'}</b></div>
        ${l < p.max ? `<div class="sd-row next"><span>Après achat</span><b>${p.total(l + 1)}</b></div>` : ''}
      </div>`;
  }

  let action;
  if (it.owned) {
    action = `<button class="sd-buy done" disabled>${it.max ? '✔ Niveau max' : '✔ Déjà débloquée'}</button>`;
  } else {
    const missing = it.price - SAVE.coins;
    action = `<button class="sd-buy" ${missing > 0 ? 'disabled' : ''}>Acheter · 🪙 ${it.price}</button>
      ${missing > 0 ? `<div class="sd-missing">Il te manque ${missing} pièces</div>` : ''}`;
  }

  el.innerHTML = `
    <div class="sd-icon">${it.icon}</div>
    <div class="sd-name">${it.name}</div>
    <div class="sd-tag ${it.owned ? 'ok' : ''}">${shopTab === 'weapons' ? 'Arme' : 'Passif permanent'}</div>
    ${body}
    ${action}`;

  const btn = el.querySelector('.sd-buy:not(.done)');
  if (btn) {
    btn.onclick = () => {
      const ok = shopTab === 'weapons' ? buyWeapon(it.data) : buyPassive(it.data);
      if (ok) {
        keeperSay(pick(KEEPER.buy));
        const wallet = document.querySelector('.shop-wallet');
        wallet.classList.remove('bump'); void wallet.offsetWidth; wallet.classList.add('bump');
        renderShop();
      }
    };
  }
  // Le Brocanteur commente l'article sélectionné
  const sel = el.dataset.sel;
  if (sel !== it.id) {
    el.dataset.sel = it.id;
    if (sel !== undefined) {
      if (it.owned) keeperSay(it.max ? KEEPER.maxed : KEEPER.owned);
      else if (SAVE.coins < it.price) keeperSay(pick(KEEPER.poor));
      else keeperSay(`${it.name} ? Pour toi, ce sera ${it.price} pièces.`);
    }
  }
}

function openShop() {
  keeperSay(pick(KEEPER.hello));
  delete $('shop-detail').dataset.sel;
}

for (const t of document.querySelectorAll('[data-shoptab]')) {
  t.onclick = () => { shopTab = t.dataset.shoptab; renderShop(); };
}

/* ---------- Personnage ---------- */
function charRows(rows) {
  return rows.map(([k, v, bonus]) =>
    `<div><span>${k}</span><b>${v}${bonus ? `<em>${bonus}</em>` : ''}</b></div>`).join('');
}

function renderCharacter() {
  const base = baseStats();
  const S0 = baseStats();
  applyPassives(S0);
  const pct = (v, b) => { const d = Math.round((v / b - 1) * 100); return d ? `(${d > 0 ? '+' : ''}${d}%)` : ''; };
  const plus = (v, b, unit = '') => { const d = +(v - b).toFixed(1); return d ? `(+${String(d).replace('.', ',')}${unit})` : ''; };
  const rerolls = passiveLvl('reroll');

  $('char-stats').innerHTML = charRows([
    ['❤️ PV max', S0.maxHp, plus(S0.maxHp, base.maxHp)],
    ['👟 Vitesse', Math.round(S0.speed), pct(S0.speed, base.speed)],
    ['💥 Dégâts', `×${S0.dmg.toFixed(2)}`, pct(S0.dmg, base.dmg)],
    ['⚙️ Cadence de tir', `×${S0.rate.toFixed(2)}`, pct(S0.rate, base.rate)],
    ['🔄 Temps de rechargement', `×${S0.reloadMult.toFixed(2)}`, pct(S0.reloadMult, base.reloadMult)],
    ['👁️ Chance de critique', `${Math.round(S0.crit * 100)}%`, ''],
    ['🗡️ Dégâts critiques', `×${S0.critMult.toFixed(2).replace('.', ',')}`, ''],
    ['🛡️ Armure', S0.armor, plus(S0.armor, base.armor)],
    ['🌿 Régénération', `${S0.regen.toFixed(1).replace('.', ',')} PV/s`, plus(S0.regen, base.regen)],
    ['🧲 Rayon de collecte', Math.round(S0.magnet), pct(S0.magnet, base.magnet)],
    ['📚 Gain d\'XP', `×${S0.xpMult.toFixed(2)}`, pct(S0.xpMult, base.xpMult)],
    ['💨 Recharge du dash', `${S0.dashCd.toFixed(1).replace('.', ',')} s`, ''],
    ['🎲 Relances par partie', rerolls, plus(rerolls, 0)],
    ['🪙 Bonus de pièces', `+${10 * passiveLvl('greed')}%`, ''],
  ]);

  const s = SAVE.stats;
  const runs = s.runs || 0;
  const wr = s.weaponRuns || {};
  const favId = Object.keys(wr).sort((a, b) => wr[b] - wr[a])[0];
  const fav = favId ? WEAPONS.find(w => w.id === favId) : null;
  const ownedWeapons = WEAPONS.filter(isWeaponUnlocked).length;
  const passiveLevels = PASSIVES.reduce((a, p) => a + passiveLvl(p.id), 0);
  const passiveMax = PASSIVES.reduce((a, p) => a + p.max, 0);

  $('char-history').innerHTML = charRows([
    ['🎮 Parties jouées', runs],
    ['🎩 Victoires contre Valentin', s.wins || 0],
    ['⚡ Prochain combat final', 'Vague ' + SAVE.finalWave],
    ['💀 Ennemis tués (total)', s.totalKills || 0],
    ['👑 Boss vaincus (total)', s.totalBossKills || 0],
    ['⏱️ Temps de jeu total', formatTime(s.totalTime || 0)],
    ['🏆 Partie la plus longue', formatTime(s.bestTime || 0)],
    ['🌊 Vague max', s.bestWave || 0],
    ['⭐ Niveau max', s.bestLevel || 0],
    ['🔪 Max d\'ennemis en 1 partie', s.bestKills || 0],
    ['🪙 Pièces gagnées (total)', s.totalCoins || 0],
    ['💰 Meilleur gain en 1 partie', s.bestCoins || 0],
    ['📈 Moyenne d\'ennemis / partie', runs ? Math.round((s.totalKills || 0) / runs) : 0],
    ['❤️ Arme favorite', fav ? `${fav.icon} ${fav.name} (${wr[favId]})` : '—'],
    ['🔓 Armes débloquées', `${ownedWeapons} / ${WEAPONS.length}`],
    ['🛒 Passifs achetés', `${passiveLevels} / ${passiveMax} niveaux`],
  ]);
}

/* ---------- Boutons ---------- */
$('btn-play').onclick = () => openScreen('weaponselect');
$('btn-character').onclick = () => openScreen('character');
$('btn-shop').onclick = () => openScreen('shop');
$('btn-controls').onclick = () => openScreen('controls');
$('btn-howto').onclick = () => openScreen('howto');
for (const b of document.querySelectorAll('.overlay .back')) b.onclick = () => openScreen('menu');

openScreen('menu');
