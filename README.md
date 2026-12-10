# Tatoune Adventure's

Un jeu de survie en vue de dessus, jouable directement dans le navigateur (HTML, CSS et JavaScript, sans dépendance).

> Valentin le Techno-Sorcier a cloné la famille de Tatoune pour se constituer une armée. Survis à ses vagues de copies et ramène ta famille à la maison.

**Version actuelle : 0.2.0**

## Jouer

Ouvre `index.html` dans un navigateur récent (Chrome, Edge, Firefox). Aucune installation n'est nécessaire.

## Commandes

| Touche | Action |
|---|---|
| ZQSD / WASD / Flèches | Se déplacer |
| Souris | Viser |
| Clic gauche (maintenu) | Tirer |
| R | Recharger |
| Espace | Gadget équipé (Dash, Chaussette puante, Rage, Activateur temporel, Impulsion ionique, Kit de soin, Bouclier plasma — choisi dans la page Personnage) |
| F | Activer / couper la visée automatique |
| Échap ou P | Pause |
| 1, 2, 3 | Choisir un atout |

## Contenu

- **8 armes futuristes** avec leurs propres stats (dégâts, cadence, chargeur, rechargement, portée…). Le Pistolet Blaster et le Disperseur Ionique sont disponibles dès le départ, les autres se débloquent dans la boutique (dont le Sniper à Plasma à une seule munition, l’Arc Tesla et son arc électrique, le Disque Boomerang qui revient vers toi et le Lance Missile Téléguidé).
- **Vagues d'ennemis** de plus en plus difficiles, avec un boss toutes les 5 vagues (Thérèse et Jéjé en alternance).
- **Boss final** : Valentin le Techno-Sorcier arrive à la vague 15, après Thérèse (vague 5) et Jéjé (vague 10). Le battre gagne la partie, et à chaque victoire il revient une vague plus tard.
- **71 atouts** proposés à chaque niveau (3 au choix, même chance pour tous), classés et colorés par type : puissance de feu, effets d'impact, munitions, armes auxiliaires, survie, mobilité.
- **Pièces et points d'amélioration** : en fin de partie on gagne des pièces et des points d'amélioration (flèche verte). La boutique vend armes, chapeaux et tenues contre des pièces ; les points achètent les améliorations permanentes dans la page Personnage. Les coffres de boss donnent un chapeau ou une tenue, et des pièces.
- **Tableau des scores** (menu principal) : tes 10 meilleures parties et un classement mondial en ligne (Firebase), où chaque joueur apparaît avec son pseudo et son meilleur score. Mise en place : voir FIREBASE.md.
- **Histoire** : un dialogue entre Tatoune et Valentin au début de chaque partie, et le lore complet dans l'onglet Histoire de la page Aide.
- **Encyclopédie**, fiche **Personnage** avec l'historique de toutes les parties, page **Aide** (contrôles et explications du jeu).

- **Compte** : à la première ouverture, on choisit un pseudo (pas de mot de passe). Toute la progression (pièces, points d'amélioration, armes, améliorations, chapeaux, tenues, scores, statistiques) est sauvegardée dans le navigateur et en ligne sur Firebase, liée au compte : retaper le même pseudo sur un autre appareil la retrouve. Voir FIREBASE.md.

## Structure du projet

```
index.html        Page du jeu et écrans d'interface
assets/           Têtes des personnages (PNG), musiques et bruitages
css/style.css     Style de toutes les interfaces
js/utils.js       Outils (maths, grille spatiale pour les collisions)
js/icons.js       Pictos de l'interface (icônes Lucide, licence ISC) et dessin des pictos sur le canvas
js/world.js       Carte procédurale infinie (caisses, murs, ravins) et collisions
js/weapons.js     Armes et leurs stats
js/guns.js        Dessins des armes (icônes des menus et arme tenue en jeu)
js/save.js        Sauvegarde locale, améliorations (points d'amélioration), gains de fin de partie
js/firebase-config.js  Clé API et id du projet Firebase (classement mondial)
js/leaderboard.js Comptes (pseudo), sauvegarde en ligne, score de fin de partie, classement mondial (Firebase REST)
js/hats.js        Chapeaux (boutique, page Personnage) et coffres de boss
js/outfits.js     Tenues (dessin du corps du personnage, boutique, page Personnage)
js/audio.js       Musiques et bruitages
js/enemies.js     Types d'ennemis, boss et apparition par vague
js/upgrades.js    Atouts de niveau, classés et colorés par type
js/game.js        Moteur du jeu (boucle, joueur, tirs, ennemis, rendu)
js/cats.js        Les deux chats en bas à gauche (dessin, yeux qui suivent la souris, commentaires)
js/chest.js       Fenêtre animée d'ouverture des coffres de boss
js/story.js       Lore et dialogues
js/codex.js       Encyclopédie
js/menu.js        Menu principal, boutique, fiche personnage
```

Pour équilibrer le jeu, il suffit de modifier les valeurs dans `weapons.js`, `enemies.js`, `upgrades.js` et `save.js`.
