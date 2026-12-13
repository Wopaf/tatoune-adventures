'use strict';

/*
 * Armes de départ.
 * damage    : dégâts par projectile
 * fireRate  : tirs par seconde
 * speed     : vitesse des projectiles (px/s)
 * spread    : dispersion angulaire totale (radians)
 * pellets   : projectiles par tir
 * pierce    : ennemis traversés
 * range     : portée (px)
 * size      : rayon du projectile
 * crit      : bonus de chance de critique
 * knock     : recul infligé
 * explosion : rayon d'explosion (0 = aucune)
 * mag       : nombre de balles dans le chargeur
 * reload    : temps de rechargement (secondes)
 *
 * starter   : true = disponible dès le départ
 * price     : prix en pièces dans la boutique (armes non starter)
 */
const WEAPONS = [
  {
    id: 'pistol', name: 'Pistolet', icon: '🔫', starter: true,
    desc: 'Fiable, précis et polyvalent. Une bonne base pour toutes les synergies.',
    special: 'Critique +8%',
    damage: 16, fireRate: 3, speed: 1000, spread: 0.04, pellets: 1, pierce: 0,
    range: 650, size: 5, crit: 0.08, knock: 60, explosion: 0, color: '#ffee58',
    mag: 15, reload: 1.0,
  },
  {
    id: 'shotgun', name: 'Fusil à pompe', icon: '💥', starter: true,
    desc: 'Une gerbe de plombs dévastatrice à courte portée qui repousse les ennemis.',
    special: '7 plombs · Recul élevé',
    damage: 8, fireRate: 1.2, speed: 900, spread: 0.55, pellets: 7, pierce: 0,
    range: 330, size: 4, crit: 0, knock: 170, explosion: 0, color: '#ffab40',
    mag: 6, reload: 1.9,
  },
  {
    id: 'smg', name: 'Mitraillette', icon: '🔥', price: 400,
    desc: 'Un déluge de balles imprécises. Parfaite pour déclencher les effets à l\'impact.',
    special: '11 tirs / seconde',
    damage: 7, fireRate: 11, speed: 1050, spread: 0.24, pellets: 1, pierce: 0,
    range: 520, size: 3.5, crit: 0, knock: 20, explosion: 0, color: '#fff176',
    mag: 35, reload: 1.8,
  },
  {
    id: 'sniper', name: 'Fusil de précision', icon: '🎯', price: 700,
    desc: 'Des tirs lents mais énormes qui traversent les rangs ennemis.',
    special: 'Traverse 3 ennemis · Critique +20%',
    damage: 55, fireRate: 0.85, speed: 1900, spread: 0, pellets: 1, pierce: 3,
    range: 1100, size: 5, crit: 0.2, knock: 200, explosion: 0, color: '#b2ff59',
    mag: 5, reload: 2.2,
  },
  {
    id: 'grenade', name: 'Lance-grenades', icon: '💣', price: 1000,
    desc: 'Des projectiles lents qui explosent à l\'impact ou en fin de course.',
    special: 'Explosion de zone',
    damage: 22, fireRate: 1.1, speed: 650, spread: 0.06, pellets: 1, pierce: 0,
    range: 480, size: 7, crit: 0, knock: 80, explosion: 75, color: '#ff7043',
    mag: 8, reload: 2.0,
  },
];
