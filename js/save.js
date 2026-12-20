'use strict';

/* =====================================================================
 *  Sauvegarde : pièces, gemmes, armes, améliorations, chapeaux, scores, statistiques.
 *  Gardée dans le navigateur (localStorage) et, dès qu'il y a un compte,
 *  copiée en ligne dans Firebase (voir « Sauvegarde en ligne » dans leaderboard.js).
 * ===================================================================== */
const SAVE_KEY = 'tatoune.save';
const ACH_LEVEL_RUNS = 15; // niveau à atteindre pour le succès « Toujours au top » (achievements.js)
const BASE_REROLLS = 1;         // relances offertes à chaque partie (l'amélioration « Relances » en ajoute)
const FINAL_WAVE_START = 15;   // manche du boss final lors de la toute première partie (après Thérèse vague 5 et Jéjé vague 10)
const VICTORY_BONUS = 250;      // pièces bonus en battant le boss final

function defaultSave() {
  return {
    coins: 0,
    gems: 0,              // points d'amélioration (ex-« gemmes ») : achètent les améliorations (page Personnages)
    finalWave: FINAL_WAVE_START, // manche du boss final (recule d'une manche à chaque victoire)
    weapons: [],          // ids des armes achetées
    passives: {},         // id -> niveau
    hats: [],             // ids des chapeaux achetés
    hat: null,            // id du chapeau équipé (null = aucun)
    outfits: [],          // ids des tenues obtenues (la tenue de base est toujours là)
    outfit: null,         // id de la tenue portée (null = tenue de base)
    gadget: 'sock',       // id du gadget équipé (lancé avec Espace, voir gadgets.js)
    storyBosses: { therese: false, jeje: false, valentin: false }, // boss déjà battus en mode Histoire (débloquent des gadgets)
    reticles: [],         // ids des réticules achetés (la « Croix » de base est toujours là, voir reticles.js)
    reticle: null,        // id du réticule équipé (null = Croix)
    glasses: [],          // ids des lunettes achetées
    glass: null,          // id des lunettes portées (null = aucunes) ; aucunes au départ
    loane: { hat: null, outfit: null, glass: null }, // équipement de Loane (null = sans chapeau, tenue bleue simple, sans lunettes)
    autoAim: false,       // Mode Automatique, retenu d'une partie à l'autre
    mouseMove: false,     // Déplacement Souris (seulement avec le Mode Automatique)
    avatar: null,         // image de profil (avatars.js) ; null = pas encore choisie
    // Mode Survivor : personnage (tête) et équipement propres à ce mode, pour Tatoune et pour Loane (page Personnages, onglet Survivor)
    survivorGear: {
      tatoune: { hero: 'tatoune', hat: null, outfit: null, glass: null },
      loane: { hero: 'loane', hat: null, outfit: null, glass: null },
    },
    starterKit: true,     // Smoking appliqué par défaut (ancien départ, voir xmasSwap)
    xmasSwap: true,       // sauvegarde à jour : Casquette → Chapeau de Noël, départ en tenue bleue simple (voir normalizeSave)
    noSunDefault: true,   // les lunettes de soleil ne sont plus portées par défaut (voir normalizeSave)
    loaneNoHelm: true,    // Loane ne porte plus de casque par défaut (voir normalizeSave)
    boxes: 0,            // coffres de boss pas encore ouverts
    newItems: { weapons: [], hats: [], outfits: [], glasses: [], riddle: [] }, // débloqués mais pas encore vus dans l'encyclopédie
    achievements: { done: [], claimed: [] }, // succès terminés / récompenses récupérées
    converterOff: false, // convertisseur désactivé : le jeu est terminé
    sandboxUnlocked: false, // mode Bac à sable débloqué (programme de l'ordinateur de Valentin)
    tutorialDone: false,    // didacticiel terminé au moins une fois (tutorial.js)
    introSeen: false,       // cinématique d'introduction regardée jusqu'au bout (cinematic.js) ; sinon : « premier lancement »
    pagesOpen: false,       // Personnages, Boutique, Succès, Encyclopédie ouverts même sans la cinématique (joueur d'avant la cinématique, voir normalizeSave)
    lairVisits: 0, // visites du repère de Valentin (le dialogue change à chaque fois)
    clues: 0, // indices de l'énigme récupérés dans le repère de Valentin (0 à 4)
    scores: [],           // meilleurs scores personnels (voir leaderboard.js)
    survivorScores: [],   // meilleurs scores du mode Survivor (voir modes.js)
    name: '',             // pseudo du compte (affiché dans le classement mondial)
    account: '',          // clé du compte (pseudo normalisé) ; vide = pas encore de compte
    accountOnline: false, // compte déjà inscrit dans la base en ligne
    globalSent: 0,        // meilleur score déjà envoyé au classement mondial
    globalSentName: '',
    survivorSent: 0,      // meilleur score Survivor déjà envoyé au classement mondial Survivor
    survivorSentName: '',
    stats: {
      runs: 0, bestWave: 0, bestTime: 0, totalKills: 0,
      totalTime: 0, totalBossKills: 0, totalCoins: 0, totalGems: 0,
      bestLevel: 0, bestKills: 0, bestCoins: 0, totalLevels: 0,
      level15Runs: 0,   // parties terminées au niveau 15 ou plus (succès « Toujours au top »)
      wins: 0,          // victoires contre Valentin le Techno-Sorcier
      weaponRuns: {},   // id d'arme -> nombre de parties
      killsByType: {},  // type d'ennemi -> nombre de vaincus (succès)
      survivorRuns: 0, survivorBest: 0, // mode Survivor : parties, meilleur temps (s)
      boxesOpened: 0,   // coffres ouverts (succès)
      slotSpent: 0, slotWon: 0, slotJackpots: 0, // machine à sous du bac à sable
    },
    updated: 0,           // date de la dernière modification (départage local / en ligne)
  };
}

// Armes remplacées : l'ancienne arme achetée devient la nouvelle (Cryo-Fusil → Disque Boomerang → Canon à Singularité, même id 'disc')
const WEAPON_RENAMES = { cryo: 'disc' };
const renameWeapon = id => WEAPON_RENAMES[id] || id;
const renameWeapons = list => [...new Set(list.map(renameWeapon))];
function renameWeaponRuns(runs) {
  const out = {};
  for (const [id, n] of Object.entries(runs || {})) out[renameWeapon(id)] = (out[renameWeapon(id)] || 0) + n;
  return out;
}

// Nettoie une sauvegarde lue (navigateur ou Firebase, qui omet les listes vides)
function normalizeSave(raw) {
  const def = defaultSave();
  if (!raw || typeof raw !== 'object') return def;
  // Ancien nom « Loanne » : on reprend son équipement sous la nouvelle clé
  const { loanne: oldLoane, ...rest } = raw;
  raw = { ...rest, loane: raw.loane || oldLoane };
  const out = {
    ...def, ...raw,
    // Sauvegarde d'avant la cinématique, avec des parties déjà jouées : ce n'est pas un premier lancement, rien n'est verrouillé
    pagesOpen: !!raw.pagesOpen || (raw.introSeen === undefined && (raw.stats?.runs || 0) > 0),
    weapons: Array.isArray(raw.weapons) ? renameWeapons(raw.weapons) : [],
    passives: { ...(raw.passives || {}) },
    hats: Array.isArray(raw.hats) ? raw.hats : [],
    hat: typeof raw.hat === 'string' ? raw.hat : null,
    outfits: Array.isArray(raw.outfits) ? raw.outfits : [],
    outfit: typeof raw.outfit === 'string' ? raw.outfit : null,
    gadget: typeof raw.gadget === 'string' ? raw.gadget : 'sock',
    // Ancienne sauvegarde (sans cette information) : on se fie aux boss déjà vaincus, tous modes confondus
    storyBosses: Object.fromEntries(Object.keys(def.storyBosses).map(k => [k,
      !!(raw.storyBosses ? raw.storyBosses[k] : raw.stats?.killsByType?.[k] || (k === 'valentin' && raw.stats?.wins))])),
    avatar: typeof raw.avatar === 'string' ? raw.avatar : null,
    reticles: Array.isArray(raw.reticles) ? raw.reticles : [],
    reticle: typeof raw.reticle === 'string' ? raw.reticle : null,
    glasses: Array.isArray(raw.glasses) ? raw.glasses : [],
    // Lunettes : plus de lunettes de soleil par défaut. Une seule fois, on retire celles que l'ancien défaut avait mises
    glass: typeof raw.glass === 'string' && !(raw.glass === 'sun' && !raw.noSunDefault) ? raw.glass : null,
    loane: {
      hat: raw.loane && typeof raw.loane.hat === 'string' ? raw.loane.hat : null,
      outfit: raw.loane && typeof raw.loane.outfit === 'string' ? raw.loane.outfit : null,
      glass: raw.loane && typeof raw.loane.glass === 'string' && !(raw.loane.glass === 'sun' && !raw.noSunDefault) ? raw.loane.glass : null,
    },
    starterKit: true, // une seule fois : une ancienne sauvegarde reçoit le Smoking
    noSunDefault: true,
    boxes: Math.max(0, Math.floor(Number(raw.boxes) || 0)),
    newItems: {
      weapons: Array.isArray(raw.newItems?.weapons) ? renameWeapons(raw.newItems.weapons) : [],
      hats: Array.isArray(raw.newItems?.hats) ? raw.newItems.hats : [],
      outfits: Array.isArray(raw.newItems?.outfits) ? raw.newItems.outfits : [],
      glasses: Array.isArray(raw.newItems?.glasses) ? raw.newItems.glasses : [],
      riddle: Array.isArray(raw.newItems?.riddle) ? raw.newItems.riddle : [],
    },
    gems: Math.max(0, Math.floor(Number(raw.gems) || 0)),
    scores: Array.isArray(raw.scores) ? raw.scores.filter(x => x && Number.isFinite(x.score)).map(x => ({ ...x, weapon: renameWeapon(x.weapon) })) : [],
    survivorScores: Array.isArray(raw.survivorScores) ? raw.survivorScores.filter(x => x && Number.isFinite(x.score)) : [],
    name: typeof raw.name === 'string' ? raw.name : '',
    account: typeof raw.account === 'string' ? raw.account : '',
    stats: { ...def.stats, ...(raw.stats || {}), weaponRuns: renameWeaponRuns((raw.stats || {}).weaponRuns),
      killsByType: (raw.stats && typeof raw.stats.killsByType === 'object' && raw.stats.killsByType) || {} },
    clues: Math.max(0, Math.min(4, Number(raw.clues) || 0)),
    lairVisits: Math.max(0, Number(raw.lairVisits) || 0),
    converterOff: !!raw.converterOff,
    sandboxUnlocked: !!raw.sandboxUnlocked,
    tutorialDone: !!raw.tutorialDone,
    snakeBest: Math.max(0, Number(raw.snakeBest) || 0), // record du Snake (ordinateur de Valentin)
    achievements: {
      done: Array.isArray(raw.achievements?.done) ? raw.achievements.done : [],
      claimed: Array.isArray(raw.achievements?.claimed) ? raw.achievements.claimed : [],
    },
    // Boss final : départ + 1 vague par victoire (met à jour les anciennes sauvegardes, quand il démarrait vague 10)
    finalWave: Math.max(Number(raw.finalWave) || 0, FINAL_WAVE_START + (Number(raw.stats?.wins) || 0)),
    updated: Number(raw.updated) || 0,
  };
  // Chapeau de Noël à la place de la Casquette, Tenue de Père Noël à la place du T-shirt cyan (devenu la tenue bleue
  // de départ, offerte). Ancienne sauvegarde : le Smoking, l'ancienne tenue de départ, reste à elle et reste porté.
  // Ancienne sauvegarde = une vraie sauvegarde (elle a des pièces) d'avant ce changement. Une sauvegarde presque vide
  // (remise à zéro, nouveau compte) n'en est pas une : sinon elle recevait le Smoking et le casque de Loane.
  const oldSave = !raw.xmasSwap && 'coins' in raw;
  const hatId = id => (id === 'cap' ? 'xmas-hat' : id);
  const outfitId = id => (id === 'basic' ? null : oldSave && !id ? 'tuxedo' : id);
  out.hats = [...new Set(out.hats.map(hatId))];
  const GONE_OUTFITS = ['basic', 'slip-zebra', 'slip-jeje']; // tenues retirées du jeu : effacées des sauvegardes
  out.outfits = out.outfits.filter(id => !GONE_OUTFITS.includes(id));
  if (oldSave && !out.outfits.includes('tuxedo')) out.outfits.push('tuxedo');
  out.hat = hatId(out.hat);
  out.outfit = outfitId(out.outfit);
  out.loane.hat = hatId(out.loane.hat);
  out.loane.outfit = outfitId(out.loane.outfit);
  out.newItems.hats = out.newItems.hats.map(hatId);
  out.newItems.outfits = out.newItems.outfits.filter(id => !GONE_OUTFITS.includes(id)); // sinon la pastille « nouveau » resterait allumée
  out.xmasSwap = true;
  // Équipement du mode Survivor. Première fois : copie de l'équipement actuel (et du personnage choisi avant, s'il y en avait un)
  const gear = (g, slot, story) => {
    const str = v => (typeof v === 'string' ? v : null);
    // Le Minion n'est plus jouable : une sauvegarde qui l'avait choisi reprend la tête du personnage
    if (g && typeof g === 'object') return { hero: (g.hero !== 'minion' && str(g.hero)) || slot, hat: hatId(str(g.hat)), outfit: outfitId(str(g.outfit)), glass: str(g.glass) };
    return { hero: str(raw.survivorHeroes?.[slot]) || slot, hat: story.hat, outfit: story.outfit, glass: story.glass };
  };
  out.survivorGear = {
    tatoune: gear(raw.survivorGear?.tatoune, 'tatoune', out),
    loane: gear(raw.survivorGear?.loane, 'loane', out.loane),
  };
  delete out.survivorHeroes;
  // Une fois : Loane ne garde pas le casque cyber reçu par défaut (seulement s'il a été acheté)
  if (!raw.loaneNoHelm) {
    for (const g of [out.loane, out.survivorGear.loane]) if (g.hat === 'cyberhelm' && !out.hats.includes('cyberhelm')) g.hat = null;
  }
  out.loaneNoHelm = true;
  return out;
}

/* Équipement en cours : celui du mode Histoire (SAVE, SAVE.loane) ou celui du mode Survivor (SAVE.survivorGear).
 * - en partie : celui du mode joué ;
 * - dans les menus : celui de l'onglet choisi dans la page Personnages (charMode), sinon celui du mode Histoire
 *   (boutique, coffres, repère…). Les getters equippedHat(), loaneHat()… passent tous par gearOf(). */
let charMode = 'story'; // onglet de la page Personnages : 'story' ou 'survivor'
const GEAR_MENU_STATES = new Set(['menu', 'modeselect', 'weaponselect', 'shop', 'character', 'codex', 'achievements', 'login', 'start', 'pickacc', 'cinematic']); // cinematic : équipement du mode Histoire
function gearCtx() {
  if (GEAR_MENU_STATES.has(state)) return state === 'character' && charMode === 'survivor' ? 'survivor' : 'story';
  return G?.mode === 'survivor' ? 'survivor' : 'story';
}
const gearOf = who => (gearCtx() === 'survivor' ? SAVE.survivorGear[who] : who === 'loane' ? SAVE.loane : SAVE);

function loadSave() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (raw) return normalizeSave(raw);
  } catch { /* sauvegarde illisible : on repart de zéro */ }
  const def = defaultSave();
  // Reprise de l'ancienne sauvegarde des armes débloquées
  try {
    const old = JSON.parse(localStorage.getItem('tatoune.unlockedWeapons'));
    if (Array.isArray(old)) def.weapons = old;
  } catch { /* rien */ }
  return def;
}

const SAVE = loadSave();

function storeLocal() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch { /* stockage indisponible */ }
}

// Enregistre la progression : dans le navigateur, puis en ligne pour le compte
function persist() {
  SAVE.updated = Date.now();
  storeLocal();
  if (typeof cloudSaveSoon === 'function') cloudSaveSoon();
}

// Remplace toute la progression (sauvegarde du compte récupérée en ligne, ou nouveau compte vierge)
function replaceSave(raw) {
  const n = normalizeSave(raw);
  for (const k of Object.keys(SAVE)) delete SAVE[k];
  Object.assign(SAVE, n);
  storeLocal();
}

/* ---------- Armes ---------- */
function isWeaponUnlocked(w) {
  return !!w.starter || SAVE.weapons.includes(w.id);
}

/* ---------- Nouveautés (pastille orange dans l'encyclopédie) ----------
 * kind : 'weapons' | 'hats' | 'outfits'. La pastille disparaît au survol de la carte. */
function markNew(kind, id) {
  const l = SAVE.newItems[kind];
  if (!l.includes(id)) l.push(id);
}
const isNew = (kind, id) => SAVE.newItems[kind].includes(id);
const hasNew = kind => (kind ? SAVE.newItems[kind].length > 0 : ['weapons', 'hats', 'outfits', 'glasses', 'riddle'].some(k => SAVE.newItems[k].length));
function clearNew(kind, id) {
  const l = SAVE.newItems[kind], i = l.indexOf(id);
  if (i < 0) return;
  l.splice(i, 1);
  persist();
}

function unlockWeapon(id) {
  if (SAVE.weapons.includes(id)) return false;
  SAVE.weapons.push(id);
  markNew('weapons', id);
  persist();
  return true;
}

function buyWeapon(w) {
  if (isWeaponUnlocked(w) || SAVE.coins < w.price) return false;
  SAVE.coins -= w.price;
  unlockWeapon(w.id);
  return true;
}

/* ---------- Améliorations permanentes (prix en gemmes, page Personnages) ---------- */
const PASSIVES = [
  { id: 'vitality', icon: 'heart', name: 'Vitalité', max: 5, cost: [3, 5, 8, 12, 18],
    per: '+10 PV max', total: l => `+${10 * l} PV max`,
    apply(S, l) { S.maxHp += 10 * l; } },
  { id: 'power', icon: 'biceps-flexed', name: 'Puissance', max: 5, cost: [4, 7, 11, 16, 24],
    per: '+5% de dégâts', total: l => `+${5 * l}% de dégâts`,
    apply(S, l) { S.dmg *= 1 + 0.05 * l; } },
  { id: 'precision', icon: 'crosshair', name: 'Œil de lynx', max: 5, cost: [4, 7, 11, 16, 24],
    per: '+2% de chance de coup critique', total: l => `+${2 * l}% de chance de critique`,
    apply(S, l) { S.crit += 0.02 * l; } },
  { id: 'haste', icon: 'cog', name: 'Gâchette rodée', max: 5, cost: [4, 7, 11, 16, 24],
    per: '+4% de cadence de tir', total: l => `+${4 * l}% de cadence`,
    apply(S, l) { S.rate *= 1 + 0.04 * l; } },
  { id: 'reload', icon: 'refresh-cw', name: 'Doigts de fée', max: 5, cost: [3, 6, 9, 13, 19],
    per: '-5% de temps de rechargement', total: l => `-${5 * l}% de rechargement`,
    apply(S, l) { S.reloadMult *= 1 - 0.05 * l; } },
  { id: 'swift', icon: 'footprints', name: 'Agilité', max: 3, cost: [3, 6, 10],
    per: '+4% de vitesse de déplacement', total: l => `+${4 * l}% de vitesse`,
    apply(S, l) { S.speed *= 1 + 0.04 * l; } },
  { id: 'armor', icon: 'shield', name: 'Peau dure', max: 3, cost: [6, 12, 20],
    per: '+1 armure (dégâts reçus -1)', total: l => `+${l} armure`,
    apply(S, l) { S.armor += l; } },
  { id: 'regen', icon: 'sprout', name: 'Récupération', max: 3, cost: [5, 9, 15],
    per: '+0,2 PV/s', total: l => `+${(0.2 * l).toFixed(1).replace('.', ',')} PV/s`,
    apply(S, l) { S.regen += 0.2 * l; } },
  { id: 'magnet', icon: 'magnet', name: 'Attraction', max: 3, cost: [3, 5, 8],
    per: '+15% de rayon de collecte', total: l => `+${15 * l}% de rayon de collecte`,
    apply(S, l) { S.magnet *= 1 + 0.15 * l; } },
  { id: 'wisdom', icon: 'graduation-cap', name: 'Sagesse', max: 5, cost: [3, 6, 9, 13, 19],
    per: '+5% d\'XP', total: l => `+${5 * l}% d'XP`,
    apply(S, l) { S.xpMult += 0.05 * l; } },
  { id: 'reroll', icon: 'dices', name: 'Relances', max: 3, cost: [6, 12, 20],
    per: '+1 relance par partie', total: l => `+${l} relance${l > 1 ? 's' : ''}`,
    apply() { /* géré au début de la partie */ } },
  { id: 'greed', icon: 'coins', name: 'Avidité', max: 5, cost: [5, 8, 12, 18, 26],
    per: '+10% de pièces gagnées', total: l => `+${10 * l}% de pièces`,
    apply() { /* géré en fin de partie */ } },
];

const passiveLvl = id => SAVE.passives[id] || 0;

function passiveCost(p) {
  const l = passiveLvl(p.id);
  return l >= p.max ? null : p.cost[l];
}

function buyPassive(p) {
  const c = passiveCost(p);
  if (c === null || SAVE.gems < c) return false;
  SAVE.gems -= c;
  SAVE.passives[p.id] = passiveLvl(p.id) + 1;
  persist();
  return true;
}

function applyPassives(S) {
  for (const p of PASSIVES) {
    const l = passiveLvl(p.id);
    if (l) p.apply(S, l);
  }
}

/* ---------- Gains de fin de partie ---------- */
// Gemmes : 1 toutes les 3 vagues, 2 par boss vaincu, 10 en cas de victoire
function computeGems(g) {
  return Math.floor(g.wave / 3) + g.bossKills * 2 + (g.won ? 10 : 0);
}

function computeCoins(g) {
  const base = g.kills * 0.25 + (g.wave - 1) * 10 + g.bossKills * 50 + g.time / 6 + (g.won ? VICTORY_BONUS : 0);
  return Math.floor(base * (1 + 0.1 * passiveLvl('greed')) * (1 + 0.1 * (g.plunder || 0))); // plunder : atout Pillage
}

function recordRun(g, coins, gems, level, weaponId) {
  const s = SAVE.stats;
  SAVE.coins += coins;
  SAVE.gems += gems;
  s.totalGems = (s.totalGems || 0) + gems;
  s.runs++;
  s.totalKills += g.kills;
  s.totalTime += Math.floor(g.time);
  s.totalBossKills += g.bossKills;
  s.totalCoins += coins;
  s.totalLevels += level - 1;
  s.bestWave = Math.max(s.bestWave, g.wave);
  s.bestTime = Math.max(s.bestTime, Math.floor(g.time));
  s.bestLevel = Math.max(s.bestLevel, level);
  if (level >= ACH_LEVEL_RUNS) s.level15Runs = (s.level15Runs || 0) + 1;
  s.bestKills = Math.max(s.bestKills, g.kills);
  s.bestCoins = Math.max(s.bestCoins, coins);
  s.weaponRuns = s.weaponRuns || {};
  s.weaponRuns[weaponId] = (s.weaponRuns[weaponId] || 0) + 1;
  s.killsByType = s.killsByType || {};
  for (const [k, n] of Object.entries(g.typeKills || {})) s.killsByType[k] = (s.killsByType[k] || 0) + n;
  SAVE.boxes += g.boxes || 0; // coffres ramassés sur les boss, à ouvrir dans la page Personnages
  // Victoire : le boss final arrivera une manche plus tard la prochaine fois
  if (g.won) {
    s.wins++;
    SAVE.finalWave = Math.max(FINAL_WAVE_START, SAVE.finalWave || FINAL_WAVE_START) + 1;
  }
  persist();
}
