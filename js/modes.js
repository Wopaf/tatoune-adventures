'use strict';

/* =====================================================================
 *  Modes de jeu (écran « Choisis ton mode de jeu », après « Lancer une partie »)
 *    - Histoire    : la partie classique (vagues, boss, Valentin, repère) ;
 *    - Survivor    : pas de vagues, des ennemis sans fin (50 au maximum à l'écran),
 *                    difficulté exponentielle, score et récompenses qui grimpent avec le temps ;
 *    - Bac à sable : salle de jeux sans arme (arcade, machine à sous) et salle
 *                    d'entraînement (voir sandbox.js).
 * ===================================================================== */
let gameMode = 'story'; // mode de la prochaine partie (lu par newRun dans game.js)

const GAME_MODES = [
  { id: 'story', name: 'Histoire', icon: 'book-open', color: '#3d8bff',
    desc: 'Survis aux vagues de clones, bats Thérèse et Jéjé, puis affronte Valentin le Techno-Sorcier pour libérer ta famille.' },
  { id: 'survivor', name: 'Survivor', icon: 'hourglass', color: '#ff2e88',
    desc: 'Pas de vagues : les ennemis arrivent sans fin et deviennent de plus en plus forts. Tiens le plus longtemps possible !' },
  { id: 'sandbox', name: 'Bac à sable', icon: 'gamepad-2', color: '#ffe23f',
    desc: 'Pas de combat : une salle de jeux avec des bornes d\'arcade et une machine à sous, et une salle d\'entraînement pour tester tes armes.' },
];
const modeById = id => GAME_MODES.find(m => m.id === id) || GAME_MODES[0];

function buildModeMenu() {
  const box = $('modes');
  box.innerHTML = '';
  for (const m of GAME_MODES) {
    const card = document.createElement('div');
    // Bac à sable : à débloquer sur l'ordinateur de Valentin · Survivor : verrouillé au premier lancement (pagesLocked, menu.js)
    const firstRun = m.id === 'survivor' && pagesLocked();
    const locked = (m.id === 'sandbox' && !SAVE.sandboxUnlocked) || firstRun;
    card.className = 'card mode' + (locked ? ' locked' : '');
    card.style.setProperty('--rc', m.color);
    card.innerHTML = `
      <div class="icon">${ico(m.icon)}</div>
      <div class="name">${m.name}</div>
      <div class="desc">${m.desc}</div>
      ${m.id === 'story' ? storyDifficultyHtml() : ''}
      <div class="special">${firstRun ? `${ico('lock')} Regarde d'abord la cinématique du mode Histoire` : locked ? `${ico('lock')} À débloquer sur l'ordinateur de Valentin` : modeRecord(m.id)}</div>
      <div class="mode-go">${locked ? `${ico('lock')} Verrouillé` : `Jouer ${ico('chevron-right')}`}</div>`;
    card.onclick = () => { // le clic est joué par audio.js (CLICKABLE), comme pour les autres cartes
      if (firstRun) { toast(`${ico('lock')} Le mode Survivor est verrouillé : lance une partie en mode Histoire et regarde la cinématique jusqu'au bout.`); return; }
      if (locked) { toast(`${ico('lock')} Le Bac à sable est verrouillé : trouve le programme « Débloqué Bac à sable » sur l'ordinateur de Valentin.`); return; }
      chooseMode(m.id);
    };
    box.appendChild(card);
  }
}

/* Carte Histoire : jauge de difficulté en 5 segments, un de plus par partie terminée (victoire contre Valentin),
 * comme la difficulté réelle (G.ramp, STORY_RAMP_* dans game.js) */
function storyDifficultyHtml() {
  const n = Math.min(SAVE.stats.wins || 0, STORY_RAMP_MAX_WINS);
  const segs = Array.from({ length: STORY_RAMP_MAX_WINS }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('');
  return `<div class="mode-diff" title="La difficulté augmente à chaque partie terminée (${STORY_RAMP_MAX_WINS} fois au plus) : plus d'ennemis, boss plus résistants">
    <span class="md-label">Difficulté</span><span class="md-gauge">${segs}</span><b class="md-val">${n} / ${STORY_RAMP_MAX_WINS}</b></div>`;
}

// Petite ligne de record en bas de chaque carte
function modeRecord(id) {
  const s = SAVE.stats;
  if (id === 'story') { // parties terminées : Valentin vaincu
    const n = s.wins || 0;
    return n ? `${ico('trophy')} ${n} partie${n > 1 ? 's' : ''} terminée${n > 1 ? 's' : ''}` : 'Aucune partie terminée pour l\'instant';
  }
  if (id === 'survivor') {
    const b = SAVE.survivorScores[0];
    return b ? `${ico('timer')} Record : ${formatTime(s.survivorBest || 0)} · ${fmtScore(b.score)} pts` : 'Aucune partie pour l\'instant';
  }
  return `${ico('coins')} ${fmtScore(SAVE.coins)} pièces à dépenser`;
}

function chooseMode(id) {
  if (id === 'sandbox' && !SAVE.sandboxUnlocked) return; // verrouillé (voir computer.js)
  if (id === 'survivor' && pagesLocked()) return; // premier lancement (menu.js)
  gameMode = id;
  if (id === 'sandbox') { startSandbox(); return; } // sandbox.js : on démarre sans arme
  openScreen('weaponselect');
}

/* =====================================================================
 *  Survivor
 * ===================================================================== */
const SURV = {
  double: 180,        // s : les PV des ennemis doublent toutes les 3 minutes
  dmgExp: 0.45,       // dégâts des ennemis = multiplicateur ^ 0,45 (ils doublent toutes les ~6 min 40)
  interval: 0.9,      // délai entre deux apparitions au départ (s), raccourci avec la difficulté
  minInterval: 0.12,
  maxPerTick: 5,
  bossFirst: 150,     // premier boss errant (s), puis toutes les bossMin–bossMax s
  bossMin: 120, bossMax: 200,
  scorePerSec: 5,     // points par seconde survécue (× difficulté)
  scorePerKill: 10,   // points par ennemi (× difficulté), ×50 pour un boss
  // Récompenses : multiplicateur k = 2^(minutes / 5) − 1 → 5 min : ×1, 10 min : ×3, 15 min : ×7, 20 min : ×15
  rewardDouble: 300,
  coins: 150,         // pièces pour k = 1 (5 minutes tenues)
  gems: 4,            // points d'amélioration pour k = 1
  maxChests: 10,      // coffres : 1 par palier de k, plafonnés
};

const survivorMult = () => Math.pow(2, G.time / SURV.double);
const survivorDmg = () => Math.pow(survivorMult(), SURV.dmgExp);
const survivorSpeed = () => 1 + Math.min(0.4, (G.time / 900) * 0.4); // jusqu'à +40 % de vitesse à 15 min
const survivorRewardK = t => Math.pow(2, t / SURV.rewardDouble) - 1;

function startSurvivor() {
  G.wave = 1;
  G.surv = { score: 0, spawnT: 1, bossT: SURV.bossFirst };
  mouse.down = false;
  showOnly(null);
  state = 'playing';
  showBanner('Survivor : tiens le plus longtemps possible !');
}

// Apparitions sans fin, jamais plus de MAX_ENEMIES (enemies.js) ennemis en même temps
function updateSurvivor(dt) {
  const s = G.surv, m = survivorMult();
  s.score += SURV.scorePerSec * m * dt;
  const alive = G.enemies.length; // les ennemis morts sont retirés à chaque image
  s.spawnT -= dt;
  if (s.spawnT <= 0) {
    s.spawnT += Math.max(SURV.minInterval, SURV.interval / Math.pow(m, 0.8));
    const n = Math.min(MAX_ENEMIES - alive, SURV.maxPerTick, 1 + Math.floor(G.time / 75));
    for (let i = 0; i < n; i++) spawnAtEdge(pickEnemyType());
  }
  // Boss errant de temps en temps (pas de calendrier) : il lâche un coffre comme en mode Histoire
  s.bossT -= dt;
  if (s.bossT <= 0 && !G.boss && alive < MAX_ENEMIES) {
    s.bossT = rand(SURV.bossMin, SURV.bossMax);
    const key = pick(['therese', 'jeje']);
    spawnAtEdge(key);
    playSfx('boss');
    showBanner(`${ENEMY_TYPES[key].name} débarque !`, true);
    catEvent('boss');
  }
}

function survivorKill(e) {
  G.surv.score += SURV.scorePerKill * (e.type.boss ? 50 : 1) * survivorMult();
}

function survivorHudText() {
  return `<b class="surv-tag">Survivor</b> · Difficulté ×${frNum(survivorMult(), 1)} · ${fmtScore(G.surv.score)} pts`;
}

function survivorRewards(g) {
  const k = survivorRewardK(g.time);
  return {
    k,
    coins: Math.floor(SURV.coins * k * (1 + 0.1 * passiveLvl('greed')) * (1 + 0.1 * (g.plunder || 0))),
    gems: Math.floor(SURV.gems * k),
    chests: Math.min(SURV.maxChests, Math.floor(k)),
  };
}

function survivorGameOver(abandoned) {
  const r = survivorRewards(G);
  const bossChests = G.boxes;
  G.boxes += r.chests; // ajoutés aux coffres de boss ramassés, à ouvrir dans Personnages
  const st = SAVE.stats;
  st.survivorRuns = (st.survivorRuns || 0) + 1; // avant recordRun : il vérifie les succès (parties Histoire = total − Survivor)
  recordRun(G, r.coins, r.gems, player.level, weapon.id);
  st.survivorBest = Math.max(st.survivorBest || 0, Math.floor(G.time));
  const entry = { score: Math.floor(G.surv.score), time: Math.floor(G.time), kills: G.kills, weapon: weapon.id, date: Date.now() };
  SAVE.survivorScores.push(entry);
  SAVE.survivorScores.sort((a, b) => b.score - a.score || a.date - b.date);
  SAVE.survivorScores = SAVE.survivorScores.slice(0, SCORE_KEEP);
  persist();
  const rank = SAVE.survivorScores.indexOf(entry) + 1;
  syncGlobalScore('survivor').catch(() => { /* hors ligne : renvoyé à la prochaine ouverture du menu */ });

  $('gotitle').textContent = abandoned ? 'Partie abandonnée' : 'Survivor terminé';
  ui.gameover.classList.remove('victory');
  $('goscore').innerHTML = `Score Survivor : <b>${fmtScore(entry.score)}</b>` + (
    rank === 1 && SAVE.survivorScores.length > 1 ? '<em class="rec"><svg class="ico i-trophy"><use href="#i-trophy"/></svg> Nouveau record Survivor !</em>'
    : rank > 1 ? `<em>${rank}e meilleur score Survivor</em>` : '');
  showGains(r.coins, r.gems, G.boxes, bossChests ? `dont ${bossChests} ${bossChests > 1 ? 'coffres' : 'coffre'} de boss` : '');
  // Prochain palier : le multiplicateur double toutes les 5 minutes
  const nextMin = (Math.floor(G.time / SURV.rewardDouble) + 1) * (SURV.rewardDouble / 60);
  renderStatGrid(ui.goStats, [
    ['Temps survécu', formatTime(G.time)],
    ['Multiplicateur de récompenses', `×${frNum(r.k, 2)}`],
    ['Prochain palier', `${nextMin} min : ×${frNum(survivorRewardK(nextMin * 60), 0)}`],
    ['Difficulté atteinte', `×${frNum(survivorMult(), 1)}`],
    ['Niveau', player.level],
    ['Ennemis tués', G.kills],
    ['Boss vaincus', G.bossKills],
    ['Arme', weapon.name],
    ['Atouts', Object.values(G.upgrades).reduce((a, b) => a + b, 0)],
  ]);
}
