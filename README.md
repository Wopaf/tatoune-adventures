# Tatoune Adventure's

Un jeu de survie en vue de dessus, jouable directement dans le navigateur (HTML, CSS et JavaScript, sans dépendance).

> Valentin le Techno-Sorcier a cloné la famille de Tatoune pour se constituer une armée. Survis à ses vagues de copies et ramène ta famille à la maison.

**Version actuelle : 1.0**

## Jouer

Ouvre `index.html` dans un navigateur récent (Chrome, Edge, Firefox). Aucune installation n'est nécessaire.

## Commandes

| Touche | Action |
|---|---|
| ZQSD / WASD / Flèches | Se déplacer |
| Souris | Viser |
| Clic gauche (maintenu) | Tirer |
| R | Recharger |
| Espace | Gadget équipé (Chaussette puante, Kit de soin, Dash, Chaussures à roulettes, Bouclier plasma, Rage, Impulsion ionique, Activateur temporel — choisi dans la page Personnage ; les six derniers se débloquent en battant Thérèse, Jéjé puis Valentin en mode Histoire) |
| T | Activer / couper le Mode Automatique (visée et tir automatiques) |
| Échap ou P | Pause |
| 1, 2, 3 | Choisir un atout |

## Contenu

- **3 modes de jeu** (choisis après « Lancer une partie ») :
  - **Histoire** : la partie classique, avec ses vagues, ses boss et Valentin ;
  - **Survivor** : pas de vagues, des ennemis sans fin (50 au maximum à l'écran) dont la force double toutes les 3 minutes. Le score et les récompenses (pièces, points d'amélioration, coffres) doublent toutes les 5 minutes tenues (5 min : ×1, 10 min : ×3, 15 min : ×7). Des boss errants passent de temps en temps. Tableau des scores à part (onglet Survivor) ;
  - **Bac à sable** : on arrive sans arme dans une salle de jeux (bornes d'arcade Démineur et Snake, machine à sous), avec une salle d'entraînement pour essayer ses armes sur des mannequins, compteur de DPS compris.
- **9 armes futuristes** avec leurs propres stats (dégâts, cadence, chargeur, rechargement, portée, DPS…). Le Pistolet Blaster et le Disperseur Ionique sont disponibles dès le départ, les autres se débloquent dans la boutique (Mitrailleur à Photons, Sniper à Plasma, Lance-Plasma, Lance Missile Téléguidé, Arc Tesla, Canon à Singularité). Le Lance Canard Robotisé est une arme secrète, cachée dans le repère de Valentin.
- **Vagues d'ennemis** de plus en plus difficiles, avec un boss toutes les 5 vagues (Thérèse et Jéjé en alternance).
- **Boss final** : Valentin le Techno-Sorcier arrive à la vague 15, après Thérèse (vague 5) et Jéjé (vague 10). Le battre gagne la partie, et à chaque victoire il revient une vague plus tard.
- **76 atouts** classés et colorés par type : feu, glace, électrique, puissance de feu, projectiles, munitions, escouade (drones, lames orbitales), survie, mobilité. À chaque niveau, on choisit d'abord une catégorie parmi 3, puis un de ses atouts. Un seul élément par partie : le premier atout de feu, de glace ou électrique choisi écarte les deux autres.
- **Pièces et points d'amélioration** : en fin de partie on gagne des pièces et des points d'amélioration (flèche verte). La boutique vend armes, chapeaux et tenues contre des pièces ; les points achètent les améliorations permanentes dans la page Personnage. Les coffres de boss donnent un chapeau, une tenue ou des lunettes, et des pièces. La boutique vend 20 chapeaux, 20 tenues, 14 paires de lunettes, des réticules et des coffres ; les autres sont secrets et ne se trouvent que dans les coffres.
- **Tableau des scores** (menu principal) : tes 10 meilleures parties et un classement mondial en ligne (Firebase), où chaque joueur apparaît avec son pseudo et son meilleur score. Mise en place : voir FIREBASE.md.
- **Cinématique d'introduction** : à la première partie en mode Histoire, un petit film raconte l'histoire (Valentin qui complote, la famille dans les capsules, le hangar des clones, Tatoune et Loane qui se préparent). On peut la revoir depuis le panneau Didacticiel.
- **Loane**, l'équipière de Tatoune, la suit et tire toute seule sur les ennemis.
- **Personnalisation** : chapeaux, tenues, lunettes et réticules, visibles de face comme de dos, à équiper dans la page Personnages.
- **Histoire** : un dialogue entre Tatoune et Valentin au début de chaque partie.
- **Didacticiel**, **Encyclopédie**, **Succès** et fiche **Personnage** avec l'historique de toutes les parties.

- **Compte** : à la première ouverture, on choisit un pseudo (pas de mot de passe). Toute la progression (pièces, points d'amélioration, armes, améliorations, chapeaux, tenues, scores, statistiques) est sauvegardée dans le navigateur et en ligne sur Firebase, liée au compte : retaper le même pseudo sur un autre appareil la retrouve. Voir FIREBASE.md.

## Structure du projet

```
index.html        Page du jeu et écrans d'interface
assets/           Têtes des personnages de face et de dos (PNG), musiques et bruitages
css/style.css     Style de toutes les interfaces
js/utils.js       Outils (maths, grille spatiale pour les collisions)
js/icons.js       Pictos de l'interface (icônes Lucide, licence ISC) et dessin des pictos sur le canvas
js/cursor.js      Curseur animé des interfaces
js/world.js       Carte (arène carrée, caisses, murs, ravins) et collisions
js/floor.js       Sol de la carte
js/weapons.js     Armes et leurs stats
js/guns.js        Dessins des armes (icônes des menus et arme tenue en jeu)
js/save.js        Sauvegarde locale, améliorations (points d'amélioration), gains de fin de partie
js/avatars.js     Image de profil du joueur
js/firebase-config.js  Clé API et id du projet Firebase (classement mondial)
js/leaderboard.js Comptes (pseudo), sauvegarde en ligne, score de fin de partie, classement mondial (Firebase REST)
js/hats.js        Chapeaux (boutique, page Personnages) et coffres de boss
js/reticles.js    Réticules de visée
js/glasses.js     Lunettes
js/outfits.js     Tenues (dessin du corps du personnage, de face et de dos)
js/popculture.js  Collection « pop culture » : tenues, chapeaux et lunettes
js/gadgets.js     Gadgets (touche Espace)
js/audio.js       Musiques et bruitages
js/enemies.js     Types d'ennemis, boss et apparition par vague
js/fx.js          Grande animation de récompense (améliorations, achats, coffres, succès)
js/upgrades.js    Atouts de niveau, classés et colorés par type
js/pickups.js     Bonus au sol (potion, aimant)
js/game.js        Moteur du jeu (boucle, joueur, tirs, ennemis, rendu)
js/death.js       Scène de mort de Tatoune (ralenti, zoom, écran rouge) avant l'écran de score
js/companion.js   Loane, l'équipière de Tatoune
js/cats.js        Les deux chats en bas à gauche (dessin, yeux qui suivent la souris, commentaires)
js/lair.js        Repère secret de Valentin (fin de partie)
js/computer.js    Ordinateur de Valentin dans le repère
js/chest.js       Fenêtre animée d'ouverture des coffres de boss
js/story.js       Lore et dialogues
js/cinematic.js   Cinématique d'introduction (plans, caméra, narration)
js/codex.js       Encyclopédie
js/menu.js        Menu principal, boutique, fiche personnage
js/heroes.js      Page Personnages (équipement Histoire et Survivor)
js/modes.js       Choix du mode de jeu et mode Survivor
js/sandbox.js     Mode Bac à sable : salle de jeux, machine à sous, salle d'entraînement
js/tutorial.js    Didacticiel
js/achievements.js Succès
```

Pour équilibrer le jeu, il suffit de modifier les valeurs dans `weapons.js`, `enemies.js`, `upgrades.js` et `save.js`.
