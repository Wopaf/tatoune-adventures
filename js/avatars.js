'use strict';

/* =====================================================================
 *  Image de profil du joueur (choisie avec le pseudo, écran de connexion)
 *  - la tête de chaque personnage, ou un picto plus générique ;
 *  - gardée dans SAVE.avatar (envoyée avec la sauvegarde en ligne) ;
 *  - affichée à côté du pseudo sur le menu principal.
 * ===================================================================== */
const AVATARS = [
  { id: 'tatoune',  name: 'Tatoune',  img: 'assets/Tatoune.PNG',  color: '#2f7bff' },
  { id: 'loane',    name: 'Loane',    img: 'assets/loane.PNG',    color: '#1de9b6' },
  { id: 'capucine', name: 'Capucine', img: 'assets/Capucine.PNG', color: '#ff4f8b' },
  { id: 'adelaide', name: 'Adélaïde', img: 'assets/Adelaide.PNG', color: '#ff5252' },
  { id: 'therese',  name: 'Thérèse',  img: 'assets/Therese.PNG',  color: '#bdbdbd' },
  { id: 'jeje',     name: 'Jéjé',     img: 'assets/Jeje.PNG',     color: '#90a4ae' },
  { id: 'valentin', name: 'Valentin', img: 'assets/Valentin.PNG', color: '#b388ff' },
  // Duos : deux têtes dans le même rond
  { id: 'duo-tl', name: 'Tatoune et Loane',     imgs: ['assets/Tatoune.PNG', 'assets/loane.PNG'],     color: '#22b2db' },
  { id: 'duo-ca', name: 'Capucine et Adélaïde', imgs: ['assets/Capucine.PNG', 'assets/Adelaide.PNG'], color: '#ff4f6d' },
  { id: 'gamepad',  name: 'Manette',  icon: 'gamepad-2', color: '#22e4ff' },
  { id: 'crown',    name: 'Couronne', icon: 'crown',     color: '#ffd740' },
  { id: 'rocket',   name: 'Fusée',    icon: 'rocket',    color: '#ff2e88' },
  { id: 'flame',    name: 'Flamme',   icon: 'flame',     color: '#ff9100' },
  { id: 'star',     name: 'Étoile',   icon: 'star',      color: '#7dff6a' },
  { id: 'heart',    name: 'Cœur',     icon: 'heart',     color: '#ff4d6d' },
  { id: 'skull',    name: 'Crâne',    icon: 'skull',     color: '#e0e0e0' },
  { id: 'zap',      name: 'Éclair',   icon: 'zap',       color: '#ffea00' },
  { id: 'swords',   name: 'Épées',    icon: 'swords',    color: '#82b1ff' },
  { id: 'trophy',   name: 'Trophée',  icon: 'trophy',    color: '#ffb300' },
  { id: 'snowflake', name: 'Flocon',  icon: 'snowflake', color: '#80deea' },
  { id: 'bomb',     name: 'Bombe',    icon: 'bomb',      color: '#b388ff' },
];
// Pas d'image (ancien compte, ou image inconnue) : silhouette neutre
const NO_AVATAR = { id: '', name: 'Joueur', icon: 'user', color: '#8790b5' };
const avatarById = id => AVATARS.find(a => a.id === id) || NO_AVATAR;

// Rond de l'image de profil (cls : classe en plus, pour la taille)
function avatarHTML(id, cls = '') {
  const A = avatarById(id);
  const inner = A.imgs ? A.imgs.map(src => `<img src="${src}" alt="" draggable="false">`).join('')
    : A.img ? `<img src="${A.img}" alt="" draggable="false">` : ico(A.icon);
  return `<span class="avatar ${A.imgs ? 'duo ' : ''}${cls}" style="--av:${A.color}" title="${escHtml(A.name)}">${inner}</span>`;
}
