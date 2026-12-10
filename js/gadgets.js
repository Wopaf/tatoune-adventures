'use strict';

/* =====================================================================
 *  Gadgets : un seul équipé à la fois (page Personnages), lancé avec Espace.
 *  cd   : temps de recharge de base (secondes), réduit par l'atout Réflexes
 *  dur  : durée de l'effet (secondes), 0 = effet instantané
 *  L'effet de chaque gadget est géré dans game.js (useGadget).
 * ===================================================================== */
const GADGETS = [
  { id: 'dash', name: 'Dash', icon: 'wind', color: '#4dd0e1', cd: 30, dur: 0,
    desc: 'Te propulse très vite dans ta direction, invulnérable pendant le trajet.' },
  { id: 'sock', name: 'Chaussette puante', icon: 'sock', color: '#9ccc65', cd: 60, dur: 6,
    desc: 'Pendant 6 s, les ennemis fuient ton personnage.' },
  { id: 'rage', name: 'Rage', icon: 'flame', color: '#ff3d3d', cd: 60, dur: 5,
    desc: 'Pendant 5 s, la cadence de tir et les dégâts de ton arme sont multipliés par 2.' },
  { id: 'timeStop', name: 'Activateur temporel', icon: 'hourglass', color: '#82b1ff', cd: 60, dur: 4,
    desc: 'Pendant 4 s, tous les ennemis et leurs projectiles sont figés.' },
  { id: 'ion', name: 'Impulsion ionique', icon: 'zap', color: '#22e4ff', cd: 60, dur: 0,
    desc: 'Déclenche une très large onde ionique qui blesse et repousse tous les ennemis autour de toi.' },
  { id: 'medkit', name: 'Kit de soin', icon: 'bandage', color: '#ff5c8a', cd: 60, dur: 0,
    desc: 'Soigne 10% de tes PV max.' },
  { id: 'plasma', name: 'Bouclier plasma', icon: 'shield', color: '#b388ff', cd: 60, dur: 5,
    desc: 'Pendant 5 s, tu ne subis aucun dégât.' },
  { id: 'skates', name: 'Chaussures à roulettes', icon: 'footprints', color: '#ffb02e', cd: 45, dur: 10,
    desc: 'Pendant 10 s, tu te déplaces 25% plus vite.' },
];

const gadgetById = id => GADGETS.find(g => g.id === id);
function equippedGadget() { return gadgetById(SAVE.gadget) || GADGETS[0]; }
function equipGadget(id) { SAVE.gadget = id; persist(); }
