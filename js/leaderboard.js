'use strict';

/* =====================================================================
 *  Scores : score de fin de partie, scores personnels (localStorage)
 *  et classement mondial (Firebase, via son API REST : aucun SDK à charger).
 *
 *  - Compte = un pseudo, sans mot de passe (nœud « players », clé = pseudo normalisé).
 *  - Nœud « scores » (et « survivor ») : une entrée par partie, plusieurs par compte possibles.
 *    Les règles (database.rules.json) vérifient seulement que les valeurs sont plausibles.
 * ===================================================================== */
const SCORE_KEEP = 10;          // scores personnels conservés
const GLOBAL_TOP = 10;         // lignes du classement mondial
const NAME_MAX = 16;

// Score d'une partie : on récompense surtout la progression (vagues, boss)
function computeScore(g) {
  return Math.floor(
    g.kills * 10 + (g.wave - 1) * 100 + g.bossKills * 500 + g.time + (g.won ? 5000 : 0));
}

/* ---------- Scores personnels ---------- */
function personalBest() {
  return SAVE.scores.length ? SAVE.scores[0] : null;
}

// Enregistre la partie ; renvoie son rang dans les scores perso (1 = record), ou 0
function recordScore(g, weaponId) {
  const entry = {
    score: computeScore(g), wave: g.wave, kills: g.kills, time: Math.floor(g.time),
    boss: g.bossKills, weapon: weaponId, won: !!g.won, date: Date.now(),
  };
  SAVE.scores.push(entry);
  SAVE.scores.sort((a, b) => b.score - a.score || a.date - b.date);
  SAVE.scores = SAVE.scores.slice(0, SCORE_KEEP);
  persist();
  return { entry, rank: SAVE.scores.indexOf(entry) + 1 };
}

/* ---------- Compte : un simple pseudo, sans mot de passe ----------
 * La clé du compte est le pseudo normalisé (minuscules, sans accents) :
 * retaper le même pseudo sur un autre appareil retrouve le même compte.
 * Jeu entre proches : aucune sécurité voulue. */
const NAME_MIN = 2;

function cleanName(s) {
  return String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
}
// Clé utilisable dans la Realtime Database (interdits : . $ # [ ] /)
function accountKey(name) {
  return cleanName(name).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || '_';
}
const hasAccount = () => !!SAVE.account;
const playerName = () => SAVE.name || 'Joueur';

/* ---------- Firebase (REST) ---------- */
const globalEnabled = () => !!(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.databaseURL);
const DB = () => FIREBASE_CONFIG.databaseURL.replace(/\/+$/, '');
// Paramètres de requête de la Realtime Database (les valeurs sont en JSON)
const dbQuery = o => Object.entries(o).map(([k, v]) => `${k}=${encodeURIComponent(JSON.stringify(v))}`).join('&');

async function dbGet(p) {
  const r = await fetch(`${DB()}/${p}.json`);
  if (!r.ok) throw new Error(`get ${r.status}`);
  return r.json();
}
async function dbDelete(p) {
  const r = await fetch(`${DB()}/${p}.json`, { method: 'DELETE' });
  if (!r.ok) throw new Error(`delete ${r.status}`);
}
async function dbPut(p, v) {
  const r = await fetch(`${DB()}/${p}.json`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v),
  });
  if (!r.ok) throw new Error(`put ${r.status}`);
  return r.json();
}

// Le compte existe-t-il en ligne ? { exists, name } ; null si la base est injoignable
async function findAccount(name) {
  if (!globalEnabled()) return null;
  try {
    const p = await dbGet(`players/${accountKey(name)}`);
    return { exists: !!p, name: p ? p.name : null };
  } catch { return null; }
}

// Inscrit le compte en ligne s'il n'y est pas encore (sans effet hors ligne)
async function registerAccount() {
  if (!globalEnabled() || !hasAccount() || SAVE.accountOnline) return;
  const key = SAVE.account;
  const name = SAVE.name;
  const p = await dbGet(`players/${key}`);
  if (!p) await dbPut(`players/${key}`, { name, created: Date.now() });
  if (SAVE.account !== key) return; // compte changé entre-temps : ne pas marquer le nouveau comme inscrit
  SAVE.accountOnline = true;
  storeLocal(); // information propre à cet appareil : pas besoin de la renvoyer en ligne
}

/* ---------- Sauvegarde en ligne : toute la progression, liée au compte ----------
 * saves/<clé du compte> contient la sauvegarde complète (pièces, gemmes, armes,
 * améliorations, chapeaux, coffres, scores, statistiques).
 * Chaque modification est envoyée peu après ; au lancement, la version la plus récente gagne. */
const CLOUD_DELAY = 1200;
let cloudTimer = 0;

function cloudPayload() {
  const { accountOnline, ...data } = SAVE; // accountOnline : propre à l'appareil
  return data;
}

async function cloudPush() {
  clearTimeout(cloudTimer);
  cloudTimer = 0;
  if (!globalEnabled() || !hasAccount()) return;
  await dbPut(`saves/${SAVE.account}`, cloudPayload());
}

function cloudSaveSoon() {
  if (!globalEnabled() || !hasAccount()) return;
  clearTimeout(cloudTimer);
  cloudTimer = setTimeout(() => cloudPush().catch(() => { /* hors ligne : renvoyé au prochain lancement */ }), CLOUD_DELAY);
}

// Fermeture de l'onglet : on envoie tout de suite ce qui restait en attente
window.addEventListener('pagehide', () => {
  if (!cloudTimer || !globalEnabled() || !hasAccount()) return;
  clearTimeout(cloudTimer);
  fetch(`${DB()}/saves/${SAVE.account}.json`, {
    method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cloudPayload()),
  }).catch(() => {});
});

// Au lancement : garde la version la plus récente (cet appareil ou en ligne).
// Renvoie true si la progression a été remplacée par celle du compte en ligne.
async function cloudSync() {
  if (!globalEnabled() || !hasAccount()) return false;
  const key = SAVE.account;
  const remote = await dbGet(`saves/${key}`);
  if (SAVE.account !== key) return false; // compte changé pendant la lecture : cette sauvegarde n'est pas la sienne
  if (remote && (Number(remote.updated) || 0) > (SAVE.updated || 0)) {
    const online = SAVE.accountOnline;
    replaceSave({ ...remote, account: SAVE.account, name: remote.name || SAVE.name });
    SAVE.accountOnline = online;
    storeLocal();
    return true;
  }
  if (!remote || (SAVE.updated || 0) > (Number(remote.updated) || 0)) await cloudPush();
  return false;
}

// Connexion (ou création) : on bascule sur ce compte.
// existing : le compte existe déjà en ligne (true), n'existe pas (false), inconnu hors ligne (null)
async function login(name, existing) {
  name = cleanName(name);
  const key = accountKey(name);
  const hadAccount = hasAccount();
  if (key === SAVE.account) { SAVE.name = name; persist(); return; }

  let remote = null;
  if (existing && globalEnabled()) {
    // Lecture impossible : on ne bascule pas. Sinon le compte repartirait de zéro ici, et cette version vide,
    // plus récente, écraserait sa vraie progression en ligne
    remote = await dbGet(`saves/${key}`);
  }
  if (remote) {
    // Compte existant : on récupère toute sa progression
    replaceSave({ ...remote, account: key, name: remote.name || name });
    SAVE.accountOnline = true;
    storeLocal();
    return;
  }
  // Nouveau compte : la toute première fois, il reprend la progression déjà faite sur cet appareil ;
  // en changeant de compte, il démarre à zéro
  if (hadAccount) replaceSave(null);
  SAVE.account = key;
  SAVE.name = name;
  SAVE.globalSent = 0;          // le meilleur score sera envoyé pour ce compte
  SAVE.globalSentName = '';
  SAVE.survivorSent = 0;        // idem pour le classement Survivor
  SAVE.survivorSentName = '';
  SAVE.globalSentSig = '';      // aucune ligne encore envoyée pour ce compte
  SAVE.survivorSentSig = '';
  SAVE.accountOnline = false;
  persist();
  registerAccount().catch(() => { /* hors ligne : réessayé plus tard */ });
}

const int = v => Math.max(0, Math.floor(Number(v) || 0));

/* ---------- Remise à zéro des classements mondiaux (bouton de test, menu.js) ----------
 * boards/resetAt : date de la dernière remise à zéro. Les scores perso plus anciens ne sont plus envoyés,
 * sinon chaque joueur remettrait son ancien record en ligne à son prochain lancement. */
let boardsResetP = null;
function boardsResetAt() {
  boardsResetP ||= dbGet('boards/resetAt').then(v => Number(v) || 0).catch(() => 0); // illisible (règles pas encore publiées) : aucune remise à zéro
  return boardsResetP;
}
// Une remise à zéro a eu lieu depuis le dernier envoi : rien n'est plus « déjà envoyé »
function applyBoardsReset(at) {
  if (!at || (SAVE.boardsReset || 0) >= at) return;
  SAVE.boardsReset = at;
  for (const B of Object.values(BOARDS)) { SAVE[B.sent] = 0; SAVE[B.sentName] = ''; SAVE[B.sig] = ''; delete SAVE[B.sent + 'Avatar']; }
  persist();
}
// Vide les deux classements mondiaux, pour tous les joueurs
async function resetGlobalBoards() {
  const at = Date.now();
  await dbPut('boards/resetAt', at); // d'abord la date : un joueur qui se synchronise entre-temps ne renvoie pas son ancien record
  boardsResetP = Promise.resolve(at);
  await Promise.all(Object.values(BOARDS).map(B => dbDelete(B.path)));
  applyBoardsReset(at);
}
/* Classements mondiaux, un par mode.
 * Une ligne par partie : chaque score des scores perso (les SCORE_KEEP meilleurs) a sa propre ligne en ligne,
 * clé « <compte>~<date de la partie> », avec le champ acc = clé du compte. Un même joueur peut donc
 * apparaître plusieurs fois dans le classement. Un score qui sort des scores perso est retiré en ligne.
 * (Ancien format : une seule ligne par compte, clé = compte ; elle est remplacée au premier envoi.)
 * path : nœud de la base · list : scores perso depuis la dernière remise à zéro · sent : meilleur score envoyé
 * sig : ce qui a déjà été envoyé (pour ne rien renvoyer si rien n'a changé) · row : ligne envoyée */
const BOARDS = {
  story: {
    path: 'scores', list: at => SAVE.scores.filter(s => (s.date || 0) > at), sent: 'globalSent', sentName: 'globalSentName', sig: 'globalSentSig',
    row: b => ({ score: int(b.score), wave: Math.max(1, int(b.wave)), kills: int(b.kills), time: int(b.time),
      weapon: String(b.weapon || '').slice(0, 20), won: !!b.won, date: int(b.date) }),
  },
  survivor: {
    path: 'survivor', list: at => SAVE.survivorScores.filter(s => (s.date || 0) > at), sent: 'survivorSent', sentName: 'survivorSentName', sig: 'survivorSentSig',
    avatar: true, // l'image de profil est affichée dans ce classement (avatars.js)
    row: b => ({ score: int(b.score), kills: int(b.kills), time: int(b.time), weapon: String(b.weapon || '').slice(0, 20), date: int(b.date) }),
  },
};
const runKey = (acc, date) => `${acc}~${int(date)}`;
const isMyRow = (r, acc) => !!acc && (r.acc === acc || r.key === acc);

// Lignes en ligne d'un compte dans un classement : { clé: ligne } (ancienne ligne unique comprise)
async function myOnlineRows(B, acc) {
  const r = await fetch(`${DB()}/${B.path}.json?${dbQuery({ orderBy: 'acc', equalTo: acc })}`);
  if (!r.ok) throw new Error('mine ' + r.status);
  const rows = (await r.json()) || {};
  const legacy = await dbGet(`${B.path}/${acc}`);
  if (legacy) rows[acc] = legacy;
  return rows;
}
// Supprime toutes les lignes d'un compte dans un classement (bouton « Tout effacer », menu.js)
async function deleteMyRows(B, acc) {
  const rows = await myOnlineRows(B, acc);
  await Promise.all(Object.keys(rows).map(k => dbDelete(`${B.path}/${k}`)));
}

// Envoie les scores perso du mode qui ne sont pas encore en ligne, retire ceux qui n'y ont plus leur place
const submitting = {};
function syncGlobalScore(mode = 'story') {
  if (!globalEnabled() || !hasAccount()) return Promise.resolve(false);
  return boardsResetAt().then(at => { applyBoardsReset(at); return sendGlobalScore(mode, at); });
}
function sendGlobalScore(mode, resetAt) {
  const B = BOARDS[mode];
  const list = B.list(resetAt);
  if (!list.length && !SAVE[B.sig]) return registerAccount().then(() => false);
  const name = playerName(), avatar = B.avatar && SAVE.avatar ? SAVE.avatar : null;
  const sig = JSON.stringify([SAVE.account, name, avatar, list.map(s => int(s.date))]);
  if (SAVE[B.sig] === sig) return Promise.resolve(false);
  if (submitting[mode]) return submitting[mode];
  const acc = SAVE.account; // scores, pseudo et image ci-dessus sont ceux de ce compte
  const same = () => SAVE.account === acc; // faux si on a changé de compte pendant l'envoi
  submitting[mode] = (async () => {
    await registerAccount();
    if (!same()) return false;
    const online = await myOnlineRows(B, acc);
    if (!same()) return false;
    const wanted = {};
    for (const s of list) wanted[runKey(acc, s.date)] = { name, acc, ...B.row(s), ...(avatar ? { avatar } : {}) };
    // D'abord les nouvelles lignes (ou celles dont le pseudo / l'image a changé), puis on retire les autres
    await Promise.all(Object.entries(wanted).map(([k, v]) => {
      const cur = online[k];
      if (cur && cur.name === v.name && (cur.avatar || null) === (v.avatar || null) && cur.score === v.score) return null;
      return dbPut(`${B.path}/${k}`, v);
    }));
    await Promise.all(Object.keys(online).filter(k => !wanted[k]).map(k => dbDelete(`${B.path}/${k}`)));
    if (!same()) return false; // lignes bien envoyées pour l'ancien compte, mais rien à noter dans la sauvegarde du nouveau
    SAVE[B.sent] = list.reduce((m, s) => Math.max(m, int(s.score)), 0);
    SAVE[B.sentName] = name;
    SAVE[B.sig] = sig;
    persist();
    return true;
  })().finally(() => { submitting[mode] = null; });
  return submitting[mode];
}
const syncAllScores = () => Promise.allSettled([syncGlobalScore('story'), syncGlobalScore('survivor')]);

// Top mondial du mode + rang du joueur s'il n'est pas dans le top
async function fetchGlobalScores(mode = 'story') {
  const B = BOARDS[mode];
  const r = await fetch(`${DB()}/${B.path}.json?${dbQuery({ orderBy: 'score', limitToLast: GLOBAL_TOP })}`);
  if (!r.ok) throw new Error('top ' + r.status);
  const data = (await r.json()) || {};
  const rows = Object.entries(data)
    .map(([key, v]) => ({ key, ...v }))
    .sort((a, b) => b.score - a.score || a.date - b.date);

  let me = null;
  const key = SAVE.account, sent = SAVE[B.sent] || 0;
  if (key && sent && !rows.some(x => isMyRow(x, key))) {
    // Rang = nombre de lignes au score strictement supérieur + 1 (compté jusqu'à 1000)
    const c = await fetch(`${DB()}/${B.path}.json?${dbQuery({ orderBy: 'score', startAt: sent + 1, limitToFirst: 1000 })}`);
    if (c.ok) {
      const n = Object.keys((await c.json()) || {}).length;
      me = { rank: n >= 1000 ? '1000+' : n + 1, name: playerName(), score: sent, avatar: SAVE.avatar };
    }
  }
  return { rows, key, me };
}
