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
 * bounce    : ricochets vers l'ennemi le plus proche
 * slow      : ralentissement infligé à l'impact (0,4 = -40 % de vitesse)
 * homing    : tête chercheuse, vitesse de virage (radians/s)
 * arc       : pas de projectile, un arc électrique frappe tout de suite l'ennemi visé
 *             jumps : sauts vers d'autres ennemis · chainRange : distance max d'un saut
 * boomerang : le projectile part jusqu'à sa portée puis revient vers le joueur (touche à nouveau au retour)
 *
 * starter   : true = disponible dès le départ
 * price     : prix en pièces dans la boutique (armes non starter)
 * (les id ne changent pas : ils sont enregistrés dans les sauvegardes)
 */
const WEAPONS = [
  {
    id: 'pistol', name: 'Pistolet Blaster', icon: 'crosshair', starter: true,
    desc: 'Un blaster compact qui tire des traits d\'énergie. Fiable, précis et polyvalent.',
    special: 'Critique +8%',
    damage: 16, fireRate: 3, speed: 1000, spread: 0.04, pellets: 1, pierce: 0,
    range: 650, size: 5, crit: 0.08, knock: 60, explosion: 0, color: '#22e4ff',
    mag: 15, reload: 1.0,
  },
  {
    id: 'shotgun', name: 'Disperseur Ionique', icon: 'spread', starter: true,
    desc: 'Une gerbe de charges ioniques dévastatrice à courte portée qui repousse les ennemis.',
    special: '7 charges · Recul élevé',
    damage: 8, fireRate: 1.2, speed: 900, spread: 0.55, pellets: 7, pierce: 0,
    range: 330, size: 4, crit: 0, knock: 170, explosion: 0, color: '#ff9a3c',
    mag: 6, reload: 1.9,
  },
  {
    id: 'smg', name: 'Mitrailleur à Photons', icon: 'flame', price: 400,
    desc: 'Un déluge de photons imprécis. Parfait pour déclencher les effets à l\'impact.',
    special: '11 tirs / seconde',
    damage: 7, fireRate: 11, speed: 1050, spread: 0.24, pellets: 1, pierce: 0,
    range: 520, size: 5.5, crit: 0, knock: 20, explosion: 0, color: '#ff2d2d',
    mag: 35, reload: 1.8,
  },
  {
    id: 'sniper', name: 'Sniper à Plasma', icon: 'target', price: 700,
    desc: 'Un seul tir de plasma surchargé, puis il faut recharger. Chaque coup compte : il transperce tout.',
    special: '1 munition · Traverse 3 ennemis · Critique +20%',
    damage: 80, fireRate: 1, speed: 1900, spread: 0, pellets: 1, pierce: 3,
    range: 1100, size: 6, crit: 0.2, knock: 240, explosion: 0, color: '#c6ff5a',
    mag: 1, reload: 1.5,
  },
  {
    id: 'grenade', name: 'Lance-Plasma', icon: 'bomb', price: 1000,
    desc: 'De grosses boules de plasma lentes qui explosent sur une très large zone à l\'impact ou en fin de course.',
    special: 'Très grande explosion',
    damage: 34, fireRate: 0.6, speed: 600, spread: 0.06, pellets: 1, pierce: 0,
    range: 480, size: 9, crit: 0, knock: 120, explosion: 140, color: '#b04bff',
    mag: 5, reload: 2.2,
  },
  {
    id: 'tesla', name: 'Arc Tesla', icon: 'zap', price: 1300,
    desc: 'Un arc électrique qui frappe instantanément l\'ennemi visé puis saute d\'ennemi en ennemi. Idéal contre les groupes.',
    special: 'Arc instantané · 3 sauts',
    damage: 11, fireRate: 2.5, speed: 0, spread: 0, pellets: 1, pierce: 0,
    arc: true, jumps: 3, chainRange: 210,
    range: 420, size: 0, crit: 0, knock: 30, explosion: 0, color: '#6f8bff',
    mag: 14, reload: 1.5,
  },
  {
    id: 'disc', name: 'Disque Boomerang', icon: 'orbit', price: 1500,
    desc: 'Lance un disque tranchant qui traverse tous les ennemis, puis revient vers toi en les touchant une seconde fois.',
    special: 'Traverse tout · Revient vers toi',
    damage: 13, fireRate: 1.4, speed: 750, spread: 0, pellets: 1, pierce: 99, boomerang: true,
    range: 400, size: 20, crit: 0, knock: 40, explosion: 0, color: '#ff5fd2',
    mag: 4, reload: 1.7,
  },
  {
    id: 'seeker', name: 'Lance Missile Téléguidé', icon: 'rocket', price: 1800,
    desc: 'Une salve de missiles téléguidés qui foncent seuls sur l\'ennemi le plus proche.',
    special: 'Téléguidé · 3 missiles',
    damage: 11, fireRate: 1.5, speed: 620, spread: 0.8, pellets: 3, pierce: 0, homing: 5,
    range: 700, size: 5, crit: 0, knock: 50, explosion: 35, color: '#ffe23f',
    mag: 10, reload: 1.8,
  },
];
