'use strict';

const lvl = id => (G && G.upgrades[id]) || 0;

/* Atouts qui dépendent d'un autre : s'il te manque l'atout de base, tu l'obtiens au niveau 1
 * (il apparaît alors dans ta liste d'atouts et peut ensuite monter normalement). */
function grant(id) {
  if (lvl(id)) return;
  G.upgrades[id] = 1;
  UPGRADE_BY_ID[id].apply();
}

// Réduit le chargeur (atouts à contrepartie) sans laisser plus de balles que sa nouvelle taille
function cutMag(f) { S.magCut *= f; player.ammo = Math.min(player.ammo, magSize()); }

/*
 * Atouts proposés à chaque niveau, tous avec la même chance d'apparaître.
 * Leur couleur vient de leur type (UPGRADE_TYPES, plus bas).
 */
const UPGRADES = [
  { id: 'dmg', icon: 'weight', name: 'Calibre lourd', max: 8,
    desc: '+15% de dégâts pour toutes tes attaques.',
    apply() { S.dmg *= 1.15; } },
  { id: 'rate', icon: 'cog', name: 'Gâchette sensible', max: 8,
    desc: '+12% de cadence de tir.',
    apply() { S.rate *= 1.12; } },
  { id: 'speed', icon: 'footprints', name: 'Bottes légères', max: 5,
    desc: '+10% de vitesse de déplacement.',
    apply() { S.speed *= 1.10; } },
  { id: 'hp', icon: 'heart', name: 'Constitution', max: 8,
    desc: '+25 PV max et soigne 25 PV.',
    apply() { S.maxHp += 25; heal(25); } },
  { id: 'magnet', icon: 'magnet', name: 'Aimant', max: 5,
    desc: '+40% de rayon de collecte de l\'XP.',
    apply() { S.magnet *= 1.4; } },
  { id: 'velocity', icon: 'target', name: 'Canon rayé', max: 5,
    desc: '+20% de vitesse des balles et +15% de portée.',
    apply() { S.projSpeed *= 1.2; S.range *= 1.15; } },
  { id: 'regen', icon: 'sprout', name: 'Régénération', max: 5,
    desc: 'Régénère +0,3 PV par seconde.',
    apply() { S.regen += 0.3; } },
  { id: 'mag', icon: 'package', name: 'Chargeur étendu', max: 5,
    desc: '+30% de balles dans le chargeur.',
    apply() { const before = magSize(); S.magMult += 0.3; player.ammo += magSize() - before; } },
  { id: 'reload', icon: 'refresh-cw', name: 'Mains agiles', max: 5,
    desc: '-15% de temps de rechargement.',
    apply() { S.reloadMult *= 0.85; } },

  { id: 'multishot', icon: 'split', name: 'Tir multiple', max: 3,
    desc: '+1 projectile par tir, en éventail, mais -10% de dégâts des tirs.',
    apply() { S.extraProj += 1; S.bulletDmg *= 0.9; } },
  { id: 'pierce', icon: 'arrow-big-right-dash', name: 'Perforation', max: 5,
    desc: 'Les balles traversent +1 ennemi.',
    apply() { S.pierce += 1; } },
  { id: 'crit', icon: 'eye', name: 'Œil de lynx', max: 6,
    desc: '+7% de chance de coup critique.',
    apply() { S.crit += 0.07; } },
  { id: 'critdmg', icon: 'sword', name: 'Point faible', max: 5,
    desc: '+25% de dégâts critiques.',
    apply() { S.critMult += 0.25; } },
  { id: 'armor', icon: 'brick-wall', name: 'Blindage', max: 5,
    desc: 'Réduit de 2 les dégâts de chaque coup reçu.',
    apply() { S.armor += 2; } },
  { id: 'size', icon: 'circle', name: 'Gros calibre', max: 4,
    desc: '+30% de taille des balles et +8% de dégâts.',
    apply() { S.size *= 1.3; S.dmg *= 1.08; } },
  { id: 'burn', icon: 'flame', name: 'Balles incendiaires', max: 5,
    desc: 'Les impacts enflamment les ennemis pendant 3 s. Plus fort à chaque niveau.',
    apply() { S.burn += 1; } },
  { id: 'slow', icon: 'snowflake', name: 'Balles cryo', max: 5,
    desc: 'Les impacts ralentissent les ennemis. Plus fort à chaque niveau.',
    apply() { S.slow += 1; } },
  { id: 'xp', icon: 'graduation-cap', name: 'Érudit', max: 5,
    desc: '+20% d\'XP gagnée.',
    apply() { S.xpMult += 0.2; } },
  { id: 'dash', icon: 'wind', name: 'Réflexes', max: 3,
    desc: '-20% de temps de recharge du gadget (Espace).',
    apply() { S.gadgetCd *= 0.8; } },
  { id: 'back', icon: 'undo-2', name: 'Tir arrière', max: 2,
    desc: () => (lvl('back') === 0 ? 'Tire aussi une salve derrière toi.' : 'Tire aussi sur les deux côtés.'),
    apply() { S.back += 1; } },
  { id: 'lifesteal', icon: 'droplet', name: 'Vampirisme', max: 5,
    desc: '+4% de chance par impact de récupérer 1 PV.',
    apply() { S.lifesteal += 1; } },
  { id: 'lastShot', icon: 'sparkle', name: 'Dernière balle', max: 3,
    desc: 'La dernière balle du chargeur inflige +75% de dégâts et est plus grosse (+25% avec une arme à 1 munition).',
    apply() { S.lastShot += 1; } },
  { id: 'freshMag', icon: 'battery-full', name: 'Chargeur neuf', max: 3,
    desc: () => `Après chaque rechargement, +40% de cadence pendant ${2 + lvl('freshMag')} s.`,
    apply() { S.freshMag += 1; } },
  { id: 'ammoSave', icon: 'coins', name: 'Économe', max: 3,
    desc: '+12% de chance qu\'un tir ne consomme pas de munition.',
    apply() { S.ammoSave += 1; } },
  { id: 'tungsten', icon: 'biceps-flexed', name: 'Noyau surchargé', max: 4,
    desc: '+28% de dégâts des tirs de ton arme, mais -8% de cadence.',
    apply() { S.bulletDmg *= 1.28; S.rate *= 0.92; } },
  { id: 'heavyRounds', icon: 'trending-up', name: 'Munitions lourdes', max: 3,
    desc: '+30% de dégâts des tirs de ton arme, mais -20% de capacité du chargeur.',
    apply() { S.bulletDmg *= 1.3; cutMag(0.8); } },
  { id: 'compactMag', icon: 'timer', name: 'Chargeur compact', max: 3,
    desc: '-30% de temps de rechargement et +10% de dégâts des tirs de ton arme, mais -20% de capacité du chargeur.',
    apply() { S.reloadMult *= 0.7; S.bulletDmg *= 1.1; cutMag(0.8); } },

  { id: 'bounce', icon: 'repeat', name: 'Ricochet', max: 4,
    desc: 'Les balles rebondissent vers un ennemi proche (+1 rebond).',
    apply() { S.bounce += 1; } },
  { id: 'explosive', icon: 'bomb', name: 'Balles explosives', max: 4,
    desc: 'Chaque impact provoque une explosion. Plus grande à chaque niveau.',
    apply() { S.explosive += 1; } },
  { id: 'chain', icon: 'zap', name: 'Arc électrique', max: 4,
    desc: 'Les impacts peuvent libérer un éclair qui saute d\'ennemi en ennemi.',
    apply() { S.chain += 1; } },
  { id: 'orbit', icon: 'orbit', name: 'Lames orbitales', max: 5,
    desc: '+1 lame qui tourne autour de toi (14 dégâts par coup, repousse les ennemis).',
    apply() { S.orbit += 1; } },
  { id: 'aura', icon: 'sun', name: 'Champ statique', max: 5,
    desc: 'Une aura blesse les ennemis proches et leur applique tes effets de feu et de glace.',
    apply() { S.aura += 1; } },
  { id: 'drone', icon: 'rocket', name: 'Drone de combat', max: 3,
    desc: '+1 drone qui tire seul sur les ennemis (10 dégâts, ~1,7 tir/s) et applique tes effets d\'impact.',
    apply() { S.drone += 1; } },
  { id: 'reloadNova', icon: 'circle-dot-dashed', name: 'Décharge', max: 3,
    desc: 'La fin d\'un rechargement libère une onde de choc autour de toi. Plus ton chargeur est grand, plus elle fait mal.',
    apply() { S.reloadNova += 1; } },
  { id: 'adrenaline', icon: 'syringe', name: 'Adrénaline', max: 1,
    desc: 'Jusqu\'à +80% de cadence de tir quand tes PV sont bas.',
    apply() { S.adrenaline = 1; } },

  { id: 'combustion', icon: 'flame-kindling', name: 'Combustion', max: 1,
    desc: 'Les ennemis en feu explosent à leur mort et enflamment leurs voisins. Donne Balles incendiaires (niv. 1) si tu ne l\'as pas.',
    apply() { S.combustion = true; grant('burn'); } },
  { id: 'fracture', icon: 'thermometer-snowflake', name: 'Fracture', max: 1,
    desc: '+30% de chance de critique et +30% de dégâts critiques contre les ennemis ralentis. Donne Balles cryo (niv. 1) si tu ne l\'as pas.',
    apply() { S.fracture = true; grant('slow'); } },
  { id: 'overload', icon: 'cloud-lightning', name: 'Surcharge', max: 1,
    desc: 'Les éclairs appliquent tes effets d\'impact et sautent sur 2 ennemis de plus. Donne Arc électrique (niv. 1) si tu ne l\'as pas.',
    apply() { S.overload = true; grant('chain'); } },
  { id: 'shards', icon: 'asterisk', name: 'Éclats', max: 1,
    desc: 'Chaque ennemi tué libère 3 éclats tranchants (10 dégâts, traversent 1 ennemi).',
    apply() { S.shards = true; } },
  { id: 'harvest', icon: 'wheat', name: 'Moisson', max: 1,
    desc: 'Chaque orbe d\'XP ramassé soigne 0,5 PV. +30% de rayon de collecte.',
    apply() { S.harvest = true; S.magnet *= 1.3; } },
  { id: 'momentum', icon: 'fast-forward', name: 'Élan', max: 1,
    desc: '+20% de dégâts tant que tu te déplaces.',
    apply() { S.momentum = true; } },
  { id: 'shockdash', icon: 'waves', name: 'Onde de choc', max: 1,
    desc: 'Utiliser ton gadget libère une onde qui blesse et repousse violemment les ennemis (à la fin du trajet pour le Dash).',
    apply() { S.shockDash = true; } },
  { id: 'chargedBlades', icon: 'settings', name: 'Lames chargées', max: 1,
    desc: 'Les lames orbitales déclenchent souvent des éclairs. Donne Lames orbitales (niv. 1) si tu ne l\'as pas.',
    apply() { S.chargedBlades = true; grant('orbit'); } },
  { id: 'swarm', icon: 'bug', name: 'Essaim', max: 1,
    desc: 'Les drones tirent 2x plus vite et héritent de ton Tir multiple et de ta Perforation. Donne Drone de combat (niv. 1) si tu ne l\'as pas.',
    apply() { S.swarm = true; grant('drone'); } },
  { id: 'bouncyBombs', icon: 'party-popper', name: 'Bombes rebondissantes', max: 1,
    desc: '+1 rebond, explosions 40% plus grandes, chaque rebond augmente les dégâts de 15%.',
    apply() { S.bouncyBombs = true; S.bounce += 1; } },
  { id: 'staticReload', icon: 'plug-zap', name: 'Recharge statique', max: 1,
    desc: 'La fin d\'un rechargement lance des éclairs sur jusqu\'à 6 ennemis proches. Plus ton chargeur est grand, plus ils font mal.',
    apply() { S.staticReload = true; } },
  { id: 'scavenger', icon: 'recycle', name: 'Récupération', max: 1,
    desc: 'Chaque ennemi tué a 35% de chance de remettre une balle dans ton chargeur.',
    apply() { S.scavenger = true; } },
  { id: 'coupDeGrace', icon: 'swords', name: 'Coup de grâce', max: 1,
    desc: 'La dernière balle du chargeur provoque une énorme explosion enflammée à l\'impact.',
    apply() { S.coupDeGrace = true; } },
  { id: 'execute', icon: 'skull', name: 'Exécution', max: 1,
    desc: 'Les ennemis (hors boss) sous 15% de PV sont exécutés instantanément.',
    apply() { S.execute = true; } },

  // ---------- Nouveaux atouts ----------
  { id: 'firstBlood', icon: 'skip-forward', name: 'Frappe d\'ouverture', max: 3,
    desc: '+30% de dégâts contre les ennemis encore intacts (PV au maximum).',
    apply() { S.firstBlood += 1; } },
  { id: 'bossSlayer', icon: 'crown', name: 'Tueur de boss', max: 4,
    desc: '+20% de dégâts contre les boss.',
    apply() { S.bossSlayer += 1; } },
  { id: 'steady', icon: 'lock', name: 'Sang-froid', max: 3,
    desc: '+15% de dégâts quand tu restes immobile.',
    apply() { S.steady += 1; } },
  { id: 'berserk', icon: 'heart-pulse', name: 'Furie', max: 3,
    desc: 'Jusqu\'à +30% de dégâts quand tes PV sont bas (plus tu es blessé, plus c\'est fort).',
    apply() { S.berserk += 1; } },
  { id: 'laserSight', icon: 'locate-fixed', name: 'Viseur laser', max: 2,
    desc: '-40% de dispersion des tirs et +5% de chance de critique.',
    apply() { S.spreadMult *= 0.6; S.crit += 0.05; } },
  { id: 'shatter', icon: 'diamond', name: 'Gel profond', max: 3,
    desc: '+15% de dégâts contre les ennemis ralentis. Donne Balles cryo (niv. 1) si tu ne l\'as pas.',
    apply() { S.shatter += 1; grant('slow'); } },
  { id: 'pyre', icon: 'flask-conical', name: 'Napalm', max: 3,
    desc: '+15% de dégâts contre les ennemis en feu. Donne Balles incendiaires (niv. 1) si tu ne l\'as pas.',
    apply() { S.pyre += 1; grant('burn'); } },
  { id: 'highVoltage', icon: 'link', name: 'Haute tension', max: 3,
    desc: '+30% de dégâts des éclairs (Arc électrique, Arc Tesla, Orage, Lames chargées, Recharge statique). Donne Arc électrique (niv. 1) si tu n\'as aucun éclair.',
    apply() { S.highVoltage += 1; if (!weapon.arc && !lvl('storm')) grant('chain'); } },
  { id: 'shapedCharge', icon: 'maximize', name: 'Charge creuse', max: 3,
    desc: 'Toutes tes explosions sont 20% plus grandes et font 15% de dégâts en plus. Donne Balles explosives (niv. 1) si ton arme n\'explose pas.',
    apply() { S.shapedCharge += 1; if (!weapon.explosion) grant('explosive'); } },
  { id: 'quickDraw', icon: 'play', name: 'Dégainage', max: 3,
    desc: 'Les 3 premiers tirs après un rechargement font +25% de dégâts.',
    apply() { S.quickDraw += 1; } },
  { id: 'autoLoader', icon: 'battery-charging', name: 'Chargeur automatique', max: 3,
    desc: () => `Une balle revient seule dans ton chargeur toutes les ${String(+(3 / (lvl('autoLoader') + 1)).toFixed(1)).replace('.', ',')} s.`,
    apply() { S.autoLoader += 1; } },
  { id: 'pulse', icon: 'activity', name: 'Pulsation', max: 4,
    desc: 'Toutes les 5 s, une onde d\'énergie blesse et repousse les ennemis autour de toi. Plus large et plus forte à chaque niveau.',
    apply() { S.pulse += 1; } },
  { id: 'storm', icon: 'sparkles', name: 'Orage', max: 4,
    desc: 'La foudre frappe régulièrement un ennemi proche au hasard. Plus fréquente et plus forte à chaque niveau.',
    apply() { S.storm += 1; } },
  { id: 'calibration', icon: 'scissors', name: 'Calibrage', max: 3,
    desc: '+40% de dégâts des lames orbitales, de l\'aura, des drones, de la Pulsation et de l\'Orage. Donne Drone de combat (niv. 1) si tu n\'as aucune arme auxiliaire.',
    apply() {
      S.auxDmg *= 1.4;
      if (!['orbit', 'aura', 'drone', 'pulse', 'storm'].some(lvl)) grant('drone');
    } },
  { id: 'energyShield', icon: 'shield', name: 'Bouclier d\'énergie', max: 3,
    desc: () => `Bloque complètement un coup, puis se recharge en ${14 - 3 * (lvl('energyShield') + 1)} s.`,
    apply() { S.shield += 1; if (S.shield === 1) player.shieldReady = true; } },
  { id: 'trophy', icon: 'trophy', name: 'Trophée de chasse', max: 3,
    desc: '+8% de chance de récupérer 3 PV à chaque ennemi tué.',
    apply() { S.trophy += 1; } },
  { id: 'thorns', icon: 'spikes', name: 'Épines', max: 3,
    desc: 'Quand tu es touché, une décharge blesse et repousse les ennemis autour de toi.',
    apply() { S.thorns += 1; } },
  { id: 'secondWind', icon: 'plus', name: 'Second souffle', max: 3,
    desc: 'Sous 40% de PV, tu régénères +1,5 PV par seconde.',
    apply() { S.secondWind += 1; } },
  { id: 'sprint', icon: 'chevrons-right', name: 'Sprint', max: 3,
    desc: () => `Après avoir utilisé ton gadget, +35% de vitesse pendant ${String(0.8 + 0.6 * (lvl('sprint') + 1)).replace('.', ',')} s.`,
    apply() { S.sprint += 1; } },
  { id: 'plunder', icon: 'piggy-bank', name: 'Pillage', max: 5,
    desc: '+10% de pièces gagnées à la fin de la partie.',
    apply() { G.plunder = (G.plunder || 0) + 1; } },
  { id: 'gadgetPower', icon: 'battery-full', name: 'Surcharge de gadget', max: 3,
    desc: 'Ton gadget est 30% plus puissant : effets plus longs, soin et onde plus forts, dash plus long.',
    apply() { S.gadgetPower += 0.3; } },
  { id: 'gadgetRecharge', icon: 'refresh-cw', name: 'Batterie de combat', max: 3,
    desc: 'Chaque ennemi tué réduit de 0,15 s la recharge de ton gadget.',
    apply() { S.gadgetRecharge += 1; } },
];

/* Proposés quand tout le reste est au maximum */
const FALLBACK_UPGRADES = [
  { id: 'medkit', icon: 'bandage', name: 'Trousse de soin', type: 'survival', max: Infinity, hidden: true,
    desc: 'Restaure 50% de tes PV.', apply() { heal(S.maxHp * 0.5); } },
  { id: 'power', icon: 'star', name: 'Puissance brute', type: 'attack', max: Infinity, hidden: true,
    desc: '+5% de dégâts.', apply() { S.dmg *= 1.05; } },
];

/* Types d'atouts : couleur des cartes et classement dans l'encyclopédie */
const UPGRADE_TYPES = {
  attack:    { label: 'Puissance de feu',  icon: 'crosshair', color: '#ff5252',
               ids: ['dmg', 'tungsten', 'rate', 'velocity', 'multishot', 'pierce', 'crit', 'critdmg', 'size', 'back', 'adrenaline',
                     'firstBlood', 'bossSlayer', 'steady', 'berserk', 'laserSight',
                     'fracture', 'shards', 'momentum', 'execute'] },
  effects:   { label: "Effets d'impact",   icon: 'zap', color: '#ffa040',
               ids: ['burn', 'slow', 'explosive', 'chain', 'bounce', 'combustion', 'overload', 'bouncyBombs',
                     'shatter', 'pyre', 'highVoltage', 'shapedCharge'] },
  ammo:      { label: 'Munitions',         icon: 'package', color: '#ffe23f',
               ids: ['mag', 'reload', 'heavyRounds', 'compactMag', 'lastShot', 'freshMag', 'ammoSave', 'reloadNova', 'staticReload', 'scavenger', 'coupDeGrace',
                     'quickDraw', 'autoLoader'] },
  auxiliary: { label: 'Armes auxiliaires', icon: 'orbit', color: '#b388ff',
               ids: ['orbit', 'aura', 'drone', 'chargedBlades', 'swarm', 'pulse', 'storm', 'calibration'] },
  survival:  { label: 'Survie',            icon: 'shield', color: '#5cf08e',
               ids: ['hp', 'regen', 'armor', 'lifesteal', 'harvest', 'energyShield', 'trophy', 'thorns', 'secondWind'] },
  utility:   { label: 'Mobilité et utilitaire', icon: 'footprints', color: '#40c4ff',
               ids: ['speed', 'magnet', 'xp', 'dash', 'shockdash', 'sprint', 'plunder', 'gadgetPower', 'gadgetRecharge'] },
};

/* Couleur du picto de chaque atout (le cadre de la carte garde la couleur du type) */
const UPGRADE_COLORS = {
  // Puissance de feu
  dmg: '#ff6e6e', tungsten: '#ff8a65', rate: '#90a4ae', velocity: '#4dd0e1', multishot: '#ffd54f',
  pierce: '#81d4fa', crit: '#69f0ae', critdmg: '#e0e0e0', size: '#ffab91', back: '#b39ddb', adrenaline: '#ff4081',
  fracture: '#80deea', shards: '#fff59d', momentum: '#40c4ff', execute: '#cfd8dc',
  firstBlood: '#ff5252', bossSlayer: '#ffd740', steady: '#9fa8da', berserk: '#ff1744', laserSight: '#ff3d3d',
  // Effets d'impact
  burn: '#ff7043', slow: '#4fc3f7', explosive: '#ff9100', chain: '#fff176', bounce: '#b2ff59', combustion: '#ff5722',
  overload: '#ffee58', bouncyBombs: '#f48fb1', shatter: '#b3e5fc', pyre: '#ff6d00', highVoltage: '#ffff00', shapedCharge: '#ffa726',
  // Munitions
  mag: '#d7ccc8', reload: '#80cbc4', heavyRounds: '#a1887f', compactMag: '#ffcc80', lastShot: '#ffe57f', freshMag: '#76ff03',
  ammoSave: '#ffd600', reloadNova: '#84ffff', staticReload: '#b388ff', scavenger: '#aed581', coupDeGrace: '#ff6e40',
  quickDraw: '#ffecb3', autoLoader: '#64ffda',
  // Armes auxiliaires
  orbit: '#e1bee7', aura: '#fff9c4', drone: '#80deea', chargedBlades: '#b3e5fc', swarm: '#c5e1a5', pulse: '#ea80fc',
  storm: '#82b1ff', calibration: '#b0bec5',
  // Survie
  hp: '#ff5c8a', regen: '#76ff03', armor: '#bcaaa4', lifesteal: '#d50000', harvest: '#ffe082', energyShield: '#40c4ff',
  trophy: '#ffd740', thorns: '#9ccc65', secondWind: '#00e676',
  // Mobilité et utilitaire
  speed: '#4fc3f7', magnet: '#ef5350', xp: '#b388ff', dash: '#e0f7fa', shockdash: '#29b6f6', sprint: '#18ffff',
  plunder: '#f8bbd0', gadgetPower: '#ffab40', gadgetRecharge: '#64ffda',
  // Secours
  medkit: '#ff8a80', power: '#ffd740',
};

const UPGRADE_BY_ID = {};
for (const u of [...UPGRADES, ...FALLBACK_UPGRADES]) UPGRADE_BY_ID[u.id] = u;
for (const [type, T] of Object.entries(UPGRADE_TYPES)) for (const id of T.ids) UPGRADE_BY_ID[id].type = type;
const upgradeType = u => UPGRADE_TYPES[u.type];
for (const u of Object.values(UPGRADE_BY_ID)) u.color = UPGRADE_COLORS[u.id] || '#ffffff';

/* Picto d'un atout, dans sa couleur propre */
function upgradeIcon(u) {
  return ico(u.icon).replace('<svg ', `<svg style="color:${u.color}" `);
}

function upgradeDesc(u) {
  return typeof u.desc === 'function' ? u.desc() : u.desc;
}

function getChoices(n) {
  const pool = UPGRADES.filter(u => lvl(u.id) < u.max);
  const out = [];
  while (out.length < n && pool.length) {
    const u = pick(pool); // même chance pour tous les atouts
    out.push(u);
    pool.splice(pool.indexOf(u), 1);
  }
  for (const f of FALLBACK_UPGRADES) {
    if (out.length >= n) break;
    out.push(f);
  }
  return out;
}
