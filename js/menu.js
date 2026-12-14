'use strict';

/* =====================================================================
 *  Menu principal, boutique et écrans d'information
 * ===================================================================== */
const SCREENS = {
  menu: $('menu'),
  modeselect: $('modeselect'),
  weaponselect: $('weaponselect'),
  shop: $('shop'),
  character: $('character'),
  codex: $('codex'),
  help: $('help'),
  achievements: $('achievements'),
  login: $('login'),
  start: $('start'),
};

function refreshCoins() {
  for (const el of document.querySelectorAll('.coincount')) el.textContent = SAVE.coins;
  for (const el of document.querySelectorAll('.gemcount')) el.textContent = SAVE.gems;
}

/* Lien cadeau : ouvrir le jeu avec ?cadeau=coffres donne 2 coffres, une seule fois par compte.
 * Appliqué une fois la synchro en ligne terminée, sinon la sauvegarde en ligne l'écraserait. */
const GIFTS = { coffres: { boxes: 2, text: '2 coffres de boss offerts ! Ouvre-les dans la page Personnages.' } };
let syncDone = false;
function applyGiftLink() {
  const params = new URLSearchParams(location.search);
  const id = params.get('cadeau');
  if (!id || !syncDone || !hasAccount()) return;
  params.delete('cadeau'); // le lien ne sert qu'une fois
  history.replaceState(null, '', location.pathname + (params.size ? '?' + params : '') + location.hash);
  const gift = GIFTS[id];
  SAVE.gifts = Array.isArray(SAVE.gifts) ? SAVE.gifts : [];
  if (!gift || SAVE.gifts.includes(id)) return;
  SAVE.gifts.push(id);
  SAVE.boxes += gift.boxes;
  persist();
  toast(`${ico('gift')} ${gift.text}`, 'ok');
}

function openScreen(name) {
  if (name !== 'menu' || state !== 'menu') $('test-tools').classList.add('hidden'); // outils de test : cachés en quittant le menu
  state = name;
  playMusic('menu'); // tous les écrans ouverts ici font partie du menu
  if (name === 'menu') { fullscreenHintOnce(); applyGiftLink(); refreshCoins(); refreshMenuChest(); refreshNewDots(); renderScoreboard(); if (typeof refreshAchDot === 'function') refreshAchDot(); }
  if (name === 'modeselect') { buildModeMenu(); $('tc-done').classList.toggle('hidden', !SAVE.tutorialDone); } // modes.js, tutorial.js
  if (name === 'weaponselect') { const m = modeById(gameMode); $('ws-mode').innerHTML = `${ico(m.icon)} ${m.name}`; $('ws-mode').style.setProperty('--mc', m.color); }
  if (name === 'weaponselect') { buildWeaponMenu(); $('weapons').scrollLeft = 0; requestAnimationFrame(refreshWeaponNav); } // après l'affichage de l'écran
  if (name === 'shop') renderShop(true);
  closeModals();
  if (name === 'character') { renderUpgrades(true); renderCharacter(true); renderGadgetButton(); renderReticleButton(); startCharacterPreview(); }
  if (name === 'codex') renderCodex();
  if (name === 'help') renderHelp();
  if (name === 'achievements') renderAchievements(true);
  if (name === 'login') openLogin();
  showOnly(SCREENS[name]);
  SCREENS[name].scrollTop = 0;
}

/* ---------- Tableaux des scores (menu principal) ----------
 * Un seul tableau à la fois : « Classement » (en ligne) par défaut, « Mes scores » via le bouton de l'en-tête,
 * Le classement ne montre que le mode Survivor ; « Mes scores » a un onglet Histoire et un onglet Survivor. */
const sbMode = { mine: 'story', global: 'survivor' }; // mode affiché dans chaque tableau
let sbReq = 0; // ignore les réponses d'un ancien chargement du classement

const fmtScore = n => Math.floor(n).toLocaleString('fr-FR');
const escHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function sbRowHtml(rank, who, wave, time, score, cls = '') {
  const top = rank <= 3 ? ` top${rank}` : '';
  return `<div class="sb-row${top} ${cls}"><span class="sb-rank">${rank}</span><span class="sb-who">${who}</span>
    <span>${wave ?? '—'}</span><span>${time != null ? formatTime(time) : '—'}</span><span class="sb-score">${fmtScore(score)}</span></div>`;
}

// Places libres : cartes vides numérotées (la liste affiche toujours au moins SCORE_KEEP lignes)
function sbEmptyRows(from, to) {
  let h = '';
  for (let i = from; i <= to; i++) {
    h += `<div class="sb-row empty"><span class="sb-rank">${i}</span><span class="sb-who">—</span><span>—</span><span>—</span><span class="sb-score">—</span></div>`;
  }
  return h;
}

const sbBoard = id => document.querySelector(`.scoreboard[data-board="${id}"]`);
const TROPHY = ' <svg class="ico i-trophy"><use href="#i-trophy"/></svg>';

function renderScoreboard() {
  $('sb-account').textContent = playerName();
  syncAllScores(); // renvoie un score resté en attente (hors ligne)
  renderMyScores();
  renderGlobalScores();
  showBoard('global');
}

// Affiche un tableau à la place de l'autre
function showBoard(id) {
  for (const b of ['mine', 'global']) sbBoard(b).classList.toggle('hidden', b !== id);
}

// Prépare un tableau : onglet actif, intitulé de la 3e colonne ; renvoie sa liste et son pied
function sbPrepare(id) {
  const el = sbBoard(id), mode = sbMode[id];
  for (const t of el.querySelectorAll('[data-mode]')) t.classList.toggle('active', t.dataset.mode === mode);
  el.querySelector('.sb-c3').textContent = mode === 'survivor' ? 'Ennemis' : 'Vague';
  return { mode, list: el.querySelector('.sb-list'), foot: el.querySelector('.sb-foot') };
}

function renderMyScores() {
  const { mode, list, foot } = sbPrepare('mine');
  const surv = mode === 'survivor';
  const sc = surv ? SAVE.survivorScores : SAVE.scores;
  list.innerHTML = sc.map((s, i) => {
    const w = WEAPONS.find(x => x.id === s.weapon);
    const d = new Date(s.date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
    return sbRowHtml(i + 1, `${w ? weaponIcon(w) + ' ' + w.name : '—'}${s.won ? TROPHY : ''}<small>${d}</small>`,
      surv ? s.kills : s.wave, s.time, s.score);
  }).join('') + sbEmptyRows(sc.length + 1, SCORE_KEEP);
  foot.textContent = sc.length ? `Tes ${SCORE_KEEP} meilleures parties en mode ${surv ? 'Survivor' : 'Histoire'}.`
    : surv ? 'Aucune partie Survivor pour l\'instant. Tiens le plus longtemps possible !'
    : 'Aucune partie terminée pour l\'instant. Lance une partie pour inscrire ton premier score !';
}

function renderGlobalScores() {
  const { mode, list, foot } = sbPrepare('global');
  const surv = mode === 'survivor';
  const req = ++sbReq;
  // Dans tous les cas (pas configuré, chargement, erreur), la liste garde ses 10 cartes vides
  // et le message passe sous la liste
  list.innerHTML = sbEmptyRows(1, SCORE_KEEP);
  if (!globalEnabled()) {
    foot.textContent = 'Le classement n\'est pas encore configuré (voir FIREBASE.md).';
    return;
  }
  foot.textContent = 'Chargement du classement…';
  syncGlobalScore(mode).catch(() => {})
    .then(() => fetchGlobalScores(mode))
    .then(({ rows, key, me }) => {
      if (req !== sbReq) return;
      let html = rows.map((r, i) => sbRowHtml(i + 1, escHtml(r.name || 'Anonyme') + (r.won ? TROPHY : ''),
        surv ? r.kills : r.wave, r.time, r.score, r.key === key ? 'me' : '')).join('') + sbEmptyRows(rows.length + 1, SCORE_KEEP);
      if (me) html += sbRowHtml(me.rank, escHtml(me.name) + '<small>toi</small>', null, null, me.score, 'me sep');
      list.innerHTML = html;
      foot.textContent = !rows.length ? 'Personne n\'a encore de score. Sois le premier !'
        : SAVE[BOARDS[mode].sent]
        ? 'Mode Survivor. Ton meilleur score est envoyé automatiquement à la fin de chaque partie.'
        : `Termine une partie ${surv ? 'Survivor' : 'Histoire'} pour entrer dans le classement.`;
    })
    .catch(err => {
      if (req !== sbReq) return;
      // Erreur HTTP (403, 404…) : Firebase répond mais refuse ; sinon : pas de réseau
      foot.textContent = /\d{3}/.test(err && err.message)
        ? 'Classement indisponible pour le moment : Firebase refuse l\'accès (voir FIREBASE.md).'
        : 'Impossible de joindre le classement. Vérifie ta connexion internet.';
    });
}

for (const t of sbBoard('mine').querySelectorAll('[data-mode]')) {
  t.onclick = () => { sbMode.mine = t.dataset.mode; renderMyScores(); };
}
for (const b of document.querySelectorAll('.sb-swap')) {
  b.onclick = () => {
    showBoard(b.dataset.show);
  };
}
$('sb-switch').onclick = () => openScreen('login');

/* ---------- Compte : choix du pseudo (première connexion ou changement) ---------- */
let loginConfirm = null; // clé d'un compte existant, en attente de confirmation

function openLogin() {
  const input = $('login-name');
  // Ancienne sauvegarde : on propose le pseudo déjà utilisé (sauf le pseudo automatique « JoueurXXXX »)
  input.value = SAVE.name && !/^Joueur\d{4}$/.test(SAVE.name) ? SAVE.name : '';
  $('login-cancel').classList.toggle('hidden', !hasAccount());
  loginMsg('');
  loginConfirm = null;
  setTimeout(() => input.focus(), 50);
}

function loginMsg(text, err = false) {
  const m = $('login-msg');
  m.textContent = text;
  m.classList.toggle('err', err);
}

$('login-form').onsubmit = async e => {
  e.preventDefault();
  const name = cleanName($('login-name').value);
  if (name.length < NAME_MIN) return loginMsg(`Ton pseudo doit faire au moins ${NAME_MIN} caractères.`, true);
  const key = accountKey(name);
  const go = $('login-go');
  let existing = loginConfirm === key ? true : null;
  if (key !== SAVE.account && existing === null) {
    go.disabled = true;
    loginMsg('Vérification du pseudo…');
    const found = await findAccount(name);
    go.disabled = false;
    if (found && found.exists) {
      // Pas de mot de passe : un pseudo déjà pris = « c'est moi » après confirmation
      loginConfirm = key;
      return loginMsg(`Le compte « ${found.name} » existe déjà. Si c'est le tien, clique encore sur « C'est parti » pour retrouver sa progression. Sinon, choisis un autre pseudo.`);
    }
    existing = found ? false : null; // null : base injoignable
  }
  go.disabled = true;
  loginMsg('Chargement du compte…');
  // Changement de compte : on termine d'abord d'envoyer la progression de l'ancien
  if (hasAccount() && key !== SAVE.account) await cloudPush().catch(() => {});
  await login(name, existing);
  go.disabled = false;
  openScreen('menu');
};
$('login-name').addEventListener('input', () => { loginConfirm = null; loginMsg(''); });
$('login-name').addEventListener('keydown', e => e.stopPropagation());
$('login-cancel').onclick = () => openScreen('menu');

/* ---------- Boutique ---------- */
let shopTab = 'weapons';
let shopSel = { weapons: null, hats: null, outfits: null, glasses: null, reticles: null, chests: null };

const SHOP_INTRO = {
  weapons: 'Les armes achetées sont débloquées pour toujours : choisis-les au lancement d\'une partie.',
  hats: `Purement esthétiques, visibles en jeu. ${HATS.length - SHOP_HAT_IDS.length} autres chapeaux, secrets, se trouvent uniquement dans les coffres de boss.`,
  outfits: `Changent l'apparence du corps de Tatoune, en jeu. ${OUTFITS.length - SHOP_OUTFIT_IDS.length - 1} autres tenues, secrètes, se trouvent uniquement dans les coffres de boss.`,
  glasses: `Purement esthétiques, visibles en jeu. ${GLASSES.length - SHOP_GLASSES_IDS.length - 1} autres paires, secrètes, se trouvent uniquement dans les coffres de boss.`,
  chests: 'Chaque coffre contient un chapeau, une tenue ou des lunettes que tu n\'as pas encore, secrets compris, et des pièces.',
  reticles: 'Change la forme de ton curseur de visée en jeu. Il prend toujours la couleur de ton arme et devient rouge quand tu touches.',
};

// Petit message de confirmation en bas de l'écran
function toast(html, kind = '') {
  const box = $('toasts');
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.innerHTML = html.replace(/^(<svg[\s\S]*?<\/svg>)?\s*([\s\S]*)$/, '$1<span>$2</span>'); // picto à gauche, texte à côté
  box.appendChild(t);
  setTimeout(() => t.classList.add('out'), 2200);
  setTimeout(() => t.remove(), 2600);
}

// Petit rebond du porte-monnaie de la page ouverte
function bumpWallet(which) {
  // Compteur de la page, et celui de la fenêtre ouverte s'il y en a un
  for (const el of document.querySelectorAll(`#${state} .wallet-chip.${which}, .modal:not(.hidden) .wallet-chip.${which}`)) {
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  }
}

function shopItems() {
  if (shopTab === 'weapons') {
    return WEAPONS.map(w => {
      const owned = isWeaponUnlocked(w);
      return {
        id: w.id, iconHtml: weaponIcon(w), name: w.name, owned,
        sub: owned ? (w.starter ? 'Arme de départ' : 'Débloquée') : w.special,
        price: owned ? null : w.price, data: w,
      };
    });
  }
  if (shopTab === 'hats') {
    return HATS.filter(h => h.shop).map(h => {
      const owned = isHatOwned(h);
      return {
        id: h.id, icon: h.icon, name: h.name, owned,
        sub: SAVE.hat === h.id ? 'Équipé' : '', // seulement l'état « équipé »
        price: owned ? null : h.price, data: h,
      };
    });
  }
  if (shopTab === 'glasses') {
    return GLASSES.filter(g => g.shop).map(g => {
      const owned = isGlassesOwned(g);
      return {
        id: g.id, name: g.name, owned,
        sub: SAVE.glass === g.id ? 'Portées' : '',
        price: owned ? null : g.price, data: g,
      };
    });
  }
  if (shopTab === 'reticles') {
    return RETICLES.map(r => {
      const owned = isReticleOwned(r);
      return {
        id: r.id, name: r.name, owned,
        sub: owned && equippedReticle() === r ? 'Équipé' : '',
        price: owned ? null : r.price, data: r,
      };
    });
  }
  if (shopTab === 'chests') return CHEST_PACKS.map(p => ({ id: p.id, name: p.name, owned: false, price: p.price, data: p }));
  // Tenues
  return OUTFITS.filter(o => o.shop).map(o => {
    const owned = isOutfitOwned(o);
    return {
      id: o.id, name: o.name, owned, outfit: o,
      sub: owned && equippedOutfit() === o ? 'Portée' : '',
      price: owned ? null : o.price, data: o,
    };
  });
}

const pipsHtml = (l, max) => `<div class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div>`;

// Couleur d'accent d'un article : celle de l'arme, violet pour les chapeaux et les tenues, cyan pour les réticules
const shopAccent = it => (shopTab === 'weapons' ? it.data.color : shopTab === 'reticles' ? '#3d8bff' : shopTab === 'chests' ? '#ffc21f' : shopTab === 'glasses' ? '#9b5cff' : '#ff5fd2');

// pose : le chapeau ou les lunettes choisis tombent sur la tête de Tatoune en rebondissant
function renderShop(opening = false, pose = opening) { // opening : ouverture ou changement d'onglet
  refreshCoins();
  for (const t of document.querySelectorAll('[data-shoptab]')) t.classList.toggle('active', t.dataset.shoptab === shopTab);
  $('shop-intro').textContent = SHOP_INTRO[shopTab];

  const items = shopItems();
  if (!items.find(i => i.id === shopSel[shopTab])) {
    // Sélection par défaut : le premier article encore achetable
    shopSel[shopTab] = (items.find(i => !i.owned) || items[0]).id;
  }

  const list = $('shop-list');
  list.innerHTML = '';
  items.forEach(it => {
    const row = document.createElement('div');
    row.className = 'shop-item' + (it.owned ? ' owned' : '') + (it.id === shopSel[shopTab] ? ' sel' : '');
    row.style.setProperty('--ic', shopAccent(it));
    let price;
    if (it.owned) price = `<span class="si-price done"><svg class="ico i-check"><use href="#i-check"/></svg> ${it.max ? 'Max' : 'Obtenu'}</span>`;
    else price = `<span class="si-price ${SAVE.coins < it.price ? 'poor' : ''}"><svg class="ico i-coins"><use href="#i-coins"/></svg> ${it.price}</span>`;
    row.innerHTML = `
      <div class="si-icon">${it.iconHtml || (it.icon ? ico(it.icon) : '')}</div>
      <div>
        <div class="si-name">${it.name}</div>
        ${it.sub ? `<div class="si-sub">${it.sub}</div>` : ''}
        ${it.max ? pipsHtml(it.level, it.max) : ''}
      </div>
      ${price}`;
    // Chapeaux, tenues et réticules : icône dessinée (la même qu'en jeu)
    if (shopTab !== 'weapons') {
      const ic = row.querySelector('.si-icon');
      ic.textContent = '';
      const c = document.createElement('canvas');
      ic.appendChild(c);
      if (shopTab === 'hats') drawHatIcon(c, it.data, 64);
      else if (shopTab === 'outfits') drawOutfitIcon(c, it.data, 64);
      else if (shopTab === 'glasses') drawGlassesIcon(c, it.data, 64);
      else if (shopTab === 'chests') drawChestPackIcon(c, it.data, 64);
      else drawReticleIcon(c, it.data, 64);
    }
    row.onclick = () => { shopSel[shopTab] = it.id; renderShop(false, true); };
    list.appendChild(row);
  });

  renderShopDetail(items.find(i => i.id === shopSel[shopTab]), pose);
  sizeShopDetail();
}

// Fiche de droite : du haut de la liste jusqu'en bas de l'écran
function sizeShopDetail() {
  const page = $('shop'), main = page.querySelector('.shop-main');
  if (!main.offsetHeight) return; // page pas encore affichée
  page.style.setProperty('--shop-top', Math.round(main.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop) + 'px');
}
window.addEventListener('resize', () => { if (state === 'shop') renderShop(); });
const shopObs = new ResizeObserver(sizeShopDetail); // à l'ouverture, et si l'en-tête ou l'intro changent de hauteur
shopObs.observe($('shop-intro')); shopObs.observe($('shop').querySelector('.page-head'));

// Article acheté : grande animation avec son dessin (fx.js)
function playBuyFx(it) {
  const draw = { hats: drawHatIcon, outfits: drawOutfitIcon, glasses: drawGlassesIcon, reticles: drawReticleIcon, chests: drawChestPackIcon }[shopTab];
  playFx({
    color: shopAccent(it), visual: draw ? fxCanvas(draw, it.data) : it.iconHtml, rise: ['sparkles'],
    title: shopTab === 'chests' ? `${it.data.n > 1 ? it.data.n + ' coffres' : 'Coffre'} <span>${it.data.n > 1 ? 'achetés' : 'acheté'} !</span>` : `${it.name} <span>${unlockedWord(it.name)} !</span>`,
  });
}

// Le chapeau ou les lunettes (item) tombent sur Tatoune et rebondissent.
// draw(objet) redessine l'aperçu avec l'objet donné ; canvas s'écrase un peu à chaque impact.
const POSE_MS = 450;
const POSE_HITS = [[.364, 1], [.727, .45], [.909, .2]]; // impacts du rebond : instant, force
function poseItem(canvas, item, draw) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(item); return; }
  const start = performance.now();
  canvas.style.transformOrigin = '50% 90%';
  const frame = now => {
    if (!canvas.isConnected) return; // autre article choisi entre-temps
    const t = Math.max(0, Math.min(1, (now - start) / POSE_MS));
    if (t >= 1) { canvas.style.transform = ''; draw(item); return; }
    // Hauteur : chute puis rebonds de plus en plus petits (1 = en haut, 0 = posé)
    const q = t < .364 ? t : t < .727 ? t - .5455 : t < .909 ? t - .818 : t - .9545;
    const y = 1 - (7.5625 * q * q + (t < .364 ? 0 : t < .727 ? .75 : t < .909 ? .9375 : .984375));
    let hit = 0;
    for (const [at, f] of POSE_HITS) if (t >= at) hit = Math.max(hit, f * (1 - (t - at) / .16));
    const tilt = y * .35;
    draw({ ...item, draw(u, flash) {
      ctx.translate(0, -y * 2.4 * u);
      ctx.rotate(tilt);
      ctx.scale(1 + hit * .22, 1 - hit * .28);
      item.draw(u, flash);
    } });
    canvas.style.transform = `scale(${1 + hit * .05}, ${1 - hit * .07})`;
    requestAnimationFrame(frame);
  };
  frame(start);
}

function renderShopDetail(it, pose = false) {
  const el = $('shop-detail');
  let body = '';
  if (shopTab === 'weapons') {
    const w = it.data;
    body = `
      <div class="sd-desc">${w.desc}</div>
      <div class="sd-box stats">${weaponBarsHtml(w, true)}</div>`;
  } else if (shopTab === 'hats' || shopTab === 'outfits' || shopTab === 'glasses' || shopTab === 'reticles') {
    body = `
      <div class="sd-desc">${it.data.desc}</div>
      <div class="sd-desc sd-note">S'équipe ici ou depuis la page Personnages.</div>`;
  } else if (shopTab === 'chests') {
    const left = [HATS.filter(h => !isHatOwned(h)), OUTFITS.filter(o => !isOutfitOwned(o)), GLASSES.filter(g => !isGlassesOwned(g))].reduce((n, l) => n + l.length, 0);
    body = `
      <div class="sd-desc">${it.data.desc}</div>
      <div class="sd-desc sd-note">${left ? `Encore ${left} objet${left > 1 ? 's' : ''} à découvrir.` : 'Collection complète : les coffres ne donnent plus que des pièces.'}</div>`;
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
  if (shopTab === 'hats' && it.owned) {
    action = SAVE.hat === it.id
      ? '<button class="sd-buy equip secondary">Retirer le chapeau</button>'
      : '<button class="sd-buy equip"><svg class="ico i-top-hat"><use href="#i-top-hat"/></svg> Équiper</button>';
  } else if (shopTab === 'outfits' && it.owned) {
    action = equippedOutfit() === it.data
      ? '<button class="sd-buy equip secondary">Remettre le t-shirt</button>'
      : `<button class="sd-buy equip">${ico('shirt')} Porter</button>`;
  } else if (shopTab === 'glasses' && it.owned) {
    action = SAVE.glass === it.id
      ? '<button class="sd-buy equip secondary">Retirer les lunettes</button>'
      : `<button class="sd-buy equip">${ico('glasses')} Porter</button>`;
  } else if (shopTab === 'reticles' && it.owned) {
    action = equippedReticle() === it.data
      ? `<button class="sd-buy done" disabled>${ico('check')} Équipé</button>`
      : `<button class="sd-buy equip">${ico('locate-fixed')} Équiper</button>`;
  } else if (it.owned) {
    action = `<button class="sd-buy done" disabled>${it.max ? '<svg class="ico i-check"><use href="#i-check"/></svg> Niveau max' : '<svg class="ico i-check"><use href="#i-check"/></svg> Déjà débloquée'}</button>`;
  } else {
    const missing = it.price - SAVE.coins;
    action = `<button class="sd-buy" ${missing > 0 ? 'disabled' : ''}>Acheter · <svg class="ico i-coins"><use href="#i-coins"/></svg> ${it.price}</button>
      ${missing > 0 ? `<div class="sd-missing">Il te manque ${missing} pièces</div>` : ''}`;
  }

  const tag = shopTab === 'weapons' ? 'Arme' : shopTab === 'hats' ? (SAVE.hat === it.id ? 'Chapeau · équipé' : 'Chapeau')
    : shopTab === 'reticles' ? (equippedReticle() === it.data ? 'Réticule · équipé' : 'Réticule')
    : shopTab === 'chests' ? (SAVE.boxes ? `${SAVE.boxes} à ouvrir` : it.data.n > 1 ? `${it.data.n} coffres` : 'Coffre')
    : shopTab === 'glasses' ? (SAVE.glass === it.id ? 'Lunettes · portées' : 'Lunettes')
    : equippedOutfit() === it.data ? 'Tenue · portée' : 'Tenue';
  el.style.setProperty('--ic', shopAccent(it));
  const visual = shopTab === 'hats' || shopTab === 'outfits' || shopTab === 'glasses' ? '<canvas class="sd-hat"></canvas>'
    : shopTab === 'reticles' || shopTab === 'chests' ? '<canvas class="sd-ret"></canvas>'
    : `<div class="sd-icon">${it.iconHtml || ico(it.icon)}</div>`;
  el.innerHTML = `
    ${visual}
    <div class="sd-name">${it.name}</div>
    <div class="sd-tag ${it.owned ? 'ok' : ''}">${tag}</div>
    ${body}
    <div class="sd-foot">
      ${shopTab === 'reticles' ? `<button class="sd-test secondary">${ico('crosshair')} Tester</button>` : ''}
      ${shopTab === 'chests' && SAVE.boxes ? `<button class="sd-open secondary">${ico('gift')} Ouvrir un coffre · ${SAVE.boxes}</button>` : ''}
      ${action}
    </div>`;

  // Aperçu : Tatoune avec le chapeau sur la tête
  const hatCanvas = el.querySelector('.sd-hat');
  if (hatCanvas) {
    const H = Math.round(Math.max(160, Math.min(330, window.innerHeight - 630))), W = Math.round(H * .94), dpr = Math.min(window.devicePixelRatio || 1, 2);
    hatCanvas.width = W * dpr; hatCanvas.height = H * dpr;
    hatCanvas.style.width = W + 'px'; hatCanvas.style.height = H + 'px';
    const g = hatCanvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (shopTab === 'hats' || shopTab === 'glasses') { // Tatoune avec ce chapeau ou ces lunettes
      const draw = shopTab === 'hats' ? h => drawPlayerPreview(g, W, H, 0, h) : gl => drawPlayerPreview(g, W, H, 0, equippedHat(), equippedOutfit(), gl);
      if (pose) poseItem(hatCanvas, it.data, draw); else draw(it.data);
    } else drawPlayerPreview(g, W, H, 0, equippedHat(), it.data);     // Tatoune dans cette tenue
  }

  // Aperçu d'un réticule : en grand, sur fond sombre
  const retCanvas = el.querySelector('.sd-ret');
  if (retCanvas) (shopTab === 'chests' ? drawChestPackIcon : drawReticleIcon)(retCanvas, it.data, shopTab === 'chests' ? 180 : 140);
  const openBtn = el.querySelector('.sd-open');
  if (openBtn) openBtn.onclick = () => { document.querySelector('.ufx')?.remove(); openChestModal(); };
  const testBtn = el.querySelector('.sd-test');
  if (testBtn) testBtn.onclick = () => openReticleTest(it.data);

  const equipBtn = el.querySelector('.sd-buy.equip');
  if (equipBtn) {
    equipBtn.onclick = () => {
      if (shopTab === 'reticles') {
        equipReticle(it.id);
        renderShop();
        return;
      }
      if (shopTab === 'glasses') {
        const on = SAVE.glass !== it.id;
        equipGlasses(on ? it.id : null);
        renderShop();
        return;
      }
      if (shopTab === 'outfits') {
        const on = equippedOutfit() !== it.data;
        equipOutfit(on ? it.id : null);
        renderShop();
        return;
      }
      const on = SAVE.hat !== it.id;
      equipHat(on ? it.id : null);
      renderShop();
    };
  }

  const btn = el.querySelector('.sd-buy:not(.done):not(.equip)');
  if (btn) {
    btn.onclick = () => {
      const ok = shopTab === 'weapons' ? buyWeapon(it.data) : shopTab === 'hats' ? buyHat(it.data)
        : shopTab === 'reticles' ? buyReticle(it.data) : shopTab === 'glasses' ? buyGlasses(it.data) : shopTab === 'chests' ? buyChests(it.data) : buyOutfit(it.data);
      if (ok) {
        playBuyFx(it);
        bumpWallet('coins');
        renderShop();
      }
    };
  }
}

for (const t of document.querySelectorAll('[data-shoptab]')) {
  t.onclick = () => { shopTab = t.dataset.shoptab; renderShop(true); };
}

/* ---------- Personnages (Tatoune ou Loanne) ---------- */
let charWho = 'tatoune'; // personnage dont on édite le style
const isLoanne = () => charWho === 'loanne';
const curHat = () => (isLoanne() ? loanneHat() : equippedHat());
const curOutfit = () => (isLoanne() ? loanneOutfit() : equippedOutfit());
const curGlasses = () => (isLoanne() ? loanneGlasses() : equippedGlasses());
function setCharWho(who) {
  charWho = who;
  $('equip-modal').classList.toggle('who-loanne', isLoanne());
  renderEquipList(true);
}
// Bouton « Personnaliser » de chaque vitrine : ouvre la fenêtre d'équipement du personnage
function openEquipModal(who) {
  setCharWho(who);
  $('equip-modal-title').innerHTML = `${ico('shirt')} Équipement de ${isLoanne() ? 'Loanne' : 'Tatoune'}`;
  $('equip-modal').querySelector('.modal-box').style.setProperty('--eqc', isLoanne() ? ALLY_BODY : 'var(--accent)');
  showModal('equip-modal');
}
for (const b of document.querySelectorAll('.char-custom')) b.onclick = () => { playSfx('click'); openEquipModal(b.dataset.who); };

// Gadget équipé (bouton de la page Personnages)
const gadgetIcon = g => ico(g.icon, 'gadget-ico').replace('<svg ', `<svg style="color:${g.color}" `);
function renderGadgetButton() {
  const g = equippedGadget();
  $('char-gadget-name').textContent = g.name;
  $('char-gadget-icon').innerHTML = gadgetIcon(g);
  $('char-gadget-meta').innerHTML = `
    <span class="gc-chip">${ico('refresh-cw')} ${g.cd} s</span>
    <span class="gc-chip">${g.dur ? `${ico('timer')} ${g.dur} s` : `${ico('zap')} Instantané`}</span>
    <kbd>Espace</kbd>`;
  $('char-gadget-desc').textContent = g.desc || '';
  $('char-gadget-btn').style.setProperty('--eq', g.color); // la tuile prend la couleur du gadget
}

// Réticule équipé (bouton de la page Personnages)
function renderReticleButton() {
  const r = equippedReticle();
  $('char-reticle-name').textContent = r.name;
  $('char-reticle-meta').innerHTML = `<span class="gc-chip">${ico('crosshair')} ${RETICLES.filter(isReticleOwned).length} / ${RETICLES.length} débloqués</span>`;
  $('char-reticle-desc').textContent = r.desc || '';
  drawReticleIcon($('char-reticle-icon'), r, 52);
}

/* Listes de choix : uniquement les objets débloqués
 * (+ « aucun » pour les chapeaux ; la tenue de base fait office de « aucune ») */
const PICKERS = {
  hat: {
    title: `${ico('top-hat')} Choisis ton chapeau`, all: () => HATS, owned: h => isHatOwned(h) || (isLoanne() && h.id === LOANNE_HAT),
    current: () => curHat(), none: 'Aucun', draw: drawHatIcon,
    equip: h => (isLoanne() ? equipLoanne('hat', h ? h.id : null) : equipHat(h ? h.id : null)), refresh: () => renderEquipList(),
    word: ['chapeau', 'chapeaux', 'débloqués'], color: '#ff5fd2',
  },
  outfit: {
    title: `${ico('shirt')} Choisis ta tenue`, all: () => OUTFITS, owned: isOutfitOwned,
    current: () => curOutfit(), none: null, draw: drawOutfitIcon,
    equip: o => (isLoanne() ? equipLoanne('outfit', o ? o.id : null) : equipOutfit(o.id)), refresh: () => renderEquipList(),
    word: ['tenue', 'tenues', 'débloquées'], color: '#3d8bff',
  },
  gadget: {
    title: `${ico('zap')} Choisis ton gadget`, all: () => GADGETS, owned: () => true, locked: g => !isGadgetUnlocked(g),
    current: () => equippedGadget(), none: null,
    // Même carte que les armes et les modes de jeu : emblème, nom, description, recharge / durée, action
    card: (g, on) => `
      <span class="gc-emblem">${ico(g.icon)}</span>
      <span class="gc-name">${g.name}</span>
      <span class="gc-desc">${g.desc}</span>
      <span class="gc-special">
        <span title="Temps de recharge">${ico('refresh-cw')} ${g.cd} s</span>
        <span title="Durée de l'effet">${g.dur ? `${ico('timer')} ${g.dur} s` : `${ico('zap')} Instantané`}</span>
      </span>
      ${isGadgetUnlocked(g) ? `<span class="mode-go">${on ? `${ico('check')} Équipé` : `Équiper ${ico('chevron-right')}`}</span>`
    : `<span class="gc-lock">${ico('lock')} <span>Bats <b>${ENEMY_TYPES[g.boss].name}</b> en mode Histoire</span></span>`}`,
    equip: g => equipGadget(g.id), refresh: () => { renderGadgetButton(); renderCharacter(); },
    note: 'Le gadget se lance avec <b>Espace</b> pendant la partie.',
  },
  glasses: {
    title: `${ico('glasses')} Choisis tes lunettes`, all: () => GLASSES, owned: isGlassesOwned,
    current: () => curGlasses(), none: 'Aucunes', draw: drawGlassesIcon,
    equip: g => (isLoanne() ? equipLoanne('glass', g ? g.id : null) : equipGlasses(g ? g.id : null)), refresh: () => renderEquipList(),
    word: ['paire de lunettes', 'lunettes', 'débloquées'], color: '#9b5cff',
    empty: "Aucune paire de lunettes pour l'instant : achètes-en à la boutique.",
  },
  reticle: {
    title: `${ico('locate-fixed')} Choisis ton réticule`, all: () => RETICLES, owned: isReticleOwned,
    current: () => equippedReticle(), none: null, draw: (c, r, s) => drawReticleIcon(c, r, s),
    equip: r => equipReticle(r.id), refresh: () => renderReticleButton(),
    word: ['réticule', 'réticules', 'débloqués'], color: '#3d8bff', where: "s'achètent à la boutique",
  },
};
// Remplit grid avec les objets débloqués ; picked() est appelé après un choix
function fillPicker(kind, grid, note, picked) {
  const P = PICKERS[kind];
  grid.innerHTML = '';
  if (P.color) grid.style.setProperty('--gc', P.color); // couleur des cartes (chapeau rose, tenue bleue, réticule cyan)
  const cur = P.current();
  const owned = P.all().filter(P.owned);
  const tile = item => {
    const b = document.createElement('button');
    const on = (item || null) === (cur || null);
    if (P.card) { // gadgets : grande carte colorée
      b.className = 'gadget-card' + (on ? ' on' : '');
      b.style.setProperty('--gc', item.color);
      b.innerHTML = P.card(item, on);
      if (P.locked(item)) { b.classList.add('locked'); b.disabled = true; }
    } else {
      b.className = 'hat-tile' + (on ? ' on' : '') + (item ? '' : ' none');
      b.style.setProperty('--i', grid.children.length);
      const ic = document.createElement('span');
      ic.className = 'ht-icon';
      if (item) { const c = document.createElement('canvas'); ic.appendChild(c); P.draw(c, item, 64); }
      else ic.innerHTML = ico('x');
      b.appendChild(ic);
      b.insertAdjacentHTML('beforeend', `<span class="ht-name">${item ? item.name : P.none}</span>${on ? `<span class="gc-badge">${ico('check')} Équipé</span>` : ''}`);
    }
    b.onclick = () => { P.equip(item); picked(); P.refresh(); };
    grid.appendChild(b);
  };
  if (P.none) tile(null);
  for (const it of owned) tile(it);
  if (P.note) { note.innerHTML = P.note; return; }
  const total = P.all().length, missing = total - owned.length;
  const [one, many, got] = P.word;
  note.innerHTML = owned.length
    ? `${owned.length} / ${total} ${many} ${got}${missing ? ` · les autres ${P.where || "s'achètent à la boutique ou se trouvent dans les coffres de boss"}` : ' : collection complète !'}`
    : (P.empty || `Aucun ${one} pour l'instant : achètes-en à la boutique ou ouvre des coffres de boss.`);
}

// Fenêtre de choix du gadget ou du réticule
function openPickModal(kind) {
  $('hat-modal-title').innerHTML = PICKERS[kind].title;
  $('hat-grid').classList.toggle('gadgets', kind === 'gadget');
  $('hat-modal').classList.toggle('gadgets', kind === 'gadget');
  fillPicker(kind, $('hat-grid'), $('hat-modal-note'), () => $('hat-modal').classList.add('hidden'));
  showModal('hat-modal');
}

// Fenêtre « Personnaliser » : onglets Chapeaux / Tenues / Lunettes, liste à droite du personnage.
// fresh : onglet ou personnage changé (cartes animées, liste en haut) ; sinon on garde la position
let equipTab = 'hat';
function renderEquipList(fresh = false) {
  const grid = $('equip-list'), top = grid.scrollTop, hadFocus = grid.contains(document.activeElement);
  for (const t of document.querySelectorAll('[data-equiptab]')) t.classList.toggle('active', t.dataset.equiptab === equipTab);
  grid.classList.toggle('still', !fresh);
  fillPicker(equipTab, grid, $('equip-note'), () => {});
  grid.scrollTop = fresh ? 0 : top;
  if (hadFocus) grid.querySelector('.on')?.focus({ preventScroll: true });
}
for (const t of document.querySelectorAll('[data-equiptab]')) t.onclick = () => { equipTab = t.dataset.equiptab; renderEquipList(true); };

/* ---------- Essai d'un réticule (bouton « Tester » de la boutique) ----------
 * Petit stand de tir : des cibles bougent, le réticule suit la souris,
 * s'écarte à chaque tir et passe au rouge quand une cible est touchée (comme en jeu). */
let retTestRaf = 0;
function openReticleTest(r) {
  $('ret-test-title').innerHTML = `${ico('locate-fixed')} Essai · ${r.name}`;
  showModal('ret-test-modal');
  const c = $('ret-test-canvas');
  const W = 640, H = 360, dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext('2d');
  const color = '#ffffff'; // comme en jeu : blanc, rouge quand on touche
  const mouse = { x: W / 2, y: H / 2 };
  let kick = 0, hit = 0, t = 0, last = performance.now();
  const sparks = [];
  const newTarget = () => ({ x: 60 + Math.random() * (W - 120), y: 60 + Math.random() * (H - 120),
    r: 16 + Math.random() * 12, vx: (Math.random() - .5) * 120, vy: (Math.random() - .5) * 90, pop: 0 });
  const targets = [newTarget(), newTarget(), newTarget()];
  const toLocal = e => {
    const b = c.getBoundingClientRect();
    return { x: (e.clientX - b.left) * W / b.width, y: (e.clientY - b.top) * H / b.height };
  };
  c.onpointermove = e => Object.assign(mouse, toLocal(e));
  c.onpointerdown = e => {
    Object.assign(mouse, toLocal(e));
    kick = 1;
    playSfx('shoot');
    for (let i = 0; i < targets.length; i++) {
      const o = targets[i];
      if (Math.hypot(o.x - mouse.x, o.y - mouse.y) > o.r + 4) continue;
      hit = 1;
      playSfx('hit');
      for (let k = 0; k < 14; k++) {
        const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 200;
        sparks.push({ x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .45 });
      }
      targets[i] = newTarget();
      break;
    }
  };
  cancelAnimationFrame(retTestRaf);
  const loop = now => {
    if ($('ret-test-modal').classList.contains('hidden')) return; // fenêtre fermée : on arrête
    const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
    kick = Math.max(0, kick - dt * 5);
    hit = Math.max(0, hit - dt * 6);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Fond : sol sombre quadrillé
    g.fillStyle = '#0b0f24'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(34, 228, 255, .08)'; g.lineWidth = 1;
    for (let x = 0; x <= W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y <= H; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    // Cibles
    for (const o of targets) {
      o.x += o.vx * dt; o.y += o.vy * dt;
      if (o.x < o.r || o.x > W - o.r) { o.vx *= -1; o.x = Math.max(o.r, Math.min(W - o.r, o.x)); }
      if (o.y < o.r || o.y > H - o.r) { o.vy *= -1; o.y = Math.max(o.r, Math.min(H - o.r, o.y)); }
      o.pop = Math.min(1, o.pop + dt * 5);
      const rr = o.r * (0.4 + 0.6 * o.pop);
      g.lineWidth = 3; g.strokeStyle = '#05060d';
      for (const [f, col] of [[1, '#ff2e88'], [.66, '#ffffff'], [.33, '#ff2e88']]) {
        g.beginPath(); g.arc(o.x, o.y, rr * f, 0, Math.PI * 2);
        g.fillStyle = col; g.fill(); g.stroke();
      }
    }
    // Étincelles
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life -= dt; if (p.life <= 0) { sparks.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .9; p.vy *= .9;
      g.fillStyle = `rgba(255, 46, 136, ${p.life / .45})`;
      g.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    // Réticule
    g.save();
    g.translate(mouse.x, mouse.y);
    r.draw(g, { gap: 8 + kick * 10, arm: 9, color: hit > 0 ? '#ff1744' : color, t });
    g.restore();
    retTestRaf = requestAnimationFrame(loop);
  };
  retTestRaf = requestAnimationFrame(loop);
}

/* ---------- Fenêtres (modales) ---------- */
function showModal(id) {
  const m = $(id);
  m.classList.remove('hidden');
  const first = m.querySelector('.hat-tile.on') || m.querySelector('button');
  if (first) first.focus({ preventScroll: true });
}
// Échap : ferme seulement la fenêtre du dessus (ex. le choix du chapeau, et pas la fenêtre d'équipement derrière)
function closeTopModal() {
  if (chestOpen()) return true;
  const open = [...document.querySelectorAll('.modal:not(.hidden)')];
  if (!open.length) return false;
  open[open.length - 1].classList.add('hidden');
  return true;
}
// Ferme les fenêtres ouvertes ; renvoie true s'il y en avait une (Échap)
function closeModals() {
  let any = false;
  for (const m of document.querySelectorAll('.modal:not(.hidden)')) { m.classList.add('hidden'); any = true; }
  return any;
}
for (const m of document.querySelectorAll('.modal')) {
  if (m.id === 'chest-modal') continue; // coffre : se ferme seulement avec « Merci ! » (chest.js)
  m.addEventListener('pointerdown', e => { if (e.target === m) m.classList.add('hidden'); }); // clic sur le fond : ferme cette fenêtre
  m.querySelector('.modal-close').onclick = () => m.classList.add('hidden');
}
$('char-gadget-btn').onclick = () => openPickModal('gadget');
$('char-reticle-btn').onclick = () => openPickModal('reticle');
$('char-upg-btn').onclick = () => { renderUpgrades(true); showModal('upg-modal'); };

/* ---------- Coffres de boss ---------- */
// Bouton texte du menu : un coffre de boss offert tout de suite
$('btn-freebox').onclick = () => {
  SAVE.boxes++;
  persist();
  refreshMenuChest();
  playSfx('levelup');
  toast(`${ico('gift')} <b>+1 coffre</b> à ouvrir !`, 'ok');
};

// Bouton texte du menu : des pièces offertes tout de suite
const FREE_COINS = 500;
$('btn-freecoins').onclick = () => {
  SAVE.coins += FREE_COINS;
  persist();
  refreshCoins();
  playSfx('levelup');
  toast(`${ico('coins')} <b>+${FREE_COINS} pièces</b> !`, 'ok');
};

// Bouton de test : débloque tous les cosmétiques (chapeaux, tenues, lunettes, réticules), secrets compris
$('btn-allcosmetics').onclick = () => {
  const lists = { hats: HATS, outfits: OUTFITS, glasses: GLASSES, reticles: RETICLES };
  for (const [k, list] of Object.entries(lists)) SAVE[k] = [...new Set([...SAVE[k], ...list.map(x => x.id)])];
  persist();
  checkAchievements();
  renderCharacter();
  playSfx('levelup');
  toast(`${ico('shirt')} <b>Tous les cosmétiques</b> sont débloqués !`, 'ok');
};

// Bouton de test : remet l'énigme à zéro (indices récupérés, fin du jeu, visites du repère)
$('btn-resetriddle').onclick = () => {
  SAVE.clues = 0;
  SAVE.newItems.riddle = [];
  SAVE.converterOff = false;
  SAVE.sandboxUnlocked = false;
  SAVE.lairVisits = 0;
  persist();
  refreshNewDots();
  playSfx('levelup');
  toast(`${ico('undo-2')} Énigme réinitialisée : indices, fin du jeu et Bac à sable effacés.`, 'ok');
};

// Bouton de test : retire les objets débloqués (armes, chapeaux, tenues, lunettes, réticules, gadgets) et remet les succès à zéro.
// Les statistiques sont gardées : un succès déjà rempli redevient « à récupérer ». Deux clics, car on ne peut pas revenir en arrière.
// Bouton à deux clics : le premier demande confirmation pendant 3 s, le second lance l'action
function confirmButton(id, text, action) {
  const b = $(id), label = b.querySelector('span');
  let timer = 0;
  const idle = () => { clearTimeout(timer); timer = 0; label.textContent = text; };
  b.onclick = () => {
    if (timer) { idle(); action(); return; }
    label.textContent = 'Cliquer encore pour confirmer';
    timer = setTimeout(idle, 3000);
  };
}

confirmButton('btn-resetitems', 'Réinitialiser objets et succès', () => {
  const def = defaultSave();
  for (const k of ['weapons', 'hats', 'hat', 'outfits', 'outfit', 'glasses', 'glass', 'reticles', 'reticle', 'loanne', 'achievements', 'gadget', 'storyBosses']) SAVE[k] = def[k];
  Object.assign(SAVE.newItems, { weapons: [], hats: [], outfits: [], glasses: [] });
  checkAchievements(true); // succès déjà remplis : sans messages
  persist();
  refreshNewDots(); renderCharacter();
  playSfx('levelup');
  toast(`${ico('undo-2')} Objets débloqués et succès réinitialisés.`, 'ok');
});

// Bouton de test : pièces et points d'amélioration à zéro, améliorations achetées comprises. Les objets et les statistiques sont gardés.
confirmButton('btn-resetmoney', 'Réinitialiser pièces et améliorations', () => {
  SAVE.coins = 0;
  SAVE.gems = 0;
  SAVE.passives = {};
  persist();
  refreshCoins(); refreshUpgradeButton(); renderCharacter();
  playSfx('levelup');
  toast(`${ico('undo-2')} Pièces, points d'amélioration et améliorations remis à zéro.`, 'ok');
});

// Bouton de test : toute la progression repart de zéro, comme une première partie (aussi dans la sauvegarde en ligne).
// On garde le compte, les scores déjà publiés dans le classement mondial et les cadeaux déjà reçus (sinon ils seraient redonnés).
const RESET_KEEP = ['name', 'account', 'accountOnline', 'globalSent', 'globalSentName', 'survivorSent', 'survivorSentName', 'gifts'];
confirmButton('btn-resetall', 'Réinitialiser toute la progression', () => {
  replaceSave(Object.fromEntries(RESET_KEEP.filter(k => k in SAVE).map(k => [k, SAVE[k]])));
  persist();
  openScreen('menu');
  playSfx('levelup');
  toast(`${ico('undo-2')} Toute la progression a été remise à zéro.`, 'ok');
});

/* Boutons de test : cachés, visibles seulement après avoir tapé le code secret dans le menu.
 * Ils disparaissent dès qu'on quitte le menu ou qu'on recharge la page.
 * Le même code, tapé pendant une partie du mode Histoire, lance directement la fin de partie. */
const TEST_CODE = '0159';
let testTyped = '';
window.addEventListener('keydown', e => {
  const inRun = state === 'playing' && G && G.mode === 'story' && !G.lair && !G.sandbox;
  if (e.repeat || (state !== 'menu' && !inRun)) { testTyped = ''; return; }
  const d = /^(Digit|Numpad)(\d)$/.exec(e.code);
  if (!d) return;
  testTyped = (testTyped + d[2]).slice(-TEST_CODE.length);
  if (testTyped === TEST_CODE) {
    testTyped = '';
    if (inRun) { debugEndRun(); return; }
    $('test-tools').classList.remove('hidden');
    toast(`${ico('settings')} Outils de test activés`, 'ok');
  }
});

// Bouton « Ouvrir un coffre » du menu principal : visible seulement s'il y a des coffres
function refreshMenuChest() {
  const b = $('menu-chest');
  b.classList.toggle('hidden', SAVE.boxes <= 0);
  b.innerHTML = `${ico('gift')} Ouvrir un coffre${SAVE.boxes > 1 ? ` <b>×${SAVE.boxes}</b>` : ''}`;
}
$('menu-chest').onclick = openChestModal;

// En-tête des pages : fond seulement quand la page a défilé (sinon le titre reste sur le fond de la page)
for (const page of document.querySelectorAll('.overlay.page')) {
  page.addEventListener('scroll', () => page.classList.toggle('scrolled', page.scrollTop > 4), { passive: true });
}

// Aperçus animés des menus : 30 images par seconde suffisent (moitié moins de travail pour un petit PC)
const PREVIEW_MS = 1000 / 30 - 4; // marge : sur un écran 60 Hz, une image sur deux

// Tatoune animé (il marche sur place, comme en jeu)
let charRaf = 0;
function startCharacterPreview() {
  cancelAnimationFrame(charRaf);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const prep = (id, w, h) => {
    const c = $(id);
    c.width = w * dpr; c.height = h * dpr;
    c.style.width = w + 'px'; c.style.height = h + 'px';
    return c.getContext('2d');
  };
  // Fenêtre « Personnaliser » : le dessin suit aussi la taille de sa vitrine
  const eStage = $('equip-canvas').parentElement;
  let EW = 0, EH = 0, gE;
  // Vitrines de Tatoune et Loanne : le dessin suit la taille de la vitrine (donc celle de la fenêtre)
  const stage = $('char-canvas').parentElement;
  let CW = 0, CH = 0, gT, gL;
  const fitStages = () => {
    // 74 : place du bouton « Personnaliser » en bas du cadre (--foot dans style.css) + marge en haut
    const h = Math.max(80, Math.floor(Math.min(stage.clientHeight - 74, stage.clientWidth * 1.05)));
    if (h === CH) return;
    CH = h; CW = Math.round(h * 0.95);
    gT = prep('char-canvas', CW, CH); gL = prep('char-canvas-l', CW, CH);
    stage.closest('.cp-team').style.setProperty('--ch', CH + 'px'); // taille du socle
  };
  const t0 = performance.now();
  let lastDraw = -Infinity;
  const loop = now => {
    if (state !== 'character') return; // on s'arrête dès qu'on quitte la page
    charRaf = requestAnimationFrame(loop);
    if (now - lastDraw < PREVIEW_MS) return;
    lastDraw = now;
    const t = (now - t0) / 1000;
    const dressing = !$('equip-modal').classList.contains('hidden');
    if (!dressing || !gT) { // cachés derrière la fenêtre « Personnaliser » : pas la peine de les dessiner
      fitStages();
      gT.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawPlayerPreview(gT, CW, CH, t, equippedHat(), equippedOutfit(), equippedGlasses());
      gL.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawPlayerPreview(gL, CW, CH, t + 0.37, loanneHat(), loanneOutfit(), loanneGlasses(), 'loanne');
    }
    // Fenêtre « Personnaliser » ouverte : le personnage habillé, à gauche de la liste
    if (dressing) {
      const h = Math.max(120, Math.floor(Math.min(eStage.clientHeight - 20, eStage.clientWidth * 1.05)));
      if (h !== EH) { EH = h; EW = Math.round(h * 0.95); gE = prep('equip-canvas', EW, EH); }
      gE.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawPlayerPreview(gE, EW, EH, t, curHat(), curOutfit(), curGlasses(), charWho);
    }
  };
  charRaf = requestAnimationFrame(loop);
}

/* ---------- Améliorations permanentes (payées en points d'amélioration) ---------- */
// Couleur de chaque picto (cadre en losange + icône)
const PASSIVE_COLORS = {
  vitality: '#ff4f7b', power: '#ff2e88', precision: '#ff6a3d', haste: '#ffb020', reload: '#22e4ff', swift: '#7dff6a', armor: '#8fa8ff',
  regen: '#3dffa8', magnet: '#c86bff', wisdom: '#4da3ff', reroll: '#ff7af0', greed: '#ffe23f',
};
// Cards en grille, comme la boutique ; animate = apparition une à une (ouverture / changement d'onglet)
function renderUpgrades(animate = false) {
  refreshCoins();
  refreshUpgradeButton();
  const list = $('char-upgrades');
  list.classList.toggle('anim', animate);
  list.innerHTML = '';
  PASSIVES.forEach((p, i) => {
    const l = passiveLvl(p.id), cost = passiveCost(p);
    const card = document.createElement('div');
    card.className = 'upg-card' + (cost === null ? ' maxed' : '') + (l ? ' owned' : '');
    card.style.setProperty('--i', i);
    card.style.setProperty('--pc', PASSIVE_COLORS[p.id] || 'var(--accent)');
    card.innerHTML = `
      <div class="upg-icon">${ico(p.icon)}</div>
      <div class="upg-info">
        <div class="upg-head"><div class="upg-name">${p.name}</div>${pipsHtml(l, p.max)}</div>
        <div class="upg-sub">${p.per}</div>
      </div>`;
    const b = document.createElement('button');
    if (cost === null) {
      b.className = 'upg-buy done';
      b.disabled = true;
      b.innerHTML = `<span>${ico('check')}MAX</span>`;
    } else {
      const poor = SAVE.gems < cost;
      b.className = 'upg-buy' + (poor ? ' poor' : '');
      b.disabled = poor;
      b.innerHTML = `${poor ? '' : '<i class="ub-tag">Améliorer</i>'}<span>${ico('gem')}${cost}</span>`; // étiquette dépliée au survol + contenu redressé dans le losange
      b.title = poor ? `Il te manque ${cost - SAVE.gems} points d'amélioration` : `Passer au niveau ${l + 1} : ${p.total(l + 1)}`;
      b.onclick = () => {
        if (!buyPassive(p)) return;
        bumpWallet('gems');
        renderUpgrades();
        renderCharacter();
        const c = $('char-upgrades').children[i];
        if (c) c.classList.add('bought');
        playUpgradeFx(p);
      };
    }
    card.appendChild(b);
    list.appendChild(card);
  });
}

// Amélioration achetée : grande animation au centre de l'écran (fx.js)
function playUpgradeFx(p) {
  const l = passiveLvl(p.id), max = l >= p.max;
  playFx({
    color: PASSIVE_COLORS[p.id] || 'var(--accent)', visual: ico(p.icon), chevs: true, cls: max ? 'max' : '',
    title: `${p.name} <span>niveau ${l}</span>`, sub: p.total(l) + (max ? ' · niveau maximum !' : ''),
  });
}

// Bouton « Améliorations » : niveaux achetés
function refreshUpgradeButton() {
  const lvl = PASSIVES.reduce((a, p) => a + passiveLvl(p.id), 0), max = PASSIVES.reduce((a, p) => a + p.max, 0);
  $('char-upg-count').textContent = `${lvl} / ${max} niveaux`;
}

// Lignes de statistiques : icône, libellé, valeur (+ bonus des améliorations)
function charRows(rows) {
  return rows.map(([k, v, bonus], i) => {
    const m = /^(<svg[\s\S]*?<\/svg>|<img[^>]*>)\s*([\s\S]*)$/.exec(k);
    const icon = m ? m[1] : '', label = m ? m[2] : k;
    return `<div class="stat-line" style="--i:${i}"><span class="sl-icon">${icon}</span><span class="sl-label">${label}</span>
      <b>${v}${bonus ? `<em>${bonus}</em>` : ''}</b></div>`;
  }).join('');
}

function renderCharacter(animate = false) {
  $('char-stats').classList.toggle('anim', animate);
  const base = baseStats();
  const S0 = baseStats();
  applyPassives(S0);
  const pct = (v, b) => { const d = Math.round((v / b - 1) * 100); return d ? `(${d > 0 ? '+' : ''}${d}%)` : ''; };
  const plus = (v, b, unit = '') => { const d = +(v - b).toFixed(1); return d ? `(+${String(d).replace('.', ',')}${unit})` : ''; };
  const rerolls = BASE_REROLLS + passiveLvl('reroll');

  $('char-stats').innerHTML = charRows([
    ['<svg class="ico i-heart"><use href="#i-heart"/></svg> PV max', S0.maxHp, plus(S0.maxHp, base.maxHp)],
    ['<svg class="ico i-footprints"><use href="#i-footprints"/></svg> Vitesse', Math.round(S0.speed), pct(S0.speed, base.speed)],
    ['<svg class="ico i-biceps-flexed"><use href="#i-biceps-flexed"/></svg> Dégâts', `×${S0.dmg.toFixed(2)}`, pct(S0.dmg, base.dmg)],
    ['<svg class="ico i-cog"><use href="#i-cog"/></svg> Cadence de tir', `×${S0.rate.toFixed(2)}`, pct(S0.rate, base.rate)],
    ['<svg class="ico i-refresh-cw"><use href="#i-refresh-cw"/></svg> Temps de rechargement', `×${S0.reloadMult.toFixed(2)}`, pct(S0.reloadMult, base.reloadMult)],
    ['<svg class="ico i-eye"><use href="#i-eye"/></svg> Chance de critique', `${Math.round(S0.crit * 100)}%`, plus(Math.round(S0.crit * 100), Math.round(base.crit * 100), '%')],
    ['<svg class="ico i-sword"><use href="#i-sword"/></svg> Dégâts critiques', `×${S0.critMult.toFixed(2).replace('.', ',')}`, ''],
    ['<svg class="ico i-shield"><use href="#i-shield"/></svg> Armure', S0.armor, plus(S0.armor, base.armor)],
    ['<svg class="ico i-sprout"><use href="#i-sprout"/></svg> Régénération', `${S0.regen.toFixed(1).replace('.', ',')} PV/s`, plus(S0.regen, base.regen)],
    ['<svg class="ico i-magnet"><use href="#i-magnet"/></svg> Rayon de collecte', Math.round(S0.magnet), pct(S0.magnet, base.magnet)],
    ['<svg class="ico i-graduation-cap"><use href="#i-graduation-cap"/></svg> Gain d\'XP', `×${S0.xpMult.toFixed(2)}`, pct(S0.xpMult, base.xpMult)],
    [`${ico(equippedGadget().icon)} Recharge du gadget`, `${String(+(equippedGadget().cd * S0.gadgetCd).toFixed(1)).replace('.', ',')} s`, ''],
    ['<svg class="ico i-dices"><use href="#i-dices"/></svg> Relances par partie', rerolls, plus(rerolls, BASE_REROLLS)],
    ['<svg class="ico i-coins"><use href="#i-coins"/></svg> Bonus de pièces', `+${10 * passiveLvl('greed')}%`, ''],
  ]);

}

/* Historique des parties (page Succès, colonne de droite) */
function renderHistory(animate = false) {
  $('char-history').classList.toggle('anim', animate);
  const s = SAVE.stats;
  const runs = s.runs || 0;
  const wr = s.weaponRuns || {};
  const favId = Object.keys(wr).sort((a, b) => wr[b] - wr[a])[0];
  const fav = favId ? WEAPONS.find(w => w.id === favId) : null;
  const ownedWeapons = WEAPONS.filter(isWeaponUnlocked).length;
  const passiveLevels = PASSIVES.reduce((a, p) => a + passiveLvl(p.id), 0);
  const passiveMax = PASSIVES.reduce((a, p) => a + p.max, 0);

  $('char-history').innerHTML = charRows([
    ['<svg class="ico i-gamepad-2"><use href="#i-gamepad-2"/></svg> Parties jouées', runs],
    ['<svg class="ico i-top-hat"><use href="#i-top-hat"/></svg> Victoires contre Valentin', s.wins || 0],
    ['<svg class="ico i-zap"><use href="#i-zap"/></svg> Prochain combat final', 'Vague ' + SAVE.finalWave],
    ['<svg class="ico i-skull"><use href="#i-skull"/></svg> Ennemis tués (total)', s.totalKills || 0],
    ['<svg class="ico i-crown"><use href="#i-crown"/></svg> Boss vaincus (total)', s.totalBossKills || 0],
    ['<svg class="ico i-timer"><use href="#i-timer"/></svg> Temps de jeu total', formatTime(s.totalTime || 0)],
    ['<svg class="ico i-trophy"><use href="#i-trophy"/></svg> Partie la plus longue', formatTime(s.bestTime || 0)],
    ['<svg class="ico i-waves"><use href="#i-waves"/></svg> Vague max', s.bestWave || 0],
    ['<svg class="ico i-star"><use href="#i-star"/></svg> Niveau max', s.bestLevel || 0],
    ['<svg class="ico i-sword"><use href="#i-sword"/></svg> Max d\'ennemis en 1 partie', s.bestKills || 0],
    ['<svg class="ico i-coins"><use href="#i-coins"/></svg> Pièces gagnées (total)', s.totalCoins || 0],
    ['<svg class="ico i-piggy-bank"><use href="#i-piggy-bank"/></svg> Meilleur gain en 1 partie', s.bestCoins || 0],
    ['<svg class="ico i-gem"><use href="#i-gem"/></svg> Points d\'amélioration gagnés (total)', s.totalGems || 0],
    ['<svg class="ico i-trending-up"><use href="#i-trending-up"/></svg> Moyenne d\'ennemis / partie', runs ? Math.round((s.totalKills || 0) / runs) : 0],
    ['<svg class="ico i-heart"><use href="#i-heart"/></svg> Arme favorite', fav ? `${weaponIcon(fav)} ${fav.name} (${wr[favId]})` : '—'],
    ['<svg class="ico i-lock-open"><use href="#i-lock-open"/></svg> Armes débloquées', `${ownedWeapons} / ${WEAPONS.length}`],
    ['<svg class="ico i-sparkles"><use href="#i-sparkles"/></svg> Améliorations achetées', `${passiveLevels} / ${passiveMax} niveaux`],
  ]);
}

/* ---------- Boutons ---------- */
$('btn-play').onclick = () => openScreen('modeselect'); // choix du mode (et du didacticiel), puis de l'arme (modes.js)
$('btn-character').onclick = () => openScreen('character');
$('btn-shop').onclick = () => openScreen('shop');
$('btn-help').onclick = () => openScreen('help');
$('btn-achievements').onclick = () => openScreen('achievements');

/* ---------- Aide : onglets Contrôles / Comment jouer / Histoire ---------- */
let helpTab = 'controls';
function renderHelp() {
  if (helpTab === 'story') $('help-story').innerHTML = LORE.map(s => `<section><h3>${s.title}</h3><p>${s.text}</p></section>`).join('');
  for (const t of document.querySelectorAll('[data-help]')) t.classList.toggle('active', t.dataset.help === helpTab);
  for (const p of document.querySelectorAll('[data-help-panel]')) p.classList.toggle('hidden', p.dataset.helpPanel !== helpTab);
}
for (const t of document.querySelectorAll('[data-help]')) {
  t.onclick = () => { helpTab = t.dataset.help; renderHelp(); $('help').scrollTop = 0; };
}
for (const b of document.querySelectorAll('.overlay .back')) b.onclick = () => openScreen('menu');
$('weaponselect').querySelector('.back').onclick = () => openScreen('modeselect'); // retour au choix du mode

// Hauteur de l'en-tête de chaque page, pour coller les onglets juste en dessous
const headObs = new ResizeObserver(entries => {
  for (const e of entries) e.target.closest('.page').style.setProperty('--head-h', e.target.offsetHeight + 'px');
});
for (const h of document.querySelectorAll('.page .page-head')) headObs.observe(h);

// Démarrage : écran avec juste JOUER, puis le menu (ou le choix du pseudo à la première connexion)
$('btn-start').onclick = () => openScreen(hasAccount() ? 'menu' : 'login');
openScreen('start');
$('btn-start').focus(); // Entrée ou Espace lance aussi

// Récupère la progression du compte si elle est plus récente en ligne (autre appareil)
cloudSync().then(changed => {
  syncDone = true;
  if ((changed || state === 'menu') && SCREENS[state]) openScreen(state); // réaffiche l'écran avec la progression à jour
}).catch(() => { syncDone = true; /* hors ligne : on garde la progression de cet appareil */ });

/* Choix de l'arme : la molette fait défiler la liste horizontalement */
$('weapons').addEventListener('wheel', e => {
  const el = e.currentTarget;
  if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  e.preventDefault();
  el.scrollBy({ left: e.deltaY * 1.2 });
}, { passive: false });

/* Choix de l'arme : flèches de part et d'autre de la liste (et touches ← →) pour passer d'une arme à l'autre */
function scrollWeapons(dir) {
  const el = $('weapons'), card = el.querySelector('.card');
  if (!card) return;
  const step = card.offsetWidth + parseFloat(getComputedStyle(el).columnGap || 0);
  el.scrollBy({ left: dir * step });
}
/* Flèche grisée en bout de liste, les deux cachées si toutes les armes tiennent à l'écran */
function refreshWeaponNav() {
  const el = $('weapons');
  const max = el.scrollWidth - el.clientWidth;
  const nav = document.querySelector('.ws-carousel');
  nav.classList.toggle('no-scroll', max <= 2);
  $('ws-prev').disabled = el.scrollLeft <= 2;
  $('ws-next').disabled = el.scrollLeft >= max - 2;
}
$('ws-prev').onclick = e => { scrollWeapons(-1); e.currentTarget.blur(); };
$('ws-next').onclick = e => { scrollWeapons(1); e.currentTarget.blur(); };
$('weapons').addEventListener('scroll', refreshWeaponNav, { passive: true });
window.addEventListener('resize', refreshWeaponNav);
// L'écran est encore caché quand buildWeaponMenu tourne (largeurs à 0) : on recalcule dès que le carrousel
// prend sa vraie taille, et quand les cartes changent (ouverture de l'écran, déblocage d'une arme…)
const weaponNavObs = new ResizeObserver(() => refreshWeaponNav());
weaponNavObs.observe($('weapons'));
new MutationObserver(() => requestAnimationFrame(refreshWeaponNav)).observe($('weapons'), { childList: true });

/* ---------- Panneau « Jouable uniquement sur PC » ----------
 * Affiché par style.css (#pc-only) sur téléphone, tablette ou fenêtre très étroite. */
const pcOnly = $('pc-only');
$('po-url').textContent = location.href; // adresse à recopier sur l'ordinateur
pcOnly.addEventListener('pointerdown', e => e.stopPropagation()); // toucher le panneau ne lance pas la musique
window.addEventListener('resize', () => { // fenêtre rétrécie en pleine partie : pause
  if (state === 'playing' && getComputedStyle(pcOnly).display !== 'none') setPause(true);
});
