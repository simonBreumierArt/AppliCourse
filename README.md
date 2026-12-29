# Recettes et courses

Appli web installable (PWA) pour iPad : recettes, ingrédients, liste de courses et prix estimé du panier.
Aucune dépendance ni compilation. Les données restent sur l'appareil (`localStorage`), sans synchronisation.

- `index.html`, `style.css`, `app.js` : l'appli
- `sw.js` : fonctionnement hors ligne
- `manifest.webmanifest`, `icons/` : installation et icône

## Tester sur le PC

`python -m http.server 8391 --bind 127.0.0.1`, puis ouvrir http://127.0.0.1:8391

## Mettre à jour

Modifier les fichiers, **augmenter `VERSION` dans `sw.js`**, puis les remettre en ligne.
L'iPad télécharge la nouvelle version à l'ouverture suivante et l'affiche une fois l'appli fermée puis rouverte.

## Installer sur l'iPad

L'appli doit être en ligne en HTTPS. L'ouvrir dans Safari, puis Partager > Sur l'écran d'accueil.
Changer d'adresse web fait repartir de données vides : faire une sauvegarde avant.
