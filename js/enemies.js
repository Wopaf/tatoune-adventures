'use strict';

/*
 * Types d'ennemis.
 * kbRes : résistance au recul (1 = normal, 0 = insensible)
 * desc  : description affichée dans l'encyclopédie
 * color : couleur du corps (aplat ; en jeu tous les ennemis ont le même contour noir, voir ENEMY_OUTLINE)
 * outline : couleur claire de repli pour un corps très sombre (optionnel) : sert seulement au contour de sa card dans l'encyclopédie
 * accent : couleur d'accent (encyclopédie, particules) si différente de color
 */
const ENEMY_TYPES = {
  minival:  { name: 'Mini Valentin', r: 15, hp: 30, speed: 80, dmg: 10, xp: 1, color: '#6a1b9a',
              desc: 'Petite copie de Valentin le Techno-Sorcier, avec son haut-de-forme et ses lunettes. Il en imprime des centaines chaque nuit : elles foncent droit sur toi sans réfléchir.' },
  // Loanne n'est plus une ennemie : c'est ton équipière (voir companion.js). L'entrée reste pour son apparence (repère de Valentin).
  walker:   { name: 'Loanne',   r: 18, hp: 22,  speed: 75,  dmg: 10, xp: 1, color: '#e53935', ally: true,
              desc: 'Loanne, ton équipière.' },
  runner:   { name: 'Cyber Capucine', r: 13, hp: 12,  speed: 150, dmg: 7,  xp: 1, color: '#f06292',
              desc: 'Copie de Capucine. Fragile mais agile, elle se déplace à toute vitesse et arrive toujours la première.' },
  shooter:  { name: 'Adélaïde Boostée', r: 17, hp: 28,  speed: 70,  dmg: 8,  xp: 1, color: '#fb8c00',
              ranged: true, range: 300, shootEvery: 2.2, bulletSpeed: 260, bulletDmg: 9,
              desc: 'Copie d\'Adélaïde. Tous ses paramètres sont boostés : elle tire des projectiles sans relâche, toutes les 2 secondes environ.' },

  // ---------- Boss ----------
  therese:  { name: 'Mecha Thérèse', r: 62, hp: 1200, speed: 58, dmg: 30, xp: 60, color: '#1a1a1a', outline: '#bdbdbd', accent: '#9e9e9e',
              boss: true, kbRes: 0, pattern: 'ring',
              shootEvery: 3, bulletSpeed: 220, bulletDmg: 14,
              summonEvery: 9, summonKey: 'runner', summonCount: 5,
              appear: 'Vagues 5, 15, 25…', defeat: 'Mecha Thérèse est vaincue !',
              desc: 'Copie de Thérèse. Une maman sait tout faire, et dans sa version évoluée, Mecha Thérèse est redoutable. Elle tire des cercles de projectiles toutes les 3 s et rassemble les Capucine autour d\'elle.' },
  jeje:     { name: 'Jéjé Blindé', r: 56, hp: 1400, speed: 70, dmg: 35, xp: 70, color: '#37474f',
              boss: true, kbRes: 0, pattern: 'charge',
              shootEvery: 2.2, bulletSpeed: 300, bulletDmg: 12, burst: 5,
              chargeEvery: 4, chargeWindup: 0.8, chargeTime: 0.7, chargeSpeed: 560,
              appear: 'Vagues 10, 20, 30…', defeat: 'Jéjé Blindé est vaincu !',
              desc: 'Copie de Jéjé. Il est fort et résiste aux chocs : avec sa capacité de blindage augmentée, il est tout simplement indestructible. Il se fige, vise, puis charge à toute vitesse. Entre deux charges, il tire des salves en éventail.' },

  // ---------- Boss final ----------
  valentin: { name: 'Valentin le Techno-Sorcier', r: 74, hp: 2600, speed: 62, dmg: 40, xp: 200, color: '#4a148c',
              boss: true, final: true, kbRes: 0, pattern: 'final',
              bulletSpeed: 250, bulletDmg: 13,
              spiralTime: 2.6, spiralEvery: 0.09, fanCount: 9,
              teleportEvery: 7, summonEvery: 8,
              defeat: 'Valentin le Techno-Sorcier est vaincu !',
              desc: 'Le grand méchant en personne, entouré d\'une aura néon. Il enchaîne spirales de projectiles, salves en éventail, téléportations près de toi et renforts de clones. Sous la moitié de ses PV, il passe en surcharge : tout va plus vite et il ajoute des cercles de projectiles. Le battre gagne la partie (+' + VICTORY_BONUS + ' pièces) et le fait revenir une manche plus tard la fois suivante.' },
};
for (const k in ENEMY_TYPES) ENEMY_TYPES[k].key = k; // clé du type (suivi des succès)

/* Apparition des types selon la vague (w = poids, plus il est grand plus le type est fréquent) */
const SPAWN_TABLE = [
  { key: 'minival', from: 1, w: 10 },
  { key: 'runner',  from: 1, w: 5 },
  { key: 'shooter', from: 1, w: 3 }, // Adélaïde : présente dès le début de la partie
];

/* Boss toutes les 5 vagues, en alternance */
const bossForWave = wave => (wave % 10 === 0 ? 'jeje' : 'therese');

const MAX_ENEMIES = 220; // ennemis présents en même temps au maximum (avant : 450)
