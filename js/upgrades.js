'use strict';

const lvl = id => (G && G.upgrades[id]) || 0;

/* Atouts qui dépendent d'un autre : s'il te manque l'atout de base, tu l'obtiens au niveau 1
 * (il apparaît alors dans ta liste d'atouts et peut ensuite monter normalement). */
function grant(id) {
  if (lvl(id)) return;
  G.upgrades[id] = 1;
  UPGRADE_BY_ID[id].apply();
}

/* Atouts qui améliorent les drones : sans drone d'attaque, tu reçois un Drone de combat */
function grantDrone() { if (!lvl('drone') && !lvl('tacDrone')) grant('drone'); }

/*
 * Atouts proposés à chaque niveau, tous avec la même chance d'apparaître.
 * Leur couleur vient de leur type (UPGRADE_TYPES, plus bas).
 */
const UPGRADES = [
  { id: 'dmg', icon: 'weight', name: 'Calibre lourd', max: 8,
    desc: '**+20% de dégâts** sur tous les dégâts que tu infliges.',
    apply() { S.heavy *= 1.2; } }, // appliqué dans dealDamage : arme, explosions, brûlures, drones, Loane...
  { id: 'lightCal', icon: 'sparkle', name: 'Calibre léger', max: 8,
    desc: '**+15% de dégâts** sur tous les dégâts que tu infliges.',
    apply() { S.heavy *= 1.15; } }, // même multiplicateur que Calibre lourd (dealDamage)
  { id: 'rate', icon: 'cog', name: 'Gâchette sensible', max: 8,
    desc: '**+12% de cadence** de tir.',
    apply() { S.rate *= 1.12; } },
  { id: 'speed', icon: 'footprints', name: 'Bottes légères', max: 5,
    desc: '**+10% de vitesse** de déplacement.',
    apply() { S.speed *= 1.10; } },
  { id: 'hp', icon: 'heart', name: 'Constitution', max: 8,
    desc: '**+15% de PV max**, et **soigne d\'autant**.',
    apply() { const add = Math.round(S.maxHp * 0.15); S.maxHp += add; heal(add); } },
  { id: 'magnet', icon: 'magnet', name: 'Aimant', max: 5,
    desc: '**+40% de rayon de collecte** de l\'XP.',
    apply() { S.magnet *= 1.4; } },
  { id: 'velocity', icon: 'target', name: 'Canon rayé', max: 5,
    desc: '**+20% de vitesse** des balles et **+15% de portée**.',
    apply() { S.projSpeed *= 1.2; S.range *= 1.15; } },
  { id: 'regen', icon: 'sprout', name: 'Régénération', max: 5,
    desc: 'Régénère **+0,3 PV par seconde**.',
    apply() { S.regen += 0.3; } },
  { id: 'mag', icon: 'package', name: 'Chargeur étendu', max: 5,
    desc: '**+1 balle** dans le chargeur.',
    apply() { S.magAdd += 1; player.ammo += 1; } },
  { id: 'shortMag', icon: 'timer', name: 'Chargeur réduit', max: 5,
    desc: '**-1 balle** dans le chargeur (il en garde toujours au moins 1).',
    can: () => magSize() > 1, // pas proposé quand il n'y a plus rien à retirer
    apply() { S.magAdd -= 1; player.ammo = Math.min(player.ammo, magSize()); } },
  { id: 'reload', icon: 'refresh-cw', name: 'Mains agiles', max: 5,
    desc: '**-15% de temps de rechargement**.',
    apply() { S.reloadMult *= 0.85; } },

  { id: 'multishot', icon: 'split', name: 'Tir multiple', max: 3,
    desc: '**+1 projectile** par tir, mais **-20% de dégâts** des tirs.',
    apply() { S.extraProj += 1; S.bulletDmg *= 0.8; } },
  { id: 'pierce', icon: 'arrow-big-right-dash', name: 'Perforation', max: 5,
    desc: 'Les balles **traversent +1 ennemi**.',
    apply() { S.pierce += 1; } },
  { id: 'crit', icon: 'eye', name: 'Œil de lynx', max: 6,
    desc: '**+7% de chance de coup critique**.',
    apply() { S.crit += 0.07; } },
  { id: 'critdmg', icon: 'sword', name: 'Point faible', max: 5,
    desc: '**+25% de dégâts critiques**.',
    apply() { S.critMult += 0.25; } },
  { id: 'armor', icon: 'brick-wall', name: 'Blindage', max: 5,
    desc: '**Réduit de 2 les dégâts** de chaque coup reçu.',
    apply() { S.armor += 2; } },
  { id: 'size', icon: 'circle', name: 'Gros calibre', max: 4,
    desc: '**+50% de taille** des balles et **+8% de dégâts**.',
    apply() { S.size *= 1.5; S.dmg *= 1.08; } },
  { id: 'burn', icon: 'flame', name: 'Balles incendiaires', max: 5,
    desc: 'Les impacts **enflamment** les ennemis pendant **3 s**. Plus fort à chaque niveau.',
    apply() { S.burn += 1; } },
  { id: 'slow', icon: 'snowflake', name: 'Balles cryo', max: 5,
    desc: 'Les impacts **ralentissent** les ennemis. Plus fort à chaque niveau.',
    apply() { S.slow += 1; } },
  { id: 'xp', icon: 'graduation-cap', name: 'Érudit', max: 5,
    desc: '**+10% d\'XP** gagnée.',
    apply() { S.xpMult += 0.1; } },
  { id: 'dash', icon: 'wind', name: 'Réflexes', max: 3,
    desc: '**-20% de temps de recharge du gadget** (Espace).',
    apply() { S.gadgetCd *= 0.8; } },
  { id: 'back', icon: 'undo-2', name: 'Tir arrière', max: 2,
    desc: () => (lvl('back') === 0 ? 'Tire aussi une salve **derrière toi**.' : 'Tire aussi **sur les deux côtés**.'),
    apply() { S.back += 1; } },
  { id: 'lifesteal', icon: 'droplet', name: 'Vampirisme', max: 5,
    desc: '**+4% de chance** par impact de **récupérer 1 PV**.',
    apply() { S.lifesteal += 1; } },
  { id: 'lastShot', icon: 'sparkle', name: 'Dernière balle', max: 3,
    desc: 'La **dernière balle** du chargeur inflige **+75% de dégâts** et est plus grosse. Seulement **+25%** avec un chargeur d\'une seule balle.',
    apply() { S.lastShot += 1; } },
  { id: 'freshMag', icon: 'battery-full', name: 'Chargeur neuf', max: 3,
    desc: () => `Après chaque rechargement, **+40% de cadence** pendant **${2 + lvl('freshMag')} s**.`,
    apply() { S.freshMag += 1; } },
  { id: 'ammoSave', icon: 'coins', name: 'Économe', max: 3,
    desc: '**+12% de chance** qu\'un tir **ne consomme pas de munition**.',
    apply() { S.ammoSave += 1; } },
  { id: 'tungsten', icon: 'biceps-flexed', name: 'Noyau surchargé', max: 4,
    desc: '**+28% de dégâts** des tirs de ton arme, mais **-8% de cadence**.',
    apply() { S.bulletDmg *= 1.28; S.rate *= 0.92; } },

  { id: 'bounce', icon: 'repeat', name: 'Ricochet', max: 4,
    desc: 'Les balles **rebondissent** vers un ennemi proche (**+1 rebond**).',
    apply() { S.bounce += 1; } },
  { id: 'explosive', icon: 'bomb', name: 'Balles explosives', max: 4,
    desc: 'Chaque impact provoque une **explosion**. Plus grande à chaque niveau.',
    apply() { S.explosive += 1; } },
  { id: 'chain', icon: 'zap', name: 'Arc électrique', max: 4,
    desc: 'Les impacts peuvent libérer un **éclair** qui saute d\'ennemi en ennemi.',
    apply() { S.chain += 1; } },
  { id: 'orbit', icon: 'orbit', name: 'Lames orbitales', max: 5,
    desc: '**+1 lame** qui tourne autour de toi (**14 dégâts** par coup, **repousse** les ennemis).',
    apply() { S.orbit += 1; } },
  { id: 'aura', icon: 'sun', name: 'Champ statique', max: 5,
    desc: 'Une **aura** blesse les ennemis proches et leur applique tes effets de **feu** ou de **glace**.',
    apply() { S.aura += 1; } },
  { id: 'drone', icon: 'rocket', name: 'Drone de combat', max: 3,
    desc: '**+1 drone** qui **tire seul** sur les ennemis (**10 dégâts**, ~1,7 tir/s) et applique tes effets d\'impact.',
    apply() { S.drone += 1; } },
  { id: 'tacDrone', icon: 'settings', name: 'Drone tactique', max: 3,
    desc: '**+1 drone** qui fonce sur les ennemis et les frappe au **corps à corps** (**14 dégâts** par coup). Il applique tes effets d\'impact.',
    apply() { S.tacDrone += 1; } },
  { id: 'guardDrone', icon: 'shield', name: 'Drone de protection', max: 3,
    desc: '**+1 drone indestructible** qui tourne lentement autour de toi et **arrête les projectiles** ennemis.',
    apply() { S.guardDrone += 1; } },
  { id: 'droneFire', icon: 'flame-kindling', name: 'Drones incendiaires', max: 3,
    desc: 'Les coups de tes drones **enflamment** les ennemis pendant **3 s**. Plus fort à chaque niveau. Donne **Drone de combat** (niv. 1) si tu n\'as aucun drone d\'attaque.',
    apply() { S.droneFire += 1; grantDrone(); } },
  { id: 'droneIce', icon: 'thermometer-snowflake', name: 'Drones cryo', max: 3,
    desc: 'Les coups de tes drones **ralentissent** les ennemis pendant **2 s** : **25%**, puis **35%** et **45%**. Donne **Drone de combat** (niv. 1) si tu n\'as aucun drone d\'attaque.',
    apply() { S.droneIce += 1; grantDrone(); } },
  { id: 'droneElec', icon: 'plug-zap', name: 'Drones Tesla', max: 3,
    desc: 'Les coups de tes drones ont **25% de chance** (+10% par niveau) de libérer un **éclair** qui saute d\'ennemi en ennemi. Donne **Drone de combat** (niv. 1) si tu n\'as aucun drone d\'attaque.',
    apply() { S.droneElec += 1; grantDrone(); } },
  { id: 'clone', icon: 'users', name: 'Clonage', max: 5,
    desc: '**+1 Loane** qui se bat à tes côtés, avec la même arme que la première.',
    apply() { S.clone += 1; spawnAllyClone(); } },
  { id: 'reloadNova', icon: 'circle-dot-dashed', name: 'Décharge', max: 3,
    desc: 'La fin d\'un **rechargement** libère une très large **onde de choc** autour de toi. Plus ton chargeur est grand, plus elle fait mal.',
    apply() { S.reloadNova += 1; } },

  { id: 'combustion', icon: 'flame-kindling', name: 'Combustion', max: 1,
    desc: 'Les ennemis en feu **explosent à leur mort** et **enflamment** leurs voisins. Donne **Balles incendiaires** (niv. 1) si tu ne l\'as pas.',
    apply() { S.combustion = true; grant('burn'); } },
  { id: 'fracture', icon: 'thermometer-snowflake', name: 'Fracture', max: 3,
    desc: '**+10% de chance de critique** et **+10% de dégâts critiques** contre les ennemis **ralentis**. Donne **Balles cryo** (niv. 1) si tu ne l\'as pas.',
    apply() { S.fracture += 1; grant('slow'); } },
  { id: 'overload', icon: 'cloud-lightning', name: 'Surcharge', max: 1,
    desc: 'Les éclairs appliquent tes **effets d\'impact** et sautent sur **2 ennemis de plus**. Donne **Arc électrique** (niv. 1) si tu ne l\'as pas.',
    apply() { S.overload = true; grant('chain'); } },
  { id: 'shards', icon: 'asterisk', name: 'Éclats', max: 1,
    desc: 'Chaque ennemi tué libère **3 éclats tranchants** (**10 dégâts**, traversent 1 ennemi).',
    apply() { S.shards = true; } },
  { id: 'harvest', icon: 'wheat', name: 'Moisson', max: 1,
    desc: 'Chaque orbe d\'XP ramassé **soigne 0,1 PV**. **+30% de rayon de collecte**.',
    apply() { S.harvest = true; S.magnet *= 1.3; } },
  { id: 'chargedBlades', icon: 'settings', name: 'Lames chargées', max: 1,
    desc: 'Les **lames orbitales** déclenchent souvent des **éclairs**. Donne **Lames orbitales** (niv. 1) si tu ne l\'as pas.',
    apply() { S.chargedBlades = true; grant('orbit'); } },
  { id: 'swarm', icon: 'bug', name: 'Essaim', max: 1,
    desc: 'Les Drones de combat tirent **2x plus vite** et héritent de ton **Tir multiple** et de ta **Perforation**. Donne **Drone de combat** (niv. 1) si tu ne l\'as pas.',
    apply() { S.swarm = true; grant('drone'); } },
  { id: 'bouncyBombs', icon: 'party-popper', name: 'Bombes rebondissantes', max: 1,
    desc: '**+1 rebond**, explosions **40% plus grandes**, chaque rebond **augmente les dégâts de 15%**.',
    apply() { S.bouncyBombs = true; S.bounce += 1; } },
  { id: 'scavenger', icon: 'recycle', name: 'Récupération', max: 1,
    desc: 'Chaque ennemi tué a **35% de chance** de **remettre une balle** dans ton chargeur.',
    apply() { S.scavenger = true; } },
  { id: 'coupDeGrace', icon: 'swords', name: 'Coup de grâce', max: 1,
    desc: 'La **dernière balle** du chargeur provoque une **énorme explosion enflammée** à l\'impact.',
    apply() { S.coupDeGrace = true; } },
  { id: 'execute', icon: 'skull', name: 'Exécution', max: 1,
    desc: 'Les ennemis (hors boss) **sous 15% de PV** sont **exécutés instantanément**.',
    apply() { S.execute = true; } },

  // ---------- Nouveaux atouts ----------
  { id: 'bossSlayer', icon: 'crown', name: 'Tueur de boss', max: 4,
    desc: '**+20% de dégâts** contre les **boss**.',
    apply() { S.bossSlayer += 1; } },
  { id: 'laserSight', icon: 'locate-fixed', name: 'Viseur laser', max: 2,
    desc: '**-40% de dispersion** des tirs.',
    apply() { S.spreadMult *= 0.6; } },
  { id: 'shatter', icon: 'diamond', name: 'Gel profond', max: 3,
    desc: '**+15% de dégâts** contre les ennemis **ralentis**. Donne **Balles cryo** (niv. 1) si tu ne l\'as pas.',
    apply() { S.shatter += 1; grant('slow'); } },
  { id: 'frostbite', icon: 'hourglass', name: 'Cryostase', max: 3,
    desc: 'Toucher un ennemi **ralenti** a **8% de chance** (+4% par niveau) de le **geler** pendant **1 s** (hors boss). Il résiste ensuite au gel pendant 2 s. Donne **Balles cryo** (niv. 1) si tu ne l\'as pas.',
    apply() { S.frostbite += 1; grant('slow'); } },
  { id: 'frostDot', icon: 'droplet', name: 'Engelures', max: 3,
    desc: 'Les ennemis **ralentis** perdent des **PV en continu**. Plus fort à chaque niveau. Donne **Balles cryo** (niv. 1) si tu ne l\'as pas.',
    apply() { S.frostDot += 1; grant('slow'); } },
  { id: 'avalanche', icon: 'asterisk', name: 'Avalanche', max: 1,
    desc: 'Les ennemis **ralentis** **explosent en givre à leur mort** et **ralentissent** leurs voisins. Donne **Balles cryo** (niv. 1) si tu ne l\'as pas.',
    apply() { S.avalanche = true; grant('slow'); } },
  { id: 'iceBreaker', icon: 'sword', name: 'Brise-glace', max: 3,
    desc: '**+25% de dégâts** contre les ennemis **gelés**. Donne **Cryostase** (niv. 1) si tu ne l\'as pas.',
    apply() { S.iceBreaker += 1; grant('frostbite'); } },
  { id: 'absoluteZero', icon: 'snowflake', name: 'Zéro absolu', max: 1,
    desc: 'La **dernière balle** du chargeur provoque une **énorme explosion de givre** qui **ralentit** les ennemis et les **gèle** pendant **1 s** (hors boss).',
    apply() { S.absoluteZero = true; } },
  { id: 'fireTrail', icon: 'footprints', name: 'Traînée de feu', max: 3,
    desc: 'En marchant, tu laisses des **flammes au sol** qui **enflamment** les ennemis. Plus durables et plus fortes à chaque niveau.',
    apply() { S.fireTrail += 1; } },
  { id: 'pyre', icon: 'flask-conical', name: 'Napalm', max: 3,
    desc: '**+15% de dégâts** contre les ennemis **en feu**. Donne **Balles incendiaires** (niv. 1) si tu ne l\'as pas.',
    apply() { S.pyre += 1; grant('burn'); } },
  { id: 'highVoltage', icon: 'link', name: 'Haute tension', max: 3,
    desc: '**+30% de dégâts des éclairs** (Arc électrique, Arc Tesla, Orage, Lames chargées). Donne **Arc électrique** (niv. 1) si tu n\'as aucun éclair.',
    apply() { S.highVoltage += 1; if (!weapon.arc && !lvl('storm')) grant('chain'); } },
  { id: 'shapedCharge', icon: 'maximize', name: 'Charge creuse', max: 3,
    desc: 'Toutes tes explosions sont **20% plus grandes** et font **15% de dégâts en plus**. Donne **Balles explosives** (niv. 1) si ton arme n\'explose pas.',
    apply() { S.shapedCharge += 1; if (!weapon.explosion) grant('explosive'); } },
  { id: 'pulse', icon: 'activity', name: 'Pulsation', max: 4,
    desc: '**Toutes les 5 s**, une **onde d\'énergie** blesse et **repousse** les ennemis autour de toi. Plus large et plus forte à chaque niveau.',
    apply() { S.pulse += 1; } },
  { id: 'storm', icon: 'sparkles', name: 'Orage', max: 4,
    desc: 'La **foudre** frappe régulièrement un ennemi proche au hasard. Plus fréquente et plus forte à chaque niveau.',
    apply() { S.storm += 1; } },
  { id: 'calibration', icon: 'scissors', name: 'Calibrage', max: 3,
    desc: '**+25% de dégâts** des lames orbitales, de l\'aura, des drones, de la Pulsation et de l\'Orage. Donne **Drone de combat** (niv. 1) si tu n\'as rien de tout ça.',
    apply() {
      S.auxDmg *= 1.25;
      if (!['orbit', 'aura', 'drone', 'tacDrone', 'pulse', 'storm'].some(lvl)) grant('drone');
    } },
  { id: 'energyShield', icon: 'shield', name: 'Bouclier d\'énergie', max: 3,
    desc: () => `**Bloque complètement un coup**, puis se recharge en **${14 - 3 * (lvl('energyShield') + 1)} s**.`,
    apply() { S.shield += 1; if (S.shield === 1) player.shieldReady = true; } },
  { id: 'dodge', icon: 'chevrons-right', name: 'Esquive', max: 5,
    desc: '**+5% de chance d\'esquiver** une attaque ou un projectile, sans perdre de PV.',
    apply() { S.dodge += 0.05; } },
  { id: 'trophy', icon: 'trophy', name: 'Trophée de chasse', max: 3,
    desc: '**+8% de chance** de **récupérer 3 PV** à chaque ennemi tué.',
    apply() { S.trophy += 1; } },
  { id: 'thorns', icon: 'spikes', name: 'Épines', max: 3,
    desc: 'Quand tu es touché, une **décharge** blesse et **repousse** les ennemis autour de toi.',
    apply() { S.thorns += 1; } },
  { id: 'secondWind', icon: 'plus', name: 'Second souffle', max: 3,
    desc: '**Sous 20% de PV**, tu régénères **+0,5 PV par seconde**.',
    apply() { S.secondWind += 1; } },
  { id: 'plunder', icon: 'piggy-bank', name: 'Pillage', max: 5,
    desc: '**+10% de pièces** gagnées à la fin de la partie.',
    apply() { G.plunder = (G.plunder || 0) + 1; } },
  { id: 'gadgetPower', icon: 'battery-full', name: 'Surcharge de gadget', max: 3,
    desc: 'Ton gadget est **30% plus puissant** : effets plus longs, soin et onde plus forts, dash plus long.',
    apply() { S.gadgetPower += 0.3; } },
  { id: 'gadgetRecharge', icon: 'refresh-cw', name: 'Batterie de combat', max: 3,
    desc: 'Chaque ennemi tué **réduit de 0,15 s** la recharge de ton gadget.',
    apply() { S.gadgetRecharge += 1; } },
];

/* Proposés quand tout le reste est au maximum */
const FALLBACK_UPGRADES = [
  { id: 'medkit', icon: 'bandage', name: 'Trousse de soin', type: 'survival', max: Infinity, hidden: true,
    desc: 'Restaure **50% de tes PV**.', apply() { heal(S.maxHp * 0.5); } },
  { id: 'power', icon: 'star', name: 'Puissance brute', type: 'attack', max: Infinity, hidden: true,
    desc: '**+5% de dégâts**.', apply() { S.dmg *= 1.05; } },
];

/* Types d'atouts : couleur des cartes et classement dans l'encyclopédie */
const UPGRADE_TYPES = {
  fire:      { label: 'Feu', desc: 'Brûlures, flammes et explosions.',               icon: 'flame', color: '#ff8a3d',
               ids: ['burn', 'combustion', 'pyre', 'explosive', 'shapedCharge', 'bouncyBombs', 'coupDeGrace', 'fireTrail'] },
  ice:       { label: 'Glace', desc: 'Ralentir, geler et briser les ennemis.',             icon: 'snowflake', color: '#52bcff',
               ids: ['slow', 'fracture', 'shatter', 'frostbite', 'iceBreaker', 'frostDot', 'avalanche', 'absoluteZero'] },
  electric:  { label: 'Électrique', desc: 'Éclairs, ondes de choc et foudre.',        icon: 'zap', color: '#5b8cff',
               ids: ['chain', 'overload', 'highVoltage', 'storm', 'pulse', 'reloadNova', 'chargedBlades'] },
  attack:    { label: 'Puissance de feu', desc: 'Dégâts, cadence et coups critiques.',  icon: 'crosshair', color: '#ff5252',
               ids: ['dmg', 'lightCal', 'tungsten', 'rate', 'crit', 'critdmg', 'bossSlayer', 'execute'] },
  projectile: { label: 'Projectiles', desc: 'Nombre, taille et trajectoire des balles.', icon: 'split', color: '#ffd966', // #ffc21f avant
               ids: ['multishot', 'pierce', 'size', 'velocity', 'back', 'bounce', 'shards', 'laserSight'] },
  ammo:      { label: 'Munitions', desc: 'Chargeur et rechargement.',         icon: 'package', color: '#1fe0c4',
               ids: ['mag', 'shortMag', 'reload', 'lastShot', 'freshMag', 'ammoSave', 'scavenger'] },
  auxiliary: { label: 'Escouade', desc: 'Drones, lames orbitales et renforts.', icon: 'orbit', color: '#b388ff',
               ids: ['drone', 'tacDrone', 'guardDrone', 'swarm', 'droneFire', 'droneIce', 'droneElec', 'orbit', 'aura', 'clone', 'calibration'] },
  survival:  { label: 'Survie', desc: 'Points de vie, soins et protections.',            icon: 'shield', color: '#5cf08e',
               ids: ['hp', 'regen', 'armor', 'lifesteal', 'harvest', 'energyShield', 'dodge', 'trophy', 'thorns', 'secondWind'] },
  utility:   { label: 'Mobilité et utilitaire', desc: 'Vitesse, XP, pièces et gadget.', icon: 'footprints', color: '#ff8ad8',
               ids: ['speed', 'magnet', 'xp', 'dash', 'plunder', 'gadgetPower', 'gadgetRecharge'] },
};

/* Couleur du picto de chaque atout (le cadre de la carte garde la couleur du type) */
const UPGRADE_COLORS = {
  // Puissance de feu
  dmg: '#ff6e6e', lightCal: '#ffb3b3', tungsten: '#ff8a65', rate: '#90a4ae', velocity: '#4dd0e1', multishot: '#ffd54f',
  pierce: '#81d4fa', crit: '#69f0ae', critdmg: '#e0e0e0', size: '#ffab91', back: '#b39ddb',
  fracture: '#7cc4ff', shards: '#fff59d', execute: '#cfd8dc',
  bossSlayer: '#ffd740', laserSight: '#ff3d3d',
  // Effets d'impact
  burn: '#ff7043', slow: '#4fc3f7', explosive: '#ff9100', chain: '#fff176', bounce: '#b2ff59', combustion: '#ff5722',
  overload: '#ffee58', bouncyBombs: '#f48fb1', shatter: '#a3d3ff', frostbite: '#52bcff', iceBreaker: '#d3e8ff', frostDot: '#38a3ff', avalanche: '#9ccbff', absoluteZero: '#82b1ff', pyre: '#ff6d00', fireTrail: '#ff5a1f', highVoltage: '#ffff00', shapedCharge: '#ffa726',
  // Munitions
  mag: '#d7ccc8', shortMag: '#ffcc80', reload: '#80cbc4', lastShot: '#ffe57f', freshMag: '#76ff03',
  ammoSave: '#ffd600', reloadNova: '#84ffff', scavenger: '#aed581', coupDeGrace: '#ff6e40',
 
  // Escouade
  orbit: '#e1bee7', aura: '#fff9c4', drone: '#80deea', tacDrone: '#ffab40', guardDrone: '#40c4ff', droneFire: '#ff7043', droneIce: '#4fc3f7', droneElec: '#fff176', clone: '#ff8a80', chargedBlades: '#b3e5fc', swarm: '#c5e1a5', pulse: '#ea80fc',
  storm: '#82b1ff', calibration: '#b0bec5',
  // Survie
  hp: '#ff5c8a', regen: '#76ff03', armor: '#bcaaa4', lifesteal: '#d50000', harvest: '#ffe082', energyShield: '#40c4ff',
  dodge: '#a7ffeb', trophy: '#ffd740', thorns: '#9ccc65', secondWind: '#00e676',
  // Mobilité et utilitaire
  speed: '#4fc3f7', magnet: '#ef5350', xp: '#b388ff', dash: '#e0f7fa',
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

// Les **mots clés** d'une description ressortent en gras (texte HTML)
function upgradeDesc(u) {
  const txt = typeof u.desc === 'function' ? u.desc() : u.desc;
  return txt.replace(/(\d) s\b/g, '$1&nbsp;s') // « 3 s » ne se coupe pas en fin de ligne
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
}

/* Éléments : un seul par partie. Le premier atout de feu, de glace ou électrique choisi écarte les deux autres
 * jusqu'à la fin. Les drones élémentaires (catégorie Escouade) suivent la même règle. */
const ELEMENTS = ['fire', 'ice', 'electric'];
const DRONE_ELEMENTS = { droneFire: 'fire', droneIce: 'ice', droneElec: 'electric' };
const upgradeElement = u => (ELEMENTS.includes(u.type) ? u.type : DRONE_ELEMENTS[u.id] || null);
function runElement() { // élément de la partie en cours (null : pas encore choisi)
  for (const id in (G && G.upgrades) || {}) { const el = upgradeElement(UPGRADE_BY_ID[id]); if (el) return el; }
  return null;
}
// Avertissement affiché tant que le choix est ouvert (elements : éléments des cartes proposées)
const elementWarning = elements => (!runElement() && elements.some(Boolean)
  ? '<span class="lu-warn">Feu, glace ou électrique : un seul élément par partie. Le premier choisi écarte les deux autres.</span>' : '');

// Atouts encore proposables (d'une catégorie, ou tous)
const elementOk = (u, cur) => { const el = upgradeElement(u); return !cur || !el || el === cur; };
const availableUpgrades = (type, cur = runElement()) => UPGRADES.filter(u => (!type || u.type === type) && elementOk(u, cur) && lvl(u.id) < u.max && (!u.can || u.can()));

// Catégories au hasard, d'abord parmi celles qui ont encore au moins n atouts à proposer
function getCategoryChoices(n) {
  const shuffled = Object.keys(UPGRADE_TYPES).map(t => [Math.random(), t, availableUpgrades(t).length]).filter(c => c[2] > 0)
    .sort((a, b) => (b[2] >= n) - (a[2] >= n) || a[0] - b[0]);
  return shuffled.slice(0, n).map(c => c[1]);
}

function getChoices(n, type) {
  const pool = availableUpgrades(type);
  const out = [];
  while (out.length < n && pool.length) {
    const u = pick(pool); // même chance pour tous les atouts
    out.push(u);
    pool.splice(pool.indexOf(u), 1);
  }
  if (type) return out; // catégorie choisie : seulement ses atouts
  for (const f of FALLBACK_UPGRADES) {
    if (out.length >= n) break;
    out.push(f);
  }
  return out;
}
