'use strict';

/* =====================================================================
 *  Sauvegarde locale (localStorage) : pièces, armes achetées, passifs
 * ===================================================================== */
const SAVE_KEY = 'tatoune.save';
const FINAL_WAVE_START = 10;   // manche du boss final lors de la toute première partie
const VICTORY_BONUS = 250;      // pièces bonus en battant le boss final

function loadSave() {
  const def = {
    coins: 0,
    finalWave: FINAL_WAVE_START, // manche du boss final (recule d'une manche à chaque victoire)
    weapons: [],          // ids des armes achetées
    passives: {},         // id -> niveau
    stats: {
      runs: 0, bestWave: 0, bestTime: 0, totalKills: 0,
      totalTime: 0, totalBossKills: 0, totalCoins: 0,
      bestLevel: 0, bestKills: 0, bestCoins: 0, totalLevels: 0,
      wins: 0,          // victoires contre Valentin le Techno-Sorcier
      weaponRuns: {},   // id d'arme -> nombre de parties
    },
  };
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (raw) {
      return {
        ...def, ...raw,
        weapons: Array.isArray(raw.weapons) ? raw.weapons : [],
        passives: { ...(raw.passives || {}) },
        stats: { ...def.stats, ...(raw.stats || {}) },
      };
    }
  } catch { /* sauvegarde illisible : on repart de zéro */ }
  // Reprise de l'ancienne sauvegarde des armes débloquées
  try {
    const old = JSON.parse(localStorage.getItem('tatoune.unlockedWeapons'));
    if (Array.isArray(old)) def.weapons = old;
  } catch { /* rien */ }
  return def;
}

const SAVE = loadSave();

function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch { /* stockage indisponible */ }
}

/* ---------- Armes ---------- */
function isWeaponUnlocked(w) {
  return !!w.starter || SAVE.weapons.includes(w.id);
}

function unlockWeapon(id) {
  if (SAVE.weapons.includes(id)) return false;
  SAVE.weapons.push(id);
  persist();
  return true;
}

function buyWeapon(w) {
  if (isWeaponUnlocked(w) || SAVE.coins < w.price) return false;
  SAVE.coins -= w.price;
  unlockWeapon(w.id);
  return true;
}

/* ---------- Passifs permanents ---------- */
const PASSIVES = [
  { id: 'vitality', icon: '❤️', name: 'Vitalité', max: 5, cost: [80, 150, 250, 400, 600],
    per: '+10 PV max', total: l => `+${10 * l} PV max`,
    apply(S, l) { S.maxHp += 10 * l; } },
  { id: 'power', icon: '💥', name: 'Puissance', max: 5, cost: [120, 220, 360, 550, 800],
    per: '+5% de dégâts', total: l => `+${5 * l}% de dégâts`,
    apply(S, l) { S.dmg *= 1 + 0.05 * l; } },
  { id: 'haste', icon: '⚙️', name: 'Gâchette rodée', max: 5, cost: [120, 220, 360, 550, 800],
    per: '+4% de cadence de tir', total: l => `+${4 * l}% de cadence`,
    apply(S, l) { S.rate *= 1 + 0.04 * l; } },
  { id: 'reload', icon: '🔄', name: 'Doigts de fée', max: 5, cost: [100, 180, 300, 450, 650],
    per: '-5% de temps de rechargement', total: l => `-${5 * l}% de rechargement`,
    apply(S, l) { S.reloadMult *= 1 - 0.05 * l; } },
  { id: 'swift', icon: '👟', name: 'Agilité', max: 3, cost: [100, 200, 350],
    per: '+4% de vitesse de déplacement', total: l => `+${4 * l}% de vitesse`,
    apply(S, l) { S.speed *= 1 + 0.04 * l; } },
  { id: 'armor', icon: '🛡️', name: 'Peau dure', max: 3, cost: [200, 400, 700],
    per: '+1 armure (dégâts reçus -1)', total: l => `+${l} armure`,
    apply(S, l) { S.armor += l; } },
  { id: 'regen', icon: '🌿', name: 'Récupération', max: 3, cost: [150, 300, 500],
    per: '+0,2 PV/s', total: l => `+${(0.2 * l).toFixed(1).replace('.', ',')} PV/s`,
    apply(S, l) { S.regen += 0.2 * l; } },
  { id: 'magnet', icon: '🧲', name: 'Attraction', max: 3, cost: [80, 160, 280],
    per: '+15% de rayon de collecte', total: l => `+${15 * l}% de rayon de collecte`,
    apply(S, l) { S.magnet *= 1 + 0.15 * l; } },
  { id: 'wisdom', icon: '📚', name: 'Sagesse', max: 5, cost: [100, 180, 300, 450, 650],
    per: '+5% d\'XP', total: l => `+${5 * l}% d'XP`,
    apply(S, l) { S.xpMult += 0.05 * l; } },
  { id: 'reroll', icon: '🎲', name: 'Relances', max: 3, cost: [200, 400, 700],
    per: '+1 relance par partie', total: l => `+${l} relance${l > 1 ? 's' : ''}`,
    apply() { /* géré au début de la partie */ } },
  { id: 'greed', icon: '🪙', name: 'Avidité', max: 5, cost: [150, 250, 400, 600, 900],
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
  if (c === null || SAVE.coins < c) return false;
  SAVE.coins -= c;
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
function computeCoins(g) {
  const base = g.kills * 0.25 + (g.wave - 1) * 10 + g.bossKills * 50 + g.time / 6 + (g.won ? VICTORY_BONUS : 0);
  return Math.floor(base * (1 + 0.1 * passiveLvl('greed')));
}

function recordRun(g, coins, level, weaponId) {
  const s = SAVE.stats;
  SAVE.coins += coins;
  s.runs++;
  s.totalKills += g.kills;
  s.totalTime += Math.floor(g.time);
  s.totalBossKills += g.bossKills;
  s.totalCoins += coins;
  s.totalLevels += level - 1;
  s.bestWave = Math.max(s.bestWave, g.wave);
  s.bestTime = Math.max(s.bestTime, Math.floor(g.time));
  s.bestLevel = Math.max(s.bestLevel, level);
  s.bestKills = Math.max(s.bestKills, g.kills);
  s.bestCoins = Math.max(s.bestCoins, coins);
  s.weaponRuns = s.weaponRuns || {};
  s.weaponRuns[weaponId] = (s.weaponRuns[weaponId] || 0) + 1;
  // Victoire : le boss final arrivera une manche plus tard la prochaine fois
  if (g.won) {
    s.wins++;
    SAVE.finalWave = Math.max(FINAL_WAVE_START, SAVE.finalWave || FINAL_WAVE_START) + 1;
  }
  persist();
}
