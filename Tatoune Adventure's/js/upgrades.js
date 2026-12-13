'use strict';

const RARITIES = {
  common:    { label: 'Commun',     color: '#b0bec5', weight: 10 },
  rare:      { label: 'Rare',       color: '#4fc3f7', weight: 6 },
  epic:      { label: 'Épique',     color: '#ce93d8', weight: 3 },
  legendary: { label: 'Légendaire', color: '#ffca28', weight: 1.2 },
  synergy:   { label: 'Synergie',   color: '#ff5252', weight: 5 },
};

const lvl = id => (G && G.upgrades[id]) || 0;

/*
 * syn     : synergies que cette amélioration débloque (affiché sur la carte)
 * req     : condition pour apparaître (synergies)
 * reqText : texte affiché pour expliquer la combinaison
 */
const UPGRADES = [
  // ---------- Communs ----------
  { id: 'dmg', icon: '💥', name: 'Calibre lourd', rarity: 'common', max: 8,
    desc: '+15% de dégâts pour toutes tes attaques.',
    apply() { S.dmg *= 1.15; } },
  { id: 'rate', icon: '⚙️', name: 'Gâchette sensible', rarity: 'common', max: 8,
    desc: '+12% de cadence de tir.',
    apply() { S.rate *= 1.12; } },
  { id: 'speed', icon: '👟', name: 'Bottes légères', rarity: 'common', max: 5,
    desc: '+10% de vitesse de déplacement.', syn: 'Élan',
    apply() { S.speed *= 1.10; } },
  { id: 'hp', icon: '❤️', name: 'Constitution', rarity: 'common', max: 8,
    desc: '+25 PV max et soigne 25 PV.',
    apply() { S.maxHp += 25; heal(25); } },
  { id: 'magnet', icon: '🧲', name: 'Aimant', rarity: 'common', max: 5,
    desc: '+40% de rayon de collecte de l\'XP.',
    apply() { S.magnet *= 1.4; } },
  { id: 'velocity', icon: '🎯', name: 'Canon rayé', rarity: 'common', max: 5,
    desc: '+20% de vitesse des balles et +15% de portée.',
    apply() { S.projSpeed *= 1.2; S.range *= 1.15; } },
  { id: 'regen', icon: '🌿', name: 'Régénération', rarity: 'common', max: 5,
    desc: 'Régénère +0,6 PV par seconde.', syn: 'Moisson',
    apply() { S.regen += 0.6; } },
  { id: 'mag', icon: '📦', name: 'Chargeur étendu', rarity: 'common', max: 5,
    desc: '+30% de balles dans le chargeur.', syn: 'Récupération',
    apply() { const before = magSize(); S.magMult += 0.3; player.ammo += magSize() - before; } },
  { id: 'reload', icon: '🔄', name: 'Mains agiles', rarity: 'common', max: 5,
    desc: '-15% de temps de rechargement.', syn: 'Recharge statique',
    apply() { S.reloadMult *= 0.85; } },

  // ---------- Rares ----------
  { id: 'multishot', icon: '🔱', name: 'Tir multiple', rarity: 'rare', max: 3,
    desc: '+1 projectile par tir, en éventail.', syn: 'Éclats, Essaim',
    apply() { S.extraProj += 1; } },
  { id: 'pierce', icon: '➡️', name: 'Perforation', rarity: 'rare', max: 5,
    desc: 'Les balles traversent +1 ennemi.', syn: 'Éclats, Récupération',
    apply() { S.pierce += 1; } },
  { id: 'crit', icon: '👁️', name: 'Œil de lynx', rarity: 'rare', max: 6,
    desc: '+7% de chance de coup critique.', syn: 'Fracture, Exécution',
    apply() { S.crit += 0.07; } },
  { id: 'critdmg', icon: '🗡️', name: 'Point faible', rarity: 'rare', max: 5,
    desc: '+25% de dégâts critiques.', syn: 'Exécution',
    apply() { S.critMult += 0.25; } },
  { id: 'armor', icon: '🛡️', name: 'Blindage', rarity: 'rare', max: 5,
    desc: 'Réduit de 2 les dégâts de chaque coup reçu.',
    apply() { S.armor += 2; } },
  { id: 'size', icon: '⚪', name: 'Gros calibre', rarity: 'rare', max: 4,
    desc: '+30% de taille des balles et +8% de dégâts.',
    apply() { S.size *= 1.3; S.dmg *= 1.08; } },
  { id: 'burn', icon: '🔥', name: 'Balles incendiaires', rarity: 'rare', max: 5,
    desc: 'Les impacts enflamment les ennemis pendant 3 s. Plus fort à chaque niveau.',
    syn: 'Combustion, Surcharge, Champ statique, Coup de grâce',
    apply() { S.burn += 1; } },
  { id: 'slow', icon: '❄️', name: 'Balles cryo', rarity: 'rare', max: 5,
    desc: 'Les impacts ralentissent les ennemis. Plus fort à chaque niveau.',
    syn: 'Fracture, Surcharge, Champ statique',
    apply() { S.slow += 1; } },
  { id: 'xp', icon: '📚', name: 'Érudit', rarity: 'rare', max: 5,
    desc: '+20% d\'XP gagnée.',
    apply() { S.xpMult += 0.2; } },
  { id: 'dash', icon: '💨', name: 'Réflexes', rarity: 'rare', max: 3,
    desc: '-20% de temps de recharge du dash (Espace).', syn: 'Onde de choc',
    apply() { S.dashCd *= 0.8; } },
  { id: 'back', icon: '↩️', name: 'Tir arrière', rarity: 'rare', max: 2,
    desc: () => (lvl('back') === 0 ? 'Tire aussi une salve derrière toi.' : 'Tire aussi sur les deux côtés.'),
    apply() { S.back += 1; } },
  { id: 'lifesteal', icon: '🩸', name: 'Vampirisme', rarity: 'rare', max: 5,
    desc: '+4% de chance par impact de récupérer 1 PV.', syn: 'Moisson',
    apply() { S.lifesteal += 1; } },
  { id: 'lastShot', icon: '🎇', name: 'Dernière balle', rarity: 'rare', max: 3,
    desc: 'La dernière balle du chargeur inflige +75% de dégâts et est plus grosse.', syn: 'Coup de grâce',
    apply() { S.lastShot += 1; } },
  { id: 'freshMag', icon: '🔋', name: 'Chargeur neuf', rarity: 'rare', max: 3,
    desc: () => `Après chaque rechargement, +40% de cadence pendant ${2 + lvl('freshMag')} s.`,
    apply() { S.freshMag += 1; } },
  { id: 'ammoSave', icon: '🪙', name: 'Économe', rarity: 'rare', max: 3,
    desc: '+12% de chance qu\'un tir ne consomme pas de munition.',
    apply() { S.ammoSave += 1; } },

  // ---------- Épiques ----------
  { id: 'bounce', icon: '🏓', name: 'Ricochet', rarity: 'epic', max: 4,
    desc: 'Les balles rebondissent vers un ennemi proche (+1 rebond).', syn: 'Bombes rebondissantes, Récupération',
    apply() { S.bounce += 1; } },
  { id: 'explosive', icon: '💣', name: 'Balles explosives', rarity: 'epic', max: 4,
    desc: 'Chaque impact provoque une explosion. Plus grande à chaque niveau.', syn: 'Bombes rebondissantes, Coup de grâce',
    apply() { S.explosive += 1; } },
  { id: 'chain', icon: '⚡', name: 'Arc électrique', rarity: 'epic', max: 4,
    desc: 'Les impacts peuvent libérer un éclair qui saute d\'ennemi en ennemi.', syn: 'Surcharge, Lames chargées, Recharge statique',
    apply() { S.chain += 1; } },
  { id: 'orbit', icon: '🌀', name: 'Lames orbitales', rarity: 'epic', max: 5,
    desc: '+1 lame qui tourne autour de toi (14 dégâts par coup, repousse les ennemis).', syn: 'Lames chargées',
    apply() { S.orbit += 1; } },
  { id: 'aura', icon: '🔆', name: 'Champ statique', rarity: 'epic', max: 5,
    desc: 'Une aura blesse les ennemis proches et leur applique tes effets de feu et de glace.',
    apply() { S.aura += 1; } },
  { id: 'drone', icon: '🛸', name: 'Drone de combat', rarity: 'epic', max: 3,
    desc: '+1 drone qui tire seul sur les ennemis (10 dégâts, ~1,7 tir/s) et applique tes effets d\'impact.', syn: 'Essaim',
    apply() { S.drone += 1; } },
  { id: 'reloadNova', icon: '💫', name: 'Décharge', rarity: 'epic', max: 3,
    desc: 'La fin d\'un rechargement libère une onde de choc autour de toi. Plus ton chargeur est grand, plus elle fait mal.',
    apply() { S.reloadNova += 1; } },
  { id: 'adrenaline', icon: '💉', name: 'Adrénaline', rarity: 'epic', max: 1,
    desc: 'Jusqu\'à +80% de cadence de tir quand tes PV sont bas.',
    apply() { S.adrenaline = 1; } },

  // ---------- Légendaires ----------
  { id: 'glass', icon: '🔮', name: 'Canon de verre', rarity: 'legendary', max: 1,
    desc: '+60% de dégâts, mais -30% de PV max.',
    apply() { S.dmg *= 1.6; S.maxHp = Math.round(S.maxHp * 0.7); player.hp = Math.min(player.hp, S.maxHp); } },
  { id: 'revive', icon: '👼', name: 'Seconde chance', rarity: 'legendary', max: 1,
    desc: 'Une fois par partie, tu ressuscites avec 50% de PV dans une gigantesque explosion.',
    apply() { S.revive = 1; } },

  // ---------- Synergies ----------
  { id: 'combustion', icon: '🌋', name: 'Combustion', rarity: 'synergy', max: 1,
    req: () => lvl('burn') > 0, reqText: 'Balles incendiaires',
    desc: 'Les ennemis en feu explosent à leur mort et enflamment leurs voisins.',
    apply() { S.combustion = true; } },
  { id: 'fracture', icon: '🧊', name: 'Fracture', rarity: 'synergy', max: 1,
    req: () => lvl('slow') > 0 && lvl('crit') > 0, reqText: 'Balles cryo + Œil de lynx',
    desc: '+30% de chance de critique et +30% de dégâts critiques contre les ennemis ralentis.',
    apply() { S.fracture = true; } },
  { id: 'overload', icon: '🌩️', name: 'Surcharge', rarity: 'synergy', max: 1,
    req: () => lvl('chain') > 0 && (lvl('burn') > 0 || lvl('slow') > 0), reqText: 'Arc électrique + Feu ou Glace',
    desc: 'Les éclairs appliquent tes effets d\'impact et sautent sur 2 ennemis de plus.',
    apply() { S.overload = true; } },
  { id: 'shards', icon: '✴️', name: 'Éclats', rarity: 'synergy', max: 1,
    req: () => lvl('pierce') > 0 || lvl('multishot') > 0, reqText: 'Perforation ou Tir multiple',
    desc: 'Chaque ennemi tué libère 3 éclats tranchants (10 dégâts, traversent 1 ennemi).',
    apply() { S.shards = true; } },
  { id: 'harvest', icon: '🌾', name: 'Moisson', rarity: 'synergy', max: 1,
    req: () => lvl('regen') > 0 || lvl('lifesteal') > 0, reqText: 'Régénération ou Vampirisme',
    desc: 'Chaque orbe d\'XP ramassé soigne 0,5 PV. +30% de rayon de collecte.',
    apply() { S.harvest = true; S.magnet *= 1.3; } },
  { id: 'momentum', icon: '🏃', name: 'Élan', rarity: 'synergy', max: 1,
    req: () => lvl('speed') >= 2, reqText: 'Bottes légères niv. 2',
    desc: '+30% de dégâts tant que tu te déplaces.',
    apply() { S.momentum = true; } },
  { id: 'shockdash', icon: '🌊', name: 'Onde de choc', rarity: 'synergy', max: 1,
    req: () => lvl('dash') > 0, reqText: 'Réflexes',
    desc: 'La fin de ton dash libère une onde qui blesse et repousse violemment les ennemis.',
    apply() { S.shockDash = true; } },
  { id: 'chargedBlades', icon: '⚙️', name: 'Lames chargées', rarity: 'synergy', max: 1,
    req: () => lvl('orbit') > 0 && lvl('chain') > 0, reqText: 'Lames orbitales + Arc électrique',
    desc: 'Les lames orbitales déclenchent souvent des éclairs.',
    apply() { S.chargedBlades = true; } },
  { id: 'swarm', icon: '🐝', name: 'Essaim', rarity: 'synergy', max: 1,
    req: () => lvl('drone') > 0 && lvl('multishot') > 0, reqText: 'Drone + Tir multiple',
    desc: 'Les drones tirent 2x plus vite et héritent de ton Tir multiple et de ta Perforation.',
    apply() { S.swarm = true; } },
  { id: 'bouncyBombs', icon: '🎆', name: 'Bombes rebondissantes', rarity: 'synergy', max: 1,
    req: () => lvl('bounce') > 0 && (lvl('explosive') > 0 || weapon.explosion > 0), reqText: 'Ricochet + Explosions',
    desc: '+1 rebond, explosions 40% plus grandes, chaque rebond augmente les dégâts de 15%.',
    apply() { S.bouncyBombs = true; S.bounce += 1; } },
  { id: 'staticReload', icon: '🔌', name: 'Recharge statique', rarity: 'synergy', max: 1,
    req: () => lvl('reload') > 0 && lvl('chain') > 0, reqText: 'Mains agiles + Arc électrique',
    desc: 'La fin d\'un rechargement lance des éclairs sur jusqu\'à 6 ennemis proches.',
    apply() { S.staticReload = true; } },
  { id: 'scavenger', icon: '♻️', name: 'Récupération', rarity: 'synergy', max: 1,
    req: () => lvl('mag') > 0 && (lvl('pierce') > 0 || lvl('bounce') > 0), reqText: 'Chargeur étendu + Perforation ou Ricochet',
    desc: 'Chaque ennemi tué a 35% de chance de remettre une balle dans ton chargeur.',
    apply() { S.scavenger = true; } },
  { id: 'coupDeGrace', icon: '🌠', name: 'Coup de grâce', rarity: 'synergy', max: 1,
    req: () => lvl('lastShot') > 0 && (lvl('explosive') > 0 || lvl('burn') > 0 || weapon.explosion > 0), reqText: 'Dernière balle + Feu ou Explosions',
    desc: 'La dernière balle du chargeur provoque une énorme explosion enflammée à l\'impact.',
    apply() { S.coupDeGrace = true; } },
  { id: 'execute', icon: '☠️', name: 'Exécution', rarity: 'synergy', max: 1,
    req: () => lvl('critdmg') > 0 && lvl('crit') > 0, reqText: 'Point faible + Œil de lynx',
    desc: 'Les ennemis (hors boss) sous 15% de PV sont exécutés instantanément.',
    apply() { S.execute = true; } },
];

/* Proposés quand tout le reste est au maximum */
const FALLBACK_UPGRADES = [
  { id: 'medkit', icon: '🩹', name: 'Trousse de soin', rarity: 'common', max: Infinity, hidden: true,
    desc: 'Restaure 50% de tes PV.', apply() { heal(S.maxHp * 0.5); } },
  { id: 'power', icon: '⭐', name: 'Puissance brute', rarity: 'common', max: Infinity, hidden: true,
    desc: '+5% de dégâts.', apply() { S.dmg *= 1.05; } },
];

const UPGRADE_BY_ID = {};
for (const u of [...UPGRADES, ...FALLBACK_UPGRADES]) UPGRADE_BY_ID[u.id] = u;

function upgradeDesc(u) {
  return typeof u.desc === 'function' ? u.desc() : u.desc;
}

function getChoices(n) {
  const pool = UPGRADES.filter(u => lvl(u.id) < u.max && (!u.req || u.req()));
  const out = [];
  while (out.length < n && pool.length) {
    const u = weightedPick(pool, x => RARITIES[x.rarity].weight);
    out.push(u);
    pool.splice(pool.indexOf(u), 1);
  }
  for (const f of FALLBACK_UPGRADES) {
    if (out.length >= n) break;
    out.push(f);
  }
  return out;
}
