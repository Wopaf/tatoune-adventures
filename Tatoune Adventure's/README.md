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
| Espace | Dash (esquive invulnérable) |
| F | Activer / couper la visée automatique |
| Échap ou P | Pause |
| 1, 2, 3 | Choisir une amélioration |

## Contenu

- **5 armes** avec leurs propres stats (dégâts, cadence, chargeur, rechargement, portée…). Le Pistolet et le Fusil à pompe sont disponibles dès le départ, les autres se débloquent dans la boutique.
- **Vagues d'ennemis** de plus en plus difficiles, avec un boss toutes les 5 vagues (Thérèse et Jéjé en alternance).
- **Boss final** : Valentin le Techno-Sorcier arrive à la vague 10. Le battre gagne la partie, et à chaque victoire il revient une vague plus tard.
- **Plus de 40 améliorations** proposées à chaque niveau (3 au choix), dont des **synergies** qui apparaissent quand on combine les bons bonus.
- **Boutique** : les pièces gagnées en fin de partie débloquent des armes et des passifs permanents.
- **Histoire** : un dialogue entre Tatoune et Valentin au début de chaque partie, et le lore complet dans l'encyclopédie.
- **Encyclopédie**, fiche **Personnage** avec l'historique de toutes les parties, écrans **Contrôles** et **Comment jouer ?**.

La progression (pièces, achats, records) est sauvegardée dans le navigateur (`localStorage`).

## Structure du projet

```
index.html        Page du jeu et écrans d'interface
css/style.css     Style de toutes les interfaces
js/utils.js       Outils (maths, grille spatiale pour les collisions)
js/weapons.js     Armes et leurs stats
js/save.js        Sauvegarde locale, passifs de la boutique, gains de pièces
js/enemies.js     Types d'ennemis, boss et apparition par vague
js/upgrades.js    Améliorations de niveau et synergies
js/game.js        Moteur du jeu (boucle, joueur, tirs, ennemis, rendu)
js/story.js       Lore et dialogues
js/codex.js       Encyclopédie
js/menu.js        Menu principal, boutique, fiche personnage
```

Pour équilibrer le jeu, il suffit de modifier les valeurs dans `weapons.js`, `enemies.js`, `upgrades.js` et `save.js`.
