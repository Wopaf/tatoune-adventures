'use strict';

/* =====================================================================
 *  Gadgets : un seul équipé à la fois (page Personnages), lancé avec Espace.
 *  cd   : temps de recharge de base (secondes), réduit par l'atout Réflexes
 *  dur  : durée de l'effet (secondes), 0 = effet instantané
 *  boss : boss à battre une fois en mode Histoire pour le débloquer (absent = disponible dès le départ)
 *  L'effet de chaque gadget est géré dans game.js (useGadget).
 * ===================================================================== */
const GADGETS = [
  { id: 'sock', name: 'Chaussette puante', icon: 'sock', color: '#9ccc65', cd: 60, dur: 6,
    desc: 'Pendant 6 s, les ennemis fuient ton personnage.' },
  { id: 'medkit', name: 'Kit de soin', icon: 'bandage', color: '#ff5c8a', cd: 60, dur: 0,
    desc: 'Soigne 10% de tes PV max.' },
  { id: 'dash', boss: 'therese', name: 'Dash', icon: 'wind', color: '#4dd0e1', cd: 30, dur: 0,
    desc: 'Te propulse très vite dans ta direction, invulnérable pendant le trajet.' },
  { id: 'skates', boss: 'therese', name: 'Chaussures à roulettes', icon: 'footprints', color: '#ffb02e', cd: 45, dur: 10,
    desc: 'Pendant 10 s, tu te déplaces 25% plus vite.' },
  { id: 'plasma', boss: 'jeje', name: 'Bouclier plasma', icon: 'shield', color: '#b388ff', cd: 60, dur: 5,
    desc: 'Pendant 5 s, tu ne subis aucun dégât.' },
  { id: 'rage', boss: 'jeje', name: 'Rage', icon: 'flame', color: '#ff3d3d', cd: 60, dur: 5,
    desc: 'Pendant 5 s, la cadence de tir et les dégâts de ton arme sont multipliés par 2.' },
  { id: 'ion', boss: 'valentin', name: 'Impulsion ionique', icon: 'zap', color: '#22e4ff', cd: 60, dur: 0,
    desc: 'Déclenche une très large onde ionique qui blesse et repousse tous les ennemis autour de toi.' },
  { id: 'timeStop', boss: 'valentin', name: 'Activateur temporel', icon: 'hourglass', color: '#82b1ff', cd: 60, dur: 4,
    desc: 'Pendant 4 s, tous les ennemis et leurs projectiles sont figés.' },
];

const gadgetById = id => GADGETS.find(g => g.id === id);
const isGadgetUnlocked = g => !g.boss || !!SAVE.storyBosses[g.boss];
function equippedGadget() { const g = gadgetById(SAVE.gadget); return g && isGadgetUnlocked(g) ? g : GADGETS[0]; }

// Boss vaincu en mode Histoire : débloque ses gadgets tout de suite, la première fois (appelé par killEnemy)
function unlockBossGadgets(boss) {
  const won = GADGETS.filter(g => g.boss === boss && !isGadgetUnlocked(g));
  if (!won.length) return;
  SAVE.storyBosses[boss] = true;
  persist();
  toast(`${ico('lock-open')} Gadgets débloqués : <b>${won.map(g => g.name).join('</b> et <b>')}</b> !`, 'ok');
}
function equipGadget(id) { SAVE.gadget = id; persist(); }
