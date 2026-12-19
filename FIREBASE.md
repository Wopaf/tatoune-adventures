# Comptes, sauvegarde en ligne et classement mondial (Firebase Realtime Database)

Le jeu parle à Firebase directement par son API REST : aucun SDK ni outil à installer.
La configuration se trouve dans `js/firebase-config.js` (clé API + adresse de la base).

## Mise en place (une seule fois, dans la console Firebase)

1. **Base de données** : projet `tatounegame` > **Build > Realtime Database** (déjà créée,
   adresse `https://tatounegame-default-rtdb.europe-west1.firebasedatabase.app`).

2. **Règles**
   Realtime Database > onglet **Règles** > remplacer tout par le contenu de `database.rules.json` > **Publier**.
   À refaire à chaque modification de ce fichier (par exemple pour le classement Survivor, nœud `survivor`).

Pas besoin d'activer l'authentification : un compte n'est qu'un pseudo, sans mot de passe
(jeu entre proches, aucune sécurité voulue).

## Contenu de la base

| Nœud | Contenu |
|---|---|
| `players/<clé>` | Le compte : pseudo et date de création. La clé est le pseudo en minuscules, sans accents. |
| `saves/<clé>` | Toute la progression du compte : pièces, gemmes, armes, améliorations, chapeaux, coffres, scores personnels, statistiques. |
| `scores/<clé>~<date>` | Une ligne par partie en mode Histoire (les 10 meilleures de chaque compte), pour le classement mondial. Champ `acc` = clé du compte, `weapon` = arme utilisée. |
| `survivor/<clé>~<date>` | Pareil pour le mode Survivor. |

## Fonctionnement

- **Première ouverture** : le jeu demande un pseudo. Le compte est créé avec la progression déjà
  faite sur cet appareil.
- **Pseudo déjà pris** : le jeu prévient ; cliquer une deuxième fois sur « C'est parti » retrouve
  ce compte et toute sa progression (c'est ainsi qu'on joue sur un autre appareil).
- **Changer de compte** : bouton « Changer » à côté du pseudo, dans le tableau des scores.
  Un nouveau pseudo démarre une progression vierge.
- **Sauvegarde** : chaque changement (achat, partie terminée, coffre ouvert…) est envoyé en ligne
  une seconde plus tard. Au lancement, la version la plus récente (appareil ou en ligne) est gardée.
  Hors connexion, le jeu continue normalement et renvoie la progression au prochain lancement.
- **Score Survivor** = points par seconde survécue et par ennemi, multipliés par la difficulté du moment (voir `js/modes.js`).
- **Score Histoire** = ennemis × 10 + (vague − 1) × 100 + boss × 500 + secondes survécues (+ 5 000 en cas de victoire).

## Clé API

Si tu la restreins dans la console Google Cloud (**API et services > Identifiants**),
n'ajoute pas de restriction de référents HTTP : le jeu ouvert en local (`file://`) n'a pas de site d'origine.

## Limites

Sans mot de passe ni règles strictes, n'importe qui connaissant un pseudo peut jouer sur ce compte,
et un joueur malin pourrait modifier sa progression ou son score. Pour un jeu entre proches, c'est voulu.
Une erreur se corrige à la main dans la console (Realtime Database > Données).
